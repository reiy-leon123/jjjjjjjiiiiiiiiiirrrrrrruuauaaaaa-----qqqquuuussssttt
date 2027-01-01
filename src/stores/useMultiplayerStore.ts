import { create } from "zustand";
import type { CharacterGender, HeroId, JlptLevel } from "@/db/schema";
import type {
  RoomChatMessageItem,
  RoomKickedNotice,
  VoteKickStateView,
} from "@/lib/chat-types";
import type { CoopQuestionCategory } from "@/lib/mp-categories";
import type { EquippedCosmeticsSnapshot } from "@/lib/mp-cosmetics";

export const MP_EMOTE_TTL_MS = 3_500;
export const MP_CHAT_BUBBLE_TTL_MS = 4_500;

export type MpConnectionStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "error";

export type CoopRoomPhase =
  "LOBBY" | "COUNTDOWN" | "ROUND_ACTIVE" | "ROUND_REVEAL" | "MATCH_ENDED";
export type MpDifficulty = "normal" | "hard" | "extreme";
export type MpRaidBossTier = "mini_boss" | "mega_boss";

export interface MpPlayerView {
  characterId: string;
  name: string;
  heroId?: HeroId;
  gender: CharacterGender;
  level: number;
  hp: number;
  maxHp: number;
  atk: number;
  ready: boolean;
  connected: boolean;
  dropped: boolean;
  hasAnswered: boolean;
  cheerStreak: number;
  itemsUsed: number;
  onigiriStock: number;
  timeScrollStock: number;
  totalDamage: number;
  correctCount: number;
  wrongCount: number;
  critCount: number;
  chatMuted?: boolean;
  spamFlagged?: boolean;
  missedRounds?: number;
  cosmetics: EquippedCosmeticsSnapshot;
}

export interface MpRaidBossView {
  slug: string;
  jlptOrigin: JlptLevel;
  name: string;
  title: string;
  jpTitle: string;
  spritePath: string;
  accentHex: string;
  tier?: MpRaidBossTier;
  waveNumber?: number;
  totalWaves?: number;
  hp: number;
  maxHp: number;
  enraged: boolean;
  shieldRoundsLeft: number;
}

export interface MpActiveRoundView {
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  prompt: string;
  subPrompt: string | null;
  options: [string, string, string, string];
  category: string;
  timeLimitMs: number;
  endsAt: number;
  audioUrl?: string | null;
  direction?: string;
}

export interface MpRoundRevealOutcome {
  characterId: string;
  isCorrect: boolean;
  isCritical: boolean;
  damageDealt: number;
  damageTaken: number;
  answerMs: number | null;
  revived: boolean;
  cheerBuffContributed: boolean;
}

export interface MpRoundRevealView {
  roundId: string;
  revealedAnswerIndex: 0 | 1 | 2 | 3;
  revealedAnswerText: string;
  explanation: string;
  allOutSlash: boolean;
  enrageTriggered: boolean;
  shieldBroken: boolean;
  waveCleared?: boolean;
  nextWaveBossName?: string;
  bossHpAfter: number;
  outcomes: MpRoundRevealOutcome[];
}

export interface MpVerifiedMistake {
  cardKey: string;
  sourceType: "question" | "lesson";
  sourceId: string;
  direction: string;
  jlptLevel: JlptLevel;
  prompt: string;
  subPrompt: string | null;
  revealedAnswerText: string;
  explanation: string;
}

export interface MpFinalizedPlayer {
  characterId: string;
  name: string;
  totalDamage: number;
  correctCount: number;
  wrongCount: number;
  mvpLabel: string | null;
  expGained: number;
  coinsGained: number;
  honorTokensGained: number;
  mvpBonusTokens: number;
  dailyFirstClearApplied: boolean;
  leveledUp: boolean;
  newLevel: number;
  mistakes: MpVerifiedMistake[];
}

export interface MpMatchSummary {
  matchId: string;
  jlptLevel: JlptLevel;
  difficulty?: MpDifficulty;
  won: boolean;
  roundsPlayed: number;
  customLessonCount?: number;
  isPracticeSubset?: boolean;
  players: MpFinalizedPlayer[];
}

export interface MpEmoteEvent {
  id?: string;
  characterId: string;
  name: string;
  emoteId: string;
  label?: string | null;
  chatText?: string | null;
  emoteOnly?: boolean;
  iconUrl?: string | null;
  unicode?: string | null;
  sentAt: number;
  source?: "emote" | "chat";
}

export interface RoomChatBridge {
  mode: "coop" | "versus_friendly";
  myCharacterId: string;
  maxPlayers: number;
  onSendChat: (text: string) => void;
  onShareToGlobal: () => void;
  onMuteRoomPlayer: (targetCharacterId: string, muted: boolean) => void;
  onKickPlayer: (targetCharacterId: string) => void;
  onVoteKick?: (targetCharacterId: string) => void;
}

export interface MpVisualCue {
  seq: number;
  kind:
    | "all_out_slash"
    | "shield_break"
    | "enrage"
    | "team_heal"
    | "time_extend"
    | "round_resolved"
    | "boss_discount"
    | "wave_transition";
  label?: string;
  value?: number;
  outcomes?: MpRoundRevealOutcome[];
}

// --- State Versus 1v1 Arena (Tahap 6B — ZERO correctIndex) ---

export type MpVersusMode = "versus_ranked" | "versus_friendly";
export type MpVersusModifier =
  "normal" | "sudden_death" | "blitz_5s" | "kanji_only" | "listening";
export type MpVersusPhase =
  | "LOBBY"
  | "WAITING_OPPONENT"
  | "COUNTDOWN"
  | "ROUND_ACTIVE"
  | "ROUND_REVEAL"
  | "MATCH_ENDED";

export interface MpVersusFriendlyConfig {
  jlptLevel: JlptLevel;
  totalRounds: 5 | 8 | 10;
  timeLimitSec: 5 | 10 | 12;
  modifier: MpVersusModifier;
  difficulty?: MpDifficulty;
  customLessonIds?: string[];
}

export interface MpVersusPlayerView {
  characterId: string;
  name: string;
  heroId?: HeroId;
  gender: CharacterGender;
  level: number;
  mmr: number;
  isShadow: boolean;
  hp: number;
  maxHp: number;
  ready: boolean;
  connected: boolean;
  dropped: boolean;
  hasAnswered: boolean;
  correctStreak: number;
  overdrive: boolean;
  consecutiveTimeouts: number;
  totalDamage: number;
  correctCount: number;
  wrongCount: number;
  critCount: number;
  chatMuted?: boolean;
  spamFlagged?: boolean;
  cosmetics: EquippedCosmeticsSnapshot;
}

export interface MpVersusActiveRoundView extends MpActiveRoundView {
  isSuddenDeath: boolean;
}

export type MpVersusSpeedTier = "kilat" | "cepat" | "normal" | "lambat";

export interface MpVersusRoundRevealOutcome {
  characterId: string;
  isCorrect: boolean;
  isCritical: boolean;
  speedTier?: MpVersusSpeedTier | null;
  answerMs: number | null;
  damageDealt: number;
  damageTaken: number;
  role: "attacker" | "parry" | "simultaneous" | "stunned" | "miss";
  overdriveApplied: boolean;
}

export interface MpVersusRoundRevealView {
  roundId: string;
  isSuddenDeath: boolean;
  revealedAnswerIndex: 0 | 1 | 2 | 3;
  revealedAnswerText: string;
  explanation: string;
  clashType:
    | "clean_hit"
    | "speed_clash"
    | "simultaneous_clash"
    | "double_miss"
    | "sudden_death";
  suddenPressureApplied: boolean;
  outcomes: MpVersusRoundRevealOutcome[];
}

export interface MpVersusFinalizedPlayer {
  characterId: string;
  name: string;
  isShadow: boolean;
  won: boolean;
  draw: boolean;
  totalDamage: number;
  correctCount: number;
  wrongCount: number;
  expGained: number;
  coinsGained: number;
  honorTokensGained: number;
  friendlyLimitReached: boolean;
  leveledUp: boolean;
  newLevel: number;
  mmrBefore: number;
  mmrDelta: number;
  newMmr: number;
  rankBeforeName: string;
  rankAfterName: string;
  promoted: boolean;
  mistakes: MpVerifiedMistake[];
}

export type MpVersusWinReason =
  "ko" | "hp_lead" | "sudden_death" | "walkover_dc" | "walkover_afk" | "draw";

export interface MpVersusMatchSummary {
  matchId: string;
  mode: MpVersusMode;
  jlptLevel: JlptLevel;
  roundsPlayed: number;
  isShadowMatch: boolean;
  winnerCharacterId: string | null;
  draw: boolean;
  winReason: MpVersusWinReason;
  players: MpVersusFinalizedPlayer[];
}

export interface MpVersusVisualCue {
  seq: number;
  clashType: MpVersusRoundRevealView["clashType"];
  suddenPressureApplied: boolean;
  outcomes: MpVersusRoundRevealOutcome[];
}

interface MultiplayerStoreState {
  connectionStatus: MpConnectionStatus;
  pingMs: number | null;
  roomCode: string | null;
  roomPhase: CoopRoomPhase;
  jlptLevel: JlptLevel;
  category: CoopQuestionCategory;
  difficulty: MpDifficulty;
  customLessonIds: string[];
  customLessonCount: number;
  isPracticeSubset: boolean;
  isPublic: boolean;
  hostCharacterId: string | null;
  players: MpPlayerView[];
  boss: MpRaidBossView | null;
  countdownSec: number;
  activeRound: MpActiveRoundView | null;
  selectedIndex: number | null;
  roundReveal: MpRoundRevealView | null;
  activeEmotes: MpEmoteEvent[];
  combatCue: MpVisualCue | null;
  cueSeq: number;
  matchSummary: MpMatchSummary | null;
  errorMessage: string | null;
  roomChatEnabled: boolean;
  roomChatMessages: RoomChatMessageItem[];
  lastGlobalShareAt: number | null;
  activeVoteKick: VoteKickStateView | null;
  roomChatError: string | null;
  kickedNotice: RoomKickedNotice | null;
  roomChatBridge: RoomChatBridge | null;

  versusMode: MpVersusMode;
  versusPhase: MpVersusPhase;
  versusFriendlyConfig: MpVersusFriendlyConfig | null;
  isShadowMatch: boolean;
  versusPlayers: MpVersusPlayerView[];
  versusActiveRound: MpVersusActiveRoundView | null;
  versusReveal: MpVersusRoundRevealView | null;
  versusSummary: MpVersusMatchSummary | null;
  rematchRequestedBy: string[];
  versusCue: MpVersusVisualCue | null;

  reset: () => void;
  resetVersus: () => void;
  setConnectionStatus: (status: MpConnectionStatus) => void;
  setPingMs: (pingMs: number | null) => void;
  setErrorMessage: (message: string | null) => void;
  setSelectedIndex: (index: number | null) => void;
  setCountdown: (sec: number) => void;
  applyRoomState: (payload: {
    code: string;
    phase: CoopRoomPhase;
    jlptLevel: JlptLevel;
    category: CoopQuestionCategory;
    difficulty?: MpDifficulty;
    customLessonIds?: string[];
    customLessonCount?: number;
    isPracticeSubset?: boolean;
    isPublic: boolean;
    hostCharacterId: string;
    players: MpPlayerView[];
    boss: MpRaidBossView;
    countdownSec: number;
    activeRound: MpActiveRoundView | null;
    roundReveal: MpRoundRevealView | null;
    matchSummary: MpMatchSummary | null;
    chatHistory?: RoomChatMessageItem[];
    lastGlobalShareAt?: number | null;
    activeVoteKick?: VoteKickStateView | null;
  }) => void;
  applyWaveTransition: (payload: {
    waveNumber: number;
    totalWaves: number;
    healedAmount: number;
    boss: MpRaidBossView;
    players: MpPlayerView[];
  }) => void;
  applyRoundStart: (round: MpActiveRoundView) => void;
  markPlayerAnswered: (characterId: string) => void;
  applyRoundReveal: (
    reveal: MpRoundRevealView,
    players: MpPlayerView[],
    boss: MpRaidBossView,
  ) => void;
  applyItemUsed: (payload: {
    characterId: string;
    item: "onigiri" | "time_scroll";
    addedTimeMs?: number;
    healedAmount?: number;
    players: MpPlayerView[];
    activeRound: MpActiveRoundView | null;
  }) => void;
  applyBossAdjusted: (boss: MpRaidBossView, reason: string) => void;
  pushEmote: (emote: MpEmoteEvent) => void;
  pruneOldEmotes: (nowMs: number) => void;
  applyMatchSummary: (summary: MpMatchSummary) => void;
  appendRoomChatMessage: (message: RoomChatMessageItem) => void;
  setActiveVoteKick: (voteKick: VoteKickStateView | null) => void;
  setLastGlobalShareAt: (ts: number | null) => void;
  setRoomChatError: (message: string | null) => void;
  setKickedNotice: (notice: RoomKickedNotice | null) => void;
  setRoomChatBridge: (bridge: RoomChatBridge | null) => void;

  applyVersusRoomState: (payload: {
    code: string;
    mode: MpVersusMode;
    phase: MpVersusPhase;
    jlptLevel: JlptLevel;
    friendlyConfig: MpVersusFriendlyConfig | null;
    hostCharacterId: string;
    isShadowMatch: boolean;
    players: MpVersusPlayerView[];
    countdownSec: number;
    activeRound: MpVersusActiveRoundView | null;
    roundReveal: MpVersusRoundRevealView | null;
    rematchRequestedBy: string[];
    matchSummary: MpVersusMatchSummary | null;
    chatEnabled?: boolean;
    chatHistory?: RoomChatMessageItem[];
    lastGlobalShareAt?: number | null;
  }) => void;
  applyVersusRoundStart: (round: MpVersusActiveRoundView) => void;
  markVersusAnswered: (characterId: string) => void;
  applyVersusRoundReveal: (
    reveal: MpVersusRoundRevealView,
    players: MpVersusPlayerView[],
  ) => void;
  applyVersusRematchState: (rematchRequestedBy: string[]) => void;
  applyVersusSummary: (summary: MpVersusMatchSummary) => void;
}

const INITIAL_STATE = {
  connectionStatus: "idle" as MpConnectionStatus,
  pingMs: null as number | null,
  roomCode: null as string | null,
  roomPhase: "LOBBY" as CoopRoomPhase,
  jlptLevel: "N5" as JlptLevel,
  category: "mixed" as CoopQuestionCategory,
  difficulty: "normal" as MpDifficulty,
  customLessonIds: [] as string[],
  customLessonCount: 0,
  isPracticeSubset: false,
  isPublic: false,
  hostCharacterId: null as string | null,
  players: [] as MpPlayerView[],
  boss: null as MpRaidBossView | null,
  countdownSec: 0,
  activeRound: null as MpActiveRoundView | null,
  selectedIndex: null as number | null,
  roundReveal: null as MpRoundRevealView | null,
  activeEmotes: [] as MpEmoteEvent[],
  combatCue: null as MpVisualCue | null,
  cueSeq: 0,
  matchSummary: null as MpMatchSummary | null,
  errorMessage: null as string | null,
  roomChatEnabled: true,
  roomChatMessages: [] as RoomChatMessageItem[],
  lastGlobalShareAt: null as number | null,
  activeVoteKick: null as VoteKickStateView | null,
  roomChatError: null as string | null,
  kickedNotice: null as RoomKickedNotice | null,
  roomChatBridge: null as RoomChatBridge | null,

  versusMode: "versus_ranked" as MpVersusMode,
  versusPhase: "WAITING_OPPONENT" as MpVersusPhase,
  versusFriendlyConfig: null as MpVersusFriendlyConfig | null,
  isShadowMatch: false,
  versusPlayers: [] as MpVersusPlayerView[],
  versusActiveRound: null as MpVersusActiveRoundView | null,
  versusReveal: null as MpVersusRoundRevealView | null,
  versusSummary: null as MpVersusMatchSummary | null,
  rematchRequestedBy: [] as string[],
  versusCue: null as MpVersusVisualCue | null,
};

export const useMultiplayerStore = create<MultiplayerStoreState>((set) => ({
  ...INITIAL_STATE,

  reset: () =>
    set((state) => ({
      ...INITIAL_STATE,
      roomChatBridge: state.roomChatBridge,
    })),
  resetVersus: () =>
    set((state) => ({
      ...INITIAL_STATE,
      roomChatBridge: state.roomChatBridge,
    })),
  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),
  setPingMs: (pingMs) => set({ pingMs }),
  setErrorMessage: (errorMessage) => set({ errorMessage }),
  setSelectedIndex: (selectedIndex) => set({ selectedIndex }),
  setCountdown: (countdownSec) =>
    set({
      roomPhase: "COUNTDOWN",
      versusPhase: "COUNTDOWN",
      countdownSec,
    }),

  applyRoomState: (payload) =>
    set((state) => ({
      roomCode: payload.code,
      roomPhase: payload.phase,
      jlptLevel: payload.jlptLevel,
      category: payload.category,
      difficulty: payload.difficulty ?? "normal",
      customLessonIds: payload.customLessonIds ?? [],
      customLessonCount:
        payload.customLessonCount ?? payload.customLessonIds?.length ?? 0,
      isPracticeSubset: Boolean(payload.isPracticeSubset),
      isPublic: payload.isPublic,
      hostCharacterId: payload.hostCharacterId,
      players: payload.players,
      boss: payload.boss,
      countdownSec: payload.countdownSec,
      activeRound: payload.activeRound,
      roundReveal: payload.roundReveal,
      matchSummary: payload.matchSummary,
      roomChatEnabled: true,
      roomChatMessages: payload.chatHistory ?? state.roomChatMessages,
      lastGlobalShareAt:
        payload.lastGlobalShareAt !== undefined
          ? payload.lastGlobalShareAt
          : state.lastGlobalShareAt,
      activeVoteKick:
        payload.activeVoteKick !== undefined
          ? payload.activeVoteKick
          : state.activeVoteKick,
      selectedIndex:
        payload.activeRound?.roundId === state.activeRound?.roundId
          ? state.selectedIndex
          : null,
    })),

  applyWaveTransition: (payload) =>
    set((state) => {
      const nextSeq = state.cueSeq + 1;
      return {
        boss: payload.boss,
        players: payload.players,
        cueSeq: nextSeq,
        combatCue: {
          seq: nextSeq,
          kind: "wave_transition",
          label: `WAVE ${payload.waveNumber}/${payload.totalWaves} · ${payload.boss.name}!`,
          value: payload.healedAmount,
        },
      };
    }),

  applyRoundStart: (round) =>
    set({
      roomPhase: "ROUND_ACTIVE",
      activeRound: round,
      selectedIndex: null,
      roundReveal: null,
      countdownSec: 0,
    }),

  markPlayerAnswered: (characterId) =>
    set((state) => ({
      players: state.players.map((p) =>
        p.characterId === characterId ? { ...p, hasAnswered: true } : p,
      ),
    })),

  applyRoundReveal: (reveal, players, boss) =>
    set((state) => {
      const nextSeq = state.cueSeq + 1;
      const kind = reveal.allOutSlash
        ? "all_out_slash"
        : reveal.shieldBroken
          ? "shield_break"
          : reveal.enrageTriggered
            ? "enrage"
            : "round_resolved";
      return {
        roomPhase: "ROUND_REVEAL",
        roundReveal: reveal,
        players,
        boss,
        cueSeq: nextSeq,
        combatCue: {
          seq: nextSeq,
          kind,
          outcomes: reveal.outcomes,
        },
      };
    }),

  applyItemUsed: (payload) =>
    set((state) => {
      const nextSeq = state.cueSeq + 1;
      return {
        players: payload.players,
        activeRound: payload.activeRound ?? state.activeRound,
        cueSeq: nextSeq,
        combatCue: {
          seq: nextSeq,
          kind: payload.item === "onigiri" ? "team_heal" : "time_extend",
          value:
            payload.item === "onigiri"
              ? payload.healedAmount
              : payload.addedTimeMs,
          label:
            payload.item === "onigiri"
              ? `+${payload.healedAmount ?? 25} HP TIM!`
              : "+3 DETIK!",
        },
      };
    }),

  applyBossAdjusted: (boss, reason) =>
    set((state) => {
      const nextSeq = state.cueSeq + 1;
      return {
        boss,
        cueSeq: nextSeq,
        combatCue: {
          seq: nextSeq,
          kind: "boss_discount",
          label: reason,
        },
      };
    }),

  pushEmote: (emote) =>
    set((state) => ({
      activeEmotes: [...state.activeEmotes, emote].slice(-8),
    })),

  pruneOldEmotes: (nowMs) =>
    set((state) => {
      if (state.activeEmotes.length === 0) return state;
      const next = state.activeEmotes.filter((e) => {
        const ttl =
          e.source === "chat" ? MP_CHAT_BUBBLE_TTL_MS : MP_EMOTE_TTL_MS;
        return nowMs - e.sentAt < ttl;
      });
      if (next.length === state.activeEmotes.length) return state;
      return { activeEmotes: next };
    }),

  applyMatchSummary: (matchSummary) =>
    set({
      roomPhase: "MATCH_ENDED",
      matchSummary,
      activeRound: null,
    }),

  appendRoomChatMessage: (message) =>
    set((state) => {
      if (state.roomChatMessages.some((m) => m.id === message.id)) {
        return state;
      }
      return {
        roomChatMessages: [...state.roomChatMessages, message].slice(-50),
      };
    }),

  setActiveVoteKick: (activeVoteKick) => set({ activeVoteKick }),
  setLastGlobalShareAt: (lastGlobalShareAt) => set({ lastGlobalShareAt }),
  setRoomChatError: (roomChatError) => set({ roomChatError }),
  setKickedNotice: (kickedNotice) => set({ kickedNotice }),
  setRoomChatBridge: (roomChatBridge) => set({ roomChatBridge }),

  applyVersusRoomState: (payload) =>
    set((state) => ({
      roomCode: payload.code,
      versusMode: payload.mode,
      versusPhase: payload.phase,
      jlptLevel: payload.jlptLevel,
      versusFriendlyConfig: payload.friendlyConfig,
      hostCharacterId: payload.hostCharacterId,
      isShadowMatch: payload.isShadowMatch,
      versusPlayers: payload.players,
      countdownSec: payload.countdownSec,
      versusActiveRound: payload.activeRound,
      versusReveal: payload.roundReveal,
      rematchRequestedBy: payload.rematchRequestedBy,
      versusSummary: payload.matchSummary,
      roomChatEnabled: Boolean(payload.chatEnabled),
      roomChatMessages: payload.chatHistory ?? state.roomChatMessages,
      lastGlobalShareAt:
        payload.lastGlobalShareAt !== undefined
          ? payload.lastGlobalShareAt
          : state.lastGlobalShareAt,
      selectedIndex:
        payload.activeRound?.roundId === state.versusActiveRound?.roundId
          ? state.selectedIndex
          : null,
    })),

  applyVersusRoundStart: (round) =>
    set({
      versusPhase: "ROUND_ACTIVE",
      versusActiveRound: round,
      selectedIndex: null,
      versusReveal: null,
      countdownSec: 0,
    }),

  markVersusAnswered: (characterId) =>
    set((state) => ({
      versusPlayers: state.versusPlayers.map((p) =>
        p.characterId === characterId ? { ...p, hasAnswered: true } : p,
      ),
    })),

  applyVersusRoundReveal: (reveal, players) =>
    set((state) => {
      const nextSeq = state.cueSeq + 1;
      return {
        versusPhase: "ROUND_REVEAL",
        versusReveal: reveal,
        versusPlayers: players,
        cueSeq: nextSeq,
        versusCue: {
          seq: nextSeq,
          clashType: reveal.clashType,
          suddenPressureApplied: reveal.suddenPressureApplied,
          outcomes: reveal.outcomes,
        },
      };
    }),

  applyVersusRematchState: (rematchRequestedBy) => set({ rematchRequestedBy }),

  applyVersusSummary: (versusSummary) =>
    set({
      versusPhase: "MATCH_ENDED",
      versusSummary,
      versusActiveRound: null,
    }),
}));
