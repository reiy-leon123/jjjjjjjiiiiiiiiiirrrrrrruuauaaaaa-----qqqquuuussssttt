export type JlptLevel = "N5" | "N4" | "N3" | "N2" | "N1";
export type CoopCategory = "mixed" | "kana" | "kanji" | "vocab" | "grammar";
export type CharacterGender = "male" | "female";
export type CoopRoomPhase =
  "LOBBY" | "COUNTDOWN" | "ROUND_ACTIVE" | "ROUND_REVEAL" | "MATCH_ENDED";

export interface Env {
  COOP_RAID_ROOM: DurableObjectNamespace;
  MATCHMAKER: DurableObjectNamespace;
  MULTIPLAYER_SECRET?: string;
  APP_ORIGIN?: string;
  VERCEL_APP_URL?: string;
}

export interface EquippedCosmeticsSnapshot {
  titleId: string | null;
  titleLabel: string | null;
  titleBadgeClass: string | null;
  frameId: string | null;
  frameMeta: {
    borderClass: string;
    ringClass: string;
    glowHex: string;
  } | null;
  auraId: string | null;
  auraColorHex: string | null;
  unlockedEmotePacks: string[];
}

export interface VerifiedTicketPayload {
  userId: string;
  characterId: string;
  name: string;
  gender: CharacterGender;
  level: number;
  weaponBonus: number;
  cosmetics: EquippedCosmeticsSnapshot;
  consumables: {
    onigiri: number;
    timeScroll: number;
  };
  iat: number;
  exp: number;
}

export interface InternalQuestionItem {
  cardKey: string;
  sourceType: "question" | "lesson";
  sourceId: string;
  direction: string;
  jlptLevel: JlptLevel;
  category: string;
  prompt: string;
  subPrompt: string | null;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export interface VerifiedMistakeItem {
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

export interface CoopPlayerView {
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

export interface RaidBossView {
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

export interface PublicRoomSummary {
  code: string;
  hostName: string;
  jlptLevel: JlptLevel;
  category: CoopCategory;
  playerCount: number;
  maxPlayers: number;
  phase: CoopRoomPhase;
  updatedAt: number;
}

export interface ActiveRoundView {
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

export interface RoundRevealPlayerOutcome {
  characterId: string;
  isCorrect: boolean;
  isCritical: boolean;
  damageDealt: number;
  damageTaken: number;
  answerMs: number | null;
  revived: boolean;
  cheerBuffContributed: boolean;
}

export interface RoundRevealView {
  roundId: string;
  revealedAnswerIndex: 0 | 1 | 2 | 3;
  revealedAnswerText: string;
  explanation: string;
  allOutSlash: boolean;
  enrageTriggered: boolean;
  shieldBroken: boolean;
  bossHpAfter: number;
  outcomes: RoundRevealPlayerOutcome[];
}

export interface FinalizedPlayerSummary {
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
  mistakes: VerifiedMistakeItem[];
}

export interface MatchSummaryPayload {
  matchId: string;
  jlptLevel: JlptLevel;
  won: boolean;
  roundsPlayed: number;
  players: FinalizedPlayerSummary[];
}

export type ClientToServerMessage =
  | { type: "PING"; ts: number }
  | { type: "SET_READY"; ready: boolean }
  | {
      type: "UPDATE_CONFIG";
      jlptLevel: JlptLevel;
      category: CoopCategory;
      isPublic: boolean;
    }
  | { type: "START_MATCH" }
  | { type: "SUBMIT_ANSWER"; roundId: string; selectedIndex: number }
  | { type: "USE_ITEM"; item: "onigiri" | "time_scroll" }
  | { type: "SEND_EMOTE"; emoteId: string }
  | { type: "LEAVE_ROOM" };

export type ServerToClientMessage =
  | { type: "PONG"; ts: number }
  | {
      type: "ROOM_STATE";
      code: string;
      phase: CoopRoomPhase;
      jlptLevel: JlptLevel;
      category: CoopCategory;
      isPublic: boolean;
      hostCharacterId: string;
      players: CoopPlayerView[];
      boss: RaidBossView;
      countdownSec: number;
      activeRound: ActiveRoundView | null;
      roundReveal: RoundRevealView | null;
      matchSummary: MatchSummaryPayload | null;
    }
  | { type: "COUNTDOWN"; sec: number }
  | { type: "ROUND_START"; round: ActiveRoundView }
  | { type: "PLAYER_ANSWERED"; characterId: string }
  | {
      type: "ROUND_REVEAL";
      reveal: RoundRevealView;
      players: CoopPlayerView[];
      boss: RaidBossView;
    }
  | {
      type: "ITEM_USED";
      characterId: string;
      item: "onigiri" | "time_scroll";
      addedTimeMs?: number;
      healedAmount?: number;
      players: CoopPlayerView[];
      activeRound: ActiveRoundView | null;
    }
  | {
      type: "EMOTE";
      characterId: string;
      name: string;
      emoteId: string;
      sentAt: number;
    }
  | { type: "BOSS_HP_ADJUSTED"; reason: string; boss: RaidBossView }
  | { type: "MATCH_SUMMARY"; summary: MatchSummaryPayload }
  | { type: "ERROR"; message: string };
