import { create } from "zustand";
import type { CharacterGender, JlptLevel } from "@/db/schema";
import type { CoopQuestionCategory } from "@/lib/mp-categories";
import type { EquippedCosmeticsSnapshot } from "@/lib/mp-cosmetics";

export type MpConnectionStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "error";

export type CoopRoomPhase =
  "LOBBY" | "COUNTDOWN" | "ROUND_ACTIVE" | "ROUND_REVEAL" | "MATCH_ENDED";

export interface MpPlayerView {
  characterId: string;
  name: string;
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
  won: boolean;
  roundsPlayed: number;
  players: MpFinalizedPlayer[];
}

export interface MpEmoteEvent {
  characterId: string;
  name: string;
  emoteId: string;
  sentAt: number;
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
    | "boss_discount";
  label?: string;
  value?: number;
  outcomes?: MpRoundRevealOutcome[];
}

interface MultiplayerStoreState {
  connectionStatus: MpConnectionStatus;
  pingMs: number | null;
  roomCode: string | null;
  roomPhase: CoopRoomPhase;
  jlptLevel: JlptLevel;
  category: CoopQuestionCategory;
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

  reset: () => void;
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
    isPublic: boolean;
    hostCharacterId: string;
    players: MpPlayerView[];
    boss: MpRaidBossView;
    countdownSec: number;
    activeRound: MpActiveRoundView | null;
    roundReveal: MpRoundRevealView | null;
    matchSummary: MpMatchSummary | null;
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
}

const INITIAL_STATE = {
  connectionStatus: "idle" as MpConnectionStatus,
  pingMs: null as number | null,
  roomCode: null as string | null,
  roomPhase: "LOBBY" as CoopRoomPhase,
  jlptLevel: "N5" as JlptLevel,
  category: "mixed" as CoopQuestionCategory,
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
};

export const useMultiplayerStore = create<MultiplayerStoreState>((set) => ({
  ...INITIAL_STATE,

  reset: () => set({ ...INITIAL_STATE }),
  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),
  setPingMs: (pingMs) => set({ pingMs }),
  setErrorMessage: (errorMessage) => set({ errorMessage }),
  setSelectedIndex: (selectedIndex) => set({ selectedIndex }),
  setCountdown: (countdownSec) => set({ roomPhase: "COUNTDOWN", countdownSec }),

  applyRoomState: (payload) =>
    set((state) => ({
      roomCode: payload.code,
      roomPhase: payload.phase,
      jlptLevel: payload.jlptLevel,
      category: payload.category,
      isPublic: payload.isPublic,
      hostCharacterId: payload.hostCharacterId,
      players: payload.players,
      boss: payload.boss,
      countdownSec: payload.countdownSec,
      activeRound: payload.activeRound,
      roundReveal: payload.roundReveal,
      matchSummary: payload.matchSummary,
      selectedIndex:
        payload.activeRound?.roundId === state.activeRound?.roundId
          ? state.selectedIndex
          : null,
    })),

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
    set((state) => ({
      activeEmotes: state.activeEmotes.filter((e) => nowMs - e.sentAt < 3500),
    })),

  applyMatchSummary: (matchSummary) =>
    set({
      roomPhase: "MATCH_ENDED",
      matchSummary,
      activeRound: null,
    }),
}));
