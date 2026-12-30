import { describe, expect, it } from "bun:test";
import type { Env, VoicePolicySnapshot, VoiceServerMessage } from "../types";
import {
  createEmptyVoiceRoomState,
  RoomVoiceController,
  VOICE_LOBBY_AFK_MS,
  VOICE_USAGE_FLUSH_INTERVAL_MS,
  type VoiceRoomCallbacks,
  type VoiceRoomContext,
} from "./room-voice-controller";

const CONFIGURED_ENV = {
  CF_REALTIME_APP_ID: "test-app-id",
  CF_REALTIME_API_TOKEN: "test-app-token",
  CF_TURN_KEY_ID: "test-turn-key",
  CF_TURN_API_TOKEN: "test-turn-token",
} as unknown as Env;

const UNCONFIGURED_ENV = {} as unknown as Env;

interface CapturedEvents {
  socketMessages: Array<{ ws: WebSocket; msg: VoiceServerMessage }>;
  charMessages: Array<{ characterId: string; msg: VoiceServerMessage }>;
  broadcasts: VoiceServerMessage[];
  savedCount: number;
  alarmScheduledCount: number;
}

function createMockCallbacks(): {
  callbacks: VoiceRoomCallbacks;
  events: CapturedEvents;
} {
  const events: CapturedEvents = {
    socketMessages: [],
    charMessages: [],
    broadcasts: [],
    savedCount: 0,
    alarmScheduledCount: 0,
  };
  return {
    events,
    callbacks: {
      saveState: async () => {
        events.savedCount += 1;
      },
      scheduleNextAlarm: async () => {
        events.alarmScheduledCount += 1;
      },
      sendToSocket: (ws, msg) => {
        events.socketMessages.push({ ws, msg });
      },
      sendToCharacter: (characterId, msg) => {
        events.charMessages.push({ characterId, msg });
      },
      broadcast: (msg) => {
        events.broadcasts.push(msg);
      },
    },
  };
}

function createBaseContext(
  overrides?: Partial<VoiceRoomContext>,
): VoiceRoomContext {
  return {
    roomCode: "ROOM01",
    roomType: "coop",
    isPublicCoop: false,
    phase: "LOBBY",
    lastActivityAt: 1_000_000,
    players: {
      p1: {
        characterId: "p1",
        dropped: false,
        chatClaims: {
          canGlobalChat: true,
          isModerator: false,
          mutedUntil: null,
          isChatBanned: false,
        },
      },
      p2: {
        characterId: "p2",
        dropped: false,
        chatClaims: {
          canGlobalChat: true,
          isModerator: false,
          mutedUntil: null,
          isChatBanned: false,
        },
      },
    },
    voice: createEmptyVoiceRoomState(),
    ...overrides,
  };
}

interface RecordedFetchCall {
  url: string;
  method: string;
  body: unknown;
}

function createFakeSfuFetch(calls: RecordedFetchCall[]): typeof fetch {
  let sessionSeq = 0;
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input.toString();
    const method = init?.method ?? "GET";
    const body =
      typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    calls.push({ url, method, body });

    if (url.includes("/credentials/generate-ice-servers")) {
      return Response.json({
        iceServers: [{ urls: ["stun:stun.cloudflare.com:3478"] }],
      });
    }
    if (url.endsWith("/sessions/new")) {
      sessionSeq += 1;
      return Response.json({ sessionId: `sfu-sess-${sessionSeq}` });
    }
    if (url.endsWith("/tracks/new")) {
      const req = body as {
        tracks: Array<{ location: string; mid?: string; trackName?: string }>;
      };
      const hasRemote = req.tracks.some((t) => t.location === "remote");
      return Response.json({
        requiresImmediateRenegotiation: hasRemote,
        sessionDescription: {
          type: hasRemote ? "offer" : "answer",
          sdp: hasRemote ? "v=0-remote-offer" : "v=0-publish-answer",
        },
        tracks: req.tracks.map((t, idx) => ({
          location: t.location,
          mid: t.mid ?? `remote-mid-${idx + 1}`,
          trackName: t.trackName,
        })),
      });
    }
    if (url.endsWith("/renegotiate")) {
      return Response.json({ ok: true });
    }
    if (url.endsWith("/tracks/close")) {
      return Response.json({
        requiresImmediateRenegotiation: false,
        tracks: [],
      });
    }
    return new Response("not found", { status: 404 });
  }) as typeof fetch;
}

function createFakeMatchmaker(
  calls: RecordedFetchCall[],
  handler?: (path: string, body: Record<string, unknown>) => Response | null,
) {
  return async (path: string, init?: RequestInit): Promise<Response> => {
    const body =
      typeof init?.body === "string"
        ? (JSON.parse(init.body) as Record<string, unknown>)
        : {};
    calls.push({
      url: `mm:${path}`,
      method: init?.method ?? "GET",
      body,
    });
    const custom = handler?.(path, body);
    if (custom) return custom;
    if (path === "/voice-status") {
      return Response.json({ capReached: false });
    }
    if (path === "/voice-claim") {
      return Response.json({ allowed: true, capReached: false });
    }
    if (path === "/voice-usage") {
      return Response.json({ ok: true, capReached: false });
    }
    if (path === "/voice-release") {
      return Response.json({ ok: true, released: true, capReached: false });
    }
    return new Response("not found", { status: 404 });
  };
}

const dummyWs = {} as WebSocket;

describe("RoomVoiceController", () => {
  it("menolak seluruh pesan voice di Versus Ranked tanpa memanggil SFU atau Matchmaker", async () => {
    const sfuCalls: RecordedFetchCall[] = [];
    const mmCalls: RecordedFetchCall[] = [];
    const controller = new RoomVoiceController(CONFIGURED_ENV, "VersusRoom", {
      sfuOptions: { fetchImpl: createFakeSfuFetch(sfuCalls) },
      matchmakerFetch: createFakeMatchmaker(mmCalls),
      fetchPolicies: async () => ({}),
    });
    const ctx = createBaseContext({ roomType: "versus_ranked" });
    const { callbacks, events } = createMockCallbacks();

    expect(controller.isEnabled("versus_ranked")).toBe(false);
    expect(controller.buildParticipantViews(ctx)).toEqual([]);

    await controller.handleClientMessage(ctx, callbacks, dummyWs, "p1", {
      type: "VOICE_JOIN",
    });
    await controller.handleClientMessage(ctx, callbacks, dummyWs, "p1", {
      type: "VOICE_PUBLISH_OFFER",
      sdp: "v=0",
      mid: "0",
    });

    expect(sfuCalls).toHaveLength(0);
    expect(mmCalls).toHaveLength(0);
    expect(events.socketMessages).toHaveLength(2);
    expect(events.socketMessages[0]?.msg).toMatchObject({
      type: "VOICE_ERROR",
      code: "ranked_disabled",
    });
  });

  it("fail-closed ketika secret Cloudflare Realtime belum dikonfigurasi", async () => {
    const controller = new RoomVoiceController(
      UNCONFIGURED_ENV,
      "CoopRaidRoom",
    );
    const ctx = createBaseContext();
    const { callbacks, events } = createMockCallbacks();

    expect(controller.isEnabled("coop")).toBe(false);
    await controller.handleClientMessage(ctx, callbacks, dummyWs, "p1", {
      type: "VOICE_JOIN",
    });

    expect(events.socketMessages[0]?.msg).toMatchObject({
      type: "VOICE_ERROR",
      code: "voice_unavailable",
    });
  });

  it("VOICE_JOIN mengklaim Matchmaker, mengambil policy, membuat sesi SFU, tanpa membocorkan sfuSessionId", async () => {
    const sfuCalls: RecordedFetchCall[] = [];
    const mmCalls: RecordedFetchCall[] = [];
    const controller = new RoomVoiceController(CONFIGURED_ENV, "CoopRaidRoom", {
      sfuOptions: { fetchImpl: createFakeSfuFetch(sfuCalls) },
      matchmakerFetch: createFakeMatchmaker(mmCalls),
      fetchPolicies: async () => ({
        p1: {
          blockedCharacterIds: [],
          mutedUntil: null,
          isPermanentBan: false,
        },
      }),
      now: () => 2_000_000,
    });
    const ctx = createBaseContext();
    const { callbacks, events } = createMockCallbacks();

    await controller.handleClientMessage(ctx, callbacks, dummyWs, "p1", {
      type: "VOICE_JOIN",
    });

    expect(ctx.voice.sessions.p1?.sfuSessionId).toBe("sfu-sess-1");
    expect(mmCalls.filter((c) => c.url === "mm:/voice-claim")).toHaveLength(2);
    expect(events.savedCount).toBe(1);
    expect(events.alarmScheduledCount).toBe(1);

    const joined = events.socketMessages[0]?.msg;
    expect(joined?.type).toBe("VOICE_JOINED");
    expect(JSON.stringify(joined)).not.toContain("sfu-sess-1");
    expect(JSON.stringify(events.broadcasts[0])).not.toContain("sfu-sess-1");
  });

  it("VOICE_JOIN menolak saat monthly_cap_reached dan session_already_active", async () => {
    const controllerCap = new RoomVoiceController(
      CONFIGURED_ENV,
      "CoopRaidRoom",
      {
        sfuOptions: { fetchImpl: createFakeSfuFetch([]) },
        matchmakerFetch: createFakeMatchmaker([], (path) =>
          path === "/voice-claim"
            ? Response.json({
                allowed: false,
                reason: "monthly_cap_reached",
                capReached: true,
              })
            : null,
        ),
        fetchPolicies: async () => ({}),
      },
    );
    const ctxCap = createBaseContext();
    const mockCap = createMockCallbacks();
    await controllerCap.handleClientMessage(
      ctxCap,
      mockCap.callbacks,
      dummyWs,
      "p1",
      { type: "VOICE_JOIN" },
    );
    expect(ctxCap.voice.capReached).toBe(true);
    expect(mockCap.events.socketMessages[0]?.msg).toMatchObject({
      type: "VOICE_ERROR",
      code: "monthly_cap_reached",
    });

    const controllerActive = new RoomVoiceController(
      CONFIGURED_ENV,
      "CoopRaidRoom",
      {
        sfuOptions: { fetchImpl: createFakeSfuFetch([]) },
        matchmakerFetch: createFakeMatchmaker([], (path) =>
          path === "/voice-claim"
            ? Response.json({
                allowed: false,
                reason: "session_already_active",
              })
            : null,
        ),
        fetchPolicies: async () => ({}),
      },
    );
    const ctxActive = createBaseContext();
    const mockActive = createMockCallbacks();
    await controllerActive.handleClientMessage(
      ctxActive,
      mockActive.callbacks,
      dummyWs,
      "p1",
      { type: "VOICE_JOIN" },
    );
    expect(mockActive.events.socketMessages[0]?.msg).toMatchObject({
      type: "VOICE_ERROR",
      code: "session_already_active",
    });
  });

  it("VOICE_PUBLISH_OFFER menegakkan gate Co-op Publik, Host mute, sanksi S2S, dan mengizinkan Co-op Privat", async () => {
    const sfuCalls: RecordedFetchCall[] = [];
    const controller = new RoomVoiceController(CONFIGURED_ENV, "CoopRaidRoom", {
      sfuOptions: { fetchImpl: createFakeSfuFetch(sfuCalls) },
      matchmakerFetch: createFakeMatchmaker([]),
      fetchPolicies: async () => ({}),
      now: () => 5_000_000,
    });

    const ctx = createBaseContext({
      isPublicCoop: true,
      players: {
        p1: {
          characterId: "p1",
          dropped: false,
          chatClaims: {
            canGlobalChat: false,
            isModerator: false,
            mutedUntil: null,
            isChatBanned: false,
          },
        },
        p2: {
          characterId: "p2",
          dropped: false,
          chatMutedByHost: true,
          chatClaims: {
            canGlobalChat: true,
            isModerator: false,
            mutedUntil: null,
            isChatBanned: false,
          },
        },
      },
    });
    ctx.voice.sessions.p1 = {
      characterId: "p1",
      sfuSessionId: "s1",
      joinedAt: 1,
      lastVoiceActivityAt: 1,
      lastUsageReportedAt: 1,
      publishedMid: null,
      publishedTrackName: null,
      subscribedTracks: [],
    };
    ctx.voice.sessions.p2 = {
      characterId: "p2",
      sfuSessionId: "s2",
      joinedAt: 1,
      lastVoiceActivityAt: 1,
      lastUsageReportedAt: 1,
      publishedMid: null,
      publishedTrackName: null,
      subscribedTracks: [],
    };

    const { callbacks, events } = createMockCallbacks();
    await controller.handleClientMessage(ctx, callbacks, dummyWs, "p1", {
      type: "VOICE_PUBLISH_OFFER",
      sdp: "v=0-offer",
      mid: "0",
    });
    expect(events.socketMessages[0]?.msg).toMatchObject({
      type: "VOICE_ERROR",
      code: "public_coop_gate",
    });

    await controller.handleClientMessage(ctx, callbacks, dummyWs, "p2", {
      type: "VOICE_PUBLISH_OFFER",
      sdp: "v=0-offer",
      mid: "0",
    });
    expect(events.socketMessages[1]?.msg).toMatchObject({
      type: "VOICE_ERROR",
      code: "host_muted",
    });

    // Fresh S2S sanction menimpa JWT lama
    if (ctx.players.p1?.chatClaims) {
      ctx.players.p1.chatClaims.canGlobalChat = true;
    }
    ctx.voice.policies.p1 = {
      blockedCharacterIds: [],
      mutedUntil: 9_000_000,
      isPermanentBan: false,
    };
    await controller.handleClientMessage(ctx, callbacks, dummyWs, "p1", {
      type: "VOICE_PUBLISH_OFFER",
      sdp: "v=0-offer",
      mid: "0",
    });
    expect(events.socketMessages[2]?.msg).toMatchObject({
      type: "VOICE_ERROR",
      code: "chat_muted",
    });

    // Hapus sanksi & set ke Co-op Privat -> sukses publish
    ctx.isPublicCoop = false;
    ctx.voice.policies.p1 = {
      blockedCharacterIds: [],
      mutedUntil: null,
      isPermanentBan: false,
    };
    await controller.handleClientMessage(ctx, callbacks, dummyWs, "p1", {
      type: "VOICE_PUBLISH_OFFER",
      sdp: "v=0-offer",
      mid: "0",
    });
    expect(events.socketMessages[3]?.msg).toMatchObject({
      type: "VOICE_SDP_ANSWER",
      sdp: "v=0-publish-answer",
      mid: "0",
      trackId: "voice-ROOM01-p1",
    });
  });

  it("VOICE_PULL_TRACKS memfilter pasangan saling blokir dan VOICE_RENEGOTIATE_ANSWER meneruskan renegotiate", async () => {
    const sfuCalls: RecordedFetchCall[] = [];
    const controller = new RoomVoiceController(CONFIGURED_ENV, "CoopRaidRoom", {
      sfuOptions: { fetchImpl: createFakeSfuFetch(sfuCalls) },
      matchmakerFetch: createFakeMatchmaker([]),
      fetchPolicies: async () => ({}),
      now: () => 3_000_000,
    });
    const ctx = createBaseContext({
      players: {
        p1: { characterId: "p1", dropped: false },
        p2: { characterId: "p2", dropped: false },
        p3: { characterId: "p3", dropped: false },
      },
    });
    ctx.voice.sessions = {
      p1: {
        characterId: "p1",
        sfuSessionId: "s1",
        joinedAt: 1,
        lastVoiceActivityAt: 1,
        lastUsageReportedAt: 1,
        publishedMid: null,
        publishedTrackName: null,
        subscribedTracks: [],
      },
      p2: {
        characterId: "p2",
        sfuSessionId: "s2",
        joinedAt: 1,
        lastVoiceActivityAt: 1,
        lastUsageReportedAt: 1,
        publishedMid: "0",
        publishedTrackName: "voice-ROOM01-p2",
        subscribedTracks: [],
      },
      p3: {
        characterId: "p3",
        sfuSessionId: "s3",
        joinedAt: 1,
        lastVoiceActivityAt: 1,
        lastUsageReportedAt: 1,
        publishedMid: "0",
        publishedTrackName: "voice-ROOM01-p3",
        subscribedTracks: [],
      },
    };
    ctx.voice.policies = {
      p3: {
        blockedCharacterIds: ["p1"],
        mutedUntil: null,
        isPermanentBan: false,
      },
    };

    const { callbacks, events } = createMockCallbacks();
    await controller.handleClientMessage(ctx, callbacks, dummyWs, "p1", {
      type: "VOICE_PULL_TRACKS",
      targetCharacterIds: ["p2", "p3"],
    });

    const offer = events.socketMessages[0]?.msg;
    expect(offer?.type).toBe("VOICE_SDP_OFFER");
    if (offer?.type === "VOICE_SDP_OFFER") {
      expect(offer.pulledTracks).toHaveLength(1);
      expect(offer.pulledTracks[0]?.characterId).toBe("p2");
    }

    await controller.handleClientMessage(ctx, callbacks, dummyWs, "p1", {
      type: "VOICE_RENEGOTIATE_ANSWER",
      sdp: "v=0-reneg-answer",
    });
    expect(sfuCalls.some((c) => c.url.endsWith("/renegotiate"))).toBe(true);
  });

  it("VOICE_BLOCK_SYNC memutus track 2 arah secara force:true dan membisukan pemain yang baru kena sanksi", async () => {
    const sfuCalls: RecordedFetchCall[] = [];
    const latestPolicies: Record<string, VoicePolicySnapshot> = {
      p1: {
        blockedCharacterIds: ["p2"],
        mutedUntil: null,
        isPermanentBan: false,
      },
      p2: {
        blockedCharacterIds: [],
        mutedUntil: null,
        isPermanentBan: true,
      },
    };
    const controller = new RoomVoiceController(CONFIGURED_ENV, "CoopRaidRoom", {
      sfuOptions: { fetchImpl: createFakeSfuFetch(sfuCalls) },
      matchmakerFetch: createFakeMatchmaker([]),
      fetchPolicies: async () => latestPolicies,
      now: () => 4_000_000,
    });
    const ctx = createBaseContext();
    ctx.voice.sessions = {
      p1: {
        characterId: "p1",
        sfuSessionId: "s1",
        joinedAt: 1,
        lastVoiceActivityAt: 1,
        lastUsageReportedAt: 1,
        publishedMid: "0",
        publishedTrackName: "voice-ROOM01-p1",
        subscribedTracks: [
          {
            targetCharacterId: "p2",
            mid: "m-p1-from-p2",
            trackName: "voice-ROOM01-p2",
          },
        ],
      },
      p2: {
        characterId: "p2",
        sfuSessionId: "s2",
        joinedAt: 1,
        lastVoiceActivityAt: 1,
        lastUsageReportedAt: 1,
        publishedMid: "0",
        publishedTrackName: "voice-ROOM01-p2",
        subscribedTracks: [
          {
            targetCharacterId: "p1",
            mid: "m-p2-from-p1",
            trackName: "voice-ROOM01-p1",
          },
        ],
      },
    };

    const { callbacks, events } = createMockCallbacks();
    await controller.handleClientMessage(ctx, callbacks, dummyWs, "p1", {
      type: "VOICE_BLOCK_SYNC",
    });

    expect(ctx.voice.sessions.p2?.publishedMid).toBeNull();
    expect(ctx.voice.sessions.p1?.subscribedTracks).toHaveLength(0);
    expect(ctx.voice.sessions.p2?.subscribedTracks).toHaveLength(0);
    expect(
      sfuCalls.some(
        (c) =>
          c.url.endsWith("/tracks/close") &&
          (c.body as { force?: boolean }).force === true,
      ),
    ).toBe(true);
    expect(events.charMessages).toContainEqual({
      characterId: "p2",
      msg: expect.objectContaining({
        type: "VOICE_FORCED_MUTE",
        reason: "chat_banned",
      }),
    });
  });

  it("handleHostMuteChange(true) memutus publish + subscription peer dan mengirim VOICE_FORCED_MUTE", async () => {
    const sfuCalls: RecordedFetchCall[] = [];
    const controller = new RoomVoiceController(CONFIGURED_ENV, "CoopRaidRoom", {
      sfuOptions: { fetchImpl: createFakeSfuFetch(sfuCalls) },
      matchmakerFetch: createFakeMatchmaker([]),
      fetchPolicies: async () => ({}),
      now: () => 2_000_000,
    });
    const ctx = createBaseContext();
    ctx.players.p2.chatMutedByHost = true;
    ctx.voice.sessions = {
      p1: {
        characterId: "p1",
        sfuSessionId: "s1",
        joinedAt: 1,
        lastVoiceActivityAt: 1,
        lastUsageReportedAt: 1,
        publishedMid: null,
        publishedTrackName: null,
        subscribedTracks: [
          {
            targetCharacterId: "p2",
            mid: "m-sub-p2",
            trackName: "voice-ROOM01-p2",
          },
        ],
      },
      p2: {
        characterId: "p2",
        sfuSessionId: "s2",
        joinedAt: 1,
        lastVoiceActivityAt: 1,
        lastUsageReportedAt: 1,
        publishedMid: "mid-pub-p2",
        publishedTrackName: "voice-ROOM01-p2",
        subscribedTracks: [],
      },
    };

    const { callbacks, events } = createMockCallbacks();
    await controller.handleHostMuteChange(ctx, callbacks, "p2", true);

    expect(ctx.voice.sessions.p2?.publishedMid).toBeNull();
    expect(ctx.voice.sessions.p1?.subscribedTracks).toHaveLength(0);
    expect(events.charMessages[0]?.msg).toMatchObject({
      type: "VOICE_FORCED_MUTE",
      reason: "host_muted",
    });
    const closeCalls = sfuCalls.filter((c) => c.url.endsWith("/tracks/close"));
    expect(closeCalls).toHaveLength(2);
  });

  it("teardownParticipant menutup seluruh track dan melepas slot Matchmaker dengan durasi terakumulasi", async () => {
    const sfuCalls: RecordedFetchCall[] = [];
    const mmCalls: RecordedFetchCall[] = [];
    const controller = new RoomVoiceController(CONFIGURED_ENV, "CoopRaidRoom", {
      sfuOptions: { fetchImpl: createFakeSfuFetch(sfuCalls) },
      matchmakerFetch: createFakeMatchmaker(mmCalls),
      fetchPolicies: async () => ({}),
      now: () => 120_000,
    });
    const ctx = createBaseContext();
    ctx.voice.sessions.p1 = {
      characterId: "p1",
      sfuSessionId: "s1",
      joinedAt: 0,
      lastVoiceActivityAt: 0,
      lastUsageReportedAt: 60_000,
      publishedMid: "pub-1",
      publishedTrackName: "voice-ROOM01-p1",
      subscribedTracks: [
        {
          targetCharacterId: "p2",
          mid: "sub-2",
          trackName: "voice-ROOM01-p2",
        },
      ],
    };

    const { callbacks } = createMockCallbacks();
    await controller.teardownParticipant(ctx, callbacks, "p1");

    expect(ctx.voice.sessions.p1).toBeUndefined();
    const releaseCall = mmCalls.find((c) => c.url === "mm:/voice-release");
    expect(releaseCall?.body).toMatchObject({
      characterId: "p1",
      durationSec: 60,
      activeListeners: 1,
    });
    expect(sfuCalls.some((c) => c.url.endsWith("/tracks/close"))).toBe(true);
  });

  it("handleAlarmTick melapor usage 60 detik, memutus semua sesi saat cap tercapai, dan memutus AFK lobby 10 menit", async () => {
    let nowMs = VOICE_USAGE_FLUSH_INTERVAL_MS + 1_000;
    const mmCalls: RecordedFetchCall[] = [];
    const controller = new RoomVoiceController(CONFIGURED_ENV, "CoopRaidRoom", {
      sfuOptions: { fetchImpl: createFakeSfuFetch([]) },
      matchmakerFetch: createFakeMatchmaker(mmCalls, (path) =>
        path === "/voice-usage"
          ? Response.json({ ok: true, capReached: true })
          : null,
      ),
      fetchPolicies: async () => ({}),
      now: () => nowMs,
    });

    const ctx = createBaseContext({ lastActivityAt: 0 });
    ctx.voice.sessions.p1 = {
      characterId: "p1",
      sfuSessionId: "s1",
      joinedAt: 0,
      lastVoiceActivityAt: 0,
      lastUsageReportedAt: 0,
      publishedMid: null,
      publishedTrackName: null,
      subscribedTracks: [
        { targetCharacterId: "p2", mid: "m1", trackName: "voice-ROOM01-p2" },
      ],
    };

    const mock = createMockCallbacks();
    await controller.handleAlarmTick(ctx, mock.callbacks);
    expect(ctx.voice.capReached).toBe(true);
    expect(Object.keys(ctx.voice.sessions)).toHaveLength(0);
    expect(mock.events.charMessages[0]?.msg).toMatchObject({
      type: "VOICE_FORCED_MUTE",
      reason: "monthly_cap_reached",
    });

    // Uji AFK timeout 10 menit di lobby
    nowMs = VOICE_LOBBY_AFK_MS + 5_000;
    const afkCtx = createBaseContext({ lastActivityAt: 0, phase: "LOBBY" });
    afkCtx.voice.sessions.p1 = {
      characterId: "p1",
      sfuSessionId: "s2",
      joinedAt: 0,
      lastVoiceActivityAt: 0,
      lastUsageReportedAt: nowMs,
      publishedMid: null,
      publishedTrackName: null,
      subscribedTracks: [],
    };
    const afkMock = createMockCallbacks();
    await controller.handleAlarmTick(afkCtx, afkMock.callbacks);
    expect(afkCtx.voice.sessions.p1).toBeUndefined();
    expect(afkMock.events.charMessages[0]?.msg).toMatchObject({
      type: "VOICE_FORCED_MUTE",
      reason: "afk_timeout",
    });
  });

  it("rate limit memblokir spam VOICE_JOIN dengan VOICE_ERROR rate_limited", async () => {
    const controller = new RoomVoiceController(CONFIGURED_ENV, "CoopRaidRoom", {
      sfuOptions: { fetchImpl: createFakeSfuFetch([]) },
      matchmakerFetch: createFakeMatchmaker([]),
      fetchPolicies: async () => ({}),
      now: () => 10_000,
    });
    const ctx = createBaseContext();
    const { callbacks, events } = createMockCallbacks();

    for (let i = 0; i < 7; i += 1) {
      await controller.handleClientMessage(ctx, callbacks, dummyWs, "p1", {
        type: "VOICE_JOIN",
      });
    }

    const lastMsg =
      events.socketMessages[events.socketMessages.length - 1]?.msg;
    expect(lastMsg).toMatchObject({
      type: "VOICE_ERROR",
      code: "rate_limited",
    });
  });

  it("memulihkan sesi SFU unnegotiated yang kedaluwarsa (404/410) dan menaikkan generasi trackName", async () => {
    const seenTrackNames: string[] = [];
    let tracksAttempt = 0;
    let createCalls = 0;
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.endsWith("/sessions/new")) {
        createCalls += 1;
        return Response.json({ sessionId: `fresh-sess-${createCalls}` });
      }
      if (url.endsWith("/tracks/new")) {
        tracksAttempt += 1;
        const body = JSON.parse(String(init?.body ?? "{}")) as {
          tracks?: Array<{ trackName?: string }>;
        };
        const name = body.tracks?.[0]?.trackName ?? "";
        seenTrackNames.push(name);
        if (tracksAttempt === 1) {
          return Response.json(
            {
              errorCode: "session_not_found",
              errorDescription: "Session expired",
            },
            { status: 410 },
          );
        }
        return Response.json({
          requiresImmediateRenegotiation: false,
          sessionDescription: { type: "answer", sdp: "v=0-answer" },
          tracks: [{ location: "local", mid: "0", trackName: name }],
        });
      }
      if (url.endsWith("/tracks/close")) {
        return Response.json({ requiresImmediateRenegotiation: false });
      }
      return Response.json({});
    };

    const controller = new RoomVoiceController(CONFIGURED_ENV, "CoopRaidRoom", {
      sfuOptions: { fetchImpl: mockFetch },
      matchmakerFetch: createFakeMatchmaker([]),
      fetchPolicies: async () => ({}),
      now: () => 20_000,
    });
    const ctx = createBaseContext();
    ctx.voice.sessions.p1 = {
      characterId: "p1",
      sfuSessionId: "stale-sess",
      joinedAt: 10_000,
      lastVoiceActivityAt: 10_000,
      lastUsageReportedAt: 10_000,
      publishedMid: null,
      publishedTrackName: null,
      subscribedTracks: [],
      negotiated: false,
      publishSeq: 0,
    };

    const { callbacks, events } = createMockCallbacks();
    await controller.handleClientMessage(ctx, callbacks, dummyWs, "p1", {
      type: "VOICE_PUBLISH_OFFER",
      sdp: "v=0-offer-1",
      mid: "0",
    });

    expect(createCalls).toBe(1);
    expect(ctx.voice.sessions.p1?.sfuSessionId).toBe("fresh-sess-1");
    expect(ctx.voice.sessions.p1?.negotiated).toBe(true);
    expect(ctx.voice.sessions.p1?.publishSeq).toBe(1);
    expect(events.socketMessages[0]?.msg).toMatchObject({
      type: "VOICE_SDP_ANSWER",
      trackId: "voice-ROOM01-p1",
    });

    await controller.handleClientMessage(ctx, callbacks, dummyWs, "p1", {
      type: "VOICE_UNPUBLISH",
    });
    await controller.handleClientMessage(ctx, callbacks, dummyWs, "p1", {
      type: "VOICE_PUBLISH_OFFER",
      sdp: "v=0-offer-2",
      mid: "1",
    });
    expect(seenTrackNames.at(-1)).toBe("voice-ROOM01-p1-2");
    expect(ctx.voice.sessions.p1?.publishSeq).toBe(2);
  });

  it("mengembalikan VOICE_ERROR session_not_ready saat SFU membalas HTTP 425", async () => {
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.endsWith("/tracks/new")) {
        return Response.json(
          {
            errorCode: "session_error",
            errorDescription: "Session is not ready yet",
          },
          { status: 425 },
        );
      }
      return Response.json({});
    };

    const controller = new RoomVoiceController(CONFIGURED_ENV, "CoopRaidRoom", {
      sfuOptions: { fetchImpl: mockFetch },
      matchmakerFetch: createFakeMatchmaker([]),
      fetchPolicies: async () => ({}),
      now: () => 25_000,
    });
    const ctx = createBaseContext();
    ctx.voice.sessions.p1 = {
      characterId: "p1",
      sfuSessionId: "s-425",
      joinedAt: 20_000,
      lastVoiceActivityAt: 20_000,
      lastUsageReportedAt: 20_000,
      publishedMid: null,
      publishedTrackName: null,
      subscribedTracks: [],
      negotiated: true,
      publishSeq: 1,
    };

    const { callbacks, events } = createMockCallbacks();
    await controller.handleClientMessage(ctx, callbacks, dummyWs, "p1", {
      type: "VOICE_PUBLISH_OFFER",
      sdp: "v=0-offer",
      mid: "0",
    });

    expect(events.socketMessages[0]?.msg).toMatchObject({
      type: "VOICE_ERROR",
      code: "session_not_ready",
    });
  });

  it("tidak membocorkan status HTTP atau errorCode upstream SFU ke pesan error client", async () => {
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.endsWith("/tracks/new")) {
        return Response.json(
          {
            errorCode: "internal_sfu_bug",
            errorDescription: "Sensitive upstream diagnostic detail",
          },
          { status: 500 },
        );
      }
      return Response.json({});
    };

    const controller = new RoomVoiceController(CONFIGURED_ENV, "CoopRaidRoom", {
      sfuOptions: { fetchImpl: mockFetch },
      matchmakerFetch: createFakeMatchmaker([]),
      fetchPolicies: async () => ({}),
      now: () => 26_000,
    });
    const ctx = createBaseContext();
    ctx.voice.sessions.p1 = {
      characterId: "p1",
      sfuSessionId: "s-500",
      joinedAt: 20_000,
      lastVoiceActivityAt: 20_000,
      lastUsageReportedAt: 20_000,
      publishedMid: null,
      publishedTrackName: null,
      subscribedTracks: [],
      negotiated: true,
      publishSeq: 1,
    };

    const { callbacks, events } = createMockCallbacks();
    await controller.handleClientMessage(ctx, callbacks, dummyWs, "p1", {
      type: "VOICE_PUBLISH_OFFER",
      sdp: "v=0-offer",
      mid: "0",
    });

    const errMsg = events.socketMessages[0]?.msg;
    expect(errMsg).toEqual({
      type: "VOICE_ERROR",
      code: "publish_failed",
      message: "Gagal mengaktifkan aliran mikrofon di server voice.",
    });
  });

  it("VOICE_PULL_TRACKS mengembalikan pull_not_ready saat publisher belum terhubung (not_found_track_error / 425)", async () => {
    let callCount = 0;
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.endsWith("/tracks/new")) {
        callCount += 1;
        if (callCount === 1) {
          return Response.json({
            requiresImmediateRenegotiation: false,
            sessionDescription: { type: "offer", sdp: "v=0-empty" },
            tracks: [
              {
                location: "remote",
                trackName: "voice-ROOM01-p2",
                errorCode: "not_found_track_error",
                errorDescription: "Track not found yet",
              },
            ],
          });
        }
        return Response.json(
          { errorCode: "session_error", errorDescription: "Not ready" },
          { status: 425 },
        );
      }
      return Response.json({});
    };

    const controller = new RoomVoiceController(CONFIGURED_ENV, "CoopRaidRoom", {
      sfuOptions: { fetchImpl: mockFetch },
      matchmakerFetch: createFakeMatchmaker([]),
      fetchPolicies: async () => ({}),
      now: () => 30_000,
    });
    const ctx = createBaseContext();
    ctx.voice.sessions = {
      p1: {
        characterId: "p1",
        sfuSessionId: "s1",
        joinedAt: 25_000,
        lastVoiceActivityAt: 25_000,
        lastUsageReportedAt: 25_000,
        publishedMid: null,
        publishedTrackName: null,
        subscribedTracks: [],
        negotiated: true,
      },
      p2: {
        characterId: "p2",
        sfuSessionId: "s2",
        joinedAt: 25_000,
        lastVoiceActivityAt: 25_000,
        lastUsageReportedAt: 25_000,
        publishedMid: "0",
        publishedTrackName: "voice-ROOM01-p2",
        subscribedTracks: [],
        negotiated: true,
      },
    };

    const { callbacks, events } = createMockCallbacks();
    await controller.handleClientMessage(ctx, callbacks, dummyWs, "p1", {
      type: "VOICE_PULL_TRACKS",
      targetCharacterIds: ["p2"],
    });
    expect(events.socketMessages[0]?.msg).toMatchObject({
      type: "VOICE_ERROR",
      code: "pull_not_ready",
    });

    await controller.handleClientMessage(ctx, callbacks, dummyWs, "p1", {
      type: "VOICE_PULL_TRACKS",
      targetCharacterIds: ["p2"],
    });
    expect(events.socketMessages[1]?.msg).toMatchObject({
      type: "VOICE_ERROR",
      code: "pull_not_ready",
    });
  });
});
