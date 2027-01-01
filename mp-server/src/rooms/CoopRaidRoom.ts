import {
  calculateRoomMuteDurationMs,
  type RecentChatMessage,
  validateChatMessage,
} from "../lib/chat-moderation";
import {
  appendCappedHistory,
  buildSenderFromCosmetics,
  canHostKickImmediately,
  checkRoomInviteCooldown,
  evaluateVoteKick,
  formatMultiplayerEmoteChatText,
  ROOM_CHAT_MAX_HISTORY,
  ROOM_INVITE_TTL_MS,
  VOTE_KICK_TTL_MS,
  WS_CLOSE_KICKED,
} from "../lib/chat-room-logic";
import {
  applyBossDisconnectDiscount,
  assignCoopMvpAwards,
  COOP_MAX_ITEMS_PER_PLAYER,
  COOP_WAVE_CLEAR_HEAL,
  calcCoopBossHp,
  calcCoopMiniBossHp,
  calcCoopPlayerStats,
  getCoopDifficultyProfile,
  getCoopMaxRounds,
  getCoopMiniBossInfo,
  getCoopTimeLimitMs,
  getWeeklyRaidBossInfo,
  isPracticeSubsetCount,
  normalizeCoopCategory,
  normalizeMpDifficulty,
  resolveCoopRound,
  sanitizeCustomLessonIds,
} from "../lib/combat";
import {
  createEmptyVoiceRoomState,
  isVoiceClientMessage,
  MAX_VOICE_SDP_PAYLOAD_BYTES,
  RoomVoiceController,
  type VoiceRoomCallbacks,
  type VoiceRoomContext,
} from "../lib/room-voice-controller";
import { postInternalApi } from "../lib/s2s";
import { verifyTicketJwt } from "../lib/security";
import type {
  ActiveRoundView,
  ClientToServerMessage,
  CoopCategory,
  CoopPlayerView,
  CoopRoomPhase,
  Env,
  FinalizedPlayerSummary,
  HeroId,
  InternalQuestionItem,
  JlptLevel,
  MatchSummaryPayload,
  MpDifficulty,
  MultiplayerChatClaims,
  RaidBossView,
  RoomChatMessageItem,
  RoundRevealView,
  ServerToClientMessage,
  VerifiedMistakeItem,
  VerifiedTicketPayload,
  VoiceRoomPersistedState,
  VoteKickStateView,
} from "../types";

const MAX_PAYLOAD_BYTES = 2048;
const MAX_CONFIG_PAYLOAD_BYTES = 16_384;
const MAX_PLAYERS = 4;
const MIN_PLAYERS = 2;
const RECONNECT_GRACE_MS = 15_000;
const IDLE_DESTROY_MS = 3 * 60_000;
const EMOTE_COOLDOWN_MS = 2_000;
const REVEAL_DURATION_MS = 2_800;
const COUNTDOWN_MS = 3_000;
const ONIGIRI_TEAM_HEAL = 25;
const TIME_SCROLL_BONUS_MS = 3_000;

const DEFAULT_EMOTES = new Set([
  "yoroshiku",
  "sugoi",
  "gomen",
  "ganbatte",
  "majika",
  "otsukare",
]);
const EMOTE_PACK_IDS: Record<string, string[]> = {
  "honor-emote-samurai": ["ikuzo", "migoto", "madamada", "arigatou"],
  "honor-emote-festival": ["yatta", "banzai", "daijoubu", "kakkoii"],
};

interface InternalPlayerRecord {
  characterId: string;
  name: string;
  heroId?: HeroId;
  gender: "male" | "female";
  level: number;
  weaponBonus: number;
  hp: number;
  maxHp: number;
  atk: number;
  ready: boolean;
  connected: boolean;
  dropped: boolean;
  disconnectDeadlineAt: number | null;
  lastEmoteAt: number;
  cheerStreak: number;
  fastCorrectStreak: number;
  suspiciousSpeedFlag: boolean;
  itemsUsed: number;
  onigiriStock: number;
  timeScrollStock: number;
  onigiriUsed: number;
  timeScrollUsed: number;
  totalDamage: number;
  correctCount: number;
  wrongCount: number;
  critCount: number;
  correctAnswerMsSum: number;
  revivesGiven: number;
  chatMutedByHost?: boolean;
  chatAutoMutedUntil?: number | null;
  chatStrikeCount?: number;
  spamFlagged?: boolean;
  recentChatMessages?: RecentChatMessage[];
  consecutiveMissedRounds?: number;
  chatClaims?: MultiplayerChatClaims;
  mistakes: VerifiedMistakeItem[];
  cosmetics: VerifiedTicketPayload["cosmetics"];
}

interface StoredRoomState {
  initialized: boolean;
  code: string;
  matchId: string;
  phase: CoopRoomPhase;
  jlptLevel: JlptLevel;
  category: CoopCategory;
  difficulty: MpDifficulty;
  currentWave: number;
  totalWaves: number;
  customLessonIds?: string[];
  isPublic: boolean;
  hostCharacterId: string;
  players: Record<string, InternalPlayerRecord>;
  boss: RaidBossView;
  questions: InternalQuestionItem[];
  currentRoundIndex: number;
  currentRoundId: string | null;
  roundStartedAt: number | null;
  roundEndsAt: number | null;
  roundTimeLimitMs: number;
  answersThisRound: Record<string, { selectedIndex: number; answerMs: number }>;
  countdownEndsAt: number | null;
  lastCountdownSecSent: number;
  revealEndsAt: number | null;
  lastReveal: RoundRevealView | null;
  matchSummary: MatchSummaryPayload | null;
  chatHistory?: RoomChatMessageItem[];
  kickedCharacterIds?: string[];
  lastGlobalShareAt?: number | null;
  activeVoteKick?: VoteKickStateView | null;
  voice?: VoiceRoomPersistedState;
  lastActivityAt: number;
}

interface SocketMeta {
  characterId: string;
}

export class CoopRaidRoom implements DurableObject {
  private readonly ctx: DurableObjectState;
  private readonly env: Env;
  private readonly voice: RoomVoiceController;
  private state: StoredRoomState | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    this.ctx = ctx;
    this.env = env;
    this.voice = new RoomVoiceController(env, "CoopRaidRoom");
  }

  private ensureVoiceState(state: StoredRoomState): VoiceRoomPersistedState {
    if (!state.voice) {
      state.voice = createEmptyVoiceRoomState();
    }
    return state.voice;
  }

  private toVoiceContext(state: StoredRoomState): VoiceRoomContext {
    return {
      roomCode: state.code,
      roomType: "coop",
      isPublicCoop: state.isPublic,
      phase: state.phase,
      lastActivityAt: state.lastActivityAt,
      players: state.players,
      voice: this.ensureVoiceState(state),
    };
  }

  private toVoiceCallbacks(state: StoredRoomState): VoiceRoomCallbacks {
    return {
      saveState: () => this.saveState(state),
      scheduleNextAlarm: () => this.scheduleNextAlarm(state),
      sendToSocket: (ws, msg) => this.send(ws, msg),
      sendToCharacter: (characterId, msg) => {
        for (const ws of this.ctx.getWebSockets()) {
          const meta = ws.deserializeAttachment() as SocketMeta | null;
          if (meta?.characterId === characterId) {
            this.send(ws, msg);
          }
        }
      },
      broadcast: (msg) => this.broadcast(msg),
    };
  }

  private async loadState(): Promise<StoredRoomState | null> {
    if (this.state) return this.state;
    const saved = await this.ctx.storage.get<StoredRoomState>("room_state");
    this.state = saved ?? null;
    return this.state;
  }

  private hasOtherOpenSocket(
    characterId: string,
    excludeWs?: WebSocket,
  ): boolean {
    for (const other of this.ctx.getWebSockets()) {
      if (other === excludeWs) continue;
      const meta = other.deserializeAttachment() as SocketMeta | null;
      if (meta?.characterId === characterId && other.readyState === 1) {
        return true;
      }
    }
    return false;
  }

  private async saveState(state: StoredRoomState): Promise<void> {
    this.state = state;
    await this.ctx.storage.put("room_state", state);
  }

  private toPlayerView(
    p: InternalPlayerRecord,
    state: StoredRoomState,
  ): CoopPlayerView {
    return {
      characterId: p.characterId,
      name: p.name,
      heroId: p.heroId,
      gender: p.gender,
      level: p.level,
      hp: p.hp,
      maxHp: p.maxHp,
      atk: p.atk,
      ready: p.ready,
      connected: p.connected,
      dropped: p.dropped,
      hasAnswered: Boolean(state.answersThisRound[p.characterId]),
      cheerStreak: p.cheerStreak,
      itemsUsed: p.itemsUsed,
      onigiriStock: p.onigiriStock,
      timeScrollStock: p.timeScrollStock,
      totalDamage: p.totalDamage,
      correctCount: p.correctCount,
      wrongCount: p.wrongCount,
      critCount: p.critCount,
      chatMuted:
        Boolean(p.chatMutedByHost) ||
        Boolean(p.chatAutoMutedUntil && p.chatAutoMutedUntil > Date.now()),
      spamFlagged: Boolean(p.spamFlagged),
      missedRounds: p.consecutiveMissedRounds ?? 0,
      cosmetics: p.cosmetics,
    };
  }

  private toActiveRoundView(state: StoredRoomState): ActiveRoundView | null {
    if (
      state.phase !== "ROUND_ACTIVE" ||
      !state.currentRoundId ||
      !state.roundEndsAt
    ) {
      return null;
    }
    const q = state.questions[state.currentRoundIndex];
    if (!q) return null;
    return {
      roundId: state.currentRoundId,
      roundNumber: state.currentRoundIndex + 1,
      totalRounds: state.questions.length,
      prompt: q.prompt,
      subPrompt: q.subPrompt,
      options: q.options,
      category: q.category,
      timeLimitMs: state.roundTimeLimitMs,
      endsAt: state.roundEndsAt,
      audioUrl: q.audioUrl ?? null,
      direction: q.direction,
    };
  }

  private buildRoomStateMsg(state: StoredRoomState): ServerToClientMessage {
    const customIds = state.customLessonIds ?? [];
    return {
      type: "ROOM_STATE",
      code: state.code,
      phase: state.phase,
      jlptLevel: state.jlptLevel,
      category: state.category,
      difficulty: state.difficulty ?? "normal",
      customLessonIds: customIds,
      customLessonCount: customIds.length,
      isPracticeSubset: isPracticeSubsetCount(customIds.length),
      isPublic: state.isPublic,
      hostCharacterId: state.hostCharacterId,
      players: Object.values(state.players).map((p) =>
        this.toPlayerView(p, state),
      ),
      boss: state.boss,
      countdownSec: state.countdownEndsAt
        ? Math.max(0, Math.ceil((state.countdownEndsAt - Date.now()) / 1000))
        : 0,
      activeRound: this.toActiveRoundView(state),
      roundReveal: state.lastReveal,
      matchSummary: state.matchSummary,
      chatHistory: state.chatHistory ?? [],
      lastGlobalShareAt: state.lastGlobalShareAt ?? null,
      activeVoteKick: state.activeVoteKick ?? null,
      voiceEnabled: this.voice.isEnabled("coop"),
      voiceCapReached: Boolean(state.voice?.capReached),
      voiceParticipants: this.voice.buildParticipantViews(
        this.toVoiceContext(state),
      ),
    };
  }

  private buildBossForWave(
    jlptLevel: JlptLevel,
    difficulty: MpDifficulty,
    playerCount: number,
    waveNumber: number,
  ): RaidBossView {
    const profile = getCoopDifficultyProfile(difficulty);
    const totalWaves = profile.totalWaves;
    if (totalWaves > 1 && waveNumber === 1) {
      const miniMeta = getCoopMiniBossInfo(jlptLevel);
      const miniHp = calcCoopMiniBossHp(playerCount, jlptLevel, difficulty);
      return {
        ...miniMeta,
        tier: "mini_boss",
        waveNumber: 1,
        totalWaves,
        hp: miniHp,
        maxHp: miniHp,
        enraged: false,
        shieldRoundsLeft: 0,
      };
    }
    const bossMeta = getWeeklyRaidBossInfo();
    const bossHp = calcCoopBossHp(playerCount, jlptLevel, difficulty);
    return {
      ...bossMeta,
      tier: "mega_boss",
      waveNumber: totalWaves,
      totalWaves,
      hp: bossHp,
      maxHp: bossHp,
      enraged: false,
      shieldRoundsLeft: 0,
    };
  }

  private broadcast(msg: ServerToClientMessage): void {
    const raw = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(raw);
      } catch {
        // Socket sudah tertutup
      }
    }
  }

  private send(ws: WebSocket, msg: ServerToClientMessage): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Socket sudah tertutup
    }
  }

  private async syncPublicListing(state: StoredRoomState): Promise<void> {
    const mm = this.env.MATCHMAKER.get(
      this.env.MATCHMAKER.idFromName("global"),
    );
    const activePlayers = Object.values(state.players).filter(
      (p) => !p.dropped,
    );
    if (
      !state.isPublic ||
      state.phase !== "LOBBY" ||
      activePlayers.length === 0
    ) {
      await mm
        .fetch("https://internal/remove-room", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: state.code }),
        })
        .catch(() => {});
      return;
    }

    const host = state.players[state.hostCharacterId] ?? activePlayers[0];
    const customIds = state.customLessonIds ?? [];
    await mm
      .fetch("https://internal/upsert-room", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: state.code,
          hostName: host?.name ?? "Host",
          jlptLevel: state.jlptLevel,
          category: state.category,
          difficulty: state.difficulty ?? "normal",
          customLessonCount: customIds.length,
          isPracticeSubset: isPracticeSubsetCount(customIds.length),
          playerCount: activePlayers.length,
          maxPlayers: MAX_PLAYERS,
          phase: state.phase,
          updatedAt: Date.now(),
        }),
      })
      .catch(() => {});
  }

  private async scheduleNextAlarm(state: StoredRoomState): Promise<void> {
    const deadlines: number[] = [];
    const nowMs = Date.now();

    if (state.phase === "COUNTDOWN" && state.countdownEndsAt) {
      deadlines.push(Math.min(state.countdownEndsAt, nowMs + 1000));
    } else if (state.phase === "ROUND_ACTIVE" && state.roundEndsAt) {
      deadlines.push(state.roundEndsAt);
    } else if (state.phase === "ROUND_REVEAL" && state.revealEndsAt) {
      deadlines.push(state.revealEndsAt);
    }

    for (const p of Object.values(state.players)) {
      if (!p.connected && !p.dropped && p.disconnectDeadlineAt) {
        deadlines.push(p.disconnectDeadlineAt);
      }
    }

    if (state.phase === "LOBBY" || state.phase === "MATCH_ENDED") {
      deadlines.push(state.lastActivityAt + IDLE_DESTROY_MS);
    }

    if (state.activeVoteKick) {
      deadlines.push(state.activeVoteKick.expiresAt);
    }

    const voiceDeadline = this.voice.getNextAlarmDeadline(
      this.toVoiceContext(state),
    );
    if (voiceDeadline) {
      deadlines.push(voiceDeadline);
    }

    if (deadlines.length > 0) {
      const next = Math.max(nowMs + 50, Math.min(...deadlines));
      await this.ctx.storage.setAlarm(next);
    }
  }

  private isAllowedEmote(p: InternalPlayerRecord, emoteId: string): boolean {
    if (DEFAULT_EMOTES.has(emoteId)) return true;
    for (const packId of p.cosmetics.unlockedEmotePacks) {
      if (EMOTE_PACK_IDS[packId]?.includes(emoteId)) return true;
    }
    return false;
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/init" && request.method === "POST") {
      const body = (await request.json()) as {
        code: string;
        jlptLevel: JlptLevel;
        category: CoopCategory;
        difficulty?: MpDifficulty;
        customLessonIds?: string[];
        isPublic: boolean;
        host: VerifiedTicketPayload;
      };
      const existing = await this.loadState();
      if (existing?.initialized) {
        return Response.json({ ok: true, code: existing.code });
      }

      const customSanitized = sanitizeCustomLessonIds(body.customLessonIds);
      const customLessonIds = customSanitized.ok ? customSanitized.ids : [];
      const difficulty = normalizeMpDifficulty(body.difficulty);
      const profile = getCoopDifficultyProfile(difficulty);
      const bossView = this.buildBossForWave(body.jlptLevel, difficulty, 2, 1);
      const stats = calcCoopPlayerStats(body.host.level, body.host.weaponBonus);
      const nowMs = Date.now();
      const state: StoredRoomState = {
        initialized: true,
        code: body.code,
        matchId: `coop-${crypto.randomUUID()}`,
        phase: "LOBBY",
        jlptLevel: body.jlptLevel,
        category: normalizeCoopCategory(body.jlptLevel, body.category),
        difficulty,
        currentWave: 1,
        totalWaves: profile.totalWaves,
        customLessonIds,
        isPublic: body.isPublic,
        hostCharacterId: body.host.characterId,
        players: {
          [body.host.characterId]: {
            characterId: body.host.characterId,
            name: body.host.name,
            heroId: body.host.heroId,
            gender: body.host.gender,
            level: body.host.level,
            weaponBonus: body.host.weaponBonus,
            hp: stats.maxHp,
            maxHp: stats.maxHp,
            atk: stats.atk,
            ready: true,
            connected: false,
            dropped: false,
            disconnectDeadlineAt: nowMs + RECONNECT_GRACE_MS * 2,
            lastEmoteAt: 0,
            cheerStreak: 0,
            fastCorrectStreak: 0,
            suspiciousSpeedFlag: false,
            itemsUsed: 0,
            onigiriStock: body.host.consumables.onigiri,
            timeScrollStock: body.host.consumables.timeScroll,
            onigiriUsed: 0,
            timeScrollUsed: 0,
            totalDamage: 0,
            correctCount: 0,
            wrongCount: 0,
            critCount: 0,
            correctAnswerMsSum: 0,
            revivesGiven: 0,
            chatClaims: body.host.chat,
            mistakes: [],
            cosmetics: body.host.cosmetics,
          },
        },
        boss: bossView,
        questions: [],
        currentRoundIndex: 0,
        currentRoundId: null,
        roundStartedAt: null,
        roundEndsAt: null,
        roundTimeLimitMs: getCoopTimeLimitMs(body.jlptLevel, difficulty),
        answersThisRound: {},
        countdownEndsAt: null,
        lastCountdownSecSent: 3,
        revealEndsAt: null,
        lastReveal: null,
        matchSummary: null,
        chatHistory: [],
        kickedCharacterIds: [],
        lastGlobalShareAt: null,
        activeVoteKick: null,
        voice: createEmptyVoiceRoomState(),
        lastActivityAt: nowMs,
      };

      await this.saveState(state);
      await this.syncPublicListing(state);
      await this.scheduleNextAlarm(state);
      return Response.json({ ok: true, code: state.code });
    }

    if (url.pathname === "/kick" && request.method === "POST") {
      const body = (await request.json()) as { characterId: string };
      const kickState = await this.loadState();
      if (kickState?.initialized) {
        await this.voice.teardownParticipant(
          this.toVoiceContext(kickState),
          this.toVoiceCallbacks(kickState),
          body.characterId,
        );
      }
      for (const ws of this.ctx.getWebSockets()) {
        const meta = ws.deserializeAttachment() as SocketMeta | null;
        if (meta?.characterId === body.characterId) {
          try {
            ws.close(4001, "SESSION_REPLACED");
          } catch {
            // Koneksi WebSocket lama sudah tertutup sebelum sesi baru menggantikannya
          }
        }
      }
      return Response.json({ ok: true });
    }

    if (
      url.pathname === "/ws" &&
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

      const state = await this.loadState();
      if (!state?.initialized) {
        return new Response("Ruang Co-op tidak ditemukan.", { status: 404 });
      }

      const payload = verified.payload;
      if ((state.kickedCharacterIds ?? []).includes(payload.characterId)) {
        return new Response("Kamu telah dikeluarkan dari room ini.", {
          status: 403,
        });
      }
      const existingPlayer = state.players[payload.characterId];
      const activeCount = Object.values(state.players).filter(
        (p) => !p.dropped,
      ).length;

      if (!existingPlayer && state.phase !== "LOBBY") {
        return new Response("Pertandingan sudah berlangsung.", { status: 409 });
      }
      if (!existingPlayer && activeCount >= MAX_PLAYERS) {
        return new Response("Party sudah penuh (maks 4 pemain).", {
          status: 409,
        });
      }

      const stats = calcCoopPlayerStats(payload.level, payload.weaponBonus);
      if (existingPlayer) {
        existingPlayer.connected = true;
        existingPlayer.disconnectDeadlineAt = null;
        existingPlayer.name = payload.name;
        existingPlayer.heroId = payload.heroId;
        existingPlayer.gender = payload.gender;
        existingPlayer.cosmetics = payload.cosmetics;
        existingPlayer.chatClaims = payload.chat;
        if (state.phase === "LOBBY") {
          existingPlayer.level = payload.level;
          existingPlayer.weaponBonus = payload.weaponBonus;
          existingPlayer.maxHp = stats.maxHp;
          existingPlayer.hp = stats.maxHp;
          existingPlayer.atk = stats.atk;
          existingPlayer.onigiriStock = payload.consumables.onigiri;
          existingPlayer.timeScrollStock = payload.consumables.timeScroll;
          existingPlayer.dropped = false;
        }
      } else {
        state.players[payload.characterId] = {
          characterId: payload.characterId,
          name: payload.name,
          heroId: payload.heroId,
          gender: payload.gender,
          level: payload.level,
          weaponBonus: payload.weaponBonus,
          hp: stats.maxHp,
          maxHp: stats.maxHp,
          atk: stats.atk,
          ready: false,
          connected: true,
          dropped: false,
          disconnectDeadlineAt: null,
          lastEmoteAt: 0,
          cheerStreak: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          itemsUsed: 0,
          onigiriStock: payload.consumables.onigiri,
          timeScrollStock: payload.consumables.timeScroll,
          onigiriUsed: 0,
          timeScrollUsed: 0,
          totalDamage: 0,
          correctCount: 0,
          wrongCount: 0,
          critCount: 0,
          correctAnswerMsSum: 0,
          revivesGiven: 0,
          chatClaims: payload.chat,
          mistakes: [],
          cosmetics: payload.cosmetics,
        };
      }

      state.lastActivityAt = Date.now();
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({
        characterId: payload.characterId,
      } satisfies SocketMeta);

      // Tutup koneksi lama milik karakter yang sama setelah socket baru terdaftar
      for (const oldWs of this.ctx.getWebSockets()) {
        if (oldWs === server) continue;
        const meta = oldWs.deserializeAttachment() as SocketMeta | null;
        if (meta?.characterId === payload.characterId) {
          try {
            oldWs.close(4001, "SESSION_REPLACED");
          } catch {
            // Koneksi WebSocket lama sudah tertutup oleh klien sebelum pembersihan
          }
        }
      }

      await this.voice.refreshCapStatusIfStale(
        this.toVoiceContext(state),
        this.toVoiceCallbacks(state),
      );
      await this.saveState(state);
      await this.syncPublicListing(state);
      await this.scheduleNextAlarm(state);

      this.broadcast(this.buildRoomStateMsg(state));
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
    if (rawStr.length > MAX_VOICE_SDP_PAYLOAD_BYTES) {
      this.send(ws, { type: "ERROR", message: "Payload terlalu besar." });
      return;
    }

    const meta = ws.deserializeAttachment() as SocketMeta | null;
    if (!meta?.characterId) return;

    const state = await this.loadState();
    if (!state) return;
    const player = state.players[meta.characterId];
    if (!player) return;

    let msg: ClientToServerMessage;
    try {
      msg = JSON.parse(rawStr) as ClientToServerMessage;
    } catch {
      return;
    }

    const maxAllowedBytes =
      msg.type === "UPDATE_CONFIG"
        ? MAX_CONFIG_PAYLOAD_BYTES
        : msg.type === "VOICE_PUBLISH_OFFER" ||
            msg.type === "VOICE_RENEGOTIATE_ANSWER"
          ? MAX_VOICE_SDP_PAYLOAD_BYTES
          : MAX_PAYLOAD_BYTES;
    if (rawStr.length > maxAllowedBytes) {
      this.send(ws, { type: "ERROR", message: "Payload terlalu besar." });
      return;
    }

    const nowMs = Date.now();
    state.lastActivityAt = nowMs;
    if (!player.connected) {
      player.connected = true;
      player.disconnectDeadlineAt = null;
      await this.saveState(state);
      this.broadcast(this.buildRoomStateMsg(state));
    }

    if (isVoiceClientMessage(msg)) {
      await this.voice.handleClientMessage(
        this.toVoiceContext(state),
        this.toVoiceCallbacks(state),
        ws,
        player.characterId,
        msg,
      );
      return;
    }

    switch (msg.type) {
      case "PING":
        this.send(ws, {
          type: "PONG",
          ts: typeof msg.ts === "number" ? msg.ts : nowMs,
        });
        return;

      case "SET_READY":
        if (state.phase !== "LOBBY") return;
        player.ready = Boolean(msg.ready);
        await this.saveState(state);
        this.broadcast(this.buildRoomStateMsg(state));
        return;

      case "UPDATE_CONFIG": {
        if (
          state.phase !== "LOBBY" ||
          state.hostCharacterId !== player.characterId
        ) {
          return;
        }
        const levelChanged = msg.jlptLevel !== state.jlptLevel;
        if (msg.customLessonIds !== undefined) {
          const check = sanitizeCustomLessonIds(msg.customLessonIds);
          if (!check.ok) {
            this.send(ws, { type: "ERROR", message: check.error });
            return;
          }
          state.customLessonIds = check.ids;
        } else if (levelChanged) {
          state.customLessonIds = [];
        }
        state.jlptLevel = msg.jlptLevel;
        state.category = normalizeCoopCategory(msg.jlptLevel, msg.category);
        if (msg.difficulty !== undefined) {
          state.difficulty = normalizeMpDifficulty(msg.difficulty);
        }
        const diff = state.difficulty ?? "normal";
        const profile = getCoopDifficultyProfile(diff);
        state.currentWave = 1;
        state.totalWaves = profile.totalWaves;
        const wasPublic = state.isPublic;
        state.isPublic = Boolean(msg.isPublic);
        state.roundTimeLimitMs = getCoopTimeLimitMs(state.jlptLevel, diff);
        const count = Math.max(
          MIN_PLAYERS,
          Object.values(state.players).filter((p) => !p.dropped).length,
        );
        state.boss = this.buildBossForWave(state.jlptLevel, diff, count, 1);
        await this.saveState(state);
        await this.syncPublicListing(state);
        if (!wasPublic && state.isPublic) {
          await this.voice.enforcePermissionsForAll(
            this.toVoiceContext(state),
            this.toVoiceCallbacks(state),
          );
        }
        this.broadcast(this.buildRoomStateMsg(state));
        return;
      }

      case "START_MATCH": {
        if (
          state.phase !== "LOBBY" ||
          state.hostCharacterId !== player.characterId
        ) {
          return;
        }
        const activePlayers = Object.values(state.players).filter(
          (p) => !p.dropped && p.connected,
        );
        if (activePlayers.length < MIN_PLAYERS) {
          this.send(ws, {
            type: "ERROR",
            message: "Co-op Boss Raid membutuhkan minimal 2 pemain asli.",
          });
          return;
        }
        if (activePlayers.some((p) => !p.ready)) {
          this.send(ws, {
            type: "ERROR",
            message: "Semua pemain harus menekan Siap terlebih dahulu.",
          });
          return;
        }

        const diff = state.difficulty ?? "normal";
        const profile = getCoopDifficultyProfile(diff);
        const fetched = await this.fetchQuestions(
          state.jlptLevel,
          state.category,
          state.customLessonIds ?? [],
          diff,
        );
        if (fetched.length < 4) {
          this.send(ws, {
            type: "ERROR",
            message: "Gagal memuat bank soal dari server utama.",
          });
          return;
        }

        state.questions = fetched;
        state.phase = "COUNTDOWN";
        state.countdownEndsAt = nowMs + COUNTDOWN_MS;
        state.lastCountdownSecSent = 3;
        state.currentRoundIndex = 0;
        state.currentWave = 1;
        state.totalWaves = profile.totalWaves;
        state.boss = this.buildBossForWave(
          state.jlptLevel,
          diff,
          activePlayers.length,
          1,
        );
        state.roundTimeLimitMs = getCoopTimeLimitMs(state.jlptLevel, diff);

        await this.saveState(state);
        await this.syncPublicListing(state);
        this.broadcast(this.buildRoomStateMsg(state));
        this.broadcast({ type: "COUNTDOWN", sec: 3 });
        await this.scheduleNextAlarm(state);
        return;
      }

      case "SUBMIT_ANSWER": {
        if (state.phase !== "ROUND_ACTIVE" || !state.currentRoundId) return;
        if (msg.roundId !== state.currentRoundId) return;
        if (player.dropped || state.answersThisRound[player.characterId])
          return;
        if (
          !Number.isInteger(msg.selectedIndex) ||
          msg.selectedIndex < 0 ||
          msg.selectedIndex > 3
        ) {
          return;
        }

        const answerMs = Math.max(0, nowMs - (state.roundStartedAt ?? nowMs));
        state.answersThisRound[player.characterId] = {
          selectedIndex: msg.selectedIndex,
          answerMs,
        };
        await this.saveState(state);
        this.broadcast({
          type: "PLAYER_ANSWERED",
          characterId: player.characterId,
        });

        const active = Object.values(state.players).filter((p) => !p.dropped);
        if (
          active.every((p) => Boolean(state.answersThisRound[p.characterId]))
        ) {
          await this.completeActiveRound(state);
        }
        return;
      }

      case "USE_ITEM": {
        if (state.phase !== "ROUND_ACTIVE") return;
        if (player.dropped || player.itemsUsed >= COOP_MAX_ITEMS_PER_PLAYER) {
          this.send(ws, {
            type: "ERROR",
            message:
              "Batas maksimal 2 item per pemain dalam 1 Raid sudah tercapai.",
          });
          return;
        }

        if (msg.item === "onigiri") {
          if (player.onigiriStock <= 0) {
            this.send(ws, {
              type: "ERROR",
              message: "Stok Onigiri Hangat habis.",
            });
            return;
          }
          player.onigiriStock -= 1;
          player.onigiriUsed += 1;
          player.itemsUsed += 1;
          for (const target of Object.values(state.players)) {
            if (!target.dropped && target.hp > 0) {
              target.hp = Math.min(target.maxHp, target.hp + ONIGIRI_TEAM_HEAL);
            }
          }
          await this.saveState(state);
          this.broadcast({
            type: "ITEM_USED",
            characterId: player.characterId,
            item: "onigiri",
            healedAmount: ONIGIRI_TEAM_HEAL,
            players: Object.values(state.players).map((p) =>
              this.toPlayerView(p, state),
            ),
            activeRound: this.toActiveRoundView(state),
          });
          return;
        }

        if (msg.item === "time_scroll") {
          if (player.timeScrollStock <= 0) {
            this.send(ws, {
              type: "ERROR",
              message: "Stok Gulungan Waktu habis.",
            });
            return;
          }
          player.timeScrollStock -= 1;
          player.timeScrollUsed += 1;
          player.itemsUsed += 1;
          state.roundTimeLimitMs += TIME_SCROLL_BONUS_MS;
          state.roundEndsAt =
            (state.roundEndsAt ?? nowMs) + TIME_SCROLL_BONUS_MS;
          await this.saveState(state);
          await this.scheduleNextAlarm(state);
          this.broadcast({
            type: "ITEM_USED",
            characterId: player.characterId,
            item: "time_scroll",
            addedTimeMs: TIME_SCROLL_BONUS_MS,
            players: Object.values(state.players).map((p) =>
              this.toPlayerView(p, state),
            ),
            activeRound: this.toActiveRoundView(state),
          });
        }
        return;
      }

      case "SEND_EMOTE": {
        if (nowMs - player.lastEmoteAt < EMOTE_COOLDOWN_MS) return;
        if (!this.isAllowedEmote(player, msg.emoteId)) return;
        player.lastEmoteAt = nowMs;
        const formattedEmote = formatMultiplayerEmoteChatText(msg.emoteId);
        let emoteChatMsg: RoomChatMessageItem | null = null;
        if (formattedEmote) {
          emoteChatMsg = {
            id: `rc-em-${crypto.randomUUID()}`,
            kind: "text",
            sender: buildSenderFromCosmetics({
              characterId: player.characterId,
              name: player.name,
              heroId: player.heroId,
              gender: player.gender,
              level: player.level,
              cosmetics: player.cosmetics,
            }),
            text: formattedEmote,
            sentAt: nowMs,
          };
          state.chatHistory = appendCappedHistory(
            state.chatHistory ?? [],
            emoteChatMsg,
            ROOM_CHAT_MAX_HISTORY,
          );
        }
        await this.saveState(state);
        this.broadcast({
          type: "EMOTE",
          characterId: player.characterId,
          name: player.name,
          emoteId: msg.emoteId,
          sentAt: nowMs,
        });
        if (emoteChatMsg) {
          this.broadcast({
            type: "ROOM_CHAT_MESSAGE",
            message: emoteChatMsg,
          });
        }
        return;
      }

      case "RETURN_TO_LOBBY": {
        if (player.dropped) return;
        if (state.phase === "LOBBY") {
          this.send(ws, this.buildRoomStateMsg(state));
          return;
        }
        if (state.phase !== "MATCH_ENDED") return;

        for (const [charId, p] of Object.entries(state.players)) {
          if (p.dropped) {
            delete state.players[charId];
          }
        }
        const remaining = Object.values(state.players);
        if (remaining.length === 0) return;

        if (!state.players[state.hostCharacterId]) {
          state.hostCharacterId = remaining[0]?.characterId ?? "";
        }

        for (const p of remaining) {
          p.hp = p.maxHp;
          p.ready = p.characterId === state.hostCharacterId;
          p.cheerStreak = 0;
          p.fastCorrectStreak = 0;
          p.suspiciousSpeedFlag = false;
          p.itemsUsed = 0;
          p.onigiriUsed = 0;
          p.timeScrollUsed = 0;
          p.totalDamage = 0;
          p.correctCount = 0;
          p.wrongCount = 0;
          p.critCount = 0;
          p.correctAnswerMsSum = 0;
          p.revivesGiven = 0;
          p.mistakes = [];
          p.consecutiveMissedRounds = 0;
        }

        state.phase = "LOBBY";
        state.matchId = `coop-${crypto.randomUUID()}`;
        state.currentWave = 1;
        state.questions = [];
        state.currentRoundIndex = 0;
        state.currentRoundId = null;
        state.roundStartedAt = null;
        state.roundEndsAt = null;
        state.answersThisRound = {};
        state.countdownEndsAt = null;
        state.lastCountdownSecSent = 3;
        state.revealEndsAt = null;
        state.lastReveal = null;
        state.matchSummary = null;
        state.activeVoteKick = null;
        state.lastActivityAt = nowMs;
        state.boss = this.buildBossForWave(
          state.jlptLevel,
          state.difficulty,
          Math.max(2, remaining.length),
          1,
        );

        const sysMsg = this.appendSystemChat(
          state,
          `${player.name} mengembalikan party ke Lobby.`,
          nowMs,
        );
        await this.saveState(state);
        await this.syncPublicListing(state);
        await this.scheduleNextAlarm(state);
        this.broadcast(this.buildRoomStateMsg(state));
        this.broadcast({ type: "ROOM_CHAT_MESSAGE", message: sysMsg });
        return;
      }

      case "SEND_CHAT": {
        if (typeof msg.text !== "string") return;
        if (player.dropped) return;

        if (player.chatMutedByHost) {
          this.send(ws, {
            type: "CHAT_ERROR",
            message: "Chat kamu sedang dibisukan oleh Host room.",
          });
          return;
        }

        if (player.chatAutoMutedUntil && player.chatAutoMutedUntil > nowMs) {
          const retryAfterMs = player.chatAutoMutedUntil - nowMs;
          this.send(ws, {
            type: "CHAT_ERROR",
            message: `Kamu sedang dibisukan sementara (${Math.ceil(retryAfterMs / 1000)} dtk) karena spam.`,
            retryAfterMs,
          });
          return;
        }

        const recent = player.recentChatMessages ?? [];
        const validation = validateChatMessage({
          rawText: msg.text,
          scope: "room",
          recentMessages: recent,
          nowMs,
        });
        if (!validation.ok) {
          if (validation.shouldStrike) {
            const nextStrike = (player.chatStrikeCount ?? 0) + 1;
            const durationMs = calculateRoomMuteDurationMs(nextStrike);
            player.chatStrikeCount = nextStrike;
            player.chatAutoMutedUntil = nowMs + durationMs;
            player.spamFlagged = true;

            const sysMsg = this.appendSystemChat(
              state,
              `${player.name} dibisukan otomatis ${Math.round(durationMs / 1000)} dtk karena spam.`,
              nowMs,
            );
            await this.saveState(state);
            this.broadcast({ type: "ROOM_CHAT_MESSAGE", message: sysMsg });
            this.broadcast(this.buildRoomStateMsg(state));
          }
          this.send(ws, {
            type: "CHAT_ERROR",
            message: validation.message,
            retryAfterMs: validation.retryAfterMs,
          });
          return;
        }

        player.recentChatMessages = [
          ...recent,
          { text: validation.sanitizedText, sentAt: nowMs },
        ].slice(-10);

        const chatMsg: RoomChatMessageItem = {
          id: `rc-${crypto.randomUUID()}`,
          kind: "text",
          sender: buildSenderFromCosmetics({
            characterId: player.characterId,
            name: player.name,
            heroId: player.heroId,
            gender: player.gender,
            level: player.level,
            cosmetics: player.cosmetics,
          }),
          text: validation.sanitizedText,
          sentAt: nowMs,
        };
        state.chatHistory = appendCappedHistory(
          state.chatHistory ?? [],
          chatMsg,
          ROOM_CHAT_MAX_HISTORY,
        );
        await this.saveState(state);
        this.broadcast({ type: "ROOM_CHAT_MESSAGE", message: chatMsg });
        return;
      }

      case "SHARE_TO_GLOBAL": {
        if (state.phase !== "LOBBY") {
          this.send(ws, {
            type: "CHAT_ERROR",
            message: "Undangan party hanya dapat dibagikan dari Lobby.",
          });
          return;
        }
        const activeCount = Object.values(state.players).filter(
          (p) => !p.dropped,
        ).length;
        if (activeCount >= MAX_PLAYERS) {
          this.send(ws, {
            type: "CHAT_ERROR",
            message: "Party sudah penuh (4/4).",
          });
          return;
        }
        const cooldown = checkRoomInviteCooldown(
          state.lastGlobalShareAt,
          nowMs,
        );
        if (!cooldown.allowed) {
          this.send(ws, {
            type: "CHAT_ERROR",
            message: `Tunggu ${Math.ceil(cooldown.retryAfterMs / 1000)} detik sebelum membagikan undangan lagi.`,
            retryAfterMs: cooldown.retryAfterMs,
          });
          return;
        }

        const host = state.players[state.hostCharacterId] ?? player;
        const globalChat = this.env.GLOBAL_CHAT_ROOM.get(
          this.env.GLOBAL_CHAT_ROOM.idFromName("global-main"),
        );
        const inviteRes = await globalChat.fetch(
          "https://internal/internal/invite",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              sender: buildSenderFromCosmetics({
                characterId: player.characterId,
                name: player.name,
                heroId: player.heroId,
                gender: player.gender,
                level: player.level,
                cosmetics: player.cosmetics,
              }),
              text: `Yuk gabung Co-op Boss Raid ${state.jlptLevel}!`,
              invite: {
                roomCode: state.code,
                roomType: "coop",
                jlptLevel: state.jlptLevel,
                label: "Co-op Boss Raid",
                difficulty: state.difficulty ?? "normal",
                playerCount: activeCount,
                maxPlayers: MAX_PLAYERS,
                hostName: host.name,
                expiresAt: nowMs + ROOM_INVITE_TTL_MS,
              },
            }),
          },
        );
        if (!inviteRes.ok) {
          this.send(ws, {
            type: "CHAT_ERROR",
            message: "Gagal membagikan undangan ke #cari-party.",
          });
          return;
        }

        state.lastGlobalShareAt = nowMs;
        await this.saveState(state);
        this.send(ws, { type: "GLOBAL_SHARE_OK", sharedAt: nowMs });
        this.broadcast(this.buildRoomStateMsg(state));
        return;
      }

      case "MUTE_ROOM_PLAYER": {
        if (state.hostCharacterId !== player.characterId) {
          this.send(ws, {
            type: "CHAT_ERROR",
            message: "Hanya Host yang dapat membisukan chat rekan tim.",
          });
          return;
        }
        if (msg.targetCharacterId === player.characterId) return;
        const target = state.players[msg.targetCharacterId];
        if (!target || target.dropped) return;

        target.chatMutedByHost = Boolean(msg.muted);
        const sysMsg = this.appendSystemChat(
          state,
          target.chatMutedByHost
            ? `${player.name} membisukan chat ${target.name} di room ini.`
            : `${player.name} membuka kembali chat ${target.name}.`,
          nowMs,
        );
        await this.saveState(state);
        await this.voice.handleHostMuteChange(
          this.toVoiceContext(state),
          this.toVoiceCallbacks(state),
          target.characterId,
          target.chatMutedByHost,
        );
        this.broadcast({ type: "ROOM_CHAT_MESSAGE", message: sysMsg });
        this.broadcast(this.buildRoomStateMsg(state));
        return;
      }

      case "KICK_PLAYER": {
        const target = state.players[msg.targetCharacterId];
        if (!target || target.dropped) return;
        const check = canHostKickImmediately({
          phase: state.phase,
          isHost: state.hostCharacterId === player.characterId,
          isTargetHost: state.hostCharacterId === target.characterId,
          targetSpamFlagged: Boolean(target.spamFlagged),
          targetConnected: target.connected,
          targetMissedRounds: target.consecutiveMissedRounds ?? 0,
        });
        if (!check.allowed) {
          this.send(ws, { type: "CHAT_ERROR", message: check.message });
          return;
        }

        await this.kickPlayerFromRoom(
          state,
          target.characterId,
          "host",
          state.phase === "LOBBY"
            ? `${player.name} mengeluarkan ${target.name} dari lobby.`
            : `${player.name} mengeluarkan ${target.name} (spam/AFK).`,
        );
        return;
      }

      case "VOTE_KICK": {
        const target = state.players[msg.targetCharacterId];
        if (!target || target.dropped) return;

        const currentVote =
          state.activeVoteKick &&
          state.activeVoteKick.targetCharacterId === target.characterId &&
          nowMs < state.activeVoteKick.expiresAt
            ? state.activeVoteKick
            : null;

        const evaluation = evaluateVoteKick({
          phase: state.phase,
          voterId: player.characterId,
          targetId: target.characterId,
          targetSpamFlagged: Boolean(target.spamFlagged),
          targetConnected: target.connected,
          targetMissedRounds: target.consecutiveMissedRounds ?? 0,
          activePlayers: Object.values(state.players).map((p) => ({
            characterId: p.characterId,
            dropped: p.dropped,
            connected: p.connected,
          })),
          existingVoterIds: currentVote?.voterIds ?? [],
        });
        if (!evaluation.ok) {
          this.send(ws, { type: "CHAT_ERROR", message: evaluation.message });
          return;
        }

        if (evaluation.passed) {
          state.activeVoteKick = null;
          this.broadcast({ type: "VOTE_KICK_UPDATE", voteKick: null });
          await this.kickPlayerFromRoom(
            state,
            target.characterId,
            "vote",
            `${target.name} dikeluarkan melalui Vote-Kick tim.`,
          );
          return;
        }

        const nextVote: VoteKickStateView = {
          targetCharacterId: target.characterId,
          targetName: target.name,
          voterIds: evaluation.voterIds,
          requiredVotes: evaluation.requiredVotes,
          startedAt: currentVote?.startedAt ?? nowMs,
          expiresAt: currentVote?.expiresAt ?? nowMs + VOTE_KICK_TTL_MS,
        };
        state.activeVoteKick = nextVote;
        if (!currentVote) {
          const sysMsg = this.appendSystemChat(
            state,
            `${player.name} memulai Vote-Kick terhadap ${target.name} (${nextVote.voterIds.length}/${nextVote.requiredVotes} suara).`,
            nowMs,
          );
          this.broadcast({ type: "ROOM_CHAT_MESSAGE", message: sysMsg });
        }
        await this.saveState(state);
        await this.scheduleNextAlarm(state);
        this.broadcast({ type: "VOTE_KICK_UPDATE", voteKick: nextVote });
        this.broadcast(this.buildRoomStateMsg(state));
        return;
      }

      case "LEAVE_ROOM":
        await this.dropPlayer(state, player.characterId);
        try {
          ws.close(1000, "LEFT_ROOM");
        } catch {
          // Koneksi WebSocket klien sudah tertutup setelah keluar dari room
        }
        return;
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const meta = ws.deserializeAttachment() as SocketMeta | null;
    if (!meta?.characterId) return;
    if (this.hasOtherOpenSocket(meta.characterId, ws)) return;
    const state = await this.loadState();
    if (!state) return;
    const player = state.players[meta.characterId];
    if (!player) return;

    player.connected = false;
    player.disconnectDeadlineAt = Date.now() + RECONNECT_GRACE_MS;
    await this.saveState(state);
    await this.scheduleNextAlarm(state);
    this.broadcast(this.buildRoomStateMsg(state));
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }

  async alarm(): Promise<void> {
    const state = await this.loadState();
    if (!state) return;
    const nowMs = Date.now();

    // Cek pemain yang melewati grace period reconnect 15 detik
    for (const p of Object.values(state.players)) {
      if (
        !p.connected &&
        !p.dropped &&
        p.disconnectDeadlineAt &&
        nowMs >= p.disconnectDeadlineAt
      ) {
        await this.dropPlayer(state, p.characterId);
      }
    }

    if (state.activeVoteKick && nowMs >= state.activeVoteKick.expiresAt) {
      state.activeVoteKick = null;
      await this.saveState(state);
      this.broadcast({ type: "VOTE_KICK_UPDATE", voteKick: null });
      this.broadcast(this.buildRoomStateMsg(state));
    }

    if (state.phase === "COUNTDOWN" && state.countdownEndsAt) {
      const secLeft = Math.ceil((state.countdownEndsAt - nowMs) / 1000);
      if (secLeft <= 0) {
        await this.startNextRound(state);
        return;
      }
      if (secLeft < state.lastCountdownSecSent) {
        state.lastCountdownSecSent = secLeft;
        await this.saveState(state);
        this.broadcast({ type: "COUNTDOWN", sec: secLeft });
      }
      await this.scheduleNextAlarm(state);
      return;
    }

    if (
      state.phase === "ROUND_ACTIVE" &&
      state.roundEndsAt &&
      nowMs >= state.roundEndsAt
    ) {
      await this.completeActiveRound(state);
      return;
    }

    if (
      state.phase === "ROUND_REVEAL" &&
      state.revealEndsAt &&
      nowMs >= state.revealEndsAt
    ) {
      const alivePlayers = Object.values(state.players).filter(
        (p) => !p.dropped && p.hp > 0,
      );
      const outOfRounds = state.currentRoundIndex + 1 >= state.questions.length;

      // Transisi Wave 1 (Mini-Boss) -> Wave 2 (Mega Raid Boss) pada Difficulty Sulit/Ekstrem
      if (
        state.boss.hp <= 0 &&
        state.currentWave < state.totalWaves &&
        alivePlayers.length > 0 &&
        !outOfRounds
      ) {
        state.currentWave += 1;
        const activeCount = Object.values(state.players).filter(
          (p) => !p.dropped,
        ).length;
        state.boss = this.buildBossForWave(
          state.jlptLevel,
          state.difficulty ?? "normal",
          Math.max(MIN_PLAYERS, activeCount),
          state.currentWave,
        );
        for (const p of Object.values(state.players)) {
          if (!p.dropped && p.hp > 0) {
            p.hp = Math.min(p.maxHp, p.hp + COOP_WAVE_CLEAR_HEAL);
          }
        }
        await this.saveState(state);
        this.broadcast({
          type: "WAVE_TRANSITION",
          waveNumber: state.currentWave,
          totalWaves: state.totalWaves,
          healedAmount: COOP_WAVE_CLEAR_HEAL,
          boss: state.boss,
          players: Object.values(state.players).map((p) =>
            this.toPlayerView(p, state),
          ),
        });
        state.currentRoundIndex += 1;
        await this.startNextRound(state);
        return;
      }

      const finalBossDead =
        state.boss.hp <= 0 && state.currentWave >= state.totalWaves;
      const reachedEnd =
        finalBossDead || alivePlayers.length === 0 || outOfRounds;

      if (reachedEnd) {
        await this.finishMatch(state);
      } else {
        state.currentRoundIndex += 1;
        await this.startNextRound(state);
      }
      return;
    }

    const connectedCount = Object.values(state.players).filter(
      (p) => p.connected,
    ).length;
    if (
      (state.phase === "LOBBY" || state.phase === "MATCH_ENDED") &&
      connectedCount === 0 &&
      nowMs - state.lastActivityAt >= IDLE_DESTROY_MS
    ) {
      await this.syncPublicListing({ ...state, isPublic: false });
      await this.voice.teardownAll(
        this.toVoiceContext(state),
        this.toVoiceCallbacks(state),
      );
      await this.ctx.storage.deleteAll();
      this.state = null;
      return;
    }

    await this.voice.handleAlarmTick(
      this.toVoiceContext(state),
      this.toVoiceCallbacks(state),
    );
    await this.scheduleNextAlarm(state);
  }

  private appendSystemChat(
    state: StoredRoomState,
    text: string,
    nowMs = Date.now(),
  ): RoomChatMessageItem {
    const sysMsg: RoomChatMessageItem = {
      id: `rc-sys-${crypto.randomUUID()}`,
      kind: "system",
      sender: null,
      text,
      sentAt: nowMs,
    };
    state.chatHistory = appendCappedHistory(
      state.chatHistory ?? [],
      sysMsg,
      ROOM_CHAT_MAX_HISTORY,
    );
    return sysMsg;
  }

  private async kickPlayerFromRoom(
    state: StoredRoomState,
    targetId: string,
    by: "host" | "vote",
    reason: string,
  ): Promise<void> {
    const kickedList = state.kickedCharacterIds ?? [];
    if (!kickedList.includes(targetId)) {
      kickedList.push(targetId);
      state.kickedCharacterIds = kickedList;
    }

    const sysMsg = this.appendSystemChat(state, reason);

    await this.voice.teardownParticipant(
      this.toVoiceContext(state),
      this.toVoiceCallbacks(state),
      targetId,
      {
        notifyReason: "kicked",
        notifyMessage:
          "Koneksi suara diputus karena kamu dikeluarkan dari room.",
      },
    );

    for (const ws of this.ctx.getWebSockets()) {
      const meta = ws.deserializeAttachment() as SocketMeta | null;
      if (meta?.characterId !== targetId) continue;
      this.send(ws, { type: "KICKED", reason, by });
      try {
        ws.close(WS_CLOSE_KICKED, "KICKED");
      } catch {
        // Koneksi WebSocket target sudah tertutup sebelum proses kick selesai
      }
    }

    await this.dropPlayer(state, targetId);
    this.broadcast({ type: "ROOM_CHAT_MESSAGE", message: sysMsg });
  }

  private async dropPlayer(
    state: StoredRoomState,
    characterId: string,
  ): Promise<void> {
    const player = state.players[characterId];
    if (!player || player.dropped) return;

    player.connected = false;
    player.disconnectDeadlineAt = null;

    await this.voice.teardownParticipant(
      this.toVoiceContext(state),
      this.toVoiceCallbacks(state),
      characterId,
    );

    if (state.activeVoteKick) {
      if (state.activeVoteKick.targetCharacterId === characterId) {
        state.activeVoteKick = null;
        this.broadcast({ type: "VOTE_KICK_UPDATE", voteKick: null });
      } else {
        const filteredVoters = state.activeVoteKick.voterIds.filter(
          (id) => id !== characterId,
        );
        if (filteredVoters.length !== state.activeVoteKick.voterIds.length) {
          state.activeVoteKick = {
            ...state.activeVoteKick,
            voterIds: filteredVoters,
          };
          this.broadcast({
            type: "VOTE_KICK_UPDATE",
            voteKick: state.activeVoteKick,
          });
        }
      }
    }

    if (state.phase === "LOBBY") {
      delete state.players[characterId];
      const remaining = Object.values(state.players);
      if (state.hostCharacterId === characterId && remaining[0]) {
        state.hostCharacterId = remaining[0].characterId;
      }
      await this.syncPublicListing(state);
    } else if (state.phase !== "MATCH_ENDED") {
      player.dropped = true;
      if (state.hostCharacterId === characterId) {
        const remainingConnected = Object.values(state.players).filter(
          (p) => !p.dropped && p.connected,
        );
        const remainingAny = Object.values(state.players).filter(
          (p) => !p.dropped,
        );
        const nextHost = remainingConnected[0] ?? remainingAny[0];
        if (nextHost) {
          state.hostCharacterId = nextHost.characterId;
        }
      }
      if (state.boss.hp > 0) {
        state.boss.hp = applyBossDisconnectDiscount(
          state.boss.hp,
          state.boss.maxHp,
        );
        this.broadcast({
          type: "BOSS_HP_ADJUSTED",
          reason: `${player.name} keluar — sisa HP Boss berkurang 25%`,
          boss: state.boss,
        });
      }
    }

    const mm = this.env.MATCHMAKER.get(
      this.env.MATCHMAKER.idFromName("global"),
    );
    await mm
      .fetch("https://internal/release-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ characterId, roomCode: state.code }),
      })
      .catch(() => {
        // Kegagalan pelepas sesi Matchmaker tidak boleh menggagalkan drop pemain
      });

    await this.saveState(state);
    this.broadcast(this.buildRoomStateMsg(state));

    if (state.phase === "ROUND_ACTIVE") {
      const remainingActive = Object.values(state.players).filter(
        (p) => !p.dropped,
      );
      if (remainingActive.length === 0) {
        await this.finishMatch(state);
      } else if (
        remainingActive.every((p) =>
          Boolean(state.answersThisRound[p.characterId]),
        )
      ) {
        await this.completeActiveRound(state);
      }
    }
  }

  private async startNextRound(state: StoredRoomState): Promise<void> {
    const q = state.questions[state.currentRoundIndex];
    if (!q) {
      await this.finishMatch(state);
      return;
    }

    const nowMs = Date.now();
    state.phase = "ROUND_ACTIVE";
    state.roundTimeLimitMs = getCoopTimeLimitMs(
      state.jlptLevel,
      state.difficulty ?? "normal",
    );
    state.currentRoundId = `r${state.currentRoundIndex + 1}-${crypto.randomUUID().slice(0, 8)}`;
    state.roundStartedAt = nowMs;
    state.roundEndsAt = nowMs + state.roundTimeLimitMs;
    state.answersThisRound = {};
    state.lastReveal = null;

    await this.saveState(state);
    const view = this.toActiveRoundView(state);
    if (view) {
      this.broadcast({ type: "ROUND_START", round: view });
    }
    await this.scheduleNextAlarm(state);
  }

  private async completeActiveRound(state: StoredRoomState): Promise<void> {
    const q = state.questions[state.currentRoundIndex];
    if (!q || !state.currentRoundId) return;

    const participants = Object.values(state.players).filter((p) => !p.dropped);
    const diffProfile = getCoopDifficultyProfile(state.difficulty ?? "normal");
    for (const p of participants) {
      p.consecutiveMissedRounds = state.answersThisRound[p.characterId]
        ? 0
        : (p.consecutiveMissedRounds ?? 0) + 1;
    }

    const resolution = resolveCoopRound({
      players: participants.map((p) => {
        const ans = state.answersThisRound[p.characterId];
        return {
          characterId: p.characterId,
          hp: p.hp,
          maxHp: p.maxHp,
          atk: p.atk,
          cheerStreak: p.cheerStreak,
          fastCorrectStreak: p.fastCorrectStreak,
          suspiciousSpeedFlag: p.suspiciousSpeedFlag,
          answerIndex: ans?.selectedIndex ?? null,
          answerMs: ans?.answerMs ?? null,
        };
      }),
      correctIndex: q.correctIndex,
      timeLimitMs: state.roundTimeLimitMs,
      bossHp: state.boss.hp,
      bossMaxHp: state.boss.maxHp,
      bossEnraged: state.boss.enraged,
      bossShieldRoundsLeft: state.boss.shieldRoundsLeft,
      canEnrage: state.boss.tier === "mega_boss",
      enrageThresholdRatio: diffProfile.enrageThresholdRatio,
    });

    for (const upd of resolution.updatedPlayers) {
      const p = state.players[upd.characterId];
      if (!p) continue;
      p.hp = upd.hp;
      p.cheerStreak = upd.cheerStreak;
      p.fastCorrectStreak = upd.fastCorrectStreak;
      p.suspiciousSpeedFlag = upd.suspiciousSpeedFlag;
    }

    for (const out of resolution.outcomes) {
      const p = state.players[out.characterId];
      if (!p) continue;
      p.totalDamage += out.damageDealt;
      if (out.isCorrect) {
        p.correctCount += 1;
        if (out.isCritical) p.critCount += 1;
        if (out.answerMs !== null) p.correctAnswerMsSum += out.answerMs;
        if (out.revived) p.revivesGiven += 1;
      } else {
        p.wrongCount += 1;
        if (!p.mistakes.some((m) => m.cardKey === q.cardKey)) {
          p.mistakes.push({
            cardKey: q.cardKey,
            sourceType: q.sourceType,
            sourceId: q.sourceId,
            direction: q.direction,
            jlptLevel: q.jlptLevel,
            prompt: q.prompt,
            subPrompt: q.subPrompt,
            revealedAnswerText: q.options[q.correctIndex],
            explanation: q.explanation,
          });
        }
      }
    }

    state.boss.hp = resolution.bossHpAfter;
    state.boss.enraged = resolution.bossEnragedAfter;
    state.boss.shieldRoundsLeft = resolution.bossShieldRoundsAfter;

    const waveCleared =
      resolution.bossHpAfter <= 0 && state.currentWave < state.totalWaves;
    const nextWaveBossName = waveCleared
      ? getWeeklyRaidBossInfo().name
      : undefined;

    const reveal: RoundRevealView = {
      roundId: state.currentRoundId,
      revealedAnswerIndex: q.correctIndex,
      revealedAnswerText: q.options[q.correctIndex],
      explanation: q.explanation,
      allOutSlash: resolution.allOutSlash,
      enrageTriggered: resolution.enrageTriggered,
      shieldBroken: resolution.shieldBroken,
      waveCleared,
      nextWaveBossName,
      bossHpAfter: resolution.bossHpAfter,
      outcomes: resolution.outcomes,
    };

    state.phase = "ROUND_REVEAL";
    state.lastReveal = reveal;
    state.revealEndsAt = Date.now() + REVEAL_DURATION_MS;

    await this.saveState(state);
    this.broadcast({
      type: "ROUND_REVEAL",
      reveal,
      players: Object.values(state.players).map((p) =>
        this.toPlayerView(p, state),
      ),
      boss: state.boss,
    });
    await this.scheduleNextAlarm(state);
  }

  private async finishMatch(state: StoredRoomState): Promise<void> {
    const won = state.boss.hp <= 0 && state.currentWave >= state.totalWaves;
    const diff = state.difficulty ?? "normal";
    const roundsPlayed = Math.min(
      state.questions.length,
      state.currentRoundIndex + 1,
    );
    const allPlayers = Object.values(state.players);
    const mvpAwards = assignCoopMvpAwards(
      allPlayers
        .filter((p) => !p.dropped)
        .map((p) => ({
          characterId: p.characterId,
          totalDamage: p.totalDamage,
          correctCount: p.correctCount,
          wrongCount: p.wrongCount,
          avgCorrectMs:
            p.correctCount > 0 ? p.correctAnswerMsSum / p.correctCount : null,
          revivesGiven: p.revivesGiven,
        })),
    );

    const customIds = state.customLessonIds ?? [];
    const isPracticeSubset = isPracticeSubsetCount(customIds.length);
    const finalizePayload = {
      matchId: state.matchId,
      mode: "coop_raid" as const,
      jlptLevel: state.jlptLevel,
      difficulty: diff,
      roundsPlayed,
      isPracticeSubset,
      participants: allPlayers.map((p) => ({
        characterId: p.characterId,
        won: won && !p.dropped,
        correctCount: p.correctCount,
        wrongCount: p.wrongCount,
        totalDamage: p.totalDamage,
        hasMvpAward: mvpAwards.has(p.characterId),
        mvpLabel: mvpAwards.get(p.characterId) ?? null,
        suspiciousSpeedFlag: p.suspiciousSpeedFlag,
        usedConsumables: {
          onigiri: p.onigiriUsed,
          timeScroll: p.timeScrollUsed,
        },
        mistakes: p.mistakes,
      })),
    };

    const serverResults = await this.callFinalize(finalizePayload);

    const summaryPlayers: FinalizedPlayerSummary[] = allPlayers.map((p) => {
      const res = serverResults[p.characterId];
      return {
        characterId: p.characterId,
        name: p.name,
        totalDamage: p.totalDamage,
        correctCount: p.correctCount,
        wrongCount: p.wrongCount,
        mvpLabel: mvpAwards.get(p.characterId) ?? null,
        expGained: res?.expGained ?? 0,
        coinsGained: res?.coinsGained ?? 0,
        honorTokensGained: res?.honorTokensGained ?? 0,
        mvpBonusTokens: res?.mvpBonusTokens ?? 0,
        dailyFirstClearApplied: res?.dailyFirstClearApplied ?? false,
        leveledUp: res?.leveledUp ?? false,
        newLevel: res?.newLevel ?? p.level,
        mistakes: p.mistakes,
      };
    });

    const summary: MatchSummaryPayload = {
      matchId: state.matchId,
      jlptLevel: state.jlptLevel,
      difficulty: diff,
      won,
      roundsPlayed,
      customLessonCount: customIds.length,
      isPracticeSubset,
      players: summaryPlayers,
    };

    state.phase = "MATCH_ENDED";
    state.matchSummary = summary;
    state.lastActivityAt = Date.now();
    await this.saveState(state);
    await this.syncPublicListing(state);
    await this.scheduleNextAlarm(state);
    this.broadcast({ type: "MATCH_SUMMARY", summary });
  }

  private async fetchQuestions(
    jlptLevel: JlptLevel,
    category: CoopCategory,
    customLessonIds: readonly string[],
    difficulty: MpDifficulty = "normal",
  ): Promise<InternalQuestionItem[]> {
    const payload: Record<string, unknown> = {
      jlptLevel,
      category,
      difficulty,
      progressive: true,
      count: getCoopMaxRounds(difficulty),
    };
    if (customLessonIds.length >= 5) {
      payload.customLessonIds = [...customLessonIds];
    }
    const res = await postInternalApi(
      this.env,
      "/api/internal/multiplayer/questions",
      payload,
      "CoopRaidRoom",
    );
    if (!res) return [];
    const json = (await res.json()) as { questions?: InternalQuestionItem[] };
    return Array.isArray(json.questions) ? json.questions : [];
  }

  private async callFinalize(payload: unknown): Promise<
    Record<
      string,
      {
        expGained: number;
        coinsGained: number;
        honorTokensGained: number;
        mvpBonusTokens: number;
        dailyFirstClearApplied: boolean;
        leveledUp: boolean;
        newLevel: number;
      }
    >
  > {
    const res = await postInternalApi(
      this.env,
      "/api/internal/multiplayer/finalize",
      payload,
      "CoopRaidRoom",
    );
    if (!res) return {};
    const json = (await res.json()) as {
      results?: Record<
        string,
        {
          expGained: number;
          coinsGained: number;
          honorTokensGained: number;
          mvpBonusTokens: number;
          dailyFirstClearApplied: boolean;
          leveledUp: boolean;
          newLevel: number;
        }
      >;
    };
    return json.results ?? {};
  }
}
