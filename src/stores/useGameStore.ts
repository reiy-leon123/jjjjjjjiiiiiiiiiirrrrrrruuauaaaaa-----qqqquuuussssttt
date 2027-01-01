import { create } from "zustand";
import type {
  CharacterGender,
  HeroId,
  JlptLevel,
  QuestionCategory,
  QuestionDifficulty,
  QuestionFormat,
  StudyMode,
} from "@/db/schema";
import type { ActiveSkillBuff } from "@/lib/adventure-encounter";
import { resolveHeroId } from "@/lib/assets";
import {
  expToNextLevel,
  type MonsterSpec,
  type StageEnderTier,
} from "@/lib/combat";
import type { OwnedConsumableDTO } from "@/lib/shop-service";

export type GamePhase =
  | "EXPLORING"
  | "ENCOUNTER"
  | "COMBAT_TURN"
  | "VICTORY_ENCOUNTER"
  | "SHORTCUT_GATE"
  | "CHECKPOINT_REACHED"
  | "STAGE_CLEAR"
  | "GAME_OVER";

export type MilestoneKey =
  "monster1" | "shortcut" | "monster2" | "monster3" | "boss";

export interface ActiveQuestion {
  id: string;
  jlptLevel: JlptLevel;
  category: QuestionCategory;
  difficulty: QuestionDifficulty;
  questionFormat: QuestionFormat;
  cardKey: string;
  direction: StudyMode;
  prompt: string;
  subPrompt: string | null;
  options: string[];
  timeLimitSec: number;
  lessonId: string | null;
  audioUrl: string | null;
  isBossRage: boolean;
  challengeToken: string;
}

export interface CombatVisualCue {
  seq: number;
  kind:
    | "player_attack"
    | "player_crit"
    | "player_skill"
    | "player_hurt"
    | "player_jump"
    | "monster_defeat"
    | "boss_defeat"
    | "boss_rage_start"
    | "rage_break"
    | "boss_siphon"
    | "heal"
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
  coins: number;
  weaponBonus: number;
  armorBonus: number;
}

export interface StageClearInfo {
  bossName: string;
  enderTier: StageEnderTier;
  unlockedStage: number;
  coinsGained: number;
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
  recentCardKeys: string[];
  recentLessonIds: string[];
}

export interface TriggeredMilestones {
  monster1: boolean;
  shortcut: boolean;
  monster2: boolean;
  monster3: boolean;
  boss: boolean;
}

interface InitSessionPayload {
  jlptLevel: JlptLevel;
  heroId?: HeroId;
  gender: CharacterGender;
  characterName: string;
  studyMode: StudyMode;
  currentStage: number;
  currentCheckpoint: number;
  highestCheckpoint: number;
  playerStats: Omit<PlayerCombatState, "expToNextLevel">;
  consumables: OwnedConsumableDTO[];
  initialSpiritGauge?: number;
  initialSkillBuff?: ActiveSkillBuff | null;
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
    coins: number;
  };
  updatedStageHp: number;
  wrongItem?: WrongQuestionItem;
}

interface GameStoreState {
  phase: GamePhase;
  isPaused: boolean;
  pausedByTabHidden: boolean;
  jlptLevel: JlptLevel;
  heroId: HeroId;
  gender: CharacterGender;
  characterName: string;
  studyMode: StudyMode;
  currentStage: number;
  currentCheckpoint: number;
  highestCheckpoint: number;
  startedFromCheckpoint: number;
  distanceProgress: number;
  triggeredMilestones: TriggeredMilestones;
  encounterIndex: number;
  playerStats: PlayerCombatState;
  currentMonster: ActiveMonster | null;
  bossRageActive: boolean;
  bossRageCountUsed: number;
  turnsSinceLastRage: number;
  activeQuestion: ActiveQuestion | null;
  combatCue: CombatVisualCue | null;
  cueSeq: number;
  sessionStats: SessionStats;
  consumables: OwnedConsumableDTO[];
  bonusTimeSec: number;
  activeFuriganaHint: string | null;
  usedTimeScrollThisTurn: boolean;
  usedFuriganaThisTurn: boolean;
  spiritGauge: number;
  activeSkillBuff: ActiveSkillBuff | null;
  lastStageClearInfo: StageClearInfo | null;

  initSession: (payload: InitSessionPayload) => void;
  setPhase: (phase: GamePhase) => void;
  setPaused: (paused: boolean) => void;
  pauseFromTabHidden: () => void;
  setStudyMode: (studyMode: StudyMode) => void;
  setDistanceProgress: (progress: number) => void;
  markMilestone: (key: MilestoneKey) => void;
  spawnEncounter: (
    monster: MonsterSpec,
    encounterIndex: number,
    isShortcutGate?: boolean,
  ) => void;
  spawnAmbushEncounter: (monster: MonsterSpec) => void;
  applyStageSelected: (payload: {
    currentStage: number;
    lastCheckpoint: number;
    highestCheckpoint: number;
    currentHp: number;
  }) => void;
  clearMonster: () => void;
  syncServerMonsterHp: (hp: number) => void;
  setSpiritState: (
    spiritGauge: number,
    activeSkillBuff: ActiveSkillBuff | null,
  ) => void;
  setActiveQuestion: (question: ActiveQuestion | null) => void;
  setBossRageActive: (active: boolean) => void;
  recordBossRageTriggered: () => void;
  incrementBossTurnsSinceRage: () => void;
  triggerVisualCue: (cue: Omit<CombatVisualCue, "seq">) => void;
  recordQuestionSeen: (
    questionId: string,
    cardKey?: string,
    lessonId?: string | null,
  ) => void;
  applyAnswerOutcome: (payload: AnswerOutcomePayload) => void;
  applyConsumableHeal: (
    itemId: string,
    updatedStageHp: number,
    remainingQuantity: number,
  ) => void;
  applyTimeScroll: (
    itemId: string,
    addedSeconds: number,
    updatedChallengeToken: string,
    remainingQuantity: number,
  ) => void;
  applyFuriganaHint: (
    itemId: string,
    hint: string,
    remainingQuantity: number,
  ) => void;
  advanceDistanceByShortcut: () => void;
  applyCheckpointReached: (payload: {
    currentStage: number;
    lastCheckpoint: number;
    highestCheckpoint: number;
    currentHp: number;
  }) => void;
  applyStageClear: (payload: {
    currentStage: number;
    lastCheckpoint: number;
    highestCheckpoint: number;
    currentHp: number;
    bossName: string;
    enderTier: StageEnderTier;
    coinsGained: number;
  }) => void;
  applyRespawn: (fullHp: number) => void;
  resetForNextSegment: () => void;
}

const EMPTY_MILESTONES: TriggeredMilestones = {
  monster1: false,
  shortcut: false,
  monster2: false,
  monster3: false,
  boss: false,
};

const EMPTY_SESSION_STATS: SessionStats = {
  monstersDefeated: 0,
  questionsCorrect: 0,
  questionsWrong: 0,
  wrongQuestionsList: [],
  recentQuestionIds: [],
  recentCardKeys: [],
  recentLessonIds: [],
};

export const useGameStore = create<GameStoreState>((set) => ({
  phase: "EXPLORING",
  isPaused: false,
  pausedByTabHidden: false,
  jlptLevel: "N5",
  heroId: "kenji",
  gender: "male",
  characterName: "Kenji",
  studyMode: "mixed",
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
    coins: 0,
    weaponBonus: 0,
    armorBonus: 0,
  },
  currentMonster: null,
  bossRageActive: false,
  bossRageCountUsed: 0,
  turnsSinceLastRage: 0,
  activeQuestion: null,
  combatCue: null,
  cueSeq: 0,
  sessionStats: { ...EMPTY_SESSION_STATS },
  consumables: [],
  bonusTimeSec: 0,
  activeFuriganaHint: null,
  usedTimeScrollThisTurn: false,
  usedFuriganaThisTurn: false,
  spiritGauge: 0,
  activeSkillBuff: null,
  lastStageClearInfo: null,

  initSession: (payload) =>
    set({
      phase: "EXPLORING",
      isPaused: false,
      pausedByTabHidden: false,
      jlptLevel: payload.jlptLevel,
      heroId: resolveHeroId(payload.heroId, payload.gender),
      gender: payload.gender,
      characterName: payload.characterName,
      studyMode: payload.studyMode,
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
      bossRageActive: false,
      bossRageCountUsed: 0,
      turnsSinceLastRage: 0,
      activeQuestion: null,
      combatCue: null,
      cueSeq: 0,
      sessionStats: {
        monstersDefeated: 0,
        questionsCorrect: 0,
        questionsWrong: 0,
        wrongQuestionsList: [],
        recentQuestionIds: [],
        recentCardKeys: [],
        recentLessonIds: [],
      },
      consumables: payload.consumables,
      bonusTimeSec: 0,
      activeFuriganaHint: null,
      usedTimeScrollThisTurn: false,
      usedFuriganaThisTurn: false,
      spiritGauge: payload.initialSpiritGauge ?? 0,
      activeSkillBuff: payload.initialSkillBuff ?? null,
      lastStageClearInfo: null,
    }),

  setPhase: (phase) => set({ phase }),

  setPaused: (isPaused) =>
    set((state) => ({
      isPaused,
      pausedByTabHidden: isPaused ? state.pausedByTabHidden : false,
    })),

  pauseFromTabHidden: () =>
    set((state) => {
      if (state.phase !== "EXPLORING" || state.isPaused) return {};
      return { isPaused: true, pausedByTabHidden: true };
    }),

  setStudyMode: (studyMode) => set({ studyMode }),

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
      bossRageActive: false,
      bossRageCountUsed: 0,
      turnsSinceLastRage: 0,
      activeQuestion: null,
    }),

  spawnAmbushEncounter: (monster) =>
    set({
      phase: "ENCOUNTER",
      currentMonster: {
        ...monster,
        hp: monster.maxHp,
        isShortcutGate: false,
        isAmbush: true,
      },
      bossRageActive: false,
      bossRageCountUsed: 0,
      turnsSinceLastRage: 0,
      activeQuestion: null,
    }),

  applyStageSelected: (payload) =>
    set((state) => ({
      phase: "EXPLORING",
      isPaused: true,
      pausedByTabHidden: false,
      currentStage: payload.currentStage,
      currentCheckpoint: payload.lastCheckpoint,
      highestCheckpoint: payload.highestCheckpoint,
      startedFromCheckpoint: payload.lastCheckpoint,
      distanceProgress: 0,
      triggeredMilestones: { ...EMPTY_MILESTONES },
      encounterIndex: 0,
      currentMonster: null,
      bossRageActive: false,
      bossRageCountUsed: 0,
      turnsSinceLastRage: 0,
      activeQuestion: null,
      lastStageClearInfo: null,
      playerStats: {
        ...state.playerStats,
        hp: payload.currentHp,
      },
    })),

  clearMonster: () =>
    set({
      currentMonster: null,
      bossRageActive: false,
      bossRageCountUsed: 0,
      turnsSinceLastRage: 0,
    }),

  syncServerMonsterHp: (hp) =>
    set((state) => {
      if (!state.currentMonster) return {};
      const clamped = Math.max(
        0,
        Math.min(state.currentMonster.maxHp, Math.round(hp)),
      );
      if (state.currentMonster.hp === clamped) return {};
      return {
        currentMonster: {
          ...state.currentMonster,
          hp: clamped,
        },
      };
    }),

  setSpiritState: (spiritGauge, activeSkillBuff) =>
    set({
      spiritGauge: Math.max(0, Math.min(100, Math.round(spiritGauge))),
      activeSkillBuff,
    }),

  setActiveQuestion: (activeQuestion) =>
    set({
      activeQuestion,
      bonusTimeSec: 0,
      activeFuriganaHint: null,
      usedTimeScrollThisTurn: false,
      usedFuriganaThisTurn: false,
    }),

  setBossRageActive: (bossRageActive) => set({ bossRageActive }),

  recordBossRageTriggered: () =>
    set((state) => ({
      bossRageActive: true,
      bossRageCountUsed: state.bossRageCountUsed + 1,
      turnsSinceLastRage: 0,
    })),

  incrementBossTurnsSinceRage: () =>
    set((state) => ({
      turnsSinceLastRage: state.turnsSinceLastRage + 1,
    })),

  triggerVisualCue: (cue) =>
    set((state) => {
      const nextSeq = state.cueSeq + 1;
      return {
        cueSeq: nextSeq,
        combatCue: { ...cue, seq: nextSeq },
      };
    }),

  recordQuestionSeen: (questionId, cardKey, lessonId) =>
    set((state) => {
      const nextRecent = [
        questionId,
        ...state.sessionStats.recentQuestionIds.filter(
          (id) => id !== questionId,
        ),
      ].slice(0, 24);
      const effectiveKey = cardKey ?? `q:${questionId}`;
      const nextCardKeys = [
        effectiveKey,
        ...state.sessionStats.recentCardKeys.filter((k) => k !== effectiveKey),
      ].slice(0, 24);
      const nextLessonIds = lessonId
        ? [
            lessonId,
            ...state.sessionStats.recentLessonIds.filter(
              (id) => id !== lessonId,
            ),
          ].slice(0, 6)
        : state.sessionStats.recentLessonIds;

      return {
        sessionStats: {
          ...state.sessionStats,
          recentQuestionIds: nextRecent,
          recentCardKeys: nextCardKeys,
          recentLessonIds: nextLessonIds,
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
          ...state.playerStats,
          hp: payload.updatedStageHp,
          maxHp: payload.updatedCharacter.maxHp,
          atk: payload.updatedCharacter.atk,
          def: payload.updatedCharacter.def,
          level: payload.updatedCharacter.level,
          exp: payload.updatedCharacter.exp,
          coins: payload.updatedCharacter.coins,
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

  applyConsumableHeal: (itemId, updatedStageHp, remainingQuantity) =>
    set((state) => ({
      playerStats: { ...state.playerStats, hp: updatedStageHp },
      consumables: state.consumables.map((c) =>
        c.id === itemId ? { ...c, quantity: remainingQuantity } : c,
      ),
    })),

  applyTimeScroll: (
    itemId,
    addedSeconds,
    updatedChallengeToken,
    remainingQuantity,
  ) =>
    set((state) => ({
      bonusTimeSec: state.bonusTimeSec + addedSeconds,
      usedTimeScrollThisTurn: true,
      activeQuestion: state.activeQuestion
        ? { ...state.activeQuestion, challengeToken: updatedChallengeToken }
        : null,
      consumables: state.consumables.map((c) =>
        c.id === itemId ? { ...c, quantity: remainingQuantity } : c,
      ),
    })),

  applyFuriganaHint: (itemId, hint, remainingQuantity) =>
    set((state) => ({
      activeFuriganaHint: hint,
      usedFuriganaThisTurn: true,
      consumables: state.consumables.map((c) =>
        c.id === itemId ? { ...c, quantity: remainingQuantity } : c,
      ),
    })),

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
      bossRageActive: false,
      bossRageCountUsed: 0,
      turnsSinceLastRage: 0,
      playerStats: {
        ...state.playerStats,
        hp: payload.currentHp,
      },
    })),

  applyStageClear: (payload) =>
    set((state) => ({
      phase: "STAGE_CLEAR",
      currentStage: payload.currentStage,
      currentCheckpoint: payload.lastCheckpoint,
      highestCheckpoint: payload.highestCheckpoint,
      distanceProgress: 100,
      activeQuestion: null,
      currentMonster: null,
      bossRageActive: false,
      bossRageCountUsed: 0,
      turnsSinceLastRage: 0,
      playerStats: {
        ...state.playerStats,
        hp: payload.currentHp,
      },
      lastStageClearInfo: {
        bossName: payload.bossName,
        enderTier: payload.enderTier,
        unlockedStage: payload.currentStage,
        coinsGained: payload.coinsGained,
      },
    })),

  applyRespawn: (fullHp) =>
    set((state) => ({
      phase: "EXPLORING",
      isPaused: false,
      pausedByTabHidden: false,
      distanceProgress: 0,
      triggeredMilestones: { ...EMPTY_MILESTONES },
      encounterIndex: 0,
      currentMonster: null,
      bossRageActive: false,
      bossRageCountUsed: 0,
      turnsSinceLastRage: 0,
      activeQuestion: null,
      spiritGauge: 0,
      activeSkillBuff: null,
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
      pausedByTabHidden: false,
      distanceProgress: 0,
      triggeredMilestones: { ...EMPTY_MILESTONES },
      encounterIndex: 0,
      currentMonster: null,
      bossRageActive: false,
      bossRageCountUsed: 0,
      turnsSinceLastRage: 0,
      activeQuestion: null,
    }),
}));
