import { generateRoomCode } from "../lib/room-code";
import { postInternalApi } from "../lib/s2s";
import { verifyTicketJwt } from "../lib/security";
import {
  claimVoiceSession,
  getVoiceMonthKey,
  isMonthlyVoiceCapReached,
  parseActiveVoiceSessions,
  pruneStaleVoiceSessions,
  recordVoiceUsage,
  releaseVoiceSession,
  resolveMonthlyCapBytes,
  type VoiceQuotaState,
} from "../lib/voice-policy";
import type {
  Env,
  GhostOpponentProfile,
  JlptLevel,
  PublicRoomSummary,
  QueueServerMessage,
  VerifiedTicketPayload,
} from "../types";

const MAX_ROOMS_PER_MINUTE = 3;
const RATE_WINDOW_MS = 60_000;
const STALE_ROOM_MS = 10 * 60_000;
const PAIR_WINDOW_MS = 60 * 60_000;
const MAX_PAIR_MATCHES_PER_HOUR = 2;
const SHADOW_TRIGGER_MS = 15_000;
const MMR_WIDEN_AFTER_MS = 7_000;
const MMR_INITIAL_RANGE = 300;
const VALID_JLPT = new Set<JlptLevel>(["N5", "N4", "N3", "N2", "N1"]);

type ActiveSessionEntry =
  string | { roomType: "coop" | "versus"; roomCode: string };

interface QueuedPlayerRecord {
  characterId: string;
  jlptLevel: JlptLevel;
  mmr: number;
  ticket: VerifiedTicketPayload;
  joinedAt: number;
}

interface QueueSocketMeta {
  characterId: string;
  jlptLevel: JlptLevel;
}

interface MatchmakerState {
  publicRooms: Record<string, PublicRoomSummary>;
  createTimestampsByChar: Record<string, number[]>;
  activeRoomByChar: Record<string, ActiveSessionEntry>;
  pairHistory: Record<string, number[]>;
  rankedQueue: Record<string, QueuedPlayerRecord>;
}

type VoiceMonthlyUsageRow = {
  month_key: string;
  estimated_bytes: number;
  active_sessions_json: string;
};

function normalizeSession(entry: ActiveSessionEntry | undefined): {
  roomType: "coop" | "versus";
  roomCode: string;
} | null {
  if (!entry) return null;
  if (typeof entry === "string") {
    return { roomType: "coop", roomCode: entry };
  }
  return entry;
}

function makePairKey(charA: string, charB: string): string {
  return charA < charB ? `${charA}:${charB}` : `${charB}:${charA}`;
}

export class Matchmaker implements DurableObject {
  private readonly ctx: DurableObjectState;
  private readonly env: Env;
  private state: MatchmakerState | null = null;
  private voiceSchemaReady = false;

  constructor(ctx: DurableObjectState, env: Env) {
    this.ctx = ctx;
    this.env = env;
  }

  private ensureVoiceSchema(): void {
    if (this.voiceSchemaReady) return;
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS voice_monthly_usage (
        month_key TEXT PRIMARY KEY,
        estimated_bytes INTEGER NOT NULL DEFAULT 0,
        active_sessions_json TEXT NOT NULL DEFAULT '{}'
      )
    `);
    this.voiceSchemaReady = true;
  }

  private loadVoiceQuotaState(nowMs: number): VoiceQuotaState {
    this.ensureVoiceSchema();
    const monthKey = getVoiceMonthKey(nowMs);
    const currentRows = this.ctx.storage.sql
      .exec<VoiceMonthlyUsageRow>(
        "SELECT month_key, estimated_bytes, active_sessions_json FROM voice_monthly_usage WHERE month_key = ? LIMIT 1",
        monthKey,
      )
      .toArray();
    const current = currentRows[0];
    if (current) {
      return {
        monthKey,
        estimatedBytes: Math.max(0, Math.floor(current.estimated_bytes)),
        activeSessions: pruneStaleVoiceSessions(
          parseActiveVoiceSessions(current.active_sessions_json),
          nowMs,
        ),
      };
    }

    const latestRows = this.ctx.storage.sql
      .exec<VoiceMonthlyUsageRow>(
        "SELECT month_key, estimated_bytes, active_sessions_json FROM voice_monthly_usage ORDER BY month_key DESC LIMIT 1",
      )
      .toArray();
    const previousSessions = latestRows[0]
      ? parseActiveVoiceSessions(latestRows[0].active_sessions_json)
      : {};

    return {
      monthKey,
      estimatedBytes: 0,
      activeSessions: pruneStaleVoiceSessions(previousSessions, nowMs),
    };
  }

  private saveVoiceQuotaState(state: VoiceQuotaState): void {
    this.ensureVoiceSchema();
    this.ctx.storage.sql.exec(
      `INSERT INTO voice_monthly_usage (month_key, estimated_bytes, active_sessions_json)
       VALUES (?, ?, ?)
       ON CONFLICT(month_key) DO UPDATE SET
         estimated_bytes = excluded.estimated_bytes,
         active_sessions_json = excluded.active_sessions_json`,
      state.monthKey,
      Math.max(0, Math.floor(state.estimatedBytes)),
      JSON.stringify(state.activeSessions),
    );
  }

  private async loadState(): Promise<MatchmakerState> {
    if (this.state) return this.state;
    const saved =
      await this.ctx.storage.get<Partial<MatchmakerState>>("mm_state");
    this.state = {
      publicRooms: saved?.publicRooms ?? {},
      createTimestampsByChar: saved?.createTimestampsByChar ?? {},
      activeRoomByChar: saved?.activeRoomByChar ?? {},
      pairHistory: saved?.pairHistory ?? {},
      rankedQueue: saved?.rankedQueue ?? {},
    };
    return this.state;
  }

  private async saveState(state: MatchmakerState): Promise<void> {
    this.state = state;
    await this.ctx.storage.put("mm_state", state);
  }

  private prune(state: MatchmakerState, nowMs: number): void {
    for (const [code, room] of Object.entries(state.publicRooms)) {
      if (nowMs - room.updatedAt > STALE_ROOM_MS || room.playerCount <= 0) {
        delete state.publicRooms[code];
      }
    }
    for (const [charId, list] of Object.entries(state.createTimestampsByChar)) {
      const fresh = list.filter((ts) => nowMs - ts < RATE_WINDOW_MS);
      if (fresh.length === 0) {
        delete state.createTimestampsByChar[charId];
      } else {
        state.createTimestampsByChar[charId] = fresh;
      }
    }
    for (const [pairKey, list] of Object.entries(state.pairHistory)) {
      const fresh = list.filter((ts) => nowMs - ts < PAIR_WINDOW_MS);
      if (fresh.length === 0) {
        delete state.pairHistory[pairKey];
      } else {
        state.pairHistory[pairKey] = fresh;
      }
    }
  }

  private hasOtherOpenSocket(
    characterId: string,
    excludeWs?: WebSocket,
  ): boolean {
    for (const other of this.ctx.getWebSockets()) {
      if (other === excludeWs) continue;
      const meta = other.deserializeAttachment() as QueueSocketMeta | null;
      if (meta?.characterId === characterId && other.readyState === 1) {
        return true;
      }
    }
    return false;
  }

  private sendToCharacter(
    characterId: string,
    msg: QueueServerMessage,
    closeAfter?: { code: number; reason: string },
  ): void {
    const raw = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      const meta = ws.deserializeAttachment() as QueueSocketMeta | null;
      if (meta?.characterId !== characterId) continue;
      try {
        ws.send(raw);
      } catch {
        // Koneksi WebSocket antrean sudah terputus sebelum pesan terkirim
      }
      if (closeAfter) {
        try {
          ws.close(closeAfter.code, closeAfter.reason);
        } catch {
          // Koneksi WebSocket antrean sudah tertutup lebih dulu oleh klien
        }
      }
    }
  }

  private async kickActiveSession(
    entry: { roomType: "coop" | "versus"; roomCode: string },
    characterId: string,
  ): Promise<void> {
    const ns =
      entry.roomType === "versus"
        ? this.env.VERSUS_ROOM
        : this.env.COOP_RAID_ROOM;
    const oldStub = ns.get(ns.idFromName(entry.roomCode));
    await oldStub
      .fetch("https://internal/kick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ characterId }),
      })
      .catch(() => {
        // Abaikan bila room lama sudah hancur
      });
  }

  private async scheduleQueueAlarm(state: MatchmakerState): Promise<void> {
    const entries = Object.values(state.rankedQueue);
    if (entries.length === 0) return;
    const nowMs = Date.now();
    const deadlines: number[] = [];
    for (const entry of entries) {
      const waited = nowMs - entry.joinedAt;
      if (waited < MMR_WIDEN_AFTER_MS) {
        deadlines.push(entry.joinedAt + MMR_WIDEN_AFTER_MS);
      }
      deadlines.push(entry.joinedAt + SHADOW_TRIGGER_MS);
    }
    const next = Math.max(nowMs + 100, Math.min(...deadlines));
    await this.ctx.storage.setAlarm(next);
  }

  private countPairMatches(
    state: MatchmakerState,
    charA: string,
    charB: string,
    nowMs: number,
  ): number {
    const key = makePairKey(charA, charB);
    const list = (state.pairHistory[key] ?? []).filter(
      (ts) => nowMs - ts < PAIR_WINDOW_MS,
    );
    if (list.length === 0) {
      delete state.pairHistory[key];
    } else {
      state.pairHistory[key] = list;
    }
    return list.length;
  }

  private recordPairMatch(
    state: MatchmakerState,
    charA: string,
    charB: string,
    nowMs: number,
  ): void {
    const key = makePairKey(charA, charB);
    const list = (state.pairHistory[key] ?? []).filter(
      (ts) => nowMs - ts < PAIR_WINDOW_MS,
    );
    list.push(nowMs);
    state.pairHistory[key] = list;
  }

  private async tryMatchQueue(
    state: MatchmakerState,
    nowMs: number,
  ): Promise<boolean> {
    const byJlpt = new Map<JlptLevel, QueuedPlayerRecord[]>();
    for (const entry of Object.values(state.rankedQueue)) {
      const list = byJlpt.get(entry.jlptLevel) ?? [];
      list.push(entry);
      byJlpt.set(entry.jlptLevel, list);
    }

    let matchedAny = false;
    for (const [jlptLevel, list] of byJlpt.entries()) {
      list.sort((a, b) => a.joinedAt - b.joinedAt);
      const consumed = new Set<string>();

      for (let i = 0; i < list.length; i += 1) {
        const p1 = list[i];
        if (!p1 || consumed.has(p1.characterId)) continue;

        for (let j = i + 1; j < list.length; j += 1) {
          const p2 = list[j];
          if (!p2 || consumed.has(p2.characterId)) continue;
          if (p1.characterId === p2.characterId) continue;

          const pairCount = this.countPairMatches(
            state,
            p1.characterId,
            p2.characterId,
            nowMs,
          );
          if (pairCount >= MAX_PAIR_MATCHES_PER_HOUR) continue;

          const waitedLongEnough =
            nowMs - p1.joinedAt >= MMR_WIDEN_AFTER_MS ||
            nowMs - p2.joinedAt >= MMR_WIDEN_AFTER_MS;
          const mmrDiff = Math.abs(p1.mmr - p2.mmr);
          if (!waitedLongEnough && mmrDiff > MMR_INITIAL_RANGE) continue;

          consumed.add(p1.characterId);
          consumed.add(p2.characterId);
          delete state.rankedQueue[p1.characterId];
          delete state.rankedQueue[p2.characterId];
          this.recordPairMatch(state, p1.characterId, p2.characterId, nowMs);

          const code = generateRoomCode();
          const roomStub = this.env.VERSUS_ROOM.get(
            this.env.VERSUS_ROOM.idFromName(code),
          );
          await roomStub.fetch("https://internal/init-ranked", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              code,
              jlptLevel,
              players: [p1.ticket, p2.ticket],
            }),
          });

          this.sendToCharacter(
            p1.characterId,
            {
              type: "MATCH_FOUND",
              code,
              jlptLevel,
              isShadow: false,
              opponentName: p2.ticket.name,
            },
            { code: 1000, reason: "MATCH_FOUND" },
          );
          this.sendToCharacter(
            p2.characterId,
            {
              type: "MATCH_FOUND",
              code,
              jlptLevel,
              isShadow: false,
              opponentName: p1.ticket.name,
            },
            { code: 1000, reason: "MATCH_FOUND" },
          );
          matchedAny = true;
          break;
        }
      }
    }

    return matchedAny;
  }

  private async spawnShadowMatch(
    state: MatchmakerState,
    entry: QueuedPlayerRecord,
  ): Promise<void> {
    delete state.rankedQueue[entry.characterId];
    await this.saveState(state);

    const ghostRes = await postInternalApi(
      this.env,
      "/api/internal/multiplayer/ghost",
      {
        jlptLevel: entry.jlptLevel,
        mmr: entry.mmr,
        excludeCharacterId: entry.characterId,
      },
      "Matchmaker",
    );

    if (!ghostRes) {
      this.sendToCharacter(
        entry.characterId,
        {
          type: "ERROR",
          message: "Gagal menyiapkan Shadow Opponent dari server utama.",
        },
        { code: 1011, reason: "GHOST_ERROR" },
      );
      return;
    }

    const json = (await ghostRes.json()) as { ghost?: GhostOpponentProfile };
    if (!json.ghost) {
      this.sendToCharacter(
        entry.characterId,
        {
          type: "ERROR",
          message: "Data Shadow Opponent tidak valid.",
        },
        { code: 1011, reason: "GHOST_INVALID" },
      );
      return;
    }

    const code = generateRoomCode();
    const roomStub = this.env.VERSUS_ROOM.get(
      this.env.VERSUS_ROOM.idFromName(code),
    );
    await roomStub.fetch("https://internal/init-ranked", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        jlptLevel: entry.jlptLevel,
        players: [entry.ticket],
        shadowOpponent: json.ghost,
      }),
    });

    this.sendToCharacter(
      entry.characterId,
      {
        type: "MATCH_FOUND",
        code,
        jlptLevel: entry.jlptLevel,
        isShadow: true,
        opponentName: json.ghost.name,
      },
      { code: 1000, reason: "MATCH_FOUND" },
    );
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const nowMs = Date.now();
    const state = await this.loadState();
    this.prune(state, nowMs);

    if (url.pathname === "/public-rooms" && request.method === "GET") {
      const rooms = Object.values(state.publicRooms)
        .filter((r) => r.phase === "LOBBY" && r.playerCount < r.maxPlayers)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 30);
      return Response.json({ rooms });
    }

    if (url.pathname === "/voice-status" && request.method === "GET") {
      const voiceState = this.loadVoiceQuotaState(nowMs);
      const capBytes = resolveMonthlyCapBytes(
        this.env.VOICE_MONTHLY_EGRESS_CAP_GB,
      );
      return Response.json({
        monthKey: voiceState.monthKey,
        estimatedBytes: voiceState.estimatedBytes,
        capBytes,
        capReached: isMonthlyVoiceCapReached(
          voiceState.estimatedBytes,
          capBytes,
        ),
        activeSessionCount: Object.keys(voiceState.activeSessions).length,
      });
    }

    if (url.pathname === "/voice-claim" && request.method === "POST") {
      const body = (await request.json()) as {
        characterId?: string;
        roomType?: "coop" | "versus";
        roomCode?: string;
        sfuSessionId?: string;
      };
      if (
        !body.characterId ||
        !body.roomCode ||
        (body.roomType !== "coop" && body.roomType !== "versus")
      ) {
        return Response.json(
          { allowed: false, reason: "invalid_request" },
          { status: 400 },
        );
      }

      const capBytes = resolveMonthlyCapBytes(
        this.env.VOICE_MONTHLY_EGRESS_CAP_GB,
      );
      const current = this.loadVoiceQuotaState(nowMs);
      const result = claimVoiceSession(current, {
        characterId: body.characterId,
        roomType: body.roomType,
        roomCode: body.roomCode,
        sfuSessionId: body.sfuSessionId,
        capBytes,
        nowMs,
      });
      this.saveVoiceQuotaState(result.nextState);

      const capReached = isMonthlyVoiceCapReached(
        result.nextState.estimatedBytes,
        capBytes,
      );
      if (!result.allowed) {
        return Response.json({
          allowed: false,
          reason: result.reason,
          ...(result.reason === "session_already_active"
            ? {
                activeRoomCode: result.activeRoomCode,
                activeRoomType: result.activeRoomType,
              }
            : {}),
          monthKey: result.nextState.monthKey,
          estimatedBytes: result.nextState.estimatedBytes,
          capBytes,
          capReached,
        });
      }

      return Response.json({
        allowed: true,
        previousSfuSessionId: result.previousSfuSessionId,
        monthKey: result.nextState.monthKey,
        estimatedBytes: result.nextState.estimatedBytes,
        capBytes,
        capReached,
      });
    }

    if (url.pathname === "/voice-usage" && request.method === "POST") {
      const body = (await request.json()) as {
        characterId?: string;
        roomType?: "coop" | "versus";
        roomCode?: string;
        durationSec?: number;
        activeListeners?: number;
      };
      if (
        typeof body.durationSec !== "number" ||
        typeof body.activeListeners !== "number"
      ) {
        return Response.json(
          { ok: false, reason: "invalid_request" },
          { status: 400 },
        );
      }

      const capBytes = resolveMonthlyCapBytes(
        this.env.VOICE_MONTHLY_EGRESS_CAP_GB,
      );
      const current = this.loadVoiceQuotaState(nowMs);
      const result = recordVoiceUsage(current, {
        characterId: body.characterId,
        roomType: body.roomType,
        roomCode: body.roomCode,
        durationSec: body.durationSec,
        activeListeners: body.activeListeners,
        capBytes,
        nowMs,
      });
      this.saveVoiceQuotaState(result.nextState);

      return Response.json({
        ok: true,
        addedBytes: result.addedBytes,
        monthKey: result.nextState.monthKey,
        estimatedBytes: result.nextState.estimatedBytes,
        capBytes,
        capReached: result.capReached,
      });
    }

    if (url.pathname === "/voice-release" && request.method === "POST") {
      const body = (await request.json()) as {
        characterId?: string;
        roomType?: "coop" | "versus";
        roomCode?: string;
        durationSec?: number;
        activeListeners?: number;
      };
      if (!body.characterId) {
        return Response.json(
          { ok: false, reason: "invalid_request" },
          { status: 400 },
        );
      }

      const capBytes = resolveMonthlyCapBytes(
        this.env.VOICE_MONTHLY_EGRESS_CAP_GB,
      );
      const current = this.loadVoiceQuotaState(nowMs);
      const result = releaseVoiceSession(current, {
        characterId: body.characterId,
        roomType: body.roomType,
        roomCode: body.roomCode,
        durationSec: body.durationSec,
        activeListeners: body.activeListeners,
        capBytes,
        nowMs,
      });
      this.saveVoiceQuotaState(result.nextState);

      return Response.json({
        ok: true,
        released: result.released,
        addedBytes: result.addedBytes,
        monthKey: result.nextState.monthKey,
        estimatedBytes: result.nextState.estimatedBytes,
        capBytes,
        capReached: result.capReached,
      });
    }

    if (url.pathname === "/check-create-limit" && request.method === "POST") {
      const body = (await request.json()) as { characterId: string };
      const list = (
        state.createTimestampsByChar[body.characterId] ?? []
      ).filter((ts) => nowMs - ts < RATE_WINDOW_MS);
      if (list.length >= MAX_ROOMS_PER_MINUTE) {
        return Response.json({ allowed: false }, { status: 429 });
      }
      list.push(nowMs);
      state.createTimestampsByChar[body.characterId] = list;
      await this.saveState(state);
      return Response.json({ allowed: true });
    }

    if (url.pathname === "/check-pair-limit" && request.method === "POST") {
      const body = (await request.json()) as { charA: string; charB: string };
      const count = this.countPairMatches(state, body.charA, body.charB, nowMs);
      return Response.json({
        allowed: count < MAX_PAIR_MATCHES_PER_HOUR,
        count,
      });
    }

    if (url.pathname === "/record-pair" && request.method === "POST") {
      const body = (await request.json()) as { charA: string; charB: string };
      this.recordPairMatch(state, body.charA, body.charB, nowMs);
      await this.saveState(state);
      return Response.json({ ok: true });
    }

    if (url.pathname === "/upsert-room" && request.method === "POST") {
      const room = (await request.json()) as PublicRoomSummary;
      state.publicRooms[room.code] = { ...room, updatedAt: nowMs };
      await this.saveState(state);
      return Response.json({ ok: true });
    }

    if (url.pathname === "/remove-room" && request.method === "POST") {
      const body = (await request.json()) as { code: string };
      delete state.publicRooms[body.code];
      await this.saveState(state);
      return Response.json({ ok: true });
    }

    if (url.pathname === "/claim-session" && request.method === "POST") {
      const body = (await request.json()) as {
        characterId: string;
        roomCode: string;
        roomType?: "coop" | "versus";
      };
      const previous = normalizeSession(
        state.activeRoomByChar[body.characterId],
      );
      const nextEntry = {
        roomType: body.roomType ?? "coop",
        roomCode: body.roomCode,
      } as const;
      state.activeRoomByChar[body.characterId] = nextEntry;
      delete state.rankedQueue[body.characterId];
      await this.saveState(state);

      if (
        previous &&
        (previous.roomCode !== nextEntry.roomCode ||
          previous.roomType !== nextEntry.roomType)
      ) {
        await this.kickActiveSession(previous, body.characterId);
      }
      return Response.json({ ok: true });
    }

    if (url.pathname === "/release-session" && request.method === "POST") {
      const body = (await request.json()) as {
        characterId: string;
        roomCode: string;
        roomType?: "coop" | "versus";
      };
      const existing = normalizeSession(
        state.activeRoomByChar[body.characterId],
      );
      if (
        existing &&
        existing.roomCode === body.roomCode &&
        (!body.roomType || existing.roomType === body.roomType)
      ) {
        delete state.activeRoomByChar[body.characterId];
        await this.saveState(state);
      }
      return Response.json({ ok: true });
    }

    if (
      url.pathname === "/ws/queue" &&
      request.headers.get("Upgrade") === "websocket"
    ) {
      const ticket = url.searchParams.get("ticket") ?? "";
      const verified = await verifyTicketJwt(
        ticket,
        this.env.MULTIPLAYER_SECRET,
      );
      if (!verified.valid) {
        return new Response("Tiket tidak valid atau kedaluwarsa.", {
          status: 401,
        });
      }

      const rawJlpt = (url.searchParams.get("jlpt") ?? "N5").toUpperCase();
      const jlptLevel: JlptLevel = VALID_JLPT.has(rawJlpt as JlptLevel)
        ? (rawJlpt as JlptLevel)
        : "N5";
      const payload = verified.payload;
      const mmr = Math.max(0, Math.floor(payload.mmrByJlpt?.[jlptLevel] ?? 0));

      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({
        characterId: payload.characterId,
        jlptLevel,
      } satisfies QueueSocketMeta);

      // Tutup socket antrean lama milik karakter yang sama setelah socket baru terdaftar
      for (const oldWs of this.ctx.getWebSockets()) {
        if (oldWs === server) continue;
        const meta = oldWs.deserializeAttachment() as QueueSocketMeta | null;
        if (meta?.characterId === payload.characterId) {
          try {
            oldWs.close(4001, "QUEUE_REPLACED");
          } catch {
            // Koneksi WebSocket antrean lama sudah terputus sebelum diganti sesi baru
          }
        }
      }

      state.rankedQueue[payload.characterId] = {
        characterId: payload.characterId,
        jlptLevel,
        mmr,
        ticket: payload,
        joinedAt: nowMs,
      };
      await this.saveState(state);

      this.sendToCharacter(payload.characterId, {
        type: "QUEUE_STATUS",
        jlptLevel,
        waitedSec: 0,
        shadowInSec: Math.round(SHADOW_TRIGGER_MS / 1000),
      });

      const matched = await this.tryMatchQueue(state, nowMs);
      if (matched) {
        await this.saveState(state);
      }
      await this.scheduleQueueAlarm(state);

      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response("Not Found", { status: 404 });
  }

  async webSocketMessage(
    ws: WebSocket,
    rawMessage: string | ArrayBuffer,
  ): Promise<void> {
    const rawStr =
      typeof rawMessage === "string"
        ? rawMessage
        : new TextDecoder().decode(rawMessage);
    if (rawStr.length > 512) return;
    const meta = ws.deserializeAttachment() as QueueSocketMeta | null;
    if (!meta?.characterId) return;

    try {
      const msg = JSON.parse(rawStr) as { type?: string };
      if (msg.type === "CANCEL_QUEUE") {
        const state = await this.loadState();
        delete state.rankedQueue[meta.characterId];
        await this.saveState(state);
        ws.close(1000, "CANCELLED");
      }
    } catch {
      // Abaikan payload tidak valid
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const meta = ws.deserializeAttachment() as QueueSocketMeta | null;
    if (!meta?.characterId) return;
    if (this.hasOtherOpenSocket(meta.characterId, ws)) return;

    const state = await this.loadState();
    if (state.rankedQueue[meta.characterId]) {
      delete state.rankedQueue[meta.characterId];
      await this.saveState(state);
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }

  async alarm(): Promise<void> {
    const state = await this.loadState();
    const nowMs = Date.now();
    this.prune(state, nowMs);

    const matched = await this.tryMatchQueue(state, nowMs);
    if (matched) {
      await this.saveState(state);
    }

    const expired = Object.values(state.rankedQueue).filter(
      (entry) => nowMs - entry.joinedAt >= SHADOW_TRIGGER_MS,
    );
    for (const entry of expired) {
      if (!state.rankedQueue[entry.characterId]) continue;
      await this.spawnShadowMatch(state, entry);
    }

    await this.scheduleQueueAlarm(state);
  }
}
