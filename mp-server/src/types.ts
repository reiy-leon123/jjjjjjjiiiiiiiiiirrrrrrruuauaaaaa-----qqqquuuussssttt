export type JlptLevel = "N5" | "N4" | "N3" | "N2" | "N1";
export type MpDifficulty = "normal" | "hard" | "extreme";
export type RaidBossTier = "mini_boss" | "mega_boss";
export type CoopCategory =
  "mixed" | "kana" | "kanji" | "vocab" | "grammar" | "listening";
export const HERO_IDS = ["kenji", "yuki", "fist", "onmyouji"] as const;
export type HeroId = (typeof HERO_IDS)[number];
export type CharacterGender = "male" | "female";
export type CoopRoomPhase =
  "LOBBY" | "COUNTDOWN" | "ROUND_ACTIVE" | "ROUND_REVEAL" | "MATCH_ENDED";

export interface Env {
  COOP_RAID_ROOM: DurableObjectNamespace;
  VERSUS_ROOM: DurableObjectNamespace;
  MATCHMAKER: DurableObjectNamespace;
  GLOBAL_CHAT_ROOM: DurableObjectNamespace;
  MULTIPLAYER_SECRET?: string;
  APP_ORIGIN?: string;
  VERCEL_APP_URL?: string;
  CF_REALTIME_APP_ID?: string;
  CF_REALTIME_API_TOKEN?: string;
  CF_TURN_KEY_ID?: string;
  CF_TURN_API_TOKEN?: string;
  VOICE_MONTHLY_EGRESS_CAP_GB?: string;
}

export type VoiceRoomType = "coop" | "versus_friendly" | "versus_ranked";

export interface VoiceIceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface VoiceActiveSession {
  characterId: string;
  roomType: "coop" | "versus";
  roomCode: string;
  sfuSessionId: string;
  claimedAt: number;
  lastSeenAt: number;
}

export interface VoicePolicySnapshot {
  blockedCharacterIds: string[];
  mutedUntil: number | null;
  isPermanentBan: boolean;
}

export interface VoiceParticipantView {
  characterId: string;
  joined: boolean;
  publishing: boolean;
  mutedByHost: boolean;
  canSpeak: boolean;
  trackId: string | null;
}

export interface StoredVoiceRemoteSubscription {
  targetCharacterId: string;
  mid: string;
  trackName: string;
}

export interface StoredVoiceSession {
  characterId: string;
  sfuSessionId: string;
  joinedAt: number;
  lastVoiceActivityAt: number;
  lastUsageReportedAt: number;
  publishedMid: string | null;
  publishedTrackName: string | null;
  subscribedTracks: StoredVoiceRemoteSubscription[];
  negotiated?: boolean;
  publishSeq?: number;
}

export interface VoiceRoomPersistedState {
  capReached: boolean;
  capCheckedAt: number;
  sessions: Record<string, StoredVoiceSession>;
  policies: Record<string, VoicePolicySnapshot>;
}

export type VoiceForcedMuteReason =
  | "host_muted"
  | "chat_banned"
  | "chat_muted"
  | "public_coop_gate"
  | "kicked"
  | "afk_timeout"
  | "monthly_cap_reached";

export type VoiceClientMessage =
  | { type: "VOICE_JOIN" }
  | { type: "VOICE_LEAVE" }
  | { type: "VOICE_PUBLISH_OFFER"; sdp: string; mid: string }
  | { type: "VOICE_UNPUBLISH" }
  | { type: "VOICE_PULL_TRACKS"; targetCharacterIds: string[] }
  | { type: "VOICE_RENEGOTIATE_ANSWER"; sdp: string }
  | { type: "VOICE_BLOCK_SYNC" };

export type VoiceServerMessage =
  | {
      type: "VOICE_JOINED";
      iceServers: VoiceIceServer[];
      canSpeak: boolean;
      speakBlockedReason: string | null;
      speakBlockedMessage: string | null;
      participants: VoiceParticipantView[];
    }
  | {
      type: "VOICE_SDP_ANSWER";
      sdp: string;
      requiresImmediateRenegotiation: boolean;
      mid?: string;
      trackId?: string;
    }
  | {
      type: "VOICE_SDP_OFFER";
      sdp: string;
      requiresImmediateRenegotiation: boolean;
      pulledTracks: Array<{
        characterId: string;
        mid: string;
        trackId: string;
      }>;
    }
  | {
      type: "VOICE_STATE_UPDATE";
      voiceEnabled: boolean;
      voiceCapReached: boolean;
      participants: VoiceParticipantView[];
    }
  | {
      type: "VOICE_FORCED_MUTE";
      reason: VoiceForcedMuteReason;
      message: string;
    }
  | {
      type: "VOICE_ERROR";
      code?: string;
      message: string;
      retryAfterMs?: number;
    };

export interface MultiplayerChatClaims {
  canGlobalChat: boolean;
  isModerator: boolean;
  mutedUntil: number | null;
  isChatBanned: boolean;
}

export type GlobalChatChannel = "umum" | "cari-party";

export interface ChatSenderView {
  characterId: string;
  name: string;
  heroId?: HeroId;
  gender: CharacterGender;
  level: number;
  titleLabel: string | null;
  titleBadgeClass: string | null;
  frameId: string | null;
  frameMeta: EquippedCosmeticsSnapshot["frameMeta"];
  isModerator?: boolean;
}

export interface GlobalChatInviteCard {
  roomCode: string;
  roomType: "coop" | "versus_friendly";
  jlptLevel: JlptLevel;
  label: string;
  difficulty: MpDifficulty;
  playerCount: number;
  maxPlayers: number;
  hostName: string;
  expiresAt: number;
}

export interface GlobalChatMessageItem {
  id: string;
  channel: GlobalChatChannel;
  kind: "text" | "invite" | "system";
  sender: ChatSenderView | null;
  text: string;
  invite?: GlobalChatInviteCard;
  sentAt: number;
}

export interface GlobalChatSanctionState {
  canGlobalChat: boolean;
  isModerator: boolean;
  mutedUntil: number | null;
  isChatBanned: boolean;
  reason?: string | null;
}

export type GlobalChatClientMessage =
  | { type: "PING"; ts: number }
  | { type: "SEND_CHAT"; channel: GlobalChatChannel; text: string }
  | {
      type: "REPORT_MESSAGE";
      channel: GlobalChatChannel;
      messageId: string;
    }
  | {
      type: "MOD_DELETE_MESSAGE";
      channel: GlobalChatChannel;
      messageId: string;
    };

export type GlobalChatServerMessage =
  | { type: "PONG"; ts: number }
  | {
      type: "GLOBAL_CHAT_INIT";
      channels: Record<GlobalChatChannel, GlobalChatMessageItem[]>;
      onlineCount: number;
      sanction: GlobalChatSanctionState;
    }
  | { type: "GLOBAL_CHAT_MESSAGE"; message: GlobalChatMessageItem }
  | {
      type: "GLOBAL_CHAT_MESSAGE_DELETED";
      channel: GlobalChatChannel;
      messageId: string;
      reason: "moderator" | "community_report";
    }
  | { type: "GLOBAL_CHAT_ONLINE"; onlineCount: number }
  | { type: "CHAT_SANCTION_UPDATED"; sanction: GlobalChatSanctionState }
  | {
      type: "REPORT_ACK";
      messageId: string;
      ok: boolean;
      message: string;
    }
  | { type: "CHAT_ERROR"; message: string; retryAfterMs?: number };

export interface RoomChatMessageItem {
  id: string;
  kind: "text" | "system";
  sender: ChatSenderView | null;
  text: string;
  sentAt: number;
}

export interface VoteKickStateView {
  targetCharacterId: string;
  targetName: string;
  voterIds: string[];
  requiredVotes: number;
  startedAt: number;
  expiresAt: number;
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
  heroId?: HeroId;
  gender: CharacterGender;
  level: number;
  weaponBonus: number;
  cosmetics: EquippedCosmeticsSnapshot;
  consumables: {
    onigiri: number;
    timeScroll: number;
  };
  mmrByJlpt?: Partial<Record<JlptLevel, number>>;
  chat?: MultiplayerChatClaims;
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
  audioUrl?: string | null;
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
  chatMuted: boolean;
  spamFlagged: boolean;
  missedRounds: number;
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
  tier: RaidBossTier;
  waveNumber: number;
  totalWaves: number;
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
  difficulty: MpDifficulty;
  customLessonCount?: number;
  isPracticeSubset?: boolean;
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
  audioUrl?: string | null;
  direction?: string;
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
  waveCleared?: boolean;
  nextWaveBossName?: string;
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
  difficulty?: MpDifficulty;
  won: boolean;
  roundsPlayed: number;
  customLessonCount?: number;
  isPracticeSubset?: boolean;
  players: FinalizedPlayerSummary[];
}

export type ClientToServerMessage =
  | { type: "PING"; ts: number }
  | { type: "SET_READY"; ready: boolean }
  | {
      type: "UPDATE_CONFIG";
      jlptLevel: JlptLevel;
      category: CoopCategory;
      difficulty?: MpDifficulty;
      isPublic: boolean;
      customLessonIds?: string[];
    }
  | { type: "START_MATCH" }
  | { type: "SUBMIT_ANSWER"; roundId: string; selectedIndex: number }
  | { type: "USE_ITEM"; item: "onigiri" | "time_scroll" }
  | { type: "SEND_EMOTE"; emoteId: string }
  | { type: "SEND_CHAT"; text: string }
  | { type: "SHARE_TO_GLOBAL" }
  | { type: "MUTE_ROOM_PLAYER"; targetCharacterId: string; muted: boolean }
  | { type: "KICK_PLAYER"; targetCharacterId: string }
  | { type: "VOTE_KICK"; targetCharacterId: string }
  | { type: "RETURN_TO_LOBBY" }
  | { type: "LEAVE_ROOM" }
  | VoiceClientMessage;

export type ServerToClientMessage =
  | { type: "PONG"; ts: number }
  | {
      type: "ROOM_STATE";
      code: string;
      phase: CoopRoomPhase;
      jlptLevel: JlptLevel;
      category: CoopCategory;
      difficulty: MpDifficulty;
      customLessonIds: string[];
      customLessonCount: number;
      isPracticeSubset: boolean;
      isPublic: boolean;
      hostCharacterId: string;
      players: CoopPlayerView[];
      boss: RaidBossView;
      countdownSec: number;
      activeRound: ActiveRoundView | null;
      roundReveal: RoundRevealView | null;
      matchSummary: MatchSummaryPayload | null;
      chatHistory: RoomChatMessageItem[];
      lastGlobalShareAt: number | null;
      activeVoteKick: VoteKickStateView | null;
      voiceEnabled: boolean;
      voiceCapReached: boolean;
      voiceParticipants: VoiceParticipantView[];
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
      type: "WAVE_TRANSITION";
      waveNumber: number;
      totalWaves: number;
      healedAmount: number;
      boss: RaidBossView;
      players: CoopPlayerView[];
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
  | { type: "ROOM_CHAT_MESSAGE"; message: RoomChatMessageItem }
  | { type: "VOTE_KICK_UPDATE"; voteKick: VoteKickStateView | null }
  | { type: "KICKED"; reason: string; by: "host" | "vote" }
  | { type: "CHAT_ERROR"; message: string; retryAfterMs?: number }
  | { type: "GLOBAL_SHARE_OK"; sharedAt: number }
  | { type: "ERROR"; message: string }
  | VoiceServerMessage;

// --- Kontrak Versus 1v1 Arena (Tahap 6B) ---

export type VersusMode = "versus_ranked" | "versus_friendly";
export type VersusModifier =
  "normal" | "sudden_death" | "blitz_5s" | "kanji_only" | "listening";
export type VersusRoomPhase =
  | "LOBBY"
  | "WAITING_OPPONENT"
  | "COUNTDOWN"
  | "ROUND_ACTIVE"
  | "ROUND_REVEAL"
  | "MATCH_ENDED";

export interface VersusFriendlyConfig {
  jlptLevel: JlptLevel;
  totalRounds: 5 | 8 | 10;
  timeLimitSec: 5 | 10 | 12;
  modifier: VersusModifier;
  difficulty?: MpDifficulty;
  customLessonIds?: string[];
}

export interface GhostRoundTiming {
  correct: boolean;
  answerMs: number;
}

export interface GhostOpponentProfile {
  characterId: string;
  name: string;
  heroId?: HeroId;
  gender: CharacterGender;
  jlptLevel: JlptLevel;
  mmr: number;
  isSynthetic: boolean;
  cosmetics: EquippedCosmeticsSnapshot;
  roundTimings: GhostRoundTiming[];
}

export interface VersusPlayerView {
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
  chatMuted: boolean;
  spamFlagged: boolean;
  cosmetics: EquippedCosmeticsSnapshot;
}

export interface VersusActiveRoundView extends ActiveRoundView {
  isSuddenDeath: boolean;
}

export type VersusSpeedTier = "kilat" | "cepat" | "normal" | "lambat";

export interface VersusRoundRevealPlayerOutcome {
  characterId: string;
  isCorrect: boolean;
  isCritical: boolean;
  speedTier: VersusSpeedTier | null;
  answerMs: number | null;
  damageDealt: number;
  damageTaken: number;
  role: "attacker" | "parry" | "simultaneous" | "stunned" | "miss";
  overdriveApplied: boolean;
}

export interface VersusRoundRevealView {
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
  outcomes: VersusRoundRevealPlayerOutcome[];
}

export interface VersusFinalizedPlayerSummary {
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
  mistakes: VerifiedMistakeItem[];
}

export type VersusWinReason =
  "ko" | "hp_lead" | "sudden_death" | "walkover_dc" | "walkover_afk" | "draw";

export interface VersusMatchSummaryPayload {
  matchId: string;
  mode: VersusMode;
  jlptLevel: JlptLevel;
  roundsPlayed: number;
  isShadowMatch: boolean;
  winnerCharacterId: string | null;
  draw: boolean;
  winReason: VersusWinReason;
  players: VersusFinalizedPlayerSummary[];
}

export type VersusClientToServerMessage =
  | { type: "PING"; ts: number }
  | { type: "SET_READY"; ready: boolean }
  | { type: "UPDATE_FRIENDLY_CONFIG"; config: VersusFriendlyConfig }
  | { type: "START_MATCH" }
  | { type: "SUBMIT_ANSWER"; roundId: string; selectedIndex: number }
  | { type: "SEND_EMOTE"; emoteId: string }
  | { type: "SEND_CHAT"; text: string }
  | { type: "SHARE_TO_GLOBAL" }
  | { type: "MUTE_ROOM_PLAYER"; targetCharacterId: string; muted: boolean }
  | { type: "KICK_PLAYER"; targetCharacterId: string }
  | { type: "REQUEST_REMATCH" }
  | { type: "RETURN_TO_LOBBY" }
  | { type: "LEAVE_ROOM" }
  | VoiceClientMessage;

export type VersusServerToClientMessage =
  | { type: "PONG"; ts: number }
  | {
      type: "VERSUS_ROOM_STATE";
      code: string;
      mode: VersusMode;
      phase: VersusRoomPhase;
      jlptLevel: JlptLevel;
      friendlyConfig: VersusFriendlyConfig | null;
      hostCharacterId: string;
      isShadowMatch: boolean;
      players: VersusPlayerView[];
      countdownSec: number;
      activeRound: VersusActiveRoundView | null;
      roundReveal: VersusRoundRevealView | null;
      rematchRequestedBy: string[];
      matchSummary: VersusMatchSummaryPayload | null;
      chatEnabled: boolean;
      chatHistory: RoomChatMessageItem[];
      lastGlobalShareAt: number | null;
      voiceEnabled: boolean;
      voiceCapReached: boolean;
      voiceParticipants: VoiceParticipantView[];
    }
  | { type: "COUNTDOWN"; sec: number }
  | { type: "ROUND_START"; round: VersusActiveRoundView }
  | { type: "PLAYER_ANSWERED"; characterId: string }
  | {
      type: "VERSUS_ROUND_REVEAL";
      reveal: VersusRoundRevealView;
      players: VersusPlayerView[];
    }
  | {
      type: "EMOTE";
      characterId: string;
      name: string;
      emoteId: string;
      sentAt: number;
    }
  | { type: "REMATCH_STATE"; rematchRequestedBy: string[] }
  | { type: "VERSUS_MATCH_SUMMARY"; summary: VersusMatchSummaryPayload }
  | { type: "ROOM_CHAT_MESSAGE"; message: RoomChatMessageItem }
  | { type: "KICKED"; reason: string; by: "host" }
  | { type: "CHAT_ERROR"; message: string; retryAfterMs?: number }
  | { type: "GLOBAL_SHARE_OK"; sharedAt: number }
  | { type: "ERROR"; message: string }
  | VoiceServerMessage;

export type QueueServerMessage =
  | {
      type: "QUEUE_STATUS";
      jlptLevel: JlptLevel;
      waitedSec: number;
      shadowInSec: number;
    }
  | {
      type: "MATCH_FOUND";
      code: string;
      jlptLevel: JlptLevel;
      isShadow: boolean;
      opponentName: string;
    }
  | { type: "ERROR"; message: string };
