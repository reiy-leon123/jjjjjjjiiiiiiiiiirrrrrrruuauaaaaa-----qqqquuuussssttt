import {
  calculateRoomMuteDurationMs,
  type RecentChatMessage,
  validateChatMessage,
} from "../lib/chat-moderation";
import {
  appendCappedHistory,
  buildSenderFromCosmetics,
  checkRoomInviteCooldown,
  formatMultiplayerEmoteChatText,
  ROOM_CHAT_MAX_HISTORY,
  ROOM_INVITE_TTL_MS,
  WS_CLOSE_KICKED,
} from "../lib/chat-room-logic";
import {
  getRankNameForMmr,
  getVersusStartingHp,
  getVersusTimeLimitMs,
  normalizeMpDifficulty,
  resolveVersusRound,
  sanitizeCustomLessonIds,
  VERSUS_MAX_CONSECUTIVE_TIMEOUTS,
  VERSUS_RANKED_ROUNDS,
} from "../lib/combat";
import { simulateGhostRoundAnswer } from "../lib/ghost";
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
  Env,
  GhostOpponentProfile,
  HeroId,
  InternalQuestionItem,
  JlptLevel,
  MultiplayerChatClaims,
  RoomChatMessageItem,
  VerifiedMistakeItem,
  VerifiedTicketPayload,
  VersusActiveRoundView,
  VersusClientToServerMessage,
  VersusFinalizedPlayerSummary,
  VersusFriendlyConfig,
  VersusMatchSummaryPayload,
  VersusMode,
  VersusPlayerView,
  VersusRoomPhase,
  VersusRoundRevealView,
  VersusServerToClientMessage,
  VersusWinReason,
  VoiceRoomPersistedState,
} from "../types";

const MAX_PAYLOAD_BYTES = 2048;
const MAX_CONFIG_PAYLOAD_BYTES = 16_384;
const RECONNECT_GRACE_MS = 15_000;
const OPPONENT_JOIN_TIMEOUT_MS = 25_000;
const IDLE_DESTROY_MS = 3 * 60_000;
const EMOTE_COOLDOWN_MS = 2_000;
const REVEAL_DURATION_MS = 2_800;
const COUNTDOWN_MS = 3_000;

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

interface InternalVersusPlayer {
  characterId: string;
  name: string;
  heroId?: HeroId;
  gender: "male" | "female";
  level: number;
  mmr: number;
  isShadow: boolean;
  hp: number;
  maxHp: number;
  ready: boolean;
  connected: boolean;
  dropped: boolean;
  disconnectDeadlineAt: number | null;
  lastEmoteAt: number;
  correctStreak: number;
  overdrive: boolean;
  consecutiveTimeouts: number;
  fastCorrectStreak: number;
  suspiciousSpeedFlag: boolean;
  totalDamage: number;
  correctCount: number;
  wrongCount: number;
  critCount: number;
  chatMutedByHost?: boolean;
  chatAutoMutedUntil?: number | null;
  chatStrikeCount?: number;
  spamFlagged?: boolean;
  recentChatMessages?: RecentChatMessage[];
  chatClaims?: MultiplayerChatClaims;
  roundTimings: Array<{ correct: boolean; answerMs: number }>;
  mistakes: VerifiedMistakeItem[];
  cosmetics: VerifiedTicketPayload["cosmetics"];
}

interface StoredVersusState {
  initialized: boolean;
  code: string;
  matchId: string;
  mode: VersusMode;
  phase: VersusRoomPhase;
  jlptLevel: JlptLevel;
  friendlyConfig: VersusFriendlyConfig | null;
  totalRounds: number;
  hostCharacterId: string;
  expectedRealIds: string[];
  isShadowMatch: boolean;
  ghostProfile: GhostOpponentProfile | null;
  ghostScheduledAnswer: {
    selectedIndex: 0 | 1 | 2 | 3;
    answerMs: number;
    triggerAt: number;
  } | null;
  players: Record<string, InternalVersusPlayer>;
  questions: InternalQuestionItem[];
  currentRoundIndex: number;
  currentRoundId: string | null;
  isSuddenDeath: boolean;
  roundStartedAt: number | null;
  roundEndsAt: number | null;
  roundTimeLimitMs: number;
  answersThisRound: Record<string, { selectedIndex: number; answerMs: number }>;
  pendingWalkoverWinnerId: string | null;
  pendingSuddenDeathWinnerId: string | null;
  countdownEndsAt: number | null;
  lastCountdownSecSent: number;
  revealEndsAt: number | null;
  lastReveal: VersusRoundRevealView | null;
  rematchRequestedBy: string[];
  matchSummary: VersusMatchSummaryPayload | null;
  chatHistory?: RoomChatMessageItem[];
  kickedCharacterIds?: string[];
  lastGlobalShareAt?: number | null;
  opponentJoinDeadlineAt: number | null;
  voice?: VoiceRoomPersistedState;
  lastActivityAt: number;
}

interface SocketMeta {
  characterId: string;
}

export class VersusRoom implements DurableObject {
  private readonly ctx: DurableObjectState;
  private readonly env: Env;
  private readonly voice: RoomVoiceController;
  private state: StoredVersusState | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    this.ctx = ctx;
    this.env = env;
    this.voice = new RoomVoiceController(env, "VersusRoom");
  }

  private ensureVoiceState(state: StoredVersusState): VoiceRoomPersistedState {
    if (!state.voice) {
      state.voice = createEmptyVoiceRoomState();
    }
    return state.voice;
  }

  private toVoiceContext(state: StoredVersusState): VoiceRoomContext {
    return {
      roomCode: state.code,
      roomType:
        state.mode === "versus_friendly" ? "versus_friendly" : "versus_ranked",
      isPublicCoop: false,
      phase: state.phase,
      lastActivityAt: state.lastActivityAt,
      players: state.players,
      voice: this.ensureVoiceState(state),
    };
  }

  private toVoiceCallbacks(state: StoredVersusState): VoiceRoomCallbacks {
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

  private async loadState(): Promise<StoredVersusState | null> {
    if (this.state) return this.state;
    const saved = await this.ctx.storage.get<StoredVersusState>("versus_state");
    this.state = saved ?? null;
    return this.state;
  }

  private async saveState(state: StoredVersusState): Promise<void> {
    this.state = state;
    await this.ctx.storage.put("versus_state", state);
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

  private toPlayerView(
    p: InternalVersusPlayer,
    state: StoredVersusState,
  ): VersusPlayerView {
    return {
      characterId: p.characterId,
      name: p.name,
      heroId: p.heroId,
      gender: p.gender,
      level: p.level,
      mmr: p.mmr,
      isShadow: p.isShadow,
      hp: p.hp,
      maxHp: p.maxHp,
      ready: p.ready,
      connected: p.connected,
      dropped: p.dropped,
      hasAnswered: Boolean(state.answersThisRound[p.characterId]),
      correctStreak: p.correctStreak,
      overdrive: p.overdrive,
      consecutiveTimeouts: p.consecutiveTimeouts,
      totalDamage: p.totalDamage,
      correctCount: p.correctCount,
      wrongCount: p.wrongCount,
      critCount: p.critCount,
      chatMuted:
        Boolean(p.chatMutedByHost) ||
        Boolean(p.chatAutoMutedUntil && p.chatAutoMutedUntil > Date.now()),
      spamFlagged: Boolean(p.spamFlagged),
      cosmetics: p.cosmetics,
    };
  }

  private toActiveRoundView(
    state: StoredVersusState,
  ): VersusActiveRoundView | null {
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
      totalRounds: state.totalRounds,
      prompt: q.prompt,
      subPrompt: q.subPrompt,
      options: q.options,
      category: q.category,
      timeLimitMs: state.roundTimeLimitMs,
      endsAt: state.roundEndsAt,
      isSuddenDeath: state.isSuddenDeath,
      audioUrl: q.audioUrl ?? null,
      direction: q.direction,
    };
  }

  private buildRoomStateMsg(
    state: StoredVersusState,
  ): VersusServerToClientMessage {
    return {
      type: "VERSUS_ROOM_STATE",
      code: state.code,
      mode: state.mode,
      phase: state.phase,
      jlptLevel: state.jlptLevel,
      friendlyConfig: state.friendlyConfig,
      hostCharacterId: state.hostCharacterId,
      isShadowMatch: state.isShadowMatch,
      players: Object.values(state.players).map((p) =>
        this.toPlayerView(p, state),
      ),
      countdownSec: state.countdownEndsAt
        ? Math.max(0, Math.ceil((state.countdownEndsAt - Date.now()) / 1000))
        : 0,
      activeRound: this.toActiveRoundView(state),
      roundReveal: state.lastReveal,
      rematchRequestedBy: state.rematchRequestedBy,
      matchSummary: state.matchSummary,
      chatEnabled: state.mode === "versus_friendly",
      chatHistory:
        state.mode === "versus_friendly" ? (state.chatHistory ?? []) : [],
      lastGlobalShareAt: state.lastGlobalShareAt ?? null,
      voiceEnabled:
        state.mode === "versus_friendly" &&
        this.voice.isEnabled("versus_friendly"),
      voiceCapReached:
        state.mode === "versus_friendly" && Boolean(state.voice?.capReached),
      voiceParticipants:
        state.mode === "versus_friendly"
          ? this.voice.buildParticipantViews(this.toVoiceContext(state))
          : [],
    };
  }

  private broadcast(msg: VersusServerToClientMessage): void {
    const raw = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(raw);
      } catch {
        // Socket sudah tertutup
      }
    }
  }

  private send(ws: WebSocket, msg: VersusServerToClientMessage): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Socket sudah tertutup
    }
  }

  private isAllowedEmote(p: InternalVersusPlayer, emoteId: string): boolean {
    if (DEFAULT_EMOTES.has(emoteId)) return true;
    for (const packId of p.cosmetics.unlockedEmotePacks) {
      if (EMOTE_PACK_IDS[packId]?.includes(emoteId)) return true;
    }
    return false;
  }

  private makeRealPlayer(
    ticket: VerifiedTicketPayload,
    jlptLevel: JlptLevel,
    startingHp: number,
    ready: boolean,
  ): InternalVersusPlayer {
    return {
      characterId: ticket.characterId,
      name: ticket.name,
      heroId: ticket.heroId,
      gender: ticket.gender,
      level: ticket.level,
      mmr: Math.max(0, Math.floor(ticket.mmrByJlpt?.[jlptLevel] ?? 0)),
      isShadow: false,
      hp: startingHp,
      maxHp: startingHp,
      ready,
      connected: false,
      dropped: false,
      disconnectDeadlineAt: null,
      lastEmoteAt: 0,
      correctStreak: 0,
      overdrive: false,
      consecutiveTimeouts: 0,
      fastCorrectStreak: 0,
      suspiciousSpeedFlag: false,
      totalDamage: 0,
      correctCount: 0,
      wrongCount: 0,
      critCount: 0,
      chatClaims: ticket.chat,
      roundTimings: [],
      mistakes: [],
      cosmetics: ticket.cosmetics,
    };
  }

  private makeShadowPlayer(
    ghost: GhostOpponentProfile,
    startingHp: number,
  ): InternalVersusPlayer {
    return {
      characterId: ghost.characterId,
      name: ghost.name,
      heroId: ghost.heroId,
      gender: ghost.gender,
      level: 1,
      mmr: ghost.mmr,
      isShadow: true,
      hp: startingHp,
      maxHp: startingHp,
      ready: true,
      connected: true,
      dropped: false,
      disconnectDeadlineAt: null,
      lastEmoteAt: 0,
      correctStreak: 0,
      overdrive: false,
      consecutiveTimeouts: 0,
      fastCorrectStreak: 0,
      suspiciousSpeedFlag: false,
      totalDamage: 0,
      correctCount: 0,
      wrongCount: 0,
      critCount: 0,
      roundTimings: [],
      mistakes: [],
      cosmetics: ghost.cosmetics,
    };
  }

  private async scheduleNextAlarm(state: StoredVersusState): Promise<void> {
    const deadlines: number[] = [];
    const nowMs = Date.now();

    if (state.phase === "WAITING_OPPONENT" && state.opponentJoinDeadlineAt) {
      deadlines.push(state.opponentJoinDeadlineAt);
    } else if (state.phase === "COUNTDOWN" && state.countdownEndsAt) {
      deadlines.push(Math.min(state.countdownEndsAt, nowMs + 1000));
    } else if (state.phase === "ROUND_ACTIVE" && state.roundEndsAt) {
      deadlines.push(state.roundEndsAt);
      if (state.ghostScheduledAnswer) {
        deadlines.push(state.ghostScheduledAnswer.triggerAt);
      }
    } else if (state.phase === "ROUND_REVEAL" && state.revealEndsAt) {
      deadlines.push(state.revealEndsAt);
    }

    for (const p of Object.values(state.players)) {
      if (!p.isShadow && !p.connected && !p.dropped && p.disconnectDeadlineAt) {
        deadlines.push(p.disconnectDeadlineAt);
      }
    }

    if (state.phase === "LOBBY" || state.phase === "MATCH_ENDED") {
      deadlines.push(state.lastActivityAt + IDLE_DESTROY_MS);
    }

    if (state.mode === "versus_friendly") {
      const voiceDeadline = this.voice.getNextAlarmDeadline(
        this.toVoiceContext(state),
      );
      if (voiceDeadline) {
        deadlines.push(voiceDeadline);
      }
    }

    if (deadlines.length > 0) {
      const next = Math.max(nowMs + 50, Math.min(...deadlines));
      await this.ctx.storage.setAlarm(next);
    }
  }

  private async fetchQuestions(
    state: StoredVersusState,
  ): Promise<InternalQuestionItem[]> {
    const category =
      state.mode === "versus_friendly" &&
      state.friendlyConfig?.modifier === "kanji_only"
        ? "kanji"
        : state.mode === "versus_friendly" &&
            state.friendlyConfig?.modifier === "listening"
          ? "listening"
          : "mixed";
    const payload: Record<string, unknown> = {
      jlptLevel: state.jlptLevel,
      category,
      difficulty:
        state.mode === "versus_friendly"
          ? normalizeMpDifficulty(state.friendlyConfig?.difficulty)
          : "normal",
      progressive: true,
      count: Math.min(20, state.totalRounds + 1),
    };
    const customIds = state.friendlyConfig?.customLessonIds ?? [];
    if (state.mode === "versus_friendly" && customIds.length >= 5) {
      payload.customLessonIds = customIds;
    }
    const res = await postInternalApi(
      this.env,
      "/api/internal/multiplayer/questions",
      payload,
      "VersusRoom",
    );
    if (!res) return [];
    const json = (await res.json()) as { questions?: InternalQuestionItem[] };
    return Array.isArray(json.questions) ? json.questions : [];
  }

  private async beginCountdown(state: StoredVersusState): Promise<boolean> {
    const fetched = await this.fetchQuestions(state);
    if (fetched.length < Math.min(5, state.totalRounds)) {
      this.broadcast({
        type: "ERROR",
        message: "Gagal memuat bank soal dari server utama.",
      });
      return false;
    }

    const nowMs = Date.now();
    state.questions = fetched;
    state.phase = "COUNTDOWN";
    state.countdownEndsAt = nowMs + COUNTDOWN_MS;
    state.lastCountdownSecSent = 3;
    state.currentRoundIndex = 0;
    state.isSuddenDeath = false;
    state.pendingWalkoverWinnerId = null;
    state.pendingSuddenDeathWinnerId = null;
    state.ghostScheduledAnswer = null;
    state.answersThisRound = {};
    state.lastReveal = null;
    state.matchSummary = null;
    state.rematchRequestedBy = [];
    state.opponentJoinDeadlineAt = null;
    state.roundTimeLimitMs = getVersusTimeLimitMs(
      state.jlptLevel,
      state.mode,
      state.friendlyConfig,
    );

    const startHp = getVersusStartingHp(
      state.mode,
      state.friendlyConfig?.modifier,
    );
    for (const p of Object.values(state.players)) {
      p.hp = startHp;
      p.maxHp = startHp;
      p.correctStreak = 0;
      p.overdrive = false;
      p.consecutiveTimeouts = 0;
      p.fastCorrectStreak = 0;
      p.suspiciousSpeedFlag = false;
      p.totalDamage = 0;
      p.correctCount = 0;
      p.wrongCount = 0;
      p.critCount = 0;
      p.roundTimings = [];
      p.mistakes = [];
    }

    await this.saveState(state);
    this.broadcast(this.buildRoomStateMsg(state));
    this.broadcast({ type: "COUNTDOWN", sec: 3 });
    await this.scheduleNextAlarm(state);
    return true;
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/init-ranked" && request.method === "POST") {
      const body = (await request.json()) as {
        code: string;
        jlptLevel: JlptLevel;
        players: VerifiedTicketPayload[];
        shadowOpponent?: GhostOpponentProfile;
      };
      const existing = await this.loadState();
      if (existing?.initialized) {
        return Response.json({ ok: true, code: existing.code });
      }

      const nowMs = Date.now();
      const startHp = getVersusStartingHp("versus_ranked");
      const players: Record<string, InternalVersusPlayer> = {};
      const expectedRealIds: string[] = [];

      for (const ticket of body.players) {
        players[ticket.characterId] = this.makeRealPlayer(
          ticket,
          body.jlptLevel,
          startHp,
          true,
        );
        expectedRealIds.push(ticket.characterId);
      }

      const isShadowMatch = Boolean(body.shadowOpponent);
      if (body.shadowOpponent) {
        players[body.shadowOpponent.characterId] = this.makeShadowPlayer(
          body.shadowOpponent,
          startHp,
        );
      }

      const state: StoredVersusState = {
        initialized: true,
        code: body.code,
        matchId: `versus-${crypto.randomUUID()}`,
        mode: "versus_ranked",
        phase: "WAITING_OPPONENT",
        jlptLevel: body.jlptLevel,
        friendlyConfig: null,
        totalRounds: VERSUS_RANKED_ROUNDS,
        hostCharacterId: expectedRealIds[0] ?? "",
        expectedRealIds,
        isShadowMatch,
        ghostProfile: body.shadowOpponent ?? null,
        ghostScheduledAnswer: null,
        players,
        questions: [],
        currentRoundIndex: 0,
        currentRoundId: null,
        isSuddenDeath: false,
        roundStartedAt: null,
        roundEndsAt: null,
        roundTimeLimitMs: getVersusTimeLimitMs(body.jlptLevel, "versus_ranked"),
        answersThisRound: {},
        pendingWalkoverWinnerId: null,
        pendingSuddenDeathWinnerId: null,
        countdownEndsAt: null,
        lastCountdownSecSent: 3,
        revealEndsAt: null,
        lastReveal: null,
        rematchRequestedBy: [],
        matchSummary: null,
        opponentJoinDeadlineAt: nowMs + OPPONENT_JOIN_TIMEOUT_MS,
        lastActivityAt: nowMs,
      };

      await this.saveState(state);
      await this.scheduleNextAlarm(state);
      return Response.json({ ok: true, code: state.code });
    }

    if (url.pathname === "/init-friendly" && request.method === "POST") {
      const body = (await request.json()) as {
        code: string;
        config: VersusFriendlyConfig;
        host: VerifiedTicketPayload;
      };
      const existing = await this.loadState();
      if (existing?.initialized) {
        return Response.json({ ok: true, code: existing.code });
      }

      const nowMs = Date.now();
      const startHp = getVersusStartingHp(
        "versus_friendly",
        body.config.modifier,
      );
      const state: StoredVersusState = {
        initialized: true,
        code: body.code,
        matchId: `friendly-${crypto.randomUUID()}`,
        mode: "versus_friendly",
        phase: "LOBBY",
        jlptLevel: body.config.jlptLevel,
        friendlyConfig: body.config,
        totalRounds: body.config.totalRounds,
        hostCharacterId: body.host.characterId,
        expectedRealIds: [],
        isShadowMatch: false,
        ghostProfile: null,
        ghostScheduledAnswer: null,
        players: {
          [body.host.characterId]: this.makeRealPlayer(
            body.host,
            body.config.jlptLevel,
            startHp,
            true,
          ),
        },
        questions: [],
        currentRoundIndex: 0,
        currentRoundId: null,
        isSuddenDeath: false,
        roundStartedAt: null,
        roundEndsAt: null,
        roundTimeLimitMs: getVersusTimeLimitMs(
          body.config.jlptLevel,
          "versus_friendly",
          body.config,
        ),
        answersThisRound: {},
        pendingWalkoverWinnerId: null,
        pendingSuddenDeathWinnerId: null,
        countdownEndsAt: null,
        lastCountdownSecSent: 3,
        revealEndsAt: null,
        lastReveal: null,
        rematchRequestedBy: [],
        matchSummary: null,
        chatHistory: [],
        kickedCharacterIds: [],
        lastGlobalShareAt: null,
        opponentJoinDeadlineAt: null,
        voice: createEmptyVoiceRoomState(),
        lastActivityAt: nowMs,
      };

      await this.saveState(state);
      await this.scheduleNextAlarm(state);
      return Response.json({ ok: true, code: state.code });
    }

    if (url.pathname === "/kick" && request.method === "POST") {
      const body = (await request.json()) as { characterId: string };
      const kickState = await this.loadState();
      if (kickState?.initialized && kickState.mode === "versus_friendly") {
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
        return new Response("Ruang Versus tidak ditemukan.", { status: 404 });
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

      if (state.mode === "versus_ranked" && !existingPlayer) {
        return new Response("Kamu bukan peserta pertandingan Ranked ini.", {
          status: 403,
        });
      }
      if (!existingPlayer && state.phase !== "LOBBY") {
        return new Response("Duel sudah berlangsung.", { status: 409 });
      }
      if (!existingPlayer && activeCount >= 2) {
        return new Response("Ruang Duel sudah penuh (maks 2 pemain).", {
          status: 409,
        });
      }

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
          existingPlayer.mmr = Math.max(
            0,
            Math.floor(payload.mmrByJlpt?.[state.jlptLevel] ?? 0),
          );
          existingPlayer.dropped = false;
        }
      } else {
        const startHp = getVersusStartingHp(
          state.mode,
          state.friendlyConfig?.modifier,
        );
        const newcomer = this.makeRealPlayer(
          payload,
          state.jlptLevel,
          startHp,
          false,
        );
        newcomer.connected = true;
        state.players[payload.characterId] = newcomer;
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

      if (state.mode === "versus_friendly") {
        await this.voice.refreshCapStatusIfStale(
          this.toVoiceContext(state),
          this.toVoiceCallbacks(state),
        );
      }
      await this.saveState(state);
      this.broadcast(this.buildRoomStateMsg(state));

      if (state.phase === "WAITING_OPPONENT") {
        const allRealConnected = state.expectedRealIds.every(
          (id) => state.players[id]?.connected,
        );
        if (allRealConnected) {
          await this.beginCountdown(state);
        }
      }
      await this.scheduleNextAlarm(state);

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
    if (!player || player.isShadow) return;

    let msg: VersusClientToServerMessage;
    try {
      msg = JSON.parse(rawStr) as VersusClientToServerMessage;
    } catch {
      return;
    }

    const maxAllowedBytes =
      msg.type === "UPDATE_FRIENDLY_CONFIG"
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
        if (state.phase !== "LOBBY" || state.mode !== "versus_friendly") return;
        player.ready = Boolean(msg.ready);
        await this.saveState(state);
        this.broadcast(this.buildRoomStateMsg(state));
        return;

      case "UPDATE_FRIENDLY_CONFIG": {
        if (
          state.phase !== "LOBBY" ||
          state.mode !== "versus_friendly" ||
          state.hostCharacterId !== player.characterId
        ) {
          return;
        }
        const cfg = msg.config;
        let nextCustomIds = state.friendlyConfig?.customLessonIds ?? [];
        if (cfg.customLessonIds !== undefined) {
          const check = sanitizeCustomLessonIds(cfg.customLessonIds);
          if (!check.ok) {
            this.send(ws, { type: "ERROR", message: check.error });
            return;
          }
          nextCustomIds = check.ids;
        } else if (cfg.jlptLevel !== state.jlptLevel) {
          nextCustomIds = [];
        }
        state.friendlyConfig = {
          jlptLevel: cfg.jlptLevel,
          totalRounds: cfg.totalRounds,
          timeLimitSec: cfg.modifier === "blitz_5s" ? 5 : cfg.timeLimitSec,
          modifier: cfg.modifier,
          difficulty: normalizeMpDifficulty(cfg.difficulty),
          customLessonIds: nextCustomIds,
        };
        state.jlptLevel = cfg.jlptLevel;
        state.totalRounds = cfg.totalRounds;
        state.roundTimeLimitMs = getVersusTimeLimitMs(
          state.jlptLevel,
          "versus_friendly",
          state.friendlyConfig,
        );
        const startHp = getVersusStartingHp("versus_friendly", cfg.modifier);
        for (const p of Object.values(state.players)) {
          p.hp = startHp;
          p.maxHp = startHp;
        }
        await this.saveState(state);
        this.broadcast(this.buildRoomStateMsg(state));
        return;
      }

      case "START_MATCH": {
        if (
          state.phase !== "LOBBY" ||
          state.mode !== "versus_friendly" ||
          state.hostCharacterId !== player.characterId
        ) {
          return;
        }
        const active = Object.values(state.players).filter(
          (p) => !p.dropped && p.connected,
        );
        if (active.length < 2) {
          this.send(ws, {
            type: "ERROR",
            message: "Friendly Duel membutuhkan 2 pemain asli.",
          });
          return;
        }
        if (active.some((p) => !p.ready)) {
          this.send(ws, {
            type: "ERROR",
            message: "Kedua pemain harus menekan Siap terlebih dahulu.",
          });
          return;
        }
        await this.beginCountdown(state);
        return;
      }

      case "SUBMIT_ANSWER": {
        if (state.phase !== "ROUND_ACTIVE" || !state.currentRoundId) return;
        if (msg.roundId !== state.currentRoundId) return;
        if (player.dropped || state.answersThisRound[player.characterId]) {
          return;
        }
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

        const combatants = Object.values(state.players);
        if (
          combatants.length === 2 &&
          combatants.every((p) =>
            Boolean(state.answersThisRound[p.characterId]),
          )
        ) {
          await this.completeActiveRound(state);
        }
        return;
      }

      case "SEND_EMOTE": {
        if (nowMs - player.lastEmoteAt < EMOTE_COOLDOWN_MS) return;
        if (!this.isAllowedEmote(player, msg.emoteId)) return;
        player.lastEmoteAt = nowMs;
        let emoteChatMsg: RoomChatMessageItem | null = null;
        if (state.mode === "versus_friendly") {
          const formattedEmote = formatMultiplayerEmoteChatText(msg.emoteId);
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
        if (
          state.mode !== "versus_friendly" ||
          state.isShadowMatch ||
          player.dropped
        ) {
          return;
        }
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
          p.correctStreak = 0;
          p.overdrive = false;
          p.consecutiveTimeouts = 0;
          p.fastCorrectStreak = 0;
          p.suspiciousSpeedFlag = false;
          p.totalDamage = 0;
          p.correctCount = 0;
          p.wrongCount = 0;
          p.critCount = 0;
          p.roundTimings = [];
          p.mistakes = [];
        }

        state.phase = "LOBBY";
        state.matchId = `friendly-${crypto.randomUUID()}`;
        state.questions = [];
        state.currentRoundIndex = 0;
        state.currentRoundId = null;
        state.isSuddenDeath = false;
        state.roundStartedAt = null;
        state.roundEndsAt = null;
        state.answersThisRound = {};
        state.pendingWalkoverWinnerId = null;
        state.pendingSuddenDeathWinnerId = null;
        state.countdownEndsAt = null;
        state.lastCountdownSecSent = 3;
        state.revealEndsAt = null;
        state.lastReveal = null;
        state.rematchRequestedBy = [];
        state.matchSummary = null;
        state.lastActivityAt = nowMs;

        const sysMsg = this.appendSystemChat(
          state,
          `${player.name} mengembalikan room ke Lobby Duel.`,
          nowMs,
        );
        await this.saveState(state);
        await this.scheduleNextAlarm(state);
        this.broadcast(this.buildRoomStateMsg(state));
        this.broadcast({ type: "ROOM_CHAT_MESSAGE", message: sysMsg });
        return;
      }

      case "SEND_CHAT": {
        if (state.mode !== "versus_friendly") {
          this.send(ws, {
            type: "CHAT_ERROR",
            message: "Chat teks tidak tersedia pada mode Versus Ranked.",
          });
          return;
        }
        if (typeof msg.text !== "string" || player.dropped) return;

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
          id: `vc-${crypto.randomUUID()}`,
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
        if (state.mode !== "versus_friendly") {
          this.send(ws, {
            type: "CHAT_ERROR",
            message: "Fitur bagikan hanya tersedia pada mode Friendly Duel.",
          });
          return;
        }
        if (state.phase !== "LOBBY") {
          this.send(ws, {
            type: "CHAT_ERROR",
            message: "Undangan duel hanya dapat dibagikan dari Lobby.",
          });
          return;
        }
        const activeCount = Object.values(state.players).filter(
          (p) => !p.dropped,
        ).length;
        if (activeCount >= 2) {
          this.send(ws, {
            type: "CHAT_ERROR",
            message: "Ruang duel sudah penuh (2/2).",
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
              text: `Ayo Friendly Duel ${state.jlptLevel}!`,
              invite: {
                roomCode: state.code,
                roomType: "versus_friendly",
                jlptLevel: state.jlptLevel,
                label: "Friendly Duel 1v1",
                difficulty: state.friendlyConfig?.difficulty ?? "normal",
                playerCount: activeCount,
                maxPlayers: 2,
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
        if (state.mode !== "versus_friendly") return;
        if (state.hostCharacterId !== player.characterId) {
          this.send(ws, {
            type: "CHAT_ERROR",
            message: "Hanya Host yang dapat membisukan chat lawan.",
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
        if (state.mode !== "versus_friendly") return;
        if (
          state.phase !== "LOBBY" ||
          state.hostCharacterId !== player.characterId
        ) {
          this.send(ws, {
            type: "CHAT_ERROR",
            message:
              "Host hanya dapat mengeluarkan lawan saat masih berada di Lobby Friendly Duel.",
          });
          return;
        }
        if (msg.targetCharacterId === player.characterId) return;
        const target = state.players[msg.targetCharacterId];
        if (!target || target.dropped) return;

        const kicked = state.kickedCharacterIds ?? [];
        if (!kicked.includes(target.characterId)) {
          kicked.push(target.characterId);
          state.kickedCharacterIds = kicked;
        }
        const reason = `${player.name} mengeluarkan ${target.name} dari lobby.`;
        const sysMsg = this.appendSystemChat(state, reason, nowMs);

        await this.voice.teardownParticipant(
          this.toVoiceContext(state),
          this.toVoiceCallbacks(state),
          target.characterId,
          {
            notifyReason: "kicked",
            notifyMessage:
              "Koneksi suara diputus karena kamu dikeluarkan dari room.",
          },
        );

        for (const otherWs of this.ctx.getWebSockets()) {
          const otherMeta =
            otherWs.deserializeAttachment() as SocketMeta | null;
          if (otherMeta?.characterId !== target.characterId) continue;
          this.send(otherWs, { type: "KICKED", reason, by: "host" });
          try {
            otherWs.close(WS_CLOSE_KICKED, "KICKED");
          } catch {
            // Koneksi WebSocket lawan sudah tertutup sebelum proses kick selesai
          }
        }

        await this.handlePlayerLeave(state, target.characterId);
        this.broadcast({ type: "ROOM_CHAT_MESSAGE", message: sysMsg });
        return;
      }

      case "REQUEST_REMATCH": {
        if (state.phase !== "MATCH_ENDED" || state.isShadowMatch) return;
        const combatants = Object.values(state.players).filter(
          (p) => !p.isShadow,
        );
        if (combatants.length < 2 || combatants.some((p) => !p.connected)) {
          this.send(ws, {
            type: "ERROR",
            message: "Lawan sudah meninggalkan arena.",
          });
          return;
        }

        const pA = combatants[0];
        const pB = combatants[1];
        if (!pA || !pB) return;

        if (state.mode === "versus_ranked") {
          const mm = this.env.MATCHMAKER.get(
            this.env.MATCHMAKER.idFromName("global"),
          );
          const checkRes = await mm.fetch("https://internal/check-pair-limit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              charA: pA.characterId,
              charB: pB.characterId,
            }),
          });
          const checkJson = (await checkRes.json().catch(() => ({
            allowed: false,
          }))) as { allowed?: boolean };
          if (!checkJson.allowed) {
            this.send(ws, {
              type: "ERROR",
              message:
                "Batas rematch Ranked dengan lawan yang sama (2×/jam) sudah tercapai.",
            });
            return;
          }
        }

        if (!state.rematchRequestedBy.includes(player.characterId)) {
          state.rematchRequestedBy.push(player.characterId);
          await this.saveState(state);
          this.broadcast({
            type: "REMATCH_STATE",
            rematchRequestedBy: state.rematchRequestedBy,
          });
        }

        if (state.rematchRequestedBy.length >= 2) {
          if (state.mode === "versus_ranked") {
            const mm = this.env.MATCHMAKER.get(
              this.env.MATCHMAKER.idFromName("global"),
            );
            await mm.fetch("https://internal/record-pair", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                charA: pA.characterId,
                charB: pB.characterId,
              }),
            });
          }
          state.matchId =
            state.mode === "versus_ranked"
              ? `versus-${crypto.randomUUID()}`
              : `friendly-${crypto.randomUUID()}`;
          await this.beginCountdown(state);
        }
        return;
      }

      case "LEAVE_ROOM":
        await this.handlePlayerLeave(state, player.characterId);
        try {
          ws.close(1000, "LEFT_ROOM");
        } catch {
          // Koneksi WebSocket klien sudah tertutup setelah meninggalkan pertandingan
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
    if (!player || player.isShadow) return;

    player.connected = false;
    player.disconnectDeadlineAt = Date.now() + RECONNECT_GRACE_MS;
    await this.saveState(state);
    await this.scheduleNextAlarm(state);
    this.broadcast(this.buildRoomStateMsg(state));
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }

  private appendSystemChat(
    state: StoredVersusState,
    text: string,
    nowMs = Date.now(),
  ): RoomChatMessageItem {
    const sysMsg: RoomChatMessageItem = {
      id: `vc-sys-${crypto.randomUUID()}`,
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

  private async handlePlayerLeave(
    state: StoredVersusState,
    characterId: string,
  ): Promise<void> {
    const player = state.players[characterId];
    if (!player || player.dropped) return;

    player.connected = false;
    player.disconnectDeadlineAt = null;

    if (state.mode === "versus_friendly") {
      await this.voice.teardownParticipant(
        this.toVoiceContext(state),
        this.toVoiceCallbacks(state),
        characterId,
      );
    }

    if (state.phase === "LOBBY") {
      delete state.players[characterId];
      const remaining = Object.values(state.players);
      if (state.hostCharacterId === characterId && remaining[0]) {
        state.hostCharacterId = remaining[0].characterId;
      }
      await this.saveState(state);
      this.broadcast(this.buildRoomStateMsg(state));
    } else if (
      state.phase !== "MATCH_ENDED" &&
      state.phase !== "WAITING_OPPONENT"
    ) {
      player.dropped = true;
      const other = Object.values(state.players).find(
        (p) => p.characterId !== characterId,
      );
      await this.finishMatch(
        state,
        other ? other.characterId : null,
        !other,
        "walkover_dc",
      );
    }

    const mm = this.env.MATCHMAKER.get(
      this.env.MATCHMAKER.idFromName("global"),
    );
    await mm
      .fetch("https://internal/release-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterId,
          roomCode: state.code,
          roomType: "versus",
        }),
      })
      .catch(() => {});
  }

  async alarm(): Promise<void> {
    const state = await this.loadState();
    if (!state) return;
    const nowMs = Date.now();

    if (
      state.phase === "WAITING_OPPONENT" &&
      state.opponentJoinDeadlineAt &&
      nowMs >= state.opponentJoinDeadlineAt
    ) {
      const connected = Object.values(state.players).find(
        (p) => !p.isShadow && p.connected,
      );
      await this.finishMatch(
        state,
        connected ? connected.characterId : null,
        !connected,
        "walkover_dc",
      );
      return;
    }

    // Cek pemain yang melewati grace period reconnect 15 detik
    for (const p of Object.values(state.players)) {
      if (
        !p.isShadow &&
        !p.connected &&
        !p.dropped &&
        p.disconnectDeadlineAt &&
        nowMs >= p.disconnectDeadlineAt
      ) {
        await this.handlePlayerLeave(state, p.characterId);
        return;
      }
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

    if (state.phase === "ROUND_ACTIVE") {
      if (
        state.ghostProfile &&
        state.ghostScheduledAnswer &&
        nowMs >= state.ghostScheduledAnswer.triggerAt &&
        !state.answersThisRound[state.ghostProfile.characterId]
      ) {
        state.answersThisRound[state.ghostProfile.characterId] = {
          selectedIndex: state.ghostScheduledAnswer.selectedIndex,
          answerMs: state.ghostScheduledAnswer.answerMs,
        };
        state.ghostScheduledAnswer = null;
        await this.saveState(state);
        this.broadcast({
          type: "PLAYER_ANSWERED",
          characterId: state.ghostProfile.characterId,
        });

        const combatants = Object.values(state.players);
        if (
          combatants.length === 2 &&
          combatants.every((p) =>
            Boolean(state.answersThisRound[p.characterId]),
          )
        ) {
          await this.completeActiveRound(state);
          return;
        }
      }

      if (state.roundEndsAt && nowMs >= state.roundEndsAt) {
        await this.completeActiveRound(state);
        return;
      }
      await this.scheduleNextAlarm(state);
      return;
    }

    if (
      state.phase === "ROUND_REVEAL" &&
      state.revealEndsAt &&
      nowMs >= state.revealEndsAt
    ) {
      await this.advanceAfterReveal(state);
      return;
    }

    const connectedReal = Object.values(state.players).filter(
      (p) => !p.isShadow && p.connected,
    ).length;
    if (
      (state.phase === "LOBBY" || state.phase === "MATCH_ENDED") &&
      connectedReal === 0 &&
      nowMs - state.lastActivityAt >= IDLE_DESTROY_MS
    ) {
      if (state.mode === "versus_friendly") {
        await this.voice.teardownAll(
          this.toVoiceContext(state),
          this.toVoiceCallbacks(state),
        );
      }
      await this.ctx.storage.deleteAll();
      this.state = null;
      return;
    }

    if (state.mode === "versus_friendly") {
      await this.voice.handleAlarmTick(
        this.toVoiceContext(state),
        this.toVoiceCallbacks(state),
      );
    }
    await this.scheduleNextAlarm(state);
  }

  private async startNextRound(state: StoredVersusState): Promise<void> {
    const q = state.questions[state.currentRoundIndex];
    if (!q) {
      await this.resolveEndByHp(state);
      return;
    }

    const nowMs = Date.now();
    state.phase = "ROUND_ACTIVE";
    state.roundTimeLimitMs = getVersusTimeLimitMs(
      state.jlptLevel,
      state.mode,
      state.friendlyConfig,
    );
    state.currentRoundId = `vr${state.currentRoundIndex + 1}-${crypto.randomUUID().slice(0, 8)}`;
    state.roundStartedAt = nowMs;
    state.roundEndsAt = nowMs + state.roundTimeLimitMs;
    state.answersThisRound = {};
    state.lastReveal = null;

    if (state.isShadowMatch && state.ghostProfile) {
      const sim = simulateGhostRoundAnswer({
        ghost: state.ghostProfile,
        roundIndex: state.currentRoundIndex,
        correctIndex: q.correctIndex,
        timeLimitMs: state.roundTimeLimitMs,
      });
      state.ghostScheduledAnswer = {
        selectedIndex: sim.selectedIndex,
        answerMs: sim.answerMs,
        triggerAt: nowMs + sim.answerMs,
      };
    } else {
      state.ghostScheduledAnswer = null;
    }

    await this.saveState(state);
    const view = this.toActiveRoundView(state);
    if (view) {
      this.broadcast({ type: "ROUND_START", round: view });
    }
    await this.scheduleNextAlarm(state);
  }

  private async completeActiveRound(state: StoredVersusState): Promise<void> {
    const q = state.questions[state.currentRoundIndex];
    const combatants = Object.values(state.players);
    if (!q || !state.currentRoundId || combatants.length < 2) return;

    const pA = combatants[0];
    const pB = combatants[1];
    if (!pA || !pB) return;
    const ansA = state.answersThisRound[pA.characterId];
    const ansB = state.answersThisRound[pB.characterId];

    const resolution = resolveVersusRound({
      players: [
        {
          characterId: pA.characterId,
          hp: pA.hp,
          correctStreak: pA.correctStreak,
          consecutiveTimeouts: pA.consecutiveTimeouts,
          fastCorrectStreak: pA.fastCorrectStreak,
          suspiciousSpeedFlag: pA.suspiciousSpeedFlag,
          answerIndex: ansA ? ansA.selectedIndex : null,
          answerMs: ansA ? ansA.answerMs : null,
        },
        {
          characterId: pB.characterId,
          hp: pB.hp,
          correctStreak: pB.correctStreak,
          consecutiveTimeouts: pB.consecutiveTimeouts,
          fastCorrectStreak: pB.fastCorrectStreak,
          suspiciousSpeedFlag: pB.suspiciousSpeedFlag,
          answerIndex: ansB ? ansB.selectedIndex : null,
          answerMs: ansB ? ansB.answerMs : null,
        },
      ],
      correctIndex: q.correctIndex,
      timeLimitMs: state.roundTimeLimitMs,
      roundNumber: state.currentRoundIndex + 1,
      isSuddenDeath: state.isSuddenDeath,
    });

    for (const upd of resolution.updatedPlayers) {
      const target = state.players[upd.characterId];
      if (!target) continue;
      target.hp = upd.hp;
      target.correctStreak = upd.correctStreak;
      target.overdrive = upd.overdrive;
      target.consecutiveTimeouts = upd.consecutiveTimeouts;
      target.fastCorrectStreak = upd.fastCorrectStreak;
      target.suspiciousSpeedFlag = upd.suspiciousSpeedFlag;
    }

    for (const out of resolution.outcomes) {
      const target = state.players[out.characterId];
      if (!target) continue;
      target.totalDamage += out.damageDealt;
      if (!target.isShadow) {
        target.roundTimings.push({
          correct: out.isCorrect,
          answerMs: out.answerMs ?? state.roundTimeLimitMs,
        });
      }
      if (out.isCorrect) {
        target.correctCount += 1;
        if (out.isCritical) target.critCount += 1;
      } else {
        target.wrongCount += 1;
        if (!target.mistakes.some((m) => m.cardKey === q.cardKey)) {
          target.mistakes.push({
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

    state.pendingSuddenDeathWinnerId = resolution.suddenDeathWinnerId;
    state.pendingWalkoverWinnerId = null;

    // Cek WO akibat timeout 2 ronde beruntun (hanya untuk pemain asli)
    const timedOutA =
      !pA.isShadow && pA.consecutiveTimeouts >= VERSUS_MAX_CONSECUTIVE_TIMEOUTS;
    const timedOutB =
      !pB.isShadow && pB.consecutiveTimeouts >= VERSUS_MAX_CONSECUTIVE_TIMEOUTS;
    if (timedOutA && !timedOutB) {
      state.pendingWalkoverWinnerId = pB.characterId;
    } else if (timedOutB && !timedOutA) {
      state.pendingWalkoverWinnerId = pA.characterId;
    }

    const reveal: VersusRoundRevealView = {
      roundId: state.currentRoundId,
      isSuddenDeath: state.isSuddenDeath,
      revealedAnswerIndex: q.correctIndex,
      revealedAnswerText: q.options[q.correctIndex],
      explanation: q.explanation,
      clashType: resolution.clashType,
      suddenPressureApplied: resolution.suddenPressureApplied,
      outcomes: resolution.outcomes,
    };

    state.phase = "ROUND_REVEAL";
    state.ghostScheduledAnswer = null;
    state.lastReveal = reveal;
    state.revealEndsAt = Date.now() + REVEAL_DURATION_MS;

    await this.saveState(state);
    this.broadcast({
      type: "VERSUS_ROUND_REVEAL",
      reveal,
      players: Object.values(state.players).map((p) =>
        this.toPlayerView(p, state),
      ),
    });
    await this.scheduleNextAlarm(state);
  }

  private async advanceAfterReveal(state: StoredVersusState): Promise<void> {
    if (state.pendingWalkoverWinnerId) {
      await this.finishMatch(
        state,
        state.pendingWalkoverWinnerId,
        false,
        "walkover_afk",
      );
      return;
    }

    if (state.isSuddenDeath) {
      if (state.pendingSuddenDeathWinnerId) {
        await this.finishMatch(
          state,
          state.pendingSuddenDeathWinnerId,
          false,
          "sudden_death",
        );
      } else {
        await this.finishMatch(state, null, true, "draw");
      }
      return;
    }

    const combatants = Object.values(state.players);
    if (combatants.length < 2) {
      await this.finishMatch(state, null, true, "draw");
      return;
    }
    const pA = combatants[0];
    const pB = combatants[1];
    if (!pA || !pB) {
      await this.finishMatch(state, null, true, "draw");
      return;
    }

    if (pA.hp <= 0 || pB.hp <= 0) {
      if (pA.hp > 0 && pB.hp <= 0) {
        await this.finishMatch(state, pA.characterId, false, "ko");
        return;
      }
      if (pB.hp > 0 && pA.hp <= 0) {
        await this.finishMatch(state, pB.characterId, false, "ko");
        return;
      }
      // Double KO -> Sudden Death bila masih ada soal cadangan
      if (state.currentRoundIndex + 1 < state.questions.length) {
        pA.hp = 1;
        pB.hp = 1;
        state.isSuddenDeath = true;
        state.currentRoundIndex += 1;
        await this.startNextRound(state);
        return;
      }
      await this.finishMatch(state, null, true, "draw");
      return;
    }

    if (state.currentRoundIndex + 1 >= state.totalRounds) {
      await this.resolveEndByHp(state);
      return;
    }

    state.currentRoundIndex += 1;
    await this.startNextRound(state);
  }

  private async resolveEndByHp(state: StoredVersusState): Promise<void> {
    const combatants = Object.values(state.players);
    if (combatants.length < 2) {
      await this.finishMatch(state, null, true, "draw");
      return;
    }
    const pA = combatants[0];
    const pB = combatants[1];
    if (!pA || !pB) {
      await this.finishMatch(state, null, true, "draw");
      return;
    }

    if (pA.hp > pB.hp) {
      await this.finishMatch(state, pA.characterId, false, "hp_lead");
      return;
    }
    if (pB.hp > pA.hp) {
      await this.finishMatch(state, pB.characterId, false, "hp_lead");
      return;
    }

    if (state.currentRoundIndex + 1 < state.questions.length) {
      state.isSuddenDeath = true;
      state.currentRoundIndex += 1;
      await this.startNextRound(state);
      return;
    }
    await this.finishMatch(state, null, true, "draw");
  }

  private async finishMatch(
    state: StoredVersusState,
    winnerCharacterId: string | null,
    draw: boolean,
    winReason: VersusWinReason,
  ): Promise<void> {
    const allPlayers = Object.values(state.players);
    const realPlayers = allPlayers.filter((p) => !p.isShadow);
    const roundsPlayed = Math.min(
      state.questions.length || state.totalRounds,
      state.currentRoundIndex + 1,
    );

    const finalizePayload = {
      matchId: state.matchId,
      mode: state.mode,
      jlptLevel: state.jlptLevel,
      roundsPlayed,
      participants: realPlayers.map((p) => {
        const opp = allPlayers.find((o) => o.characterId !== p.characterId);
        const won = !draw && winnerCharacterId === p.characterId;
        const isWalkover =
          !won &&
          !draw &&
          (winReason === "walkover_dc" || winReason === "walkover_afk");
        return {
          characterId: p.characterId,
          won,
          draw,
          correctCount: p.correctCount,
          wrongCount: p.wrongCount,
          totalDamage: p.totalDamage,
          isShadowOpponent: state.isShadowMatch,
          isWalkover,
          opponentMmr: opp ? opp.mmr : p.mmr,
          suspiciousSpeedFlag: p.suspiciousSpeedFlag,
          mistakes: p.mistakes,
          roundTimings: p.roundTimings,
        };
      }),
    };

    const res = await postInternalApi(
      this.env,
      "/api/internal/multiplayer/finalize",
      finalizePayload,
      "VersusRoom",
    );
    let serverResults: Record<
      string,
      {
        expGained: number;
        coinsGained: number;
        honorTokensGained: number;
        friendlyLimitReached: boolean;
        leveledUp: boolean;
        newLevel: number;
        mmrDelta: number;
        newMmr: number;
        rankName: string;
        promoted: boolean;
      }
    > = {};
    if (res) {
      const json = (await res.json()) as { results?: typeof serverResults };
      serverResults = json.results ?? {};
    }

    const summaryPlayers: VersusFinalizedPlayerSummary[] = allPlayers.map(
      (p) => {
        const r = serverResults[p.characterId];
        const won = !draw && winnerCharacterId === p.characterId;
        const rankBeforeName = getRankNameForMmr(p.mmr);
        return {
          characterId: p.characterId,
          name: p.name,
          isShadow: p.isShadow,
          won,
          draw,
          totalDamage: p.totalDamage,
          correctCount: p.correctCount,
          wrongCount: p.wrongCount,
          expGained: p.isShadow ? 0 : (r?.expGained ?? 0),
          coinsGained: p.isShadow ? 0 : (r?.coinsGained ?? 0),
          honorTokensGained: p.isShadow ? 0 : (r?.honorTokensGained ?? 0),
          friendlyLimitReached: r?.friendlyLimitReached ?? false,
          leveledUp: r?.leveledUp ?? false,
          newLevel: r?.newLevel ?? p.level,
          mmrBefore: p.mmr,
          mmrDelta: p.isShadow ? 0 : (r?.mmrDelta ?? 0),
          newMmr: p.isShadow ? p.mmr : (r?.newMmr ?? p.mmr),
          rankBeforeName,
          rankAfterName: p.isShadow
            ? rankBeforeName
            : (r?.rankName ?? rankBeforeName),
          promoted: p.isShadow ? false : (r?.promoted ?? false),
          mistakes: p.isShadow ? [] : p.mistakes,
        };
      },
    );

    const summary: VersusMatchSummaryPayload = {
      matchId: state.matchId,
      mode: state.mode,
      jlptLevel: state.jlptLevel,
      roundsPlayed,
      isShadowMatch: state.isShadowMatch,
      winnerCharacterId,
      draw,
      winReason,
      players: summaryPlayers,
    };

    state.phase = "MATCH_ENDED";
    state.matchSummary = summary;
    state.ghostScheduledAnswer = null;
    state.rematchRequestedBy = [];
    state.lastActivityAt = Date.now();
    await this.saveState(state);
    await this.scheduleNextAlarm(state);
    this.broadcast({ type: "VERSUS_MATCH_SUMMARY", summary });
  }
}
