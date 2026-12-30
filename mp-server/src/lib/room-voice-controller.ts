import type {
  Env,
  MultiplayerChatClaims,
  StoredVoiceSession,
  VoiceClientMessage,
  VoiceForcedMuteReason,
  VoiceParticipantView,
  VoicePolicySnapshot,
  VoiceRoomPersistedState,
  VoiceRoomType,
  VoiceServerMessage,
} from "../types";
import { postInternalApi } from "./s2s";
import {
  areCharactersMutuallyBlocked,
  evaluateVoiceSpeakPermission,
  filterSubscribableVoiceTargets,
  isVoiceAllowedInRoom,
} from "./voice-policy";
import {
  addSfuTracks,
  buildVoiceTrackName,
  closeSfuTracks,
  createKeyedSerialQueue,
  createSfuSession,
  generateIceServers,
  isVoiceConfigured,
  renegotiateSfuSession,
  resolveVoiceSfuConfig,
  type SfuRequestOptions,
  type VoiceSfuConfig,
} from "./voice-sfu";

export const MAX_VOICE_SDP_PAYLOAD_BYTES = 32_768;
export const MAX_VOICE_SDP_STRING_LENGTH = 24_000;
export const VOICE_USAGE_FLUSH_INTERVAL_MS = 60_000;
export const VOICE_LOBBY_AFK_MS = 10 * 60_000;
export const VOICE_CAP_STATUS_TTL_MS = 5 * 60_000;

const GENERAL_RATE_LIMIT_MAX = 25;
const GENERAL_RATE_LIMIT_WINDOW_MS = 10_000;
const JOIN_RATE_LIMIT_MAX = 6;
const JOIN_RATE_LIMIT_WINDOW_MS = 60_000;
const BLOCK_SYNC_RATE_LIMIT_MAX = 6;
const BLOCK_SYNC_RATE_LIMIT_WINDOW_MS = 30_000;
const MAX_PULL_TARGETS_PER_REQUEST = 8;

const VOICE_CLIENT_MESSAGE_TYPES = new Set<VoiceClientMessage["type"]>([
  "VOICE_JOIN",
  "VOICE_LEAVE",
  "VOICE_PUBLISH_OFFER",
  "VOICE_UNPUBLISH",
  "VOICE_PULL_TRACKS",
  "VOICE_RENEGOTIATE_ANSWER",
  "VOICE_BLOCK_SYNC",
]);

export function createEmptyVoiceRoomState(): VoiceRoomPersistedState {
  return {
    capReached: false,
    capCheckedAt: 0,
    sessions: {},
    policies: {},
  };
}

export function isVoiceClientMessage(msg: {
  type?: unknown;
}): msg is VoiceClientMessage {
  return (
    typeof msg.type === "string" &&
    VOICE_CLIENT_MESSAGE_TYPES.has(msg.type as VoiceClientMessage["type"])
  );
}

export interface VoiceRoomPlayerContext {
  characterId: string;
  dropped: boolean;
  isShadow?: boolean;
  chatMutedByHost?: boolean;
  chatClaims?: MultiplayerChatClaims;
}

export interface VoiceRoomContext {
  roomCode: string;
  roomType: VoiceRoomType;
  isPublicCoop: boolean;
  phase: string;
  lastActivityAt: number;
  players: Record<string, VoiceRoomPlayerContext>;
  voice: VoiceRoomPersistedState;
}

export interface VoiceRoomCallbacks {
  saveState: () => Promise<void>;
  scheduleNextAlarm: () => Promise<void>;
  sendToSocket: (ws: WebSocket, msg: VoiceServerMessage) => void;
  sendToCharacter: (characterId: string, msg: VoiceServerMessage) => void;
  broadcast: (msg: VoiceServerMessage) => void;
}

export interface RoomVoiceDependencies {
  sfuOptions?: SfuRequestOptions;
  fetchPolicies?: (
    characterIds: string[],
  ) => Promise<Record<string, VoicePolicySnapshot> | null>;
  matchmakerFetch?: (path: string, init?: RequestInit) => Promise<Response>;
  now?: () => number;
}

function toMatchmakerRoomType(roomType: VoiceRoomType): "coop" | "versus" {
  return roomType === "coop" ? "coop" : "versus";
}

function buildBlocksMap(
  policies: Record<string, VoicePolicySnapshot>,
): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const [charId, snapshot] of Object.entries(policies)) {
    const blocked = new Set<string>();
    for (const target of snapshot.blockedCharacterIds) {
      if (target) blocked.add(target);
    }
    map.set(charId, blocked);
  }
  return map;
}

function checkSlidingWindowLimit(
  store: Map<string, number[]>,
  key: string,
  maxCount: number,
  windowMs: number,
  nowMs: number,
): { allowed: true } | { allowed: false; retryAfterMs: number } {
  const recent = (store.get(key) ?? []).filter((ts) => nowMs - ts < windowMs);
  if (recent.length >= maxCount) {
    const oldest = recent[0] ?? nowMs;
    store.set(key, recent);
    return {
      allowed: false,
      retryAfterMs: Math.max(500, windowMs - (nowMs - oldest)),
    };
  }
  recent.push(nowMs);
  store.set(key, recent);
  return { allowed: true };
}

export class RoomVoiceController {
  private readonly env: Env;
  private readonly logTag: string;
  private readonly sfuOptions?: SfuRequestOptions;
  private readonly fetchPoliciesFn: (
    characterIds: string[],
  ) => Promise<Record<string, VoicePolicySnapshot> | null>;
  private readonly matchmakerFetchFn: (
    path: string,
    init?: RequestInit,
  ) => Promise<Response>;
  private readonly now: () => number;

  private readonly queue = createKeyedSerialQueue();
  private readonly generalRateMap = new Map<string, number[]>();
  private readonly joinRateMap = new Map<string, number[]>();
  private readonly blockSyncRateMap = new Map<string, number[]>();

  constructor(env: Env, logTag: string, deps?: RoomVoiceDependencies) {
    this.env = env;
    this.logTag = logTag;
    this.sfuOptions = deps?.sfuOptions;
    this.now = deps?.now ?? (() => Date.now());
    this.fetchPoliciesFn =
      deps?.fetchPolicies ??
      (async (characterIds) => {
        const res = await postInternalApi(
          this.env,
          "/api/internal/multiplayer/voice-policy",
          { characterIds },
          this.logTag,
        );
        if (!res) return null;
        try {
          const json = (await res.json()) as {
            ok?: boolean;
            policies?: Record<string, VoicePolicySnapshot>;
          };
          return json.policies ?? null;
        } catch {
          // Gagal parsing respons kebijakan voice; gunakan snapshot lokal sementara
          return null;
        }
      });
    this.matchmakerFetchFn =
      deps?.matchmakerFetch ??
      ((path, init) => {
        const mm = this.env.MATCHMAKER.get(
          this.env.MATCHMAKER.idFromName("global"),
        );
        return mm.fetch(`https://internal${path}`, init);
      });
  }

  isEnabled(roomType: VoiceRoomType): boolean {
    return isVoiceAllowedInRoom(roomType, isVoiceConfigured(this.env));
  }

  buildParticipantViews(ctx: VoiceRoomContext): VoiceParticipantView[] {
    if (!this.isEnabled(ctx.roomType)) return [];
    const nowMs = this.now();
    const views: VoiceParticipantView[] = [];

    for (const p of Object.values(ctx.players)) {
      if (p.dropped || p.isShadow) continue;
      const session = ctx.voice.sessions[p.characterId];
      const publishing = Boolean(
        session?.publishedMid && session?.publishedTrackName,
      );
      const mutedByHost = Boolean(p.chatMutedByHost);
      const perm = evaluateVoiceSpeakPermission({
        roomType: ctx.roomType,
        isPublicCoop: ctx.isPublicCoop,
        mutedByHost,
        chatClaims: p.chatClaims,
        freshSanction: ctx.voice.policies[p.characterId] ?? null,
        nowMs,
      });

      views.push({
        characterId: p.characterId,
        joined: Boolean(session),
        publishing,
        mutedByHost,
        canSpeak: perm.canSpeak,
        trackId: publishing ? (session?.publishedTrackName ?? null) : null,
      });
    }

    return views;
  }

  private buildStateUpdateMsg(ctx: VoiceRoomContext): VoiceServerMessage {
    return {
      type: "VOICE_STATE_UPDATE",
      voiceEnabled: this.isEnabled(ctx.roomType),
      voiceCapReached: Boolean(ctx.voice.capReached),
      participants: this.buildParticipantViews(ctx),
    };
  }

  async refreshCapStatusIfStale(
    ctx: VoiceRoomContext,
    _callbacks?: VoiceRoomCallbacks,
  ): Promise<void> {
    if (!this.isEnabled(ctx.roomType)) return;
    const nowMs = this.now();
    if (nowMs - ctx.voice.capCheckedAt < VOICE_CAP_STATUS_TTL_MS) return;

    ctx.voice.capCheckedAt = nowMs;
    try {
      const res = await this.matchmakerFetchFn("/voice-status", {
        method: "GET",
      });
      if (!res.ok) return;
      const json = (await res.json()) as { capReached?: boolean };
      if (typeof json.capReached === "boolean") {
        ctx.voice.capReached = json.capReached;
      }
    } catch {
      // Kegagalan cek status kuota sementara tidak boleh memutus koneksi pemain
    }
  }

  private async refreshPoliciesForRoom(ctx: VoiceRoomContext): Promise<void> {
    const activeIds = Object.values(ctx.players)
      .filter((p) => !p.dropped && !p.isShadow)
      .map((p) => p.characterId);
    if (activeIds.length === 0) return;

    const fetched = await this.fetchPoliciesFn(activeIds);
    if (!fetched) return;
    for (const [charId, snapshot] of Object.entries(fetched)) {
      ctx.voice.policies[charId] = snapshot;
    }
  }

  private async flushSessionUsage(
    ctx: VoiceRoomContext,
    session: StoredVoiceSession,
    nowMs: number,
  ): Promise<{ capReached: boolean }> {
    const durationSec = Math.max(
      0,
      (nowMs - session.lastUsageReportedAt) / 1000,
    );
    const activeListeners = session.subscribedTracks.length;
    session.lastUsageReportedAt = nowMs;

    if (durationSec <= 0 || activeListeners <= 0) {
      return { capReached: Boolean(ctx.voice.capReached) };
    }

    try {
      const res = await this.matchmakerFetchFn("/voice-usage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterId: session.characterId,
          roomType: toMatchmakerRoomType(ctx.roomType),
          roomCode: ctx.roomCode,
          durationSec,
          activeListeners,
        }),
      });
      if (!res.ok) {
        return { capReached: Boolean(ctx.voice.capReached) };
      }
      const json = (await res.json()) as { capReached?: boolean };
      return { capReached: Boolean(json.capReached) };
    } catch {
      // Kegagalan lapor penggunaan periodik tidak boleh mengganggu audio berjalan
      return { capReached: Boolean(ctx.voice.capReached) };
    }
  }

  private async closeTracksBestEffort(
    config: VoiceSfuConfig,
    sfuSessionId: string,
    mids: string[],
  ): Promise<void> {
    const uniqueMids = [...new Set(mids.filter((m) => m.trim().length > 0))];
    if (uniqueMids.length === 0) return;
    try {
      await closeSfuTracks(
        config,
        sfuSessionId,
        {
          tracks: uniqueMids.map((mid) => ({ mid })),
          force: true,
        },
        this.sfuOptions,
      );
    } catch {
      // Track mungkin sudah tertutup di sisi Cloudflare SFU saat cleanup dipanggil
    }
  }

  private async closeRemoteSubscriptionsToTarget(
    ctx: VoiceRoomContext,
    config: VoiceSfuConfig,
    targetCharacterId: string,
    nowMs: number,
  ): Promise<void> {
    for (const other of Object.values(ctx.voice.sessions)) {
      if (other.characterId === targetCharacterId) continue;
      const toClose = other.subscribedTracks.filter(
        (sub) => sub.targetCharacterId === targetCharacterId,
      );
      if (toClose.length === 0) continue;

      const otherSessionId = other.sfuSessionId;
      const mids = toClose.map((sub) => sub.mid);
      await this.queue.enqueue(otherSessionId, async () => {
        await this.flushSessionUsage(ctx, other, nowMs);
        await this.closeTracksBestEffort(config, otherSessionId, mids);
        other.subscribedTracks = other.subscribedTracks.filter(
          (sub) => sub.targetCharacterId !== targetCharacterId,
        );
      });
    }
  }

  private async stopPublishing(
    ctx: VoiceRoomContext,
    callbacks: VoiceRoomCallbacks,
    characterId: string,
  ): Promise<void> {
    const session = ctx.voice.sessions[characterId];
    if (!session?.publishedMid) return;

    const config = resolveVoiceSfuConfig(this.env);
    const nowMs = this.now();
    const publishedMid = session.publishedMid;
    const publisherSessionId = session.sfuSessionId;

    session.publishedMid = null;
    session.publishedTrackName = null;
    session.lastVoiceActivityAt = nowMs;

    if (config) {
      await this.closeRemoteSubscriptionsToTarget(
        ctx,
        config,
        characterId,
        nowMs,
      );
      if (session.negotiated !== false) {
        await this.queue.enqueue(publisherSessionId, async () => {
          await this.closeTracksBestEffort(config, publisherSessionId, [
            publishedMid,
          ]);
        });
      }
    } else {
      for (const other of Object.values(ctx.voice.sessions)) {
        if (other.characterId === characterId) continue;
        other.subscribedTracks = other.subscribedTracks.filter(
          (sub) => sub.targetCharacterId !== characterId,
        );
      }
    }

    await callbacks.saveState();
    callbacks.broadcast(this.buildStateUpdateMsg(ctx));
  }

  async handleClientMessage(
    ctx: VoiceRoomContext,
    callbacks: VoiceRoomCallbacks,
    ws: WebSocket,
    characterId: string,
    msg: VoiceClientMessage,
  ): Promise<void> {
    if (ctx.roomType === "versus_ranked") {
      callbacks.sendToSocket(ws, {
        type: "VOICE_ERROR",
        code: "ranked_disabled",
        message: "Live Voice tidak tersedia di mode Versus Ranked.",
      });
      return;
    }

    const config = resolveVoiceSfuConfig(this.env);
    if (!config) {
      callbacks.sendToSocket(ws, {
        type: "VOICE_ERROR",
        code: "voice_unavailable",
        message: "Fitur Live Voice belum diaktifkan di server ini.",
      });
      return;
    }

    const player = ctx.players[characterId];
    if (!player || player.dropped || player.isShadow) return;

    const nowMs = this.now();
    const generalCheck = checkSlidingWindowLimit(
      this.generalRateMap,
      characterId,
      GENERAL_RATE_LIMIT_MAX,
      GENERAL_RATE_LIMIT_WINDOW_MS,
      nowMs,
    );
    if (!generalCheck.allowed) {
      callbacks.sendToSocket(ws, {
        type: "VOICE_ERROR",
        code: "rate_limited",
        retryAfterMs: generalCheck.retryAfterMs,
        message: `Terlalu banyak permintaan voice. Tunggu ${Math.ceil(generalCheck.retryAfterMs / 1000)} detik.`,
      });
      return;
    }

    if (msg.type === "VOICE_JOIN") {
      const joinCheck = checkSlidingWindowLimit(
        this.joinRateMap,
        characterId,
        JOIN_RATE_LIMIT_MAX,
        JOIN_RATE_LIMIT_WINDOW_MS,
        nowMs,
      );
      if (!joinCheck.allowed) {
        callbacks.sendToSocket(ws, {
          type: "VOICE_ERROR",
          code: "rate_limited",
          retryAfterMs: joinCheck.retryAfterMs,
          message: `Terlalu sering keluar-masuk voice. Coba lagi dalam ${Math.ceil(joinCheck.retryAfterMs / 1000)} detik.`,
        });
        return;
      }
      await this.handleJoin(ctx, callbacks, config, ws, player, nowMs);
      return;
    }

    if (msg.type === "VOICE_LEAVE") {
      await this.teardownParticipant(ctx, callbacks, characterId);
      return;
    }

    if (msg.type === "VOICE_PUBLISH_OFFER") {
      await this.handlePublishOffer(
        ctx,
        callbacks,
        config,
        ws,
        player,
        msg.sdp,
        msg.mid,
        nowMs,
      );
      return;
    }

    if (msg.type === "VOICE_UNPUBLISH") {
      await this.stopPublishing(ctx, callbacks, characterId);
      return;
    }

    if (msg.type === "VOICE_PULL_TRACKS") {
      await this.handlePullTracks(
        ctx,
        callbacks,
        config,
        ws,
        characterId,
        msg.targetCharacterIds,
        nowMs,
      );
      return;
    }

    if (msg.type === "VOICE_RENEGOTIATE_ANSWER") {
      await this.handleRenegotiateAnswer(
        ctx,
        callbacks,
        config,
        ws,
        characterId,
        msg.sdp,
        nowMs,
      );
      return;
    }

    if (msg.type === "VOICE_BLOCK_SYNC") {
      const syncCheck = checkSlidingWindowLimit(
        this.blockSyncRateMap,
        characterId,
        BLOCK_SYNC_RATE_LIMIT_MAX,
        BLOCK_SYNC_RATE_LIMIT_WINDOW_MS,
        nowMs,
      );
      if (!syncCheck.allowed) {
        callbacks.sendToSocket(ws, {
          type: "VOICE_ERROR",
          code: "rate_limited",
          retryAfterMs: syncCheck.retryAfterMs,
          message: `Sinkronisasi blokir dibatasi sementara. Coba lagi dalam ${Math.ceil(syncCheck.retryAfterMs / 1000)} detik.`,
        });
        return;
      }
      await this.handleBlockSync(ctx, callbacks, config, nowMs);
    }
  }

  private async handleJoin(
    ctx: VoiceRoomContext,
    callbacks: VoiceRoomCallbacks,
    config: VoiceSfuConfig,
    ws: WebSocket,
    player: VoiceRoomPlayerContext,
    nowMs: number,
  ): Promise<void> {
    const mmRoomType = toMatchmakerRoomType(ctx.roomType);

    let claimJson: {
      allowed?: boolean;
      reason?: string;
      capReached?: boolean;
    };
    try {
      const claimRes = await this.matchmakerFetchFn("/voice-claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterId: player.characterId,
          roomType: mmRoomType,
          roomCode: ctx.roomCode,
        }),
      });
      claimJson = (await claimRes.json()) as {
        allowed?: boolean;
        reason?: string;
        capReached?: boolean;
      };
    } catch {
      callbacks.sendToSocket(ws, {
        type: "VOICE_ERROR",
        code: "sfu_unavailable",
        message: "Layanan Live Voice sedang tidak dapat dihubungi.",
      });
      return;
    }

    if (!claimJson.allowed) {
      if (claimJson.reason === "monthly_cap_reached") {
        ctx.voice.capReached = true;
        ctx.voice.capCheckedAt = nowMs;
        await callbacks.saveState();
        callbacks.broadcast(this.buildStateUpdateMsg(ctx));
        callbacks.sendToSocket(ws, {
          type: "VOICE_ERROR",
          code: "monthly_cap_reached",
          message:
            "Kuota Live Voice bulan ini sedang penuh. Gunakan Chat Room sementara sampai bulan depan.",
        });
        return;
      }
      if (claimJson.reason === "session_already_active") {
        callbacks.sendToSocket(ws, {
          type: "VOICE_ERROR",
          code: "session_already_active",
          message:
            "Kamu sudah terhubung ke Live Voice di room lain. Keluar dari sesi sebelumnya terlebih dahulu.",
        });
        return;
      }
      callbacks.sendToSocket(ws, {
        type: "VOICE_ERROR",
        code: "join_rejected",
        message: "Tidak dapat bergabung ke Live Voice saat ini.",
      });
      return;
    }

    await this.refreshPoliciesForRoom(ctx);

    const existing = ctx.voice.sessions[player.characterId];
    if (existing) {
      delete ctx.voice.sessions[player.characterId];
      await this.closeSessionTracksAndUsage(ctx, config, existing, nowMs);
    }

    const [iceResult, sessionResult] = await Promise.all([
      generateIceServers(
        config,
        { ttl: 3600, customIdentifier: player.characterId },
        this.sfuOptions,
      ),
      createSfuSession(config, this.sfuOptions),
    ]);

    if (!iceResult.ok || !sessionResult.ok) {
      await this.releaseClaimBestEffort(ctx, player.characterId, 0, 0);
      callbacks.sendToSocket(ws, {
        type: "VOICE_ERROR",
        code: "sfu_unavailable",
        message:
          "Layanan Live Voice sedang mengalami gangguan. Coba lagi sebentar lagi.",
      });
      return;
    }

    const sfuSessionId = sessionResult.data.sessionId;
    try {
      await this.matchmakerFetchFn("/voice-claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterId: player.characterId,
          roomType: mmRoomType,
          roomCode: ctx.roomCode,
          sfuSessionId,
        }),
      });
    } catch {
      // Kegagalan pembaruan sfuSessionId tidak menggagalkan sesi voice aktif di room
    }

    ctx.voice.sessions[player.characterId] = {
      characterId: player.characterId,
      sfuSessionId,
      joinedAt: nowMs,
      lastVoiceActivityAt: nowMs,
      lastUsageReportedAt: nowMs,
      publishedMid: null,
      publishedTrackName: null,
      subscribedTracks: [],
      negotiated: false,
      publishSeq: 0,
    };
    ctx.voice.capReached = Boolean(claimJson.capReached);
    ctx.voice.capCheckedAt = nowMs;

    await callbacks.saveState();
    await callbacks.scheduleNextAlarm();

    const perm = evaluateVoiceSpeakPermission({
      roomType: ctx.roomType,
      isPublicCoop: ctx.isPublicCoop,
      mutedByHost: Boolean(player.chatMutedByHost),
      chatClaims: player.chatClaims,
      freshSanction: ctx.voice.policies[player.characterId] ?? null,
      nowMs,
    });

    callbacks.sendToSocket(ws, {
      type: "VOICE_JOINED",
      iceServers: iceResult.data.iceServers,
      canSpeak: perm.canSpeak,
      speakBlockedReason: perm.reason,
      speakBlockedMessage: perm.message,
      participants: this.buildParticipantViews(ctx),
    });
    callbacks.broadcast(this.buildStateUpdateMsg(ctx));
  }

  private async refreshUnnegotiatedSession(
    ctx: VoiceRoomContext,
    config: VoiceSfuConfig,
    session: StoredVoiceSession,
  ): Promise<string | null> {
    const fresh = await createSfuSession(config, this.sfuOptions);
    if (!fresh.ok) {
      return null;
    }

    const freshId = fresh.data.sessionId;
    session.sfuSessionId = freshId;
    session.negotiated = false;
    session.publishedMid = null;
    session.publishedTrackName = null;
    session.subscribedTracks = [];

    try {
      await this.matchmakerFetchFn("/voice-claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterId: session.characterId,
          roomType: toMatchmakerRoomType(ctx.roomType),
          roomCode: ctx.roomCode,
          sfuSessionId: freshId,
        }),
      });
    } catch {
      // Kegagalan sinkronisasi sfuSessionId baru ke Matchmaker tidak membatalkan pemulihan
    }

    return freshId;
  }

  private async handlePublishOffer(
    ctx: VoiceRoomContext,
    callbacks: VoiceRoomCallbacks,
    config: VoiceSfuConfig,
    ws: WebSocket,
    player: VoiceRoomPlayerContext,
    sdp: string,
    mid: string,
    nowMs: number,
  ): Promise<void> {
    if (
      typeof sdp !== "string" ||
      sdp.trim().length === 0 ||
      sdp.length > MAX_VOICE_SDP_STRING_LENGTH ||
      typeof mid !== "string" ||
      mid.trim().length === 0 ||
      mid.length > 64
    ) {
      callbacks.sendToSocket(ws, {
        type: "VOICE_ERROR",
        code: "invalid_sdp",
        message: "Data negosiasi mikrofon tidak valid.",
      });
      return;
    }

    const session = ctx.voice.sessions[player.characterId];
    if (!session) {
      callbacks.sendToSocket(ws, {
        type: "VOICE_ERROR",
        code: "not_joined",
        message: "Gabung ke Live Voice terlebih dahulu sebelum menyalakan mic.",
      });
      return;
    }

    const perm = evaluateVoiceSpeakPermission({
      roomType: ctx.roomType,
      isPublicCoop: ctx.isPublicCoop,
      mutedByHost: Boolean(player.chatMutedByHost),
      chatClaims: player.chatClaims,
      freshSanction: ctx.voice.policies[player.characterId] ?? null,
      nowMs,
    });
    if (!perm.canSpeak) {
      callbacks.sendToSocket(ws, {
        type: "VOICE_ERROR",
        code: perm.reason,
        message: perm.message,
      });
      return;
    }

    const sessionId = session.sfuSessionId;
    await this.queue.enqueue(sessionId, async () => {
      const currentSession = ctx.voice.sessions[player.characterId];
      if (!currentSession || currentSession.sfuSessionId !== sessionId) return;

      const recheckPerm = evaluateVoiceSpeakPermission({
        roomType: ctx.roomType,
        isPublicCoop: ctx.isPublicCoop,
        mutedByHost: Boolean(ctx.players[player.characterId]?.chatMutedByHost),
        chatClaims: ctx.players[player.characterId]?.chatClaims,
        freshSanction: ctx.voice.policies[player.characterId] ?? null,
        nowMs: this.now(),
      });
      if (!recheckPerm.canSpeak) {
        callbacks.sendToSocket(ws, {
          type: "VOICE_ERROR",
          code: recheckPerm.reason,
          message: recheckPerm.message,
        });
        return;
      }

      if (currentSession.publishedMid && currentSession.publishedMid !== mid) {
        await this.closeTracksBestEffort(config, sessionId, [
          currentSession.publishedMid,
        ]);
      }

      const nextSeq = (currentSession.publishSeq ?? 0) + 1;
      const trackName = buildVoiceTrackName(
        ctx.roomCode,
        player.characterId,
        nextSeq,
      );
      let activeSessionId = currentSession.sfuSessionId;
      let res = await addSfuTracks(
        config,
        activeSessionId,
        {
          sessionDescription: { type: "offer", sdp },
          tracks: [{ location: "local", mid, trackName }],
        },
        this.sfuOptions,
      );

      if (
        !res.ok &&
        (res.status === 404 || res.status === 410) &&
        !currentSession.negotiated
      ) {
        const freshId = await this.refreshUnnegotiatedSession(
          ctx,
          config,
          currentSession,
        );
        if (freshId) {
          activeSessionId = freshId;
          res = await addSfuTracks(
            config,
            activeSessionId,
            {
              sessionDescription: { type: "offer", sdp },
              tracks: [{ location: "local", mid, trackName }],
            },
            this.sfuOptions,
          );
        }
      }

      if (!res.ok || !res.data.sessionDescription?.sdp) {
        console.error("[voice] publish_failed", {
          roomCode: ctx.roomCode,
          status: res.ok ? 200 : res.status,
          code: res.ok ? "missing_sdp" : res.code,
          upstreamErrorCode: res.ok ? undefined : res.upstreamErrorCode,
          upstreamErrorDescription: res.ok
            ? undefined
            : res.upstreamErrorDescription,
        });
        if (!res.ok && res.status === 425) {
          callbacks.sendToSocket(ws, {
            type: "VOICE_ERROR",
            code: "session_not_ready",
            message:
              "Koneksi voice masih menyambung. Tunggu sebentar lalu coba lagi.",
          });
          return;
        }
        if (!res.ok && (res.status === 404 || res.status === 410)) {
          callbacks.sendToSocket(ws, {
            type: "VOICE_ERROR",
            code: "session_expired",
            message: "Sesi voice kedaluwarsa. Menyambung ulang otomatis...",
          });
          return;
        }
        callbacks.sendToSocket(ws, {
          type: "VOICE_ERROR",
          code: "publish_failed",
          message: "Gagal mengaktifkan aliran mikrofon di server voice.",
        });
        return;
      }

      const returnedTrack = res.data.tracks[0];
      if (returnedTrack?.errorCode) {
        console.error("[voice] publish_track_rejected", {
          roomCode: ctx.roomCode,
          errorCode: returnedTrack.errorCode,
          errorDescription: returnedTrack.errorDescription,
        });
        callbacks.sendToSocket(ws, {
          type: "VOICE_ERROR",
          code: "publish_failed",
          message: "Server voice menolak aliran mikrofon.",
        });
        return;
      }

      currentSession.negotiated = true;
      currentSession.publishSeq = nextSeq;
      currentSession.publishedMid = returnedTrack?.mid ?? mid;
      currentSession.publishedTrackName = trackName;
      currentSession.lastVoiceActivityAt = this.now();

      await callbacks.saveState();
      callbacks.sendToSocket(ws, {
        type: "VOICE_SDP_ANSWER",
        sdp: res.data.sessionDescription.sdp,
        requiresImmediateRenegotiation: res.data.requiresImmediateRenegotiation,
        mid: currentSession.publishedMid,
        trackId: trackName,
      });
      callbacks.broadcast(this.buildStateUpdateMsg(ctx));
    });
  }

  private async handlePullTracks(
    ctx: VoiceRoomContext,
    callbacks: VoiceRoomCallbacks,
    config: VoiceSfuConfig,
    ws: WebSocket,
    subscriberId: string,
    targetCharacterIds: unknown,
    nowMs: number,
  ): Promise<void> {
    if (!Array.isArray(targetCharacterIds)) return;
    const subscriberSession = ctx.voice.sessions[subscriberId];
    if (!subscriberSession) return;

    const requestedIds = targetCharacterIds
      .filter(
        (id): id is string => typeof id === "string" && id.trim().length > 0,
      )
      .slice(0, MAX_PULL_TARGETS_PER_REQUEST);
    if (requestedIds.length === 0) return;

    const blocksMap = buildBlocksMap(ctx.voice.policies);
    const allowedTargets = filterSubscribableVoiceTargets(
      subscriberId,
      requestedIds,
      blocksMap,
    );

    const eligible: Array<{
      characterId: string;
      sfuSessionId: string;
      trackName: string;
    }> = [];
    for (const targetId of allowedTargets) {
      const targetSession = ctx.voice.sessions[targetId];
      if (!targetSession?.publishedTrackName || !targetSession.sfuSessionId) {
        continue;
      }
      const alreadySubscribed = subscriberSession.subscribedTracks.some(
        (sub) =>
          sub.targetCharacterId === targetId &&
          sub.trackName === targetSession.publishedTrackName,
      );
      if (alreadySubscribed) continue;
      eligible.push({
        characterId: targetId,
        sfuSessionId: targetSession.sfuSessionId,
        trackName: targetSession.publishedTrackName,
      });
    }

    if (eligible.length === 0) return;

    const sessionId = subscriberSession.sfuSessionId;
    await this.queue.enqueue(sessionId, async () => {
      const currentSub = ctx.voice.sessions[subscriberId];
      if (!currentSub || currentSub.sfuSessionId !== sessionId) return;

      await this.flushSessionUsage(ctx, currentSub, nowMs);

      let activeSubSessionId = sessionId;
      let res = await addSfuTracks(
        config,
        activeSubSessionId,
        {
          tracks: eligible.map((t) => ({
            location: "remote",
            sessionId: t.sfuSessionId,
            trackName: t.trackName,
          })),
        },
        this.sfuOptions,
      );

      if (
        !res.ok &&
        (res.status === 404 || res.status === 410) &&
        !currentSub.negotiated
      ) {
        const freshId = await this.refreshUnnegotiatedSession(
          ctx,
          config,
          currentSub,
        );
        if (freshId) {
          activeSubSessionId = freshId;
          res = await addSfuTracks(
            config,
            activeSubSessionId,
            {
              tracks: eligible.map((t) => ({
                location: "remote",
                sessionId: t.sfuSessionId,
                trackName: t.trackName,
              })),
            },
            this.sfuOptions,
          );
        }
      }

      if (!res.ok || !res.data.sessionDescription?.sdp) {
        const trackNotReady =
          res.ok &&
          res.data.tracks.some((t) => t.errorCode === "not_found_track_error");
        console.error("[voice] pull_failed", {
          roomCode: ctx.roomCode,
          status: res.ok ? 200 : res.status,
          code: res.ok
            ? trackNotReady
              ? "not_found_track_error"
              : "missing_sdp"
            : res.code,
          upstreamErrorCode: res.ok ? undefined : res.upstreamErrorCode,
          upstreamErrorDescription: res.ok
            ? undefined
            : res.upstreamErrorDescription,
        });
        if ((!res.ok && res.status === 425) || trackNotReady) {
          callbacks.sendToSocket(ws, {
            type: "VOICE_ERROR",
            code: "pull_not_ready",
            message: "Menunggu aliran suara peserta siap...",
          });
          return;
        }
        if (!res.ok && (res.status === 404 || res.status === 410)) {
          callbacks.sendToSocket(ws, {
            type: "VOICE_ERROR",
            code: "session_expired",
            message: "Sesi voice kedaluwarsa. Menyambung ulang otomatis...",
          });
          return;
        }
        callbacks.sendToSocket(ws, {
          type: "VOICE_ERROR",
          code: "pull_failed",
          message: "Gagal memuat suara peserta lain.",
        });
        return;
      }

      const pulledTracks: Array<{
        characterId: string;
        mid: string;
        trackId: string;
      }> = [];
      let hasRetryableTrackError = false;
      for (let i = 0; i < res.data.tracks.length; i += 1) {
        const trackItem = res.data.tracks[i];
        if (!trackItem) continue;
        if (trackItem.errorCode) {
          if (trackItem.errorCode === "not_found_track_error") {
            hasRetryableTrackError = true;
          }
          continue;
        }
        if (!trackItem.mid) continue;
        const matched =
          (trackItem.trackName
            ? eligible.find((e) => e.trackName === trackItem.trackName)
            : undefined) ?? eligible[i];
        if (!matched) continue;

        currentSub.subscribedTracks.push({
          targetCharacterId: matched.characterId,
          mid: trackItem.mid,
          trackName: matched.trackName,
        });
        pulledTracks.push({
          characterId: matched.characterId,
          mid: trackItem.mid,
          trackId: matched.trackName,
        });
      }

      if (pulledTracks.length === 0) {
        console.error("[voice] pull_tracks_empty", {
          roomCode: ctx.roomCode,
          requestedCount: eligible.length,
          hasRetryableTrackError,
        });
        callbacks.sendToSocket(ws, {
          type: "VOICE_ERROR",
          code: hasRetryableTrackError ? "pull_not_ready" : "pull_failed",
          message: hasRetryableTrackError
            ? "Menunggu aliran suara peserta siap..."
            : "Gagal memuat suara peserta lain.",
        });
        return;
      }

      currentSub.lastVoiceActivityAt = this.now();
      await callbacks.saveState();
      callbacks.sendToSocket(ws, {
        type: "VOICE_SDP_OFFER",
        sdp: res.data.sessionDescription.sdp,
        requiresImmediateRenegotiation: res.data.requiresImmediateRenegotiation,
        pulledTracks,
      });
    });
  }

  private async handleRenegotiateAnswer(
    ctx: VoiceRoomContext,
    callbacks: VoiceRoomCallbacks,
    config: VoiceSfuConfig,
    ws: WebSocket,
    characterId: string,
    sdp: string,
    nowMs: number,
  ): Promise<void> {
    if (
      typeof sdp !== "string" ||
      sdp.trim().length === 0 ||
      sdp.length > MAX_VOICE_SDP_STRING_LENGTH
    ) {
      callbacks.sendToSocket(ws, {
        type: "VOICE_ERROR",
        code: "invalid_sdp",
        message: "Data jawaban negosiasi suara tidak valid.",
      });
      return;
    }

    const session = ctx.voice.sessions[characterId];
    if (!session) return;
    const sessionId = session.sfuSessionId;

    await this.queue.enqueue(sessionId, async () => {
      const current = ctx.voice.sessions[characterId];
      if (!current || current.sfuSessionId !== sessionId) return;

      const res = await renegotiateSfuSession(
        config,
        sessionId,
        { type: "answer", sdp },
        this.sfuOptions,
      );
      if (!res.ok) {
        if (res.status === 404 || res.status === 410) {
          callbacks.sendToSocket(ws, {
            type: "VOICE_ERROR",
            code: "session_expired",
            message: "Sesi voice kedaluwarsa. Menyambung ulang otomatis...",
          });
          return;
        }
        callbacks.sendToSocket(ws, {
          type: "VOICE_ERROR",
          code: "renegotiate_failed",
          message: "Gagal menyelesaikan negosiasi koneksi suara.",
        });
        return;
      }

      current.negotiated = true;
      current.lastVoiceActivityAt = nowMs;
      await callbacks.saveState();
    });
  }

  private async handleBlockSync(
    ctx: VoiceRoomContext,
    callbacks: VoiceRoomCallbacks,
    config: VoiceSfuConfig,
    nowMs: number,
  ): Promise<void> {
    await this.refreshPoliciesForRoom(ctx);
    await this.enforcePermissionsForAll(ctx, callbacks);

    const blocksMap = buildBlocksMap(ctx.voice.policies);
    for (const session of Object.values(ctx.voice.sessions)) {
      const blockedSubs = session.subscribedTracks.filter((sub) =>
        areCharactersMutuallyBlocked(
          session.characterId,
          sub.targetCharacterId,
          blocksMap,
        ),
      );
      if (blockedSubs.length === 0) continue;

      const sessionId = session.sfuSessionId;
      const blockedMids = blockedSubs.map((sub) => sub.mid);
      const blockedTargets = new Set(
        blockedSubs.map((sub) => sub.targetCharacterId),
      );

      await this.queue.enqueue(sessionId, async () => {
        await this.flushSessionUsage(ctx, session, nowMs);
        await this.closeTracksBestEffort(config, sessionId, blockedMids);
        session.subscribedTracks = session.subscribedTracks.filter(
          (sub) => !blockedTargets.has(sub.targetCharacterId),
        );
      });
    }

    await callbacks.saveState();
    callbacks.broadcast(this.buildStateUpdateMsg(ctx));
  }

  async enforcePermissionsForAll(
    ctx: VoiceRoomContext,
    callbacks: VoiceRoomCallbacks,
  ): Promise<void> {
    if (!this.isEnabled(ctx.roomType)) return;
    const nowMs = this.now();

    for (const [charId, session] of Object.entries(ctx.voice.sessions)) {
      if (!session.publishedMid) continue;
      const player = ctx.players[charId];
      if (!player || player.dropped || player.isShadow) continue;

      const perm = evaluateVoiceSpeakPermission({
        roomType: ctx.roomType,
        isPublicCoop: ctx.isPublicCoop,
        mutedByHost: Boolean(player.chatMutedByHost),
        chatClaims: player.chatClaims,
        freshSanction: ctx.voice.policies[charId] ?? null,
        nowMs,
      });
      if (!perm.canSpeak) {
        await this.stopPublishing(ctx, callbacks, charId);
        callbacks.sendToCharacter(charId, {
          type: "VOICE_FORCED_MUTE",
          reason: perm.reason as VoiceForcedMuteReason,
          message: perm.message,
        });
      }
    }
  }

  async handleHostMuteChange(
    ctx: VoiceRoomContext,
    callbacks: VoiceRoomCallbacks,
    targetCharacterId: string,
    muted: boolean,
  ): Promise<void> {
    if (!this.isEnabled(ctx.roomType)) return;
    const session = ctx.voice.sessions[targetCharacterId];

    if (muted && session) {
      if (session.publishedMid) {
        await this.stopPublishing(ctx, callbacks, targetCharacterId);
      }
      callbacks.sendToCharacter(targetCharacterId, {
        type: "VOICE_FORCED_MUTE",
        reason: "host_muted",
        message: "Mikrofonmu dibisukan oleh Host room.",
      });
    }

    callbacks.broadcast(this.buildStateUpdateMsg(ctx));
  }

  private async closeSessionTracksAndUsage(
    ctx: VoiceRoomContext,
    config: VoiceSfuConfig,
    session: StoredVoiceSession,
    nowMs: number,
  ): Promise<void> {
    const midsToClose: string[] = session.subscribedTracks.map(
      (sub) => sub.mid,
    );
    if (session.publishedMid) {
      midsToClose.push(session.publishedMid);
    }

    const sessionId = session.sfuSessionId;
    await this.queue.enqueue(sessionId, async () => {
      await this.closeTracksBestEffort(config, sessionId, midsToClose);
    });
    this.queue.delete(sessionId);

    await this.closeRemoteSubscriptionsToTarget(
      ctx,
      config,
      session.characterId,
      nowMs,
    );
  }

  private async releaseClaimBestEffort(
    ctx: VoiceRoomContext,
    characterId: string,
    durationSec: number,
    activeListeners: number,
  ): Promise<void> {
    try {
      await this.matchmakerFetchFn("/voice-release", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterId,
          roomType: toMatchmakerRoomType(ctx.roomType),
          roomCode: ctx.roomCode,
          durationSec,
          activeListeners,
        }),
      });
    } catch {
      // Kegagalan pelepas sesi voice Matchmaker tidak boleh menggagalkan cleanup room
    }
  }

  async teardownParticipant(
    ctx: VoiceRoomContext,
    callbacks: VoiceRoomCallbacks,
    characterId: string,
    opts?: {
      notifyReason?: VoiceForcedMuteReason;
      notifyMessage?: string;
    },
  ): Promise<void> {
    const session = ctx.voice.sessions[characterId];
    if (!session) return;

    const nowMs = this.now();
    const durationSec = Math.max(
      0,
      (nowMs - session.lastUsageReportedAt) / 1000,
    );
    const activeListeners = session.subscribedTracks.length;
    delete ctx.voice.sessions[characterId];

    const config = resolveVoiceSfuConfig(this.env);
    if (config) {
      await this.closeSessionTracksAndUsage(ctx, config, session, nowMs);
    } else {
      for (const other of Object.values(ctx.voice.sessions)) {
        other.subscribedTracks = other.subscribedTracks.filter(
          (sub) => sub.targetCharacterId !== characterId,
        );
      }
    }

    await this.releaseClaimBestEffort(
      ctx,
      characterId,
      durationSec,
      activeListeners,
    );

    if (opts?.notifyReason && opts?.notifyMessage) {
      callbacks.sendToCharacter(characterId, {
        type: "VOICE_FORCED_MUTE",
        reason: opts.notifyReason,
        message: opts.notifyMessage,
      });
    }

    await callbacks.saveState();
    callbacks.broadcast(this.buildStateUpdateMsg(ctx));
  }

  async teardownAll(
    ctx: VoiceRoomContext,
    callbacks: VoiceRoomCallbacks,
    opts?: {
      notifyReason?: VoiceForcedMuteReason;
      notifyMessage?: string;
    },
  ): Promise<void> {
    const ids = Object.keys(ctx.voice.sessions);
    for (const characterId of ids) {
      await this.teardownParticipant(ctx, callbacks, characterId, opts);
    }
  }

  async handleAlarmTick(
    ctx: VoiceRoomContext,
    callbacks: VoiceRoomCallbacks,
  ): Promise<void> {
    if (!this.isEnabled(ctx.roomType)) return;
    const sessionIds = Object.keys(ctx.voice.sessions);
    if (sessionIds.length === 0) return;

    const nowMs = this.now();
    const isIdlePhase = ctx.phase === "LOBBY" || ctx.phase === "MATCH_ENDED";
    if (isIdlePhase && nowMs - ctx.lastActivityAt >= VOICE_LOBBY_AFK_MS) {
      for (const characterId of sessionIds) {
        const session = ctx.voice.sessions[characterId];
        if (!session) continue;
        if (nowMs - session.lastVoiceActivityAt >= VOICE_LOBBY_AFK_MS) {
          await this.teardownParticipant(ctx, callbacks, characterId, {
            notifyReason: "afk_timeout",
            notifyMessage:
              "Sesi Live Voice diputus otomatis karena tidak ada aktivitas di lobby selama 10 menit.",
          });
        }
      }
    }

    let updated = false;
    for (const characterId of Object.keys(ctx.voice.sessions)) {
      const session = ctx.voice.sessions[characterId];
      if (!session) continue;
      if (nowMs - session.lastUsageReportedAt < VOICE_USAGE_FLUSH_INTERVAL_MS) {
        continue;
      }
      const { capReached } = await this.flushSessionUsage(ctx, session, nowMs);
      updated = true;

      if (capReached) {
        ctx.voice.capReached = true;
        ctx.voice.capCheckedAt = nowMs;
        await this.teardownAll(ctx, callbacks, {
          notifyReason: "monthly_cap_reached",
          notifyMessage:
            "Kuota Live Voice bulan ini telah mencapai batas aman Rp 0. Gunakan Chat Room sementara.",
        });
        return;
      }
    }

    if (updated) {
      await callbacks.saveState();
    }
  }

  getNextAlarmDeadline(ctx: VoiceRoomContext): number | null {
    if (!this.isEnabled(ctx.roomType)) return null;
    const sessions = Object.values(ctx.voice.sessions);
    if (sessions.length === 0) return null;

    const nowMs = this.now();
    const deadlines: number[] = [nowMs + VOICE_USAGE_FLUSH_INTERVAL_MS];

    if (ctx.phase === "LOBBY" || ctx.phase === "MATCH_ENDED") {
      for (const session of sessions) {
        deadlines.push(session.lastVoiceActivityAt + VOICE_LOBBY_AFK_MS);
      }
    }

    return Math.min(...deadlines);
  }
}
