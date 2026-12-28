import { create } from "zustand";
import type {
  CharacterGender,
  JlptLevel,
  QuestionCategory,
  QuestionDifficulty,
} from "@/db/schema";
import { expToNextLevel, type MonsterSpec } from "@/lib/combat";

export type GamePhase =
  | "EXPLORING"
  | "ENCOUNTER"
  | "COMBAT_TURN"
  | "VICTORY_ENCOUNTER"
  | "SHORTCUT_GATE"
  | "CHECKPOINT_REACHED"
  | "GAME_OVER";

export type MilestoneKey = "monster1" | "shortcut" | "monster2" | "monster3";

export interface ActiveQuestion {
  id: string;
  jlptLevel: JlptLevel;
  category: QuestionCategory;
  difficulty: QuestionDifficulty;
  prompt: string;
  subPrompt: string | null;
  options: [string, string, string, string];
  timeLimitSec: number;
  challengeToken: string;
}

export interface CombatVisualCue {
  seq: number;
  kind:
    | "player_attack"
    | "player_crit"
    | "player_hurt"
    | "player_jump"
    | "monster_defeat"
    | "level_up";
  value?: number;
  label?: string;
}

export interface WrongQuestionItem {
  questionId: string;
  prompt: string;
  subPrompt: string | null;
  correctAnswerText: string;
  explanation: string;
}

export interface PlayerCombatState {
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  level: number;
  exp: number;
  expToNextLevel: number;
}

export interface ActiveMonster extends MonsterSpec {
  hp: number;
  isShortcutGate: boolean;
}

export interface SessionStats {
  monstersDefeated: number;
  questionsCorrect: number;
  questionsWrong: number;
  wrongQuestionsList: WrongQuestionItem[];
  recentQuestionIds: string[];
}

export interface TriggeredMilestones {
  monster1: boolean;
  shortcut: boolean;
  monster2: boolean;
  monster3: boolean;
}

interface InitSessionPayload {
  jlptLevel: JlptLevel;
  gender: CharacterGender;
  characterName: string;
  currentStage: number;
  currentCheckpoint: number;
  highestCheckpoint: number;
  playerStats: Omit<PlayerCombatState, "expToNextLevel">;
}

interface AnswerOutcomePayload {
  isCorrect: boolean;
  monsterHpAfter: number;
  monsterDefeated: boolean;
  isGameOver: boolean;
  updatedCharacter: {
    level: number;
    exp: number;
    maxHp: number;
    atk: number;
    def: number;
  };
  updatedStageHp: number;
  wrongItem?: WrongQuestionItem;
}

interface GameStoreState {
  phase: GamePhase;
  isPaused: boolean;
  jlptLevel: JlptLevel;
  gender: CharacterGender;
  characterName: string;
  currentStage: number;
  currentCheckpoint: number;
  highestCheckpoint: number;
  startedFromCheckpoint: number;
  distanceProgress: number;
  triggeredMilestones: TriggeredMilestones;
  encounterIndex: number;
  playerStats: PlayerCombatState;
  currentMonster: ActiveMonster | null;
  activeQuestion: ActiveQuestion | null;
  combatCue: CombatVisualCue | null;
  cueSeq: number;
  sessionStats: SessionStats;

  initSession: (payload: InitSessionPayload) => void;
  setPhase: (phase: GamePhase) => void;
  setPaused: (paused: boolean) => void;
  setDistanceProgress: (progress: number) => void;
  markMilestone: (key: MilestoneKey) => void;
  spawnEncounter: (
    monster: MonsterSpec,
    encounterIndex: number,
    isShortcutGate?: boolean,
  ) => void;
  clearMonster: () => void;
  setActiveQuestion: (question: ActiveQuestion | null) => void;
  triggerVisualCue: (cue: Omit<CombatVisualCue, "seq">) => void;
  recordQuestionSeen: (questionId: string) => void;
  applyAnswerOutcome: (payload: AnswerOutcomePayload) => void;
  advanceDistanceByShortcut: () => void;
  applyCheckpointReached: (payload: {
    currentStage: number;
    lastCheckpoint: number;
    highestCheckpoint: number;
    currentHp: number;
  }) => void;
  applyRespawn: (fullHp: number) => void;
  resetForNextSegment: () => void;
}

const EMPTY_MILESTONES: TriggeredMilestones = {
  monster1: false,
  shortcut: false,
  monster2: false,
  monster3: false,
};

const EMPTY_SESSION_STATS: SessionStats = {
  monstersDefeated: 0,
  questionsCorrect: 0,
  questionsWrong: 0,
  wrongQuestionsList: [],
  recentQuestionIds: [],
};

export const useGameStore = create<GameStoreState>((set) => ({
  phase: "EXPLORING",
  isPaused: false,
  jlptLevel: "N5",
  gender: "male",
  characterName: "Kenji",
  currentStage: 1,
  currentCheckpoint: 0,
  highestCheckpoint: 0,
  startedFromCheckpoint: 0,
  distanceProgress: 0,
  triggeredMilestones: { ...EMPTY_MILESTONES },
  encounterIndex: 0,
  playerStats: {
    hp: 100,
    maxHp: 100,
    atk: 15,
    def: 5,
    level: 1,
    exp: 0,
    expToNextLevel: 50,
  },
  currentMonster: null,
  activeQuestion: null,
  combatCue: null,
  cueSeq: 0,
  sessionStats: { ...EMPTY_SESSION_STATS },

  initSession: (payload) =>
    set({
      phase: "EXPLORING",
      isPaused: false,
      jlptLevel: payload.jlptLevel,
      gender: payload.gender,
      characterName: payload.characterName,
      currentStage: payload.currentStage,
      currentCheckpoint: payload.currentCheckpoint,
      highestCheckpoint: payload.highestCheckpoint,
      startedFromCheckpoint: payload.currentCheckpoint,
      distanceProgress: 0,
      triggeredMilestones: { ...EMPTY_MILESTONES },
      encounterIndex: 0,
      playerStats: {
        ...payload.playerStats,
        hp:
          payload.playerStats.hp > 0
            ? payload.playerStats.hp
            : payload.playerStats.maxHp,
        expToNextLevel: expToNextLevel(payload.playerStats.level),
      },
      currentMonster: null,
      activeQuestion: null,
      combatCue: null,
      cueSeq: 0,
      sessionStats: {
        monstersDefeated: 0,
        questionsCorrect: 0,
        questionsWrong: 0,
        wrongQuestionsList: [],
        recentQuestionIds: [],
      },
    }),

  setPhase: (phase) => set({ phase }),

  setPaused: (isPaused) => set({ isPaused }),

  setDistanceProgress: (distanceProgress) =>
    set({
      distanceProgress: Math.max(
        0,
        Math.min(100, Math.round(distanceProgress)),
      ),
    }),

  markMilestone: (key) =>
    set((state) => ({
      triggeredMilestones: {
        ...state.triggeredMilestones,
        [key]: true,
      },
    })),

  spawnEncounter: (monster, encounterIndex, isShortcutGate = false) =>
    set({
      currentMonster: {
        ...monster,
        hp: monster.maxHp,
        isShortcutGate,
      },
      encounterIndex,
      activeQuestion: null,
    }),

  clearMonster: () => set({ currentMonster: null }),

  setActiveQuestion: (activeQuestion) => set({ activeQuestion }),

  triggerVisualCue: (cue) =>
    set((state) => {
      const nextSeq = state.cueSeq + 1;
      return {
        cueSeq: nextSeq,
        combatCue: { ...cue, seq: nextSeq },
      };
    }),

  recordQuestionSeen: (questionId) =>
    set((state) => {
      const nextRecent = [
        questionId,
        ...state.sessionStats.recentQuestionIds.filter(
          (id) => id !== questionId,
        ),
      ].slice(0, 12);
      return {
        sessionStats: {
          ...state.sessionStats,
          recentQuestionIds: nextRecent,
        },
      };
    }),

  applyAnswerOutcome: (payload) =>
    set((state) => {
      const nextMonster = state.currentMonster
        ? { ...state.currentMonster, hp: payload.monsterHpAfter }
        : null;
      const nextWrongList = payload.wrongItem
        ? [...state.sessionStats.wrongQuestionsList, payload.wrongItem]
        : state.sessionStats.wrongQuestionsList;

      return {
        playerStats: {
          hp: payload.updatedStageHp,
          maxHp: payload.updatedCharacter.maxHp,
          atk: payload.updatedCharacter.atk,
          def: payload.updatedCharacter.def,
          level: payload.updatedCharacter.level,
          exp: payload.updatedCharacter.exp,
          expToNextLevel: expToNextLevel(payload.updatedCharacter.level),
        },
        currentMonster: nextMonster,
        sessionStats: {
          ...state.sessionStats,
          monstersDefeated:
            state.sessionStats.monstersDefeated +
            (payload.monsterDefeated ? 1 : 0),
          questionsCorrect:
            state.sessionStats.questionsCorrect + (payload.isCorrect ? 1 : 0),
          questionsWrong:
            state.sessionStats.questionsWrong + (payload.isCorrect ? 0 : 1),
          wrongQuestionsList: nextWrongList,
        },
      };
    }),

  advanceDistanceByShortcut: () =>
    set((state) => ({
      distanceProgress: Math.min(99, Math.max(85, state.distanceProgress + 35)),
      triggeredMilestones: {
        ...state.triggeredMilestones,
        shortcut: true,
        monster2: true,
        monster3: true,
      },
      currentMonster: null,
      activeQuestion: null,
    })),

  applyCheckpointReached: (payload) =>
    set((state) => ({
      phase: "CHECKPOINT_REACHED",
      currentStage: payload.currentStage,
      currentCheckpoint: payload.lastCheckpoint,
      highestCheckpoint: payload.highestCheckpoint,
      distanceProgress: 100,
      activeQuestion: null,
      currentMonster: null,
      playerStats: {
        ...state.playerStats,
        hp: payload.currentHp,
      },
    })),

  applyRespawn: (fullHp) =>
    set((state) => ({
      phase: "EXPLORING",
      isPaused: false,
      distanceProgress: 0,
      triggeredMilestones: { ...EMPTY_MILESTONES },
      encounterIndex: 0,
      currentMonster: null,
      activeQuestion: null,
      playerStats: {
        ...state.playerStats,
        hp: fullHp,
      },
      sessionStats: {
        ...state.sessionStats,
        wrongQuestionsList: [],
      },
    })),

  resetForNextSegment: () =>
    set({
      phase: "EXPLORING",
      isPaused: false,
      distanceProgress: 0,
      triggeredMilestones: { ...EMPTY_MILESTONES },
      encounterIndex: 0,
      currentMonster: null,
      activeQuestion: null,
    }),
}));
