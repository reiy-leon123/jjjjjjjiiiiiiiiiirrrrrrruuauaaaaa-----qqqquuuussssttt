import { sql } from "drizzle-orm";
import {
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const JLPT_LEVELS = ["N5", "N4", "N3", "N2", "N1"] as const;
export type JlptLevel = (typeof JLPT_LEVELS)[number];

export const STUDY_MODES = [
  "mixed",
  "jp_to_romaji",
  "jp_to_meaning",
  "romaji_to_jp",
  "meaning_to_jp",
  "listening",
] as const;
export type StudyMode = (typeof STUDY_MODES)[number];

export const QUESTION_FORMATS = ["mcq", "sentence_builder"] as const;
export type QuestionFormat = (typeof QUESTION_FORMATS)[number];

export const SRS_CARD_STATES = [
  "new",
  "learning",
  "review",
  "relearning",
] as const;
export type SrsCardState = (typeof SRS_CARD_STATES)[number];

export const HERO_IDS = ["kenji", "yuki", "fist", "onmyouji"] as const;
export type HeroId = (typeof HERO_IDS)[number];

export type CharacterGender = "male" | "female";
export type LessonCategory = "hiragana" | "katakana" | "kanji";
export type LessonJlptLevel = "BASIC" | JlptLevel;
export type LessonStatus = "new" | "learning" | "mastered";
export type QuestionCategory =
  "hiragana" | "katakana" | "kanji" | "vocab" | "grammar";
export type QuestionDifficulty = "normal" | "shortcut" | "boss" | "boss_rage";
export type AdventureOutcome =
  "saved" | "checkpoint" | "game_over" | "stage_clear";
export type ShopItemType = "weapon" | "armor" | "consumable";
export type SrsSourceType = "question" | "lesson";

export const MULTIPLAYER_MODES = [
  "coop_raid",
  "versus_ranked",
  "versus_friendly",
] as const;
export type MultiplayerMode = (typeof MULTIPLAYER_MODES)[number];

export const HONOR_ITEM_TYPES = [
  "title",
  "frame",
  "aura",
  "emote_pack",
] as const;
export type HonorItemType = (typeof HONOR_ITEM_TYPES)[number];

export const GOAL_MODES = ["deadline", "daily_quota"] as const;
export type GoalMode = (typeof GOAL_MODES)[number];

export const STUDY_GOAL_TARGETS = ["KANA", "N5", "N4", "N3", "N2"] as const;
export type StudyGoalTargetJlpt = (typeof STUDY_GOAL_TARGETS)[number];

export const DAILY_MISSION_KEYS = [
  "daily_target",
  "dojo_practice",
  "combat_skill",
  "all_clear",
  "streak_7",
] as const;
export type DailyMissionKey = (typeof DAILY_MISSION_KEYS)[number];

// --- Tabel Autentikasi Better Auth (Drizzle Adapter SQLite) ---

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" })
    .notNull()
    .default(false),
  image: text("image"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
});

export const session = sqliteTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    index("session_user_id_idx").on(table.userId),
    index("session_expires_at_idx").on(table.expiresAt),
  ],
);

export const account = sqliteTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", {
      mode: "timestamp_ms",
    }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", {
      mode: "timestamp_ms",
    }),
    scope: text("scope"),
    password: text("password"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
  },
  (table) => [index("account_user_id_idx").on(table.userId)],
);

export const verification = sqliteTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).default(
      sql`(cast(unixepoch('subsecond') * 1000 as integer))`,
    ),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).default(
      sql`(cast(unixepoch('subsecond') * 1000 as integer))`,
    ),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

// --- 10 Tabel Domain Aruji Quest ---

export const characters = sqliteTable(
  "characters",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    heroId: text("hero_id").$type<HeroId>().notNull().default("kenji"),
    gender: text("gender").$type<CharacterGender>().notNull(),
    level: integer("level").notNull().default(1),
    exp: integer("exp").notNull().default(0),
    maxHp: integer("max_hp").notNull().default(100),
    atk: integer("atk").notNull().default(15),
    def: integer("def").notNull().default(5),
    coins: integer("coins").notNull().default(0),
    lastPlayedJlpt: text("last_played_jlpt")
      .$type<JlptLevel>()
      .notNull()
      .default("N5"),
    preferredStudyMode: text("preferred_study_mode")
      .$type<StudyMode>()
      .notNull()
      .default("mixed"),
    onboardingGoalDone: integer("onboarding_goal_done", { mode: "boolean" })
      .notNull()
      .default(false),
    onboardingHubTourDone: integer("onboarding_hub_tour_done", {
      mode: "boolean",
    })
      .notNull()
      .default(false),
    onboardingCombatTipDone: integer("onboarding_combat_tip_done", {
      mode: "boolean",
    })
      .notNull()
      .default(false),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [uniqueIndex("characters_user_id_uidx").on(table.userId)],
);

export const stageProgress = sqliteTable(
  "stage_progress",
  {
    id: text("id").primaryKey(),
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    jlptLevel: text("jlpt_level").$type<JlptLevel>().notNull(),
    currentStage: integer("current_stage").notNull().default(1),
    lastCheckpoint: integer("last_checkpoint").notNull().default(0),
    currentHp: integer("current_hp").notNull().default(100),
    highestCheckpoint: integer("highest_checkpoint").notNull().default(0),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("stage_progress_char_jlpt_uidx").on(
      table.characterId,
      table.jlptLevel,
    ),
  ],
);

export const saveSlots = sqliteTable(
  "save_slots",
  {
    id: text("id").primaryKey(),
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    slotName: text("slot_name").notNull(),
    isAutoSave: integer("is_auto_save", { mode: "boolean" })
      .notNull()
      .default(false),
    jlptLevel: text("jlpt_level").$type<JlptLevel>().notNull(),
    stageNumber: integer("stage_number").notNull(),
    checkpointNumber: integer("checkpoint_number").notNull(),
    savedHp: integer("saved_hp").notNull(),
    snapshotMetaJson: text("snapshot_meta_json").notNull(),
    savedAt: integer("saved_at").notNull(),
  },
  (table) => [
    index("save_slots_char_saved_at_idx").on(table.characterId, table.savedAt),
  ],
);

export const lessons = sqliteTable(
  "lessons",
  {
    id: text("id").primaryKey(),
    category: text("category").$type<LessonCategory>().notNull(),
    jlptLevel: text("jlpt_level").$type<LessonJlptLevel>().notNull(),
    symbol: text("symbol").notNull(),
    reading: text("reading").notNull(),
    meaning: text("meaning").notNull(),
    mnemonicTrick: text("mnemonic_trick").notNull(),
    visualHint: text("visual_hint").notNull(),
    strokeDataJson: text("stroke_data_json"),
    orderIndex: integer("order_index").notNull(),
  },
  (table) => [
    index("lessons_cat_jlpt_order_idx").on(
      table.category,
      table.jlptLevel,
      table.orderIndex,
    ),
  ],
);

export const lessonProgress = sqliteTable(
  "lesson_progress",
  {
    id: text("id").primaryKey(),
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    lessonId: text("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    status: text("status").$type<LessonStatus>().notNull().default("new"),
    practiceCount: integer("practice_count").notNull().default(0),
    bestStrokeScore: integer("best_stroke_score").notNull().default(0),
    firstMasteredDateWib: text("first_mastered_date_wib"),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("lesson_progress_char_lesson_uidx").on(
      table.characterId,
      table.lessonId,
    ),
  ],
);

export const questions = sqliteTable(
  "questions",
  {
    id: text("id").primaryKey(),
    jlptLevel: text("jlpt_level").$type<JlptLevel>().notNull(),
    category: text("category").$type<QuestionCategory>().notNull(),
    difficulty: text("difficulty").$type<QuestionDifficulty>().notNull(),
    questionFormat: text("question_format")
      .$type<QuestionFormat>()
      .notNull()
      .default("mcq"),
    prompt: text("prompt").notNull(),
    subPrompt: text("sub_prompt"),
    optionsJson: text("options_json").notNull(),
    correctIndex: integer("correct_index").notNull(),
    explanation: text("explanation").notNull(),
    lessonId: text("lesson_id").references(() => lessons.id, {
      onDelete: "set null",
    }),
    audioUrl: text("audio_url"),
  },
  (table) => [
    index("questions_jlpt_diff_cat_idx").on(
      table.jlptLevel,
      table.difficulty,
      table.category,
    ),
  ],
);

export const learningHistory = sqliteTable(
  "learning_history",
  {
    id: text("id").primaryKey(),
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    questionId: text("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    correctCount: integer("correct_count").notNull().default(0),
    wrongCount: integer("wrong_count").notNull().default(0),
    masteryScore: integer("mastery_score").notNull().default(0),
    nextReviewAt: integer("next_review_at").notNull(),
    lastAnsweredAt: integer("last_answered_at").notNull(),
  },
  (table) => [
    uniqueIndex("learning_history_char_q_uidx").on(
      table.characterId,
      table.questionId,
    ),
    index("learning_history_char_review_idx").on(
      table.characterId,
      table.nextReviewAt,
    ),
  ],
);

export const adventureLogs = sqliteTable(
  "adventure_logs",
  {
    id: text("id").primaryKey(),
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    jlptLevel: text("jlpt_level").$type<JlptLevel>().notNull(),
    startedFromCheckpoint: integer("started_from_checkpoint").notNull(),
    endedAtCheckpoint: integer("ended_at_checkpoint").notNull(),
    monstersDefeated: integer("monsters_defeated").notNull().default(0),
    questionsCorrect: integer("questions_correct").notNull().default(0),
    questionsWrong: integer("questions_wrong").notNull().default(0),
    outcome: text("outcome").$type<AdventureOutcome>().notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    index("adventure_logs_char_created_idx").on(
      table.characterId,
      table.createdAt,
    ),
  ],
);

export const shopItems = sqliteTable("shop_items", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").$type<ShopItemType>().notNull(),
  price: integer("price").notNull(),
  effectJson: text("effect_json").notNull(),
});

export const characterInventory = sqliteTable(
  "character_inventory",
  {
    id: text("id").primaryKey(),
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    itemId: text("item_id")
      .notNull()
      .references(() => shopItems.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull().default(1),
    isEquipped: integer("is_equipped", { mode: "boolean" })
      .notNull()
      .default(false),
  },
  (table) => [
    uniqueIndex("char_inventory_char_item_uidx").on(
      table.characterId,
      table.itemId,
    ),
  ],
);

export const srsCards = sqliteTable(
  "srs_cards",
  {
    id: text("id").primaryKey(),
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    cardKey: text("card_key").notNull(),
    sourceType: text("source_type").$type<SrsSourceType>().notNull(),
    sourceId: text("source_id").notNull(),
    direction: text("direction").$type<StudyMode>().notNull().default("mixed"),
    jlptLevel: text("jlpt_level").$type<LessonJlptLevel>().notNull(),
    srsState: text("srs_state").$type<SrsCardState>().notNull().default("new"),
    stability: real("stability").notNull().default(0),
    difficulty: real("difficulty").notNull().default(0),
    elapsedDays: integer("elapsed_days").notNull().default(0),
    scheduledDays: integer("scheduled_days").notNull().default(0),
    reps: integer("reps").notNull().default(0),
    lapses: integer("lapses").notNull().default(0),
    lastRating: integer("last_rating").notNull().default(0),
    correctCount: integer("correct_count").notNull().default(0),
    wrongCount: integer("wrong_count").notNull().default(0),
    nextReviewAt: integer("next_review_at").notNull(),
    lastAnsweredAt: integer("last_answered_at").notNull(),
  },
  (table) => [
    uniqueIndex("srs_cards_char_key_uidx").on(table.characterId, table.cardKey),
    index("srs_cards_char_review_idx").on(
      table.characterId,
      table.nextReviewAt,
    ),
    index("srs_cards_char_jlpt_dir_idx").on(
      table.characterId,
      table.jlptLevel,
      table.direction,
    ),
  ],
);

export const practiceDecks = sqliteTable(
  "practice_decks",
  {
    id: text("id").primaryKey(),
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    jlptLevelsJson: text("jlpt_levels_json").notNull(),
    categoriesJson: text("categories_json").notNull(),
    lessonIdsJson: text("lesson_ids_json").notNull(),
    studyMode: text("study_mode")
      .$type<StudyMode>()
      .notNull()
      .default("jp_to_romaji"),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    index("practice_decks_char_updated_idx").on(
      table.characterId,
      table.updatedAt,
    ),
  ],
);

// --- 6 Tabel Domain Multiplayer (Fase 6) ---

export const multiplayerRanks = sqliteTable(
  "multiplayer_ranks",
  {
    id: text("id").primaryKey(),
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    jlptLevel: text("jlpt_level").$type<JlptLevel>().notNull(),
    mmr: integer("mmr").notNull().default(0),
    peakMmr: integer("peak_mmr").notNull().default(0),
    weeklyMmrGain: integer("weekly_mmr_gain").notNull().default(0),
    weeklyPeriodKey: text("weekly_period_key").notNull(),
    monthlyPeriodKey: text("monthly_period_key").notNull(),
    wins: integer("wins").notNull().default(0),
    losses: integer("losses").notNull().default(0),
    winStreak: integer("win_streak").notNull().default(0),
    demotionShieldLeft: integer("demotion_shield_left").notNull().default(0),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("mp_ranks_char_jlpt_uidx").on(
      table.characterId,
      table.jlptLevel,
    ),
    index("mp_ranks_jlpt_mmr_idx").on(table.jlptLevel, table.mmr),
    index("mp_ranks_jlpt_weekly_idx").on(
      table.jlptLevel,
      table.weeklyPeriodKey,
      table.weeklyMmrGain,
    ),
  ],
);

export const characterMpMeta = sqliteTable("character_mp_meta", {
  characterId: text("character_id")
    .primaryKey()
    .references(() => characters.id, { onDelete: "cascade" }),
  honorTokens: integer("honor_tokens").notNull().default(0),
  equippedTitleId: text("equipped_title_id"),
  equippedFrameId: text("equipped_frame_id"),
  equippedAuraId: text("equipped_aura_id"),
  dailyRaidFirstClearAt: integer("daily_raid_first_clear_at"),
  dailyRaidFirstClearDate: text("daily_raid_first_clear_date"),
  dailyFriendlyRewardCount: integer("daily_friendly_reward_count")
    .notNull()
    .default(0),
  dailyResetDate: text("daily_reset_date").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const multiplayerMatches = sqliteTable(
  "multiplayer_matches",
  {
    id: text("id").primaryKey(),
    mode: text("mode").$type<MultiplayerMode>().notNull(),
    jlptLevel: text("jlpt_level").$type<JlptLevel>().notNull(),
    resultSummaryJson: text("result_summary_json").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    index("mp_matches_mode_created_idx").on(table.mode, table.createdAt),
  ],
);

export const shadowRecordings = sqliteTable(
  "shadow_recordings",
  {
    id: text("id").primaryKey(),
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    characterName: text("character_name").notNull(),
    heroId: text("hero_id").$type<HeroId>(),
    gender: text("gender").$type<CharacterGender>().notNull(),
    jlptLevel: text("jlpt_level").$type<JlptLevel>().notNull(),
    mmrSnapshot: integer("mmr_snapshot").notNull(),
    equippedCosmeticsJson: text("equipped_cosmetics_json").notNull(),
    roundTimingsJson: text("round_timings_json").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    index("shadow_recordings_jlpt_mmr_idx").on(
      table.jlptLevel,
      table.mmrSnapshot,
      table.createdAt,
    ),
  ],
);

export const honorShopItems = sqliteTable("honor_shop_items", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").$type<HonorItemType>().notNull(),
  priceTokens: integer("price_tokens").notNull(),
  assetMetaJson: text("asset_meta_json").notNull(),
});

export const characterCosmetics = sqliteTable(
  "character_cosmetics",
  {
    id: text("id").primaryKey(),
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    itemId: text("item_id")
      .notNull()
      .references(() => honorShopItems.id, { onDelete: "cascade" }),
    unlockedAt: integer("unlocked_at").notNull(),
  },
  (table) => [
    uniqueIndex("char_cosmetics_char_item_uidx").on(
      table.characterId,
      table.itemId,
    ),
  ],
);

// --- 2 Tabel Keamanan & State Combat Server-Authoritative ---

export const rateLimits = sqliteTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull().default(0),
    resetAt: integer("reset_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [index("rate_limits_reset_at_idx").on(table.resetAt)],
);

export const adventureEncounters = sqliteTable(
  "adventure_encounters",
  {
    id: text("id").primaryKey(),
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    jlptLevel: text("jlpt_level").$type<JlptLevel>().notNull(),
    checkpointNumber: integer("checkpoint_number").notNull().default(0),
    activeChallengeId: text("active_challenge_id"),
    activeEncounterKey: text("active_encounter_key"),
    monsterHp: integer("monster_hp"),
    monsterMaxHp: integer("monster_max_hp"),
    defeatedSlotsMask: integer("defeated_slots_mask").notNull().default(0),
    shortcutAttempted: integer("shortcut_attempted", { mode: "boolean" })
      .notNull()
      .default(false),
    shortcutCleared: integer("shortcut_cleared", { mode: "boolean" })
      .notNull()
      .default(false),
    ambushPending: integer("ambush_pending", { mode: "boolean" })
      .notNull()
      .default(false),
    bossDefeated: integer("boss_defeated", { mode: "boolean" })
      .notNull()
      .default(false),
    bossRageCountUsed: integer("boss_rage_count_used").notNull().default(0),
    turnsSinceLastRage: integer("turns_since_last_rage").notNull().default(0),
    monstersDefeatedInSegment: integer("monsters_defeated_in_segment")
      .notNull()
      .default(0),
    questionsCorrectInSegment: integer("questions_correct_in_segment")
      .notNull()
      .default(0),
    questionsWrongInSegment: integer("questions_wrong_in_segment")
      .notNull()
      .default(0),
    spiritGauge: integer("spirit_gauge").notNull().default(0),
    activeSkillBuffJson: text("active_skill_buff_json"),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("adv_encounters_char_jlpt_uidx").on(
      table.characterId,
      table.jlptLevel,
    ),
  ],
);

export type Character = typeof characters.$inferSelect;
export type StageProgress = typeof stageProgress.$inferSelect;
export type Lesson = typeof lessons.$inferSelect;
export type Question = typeof questions.$inferSelect;
export type SrsCard = typeof srsCards.$inferSelect;
export type PracticeDeck = typeof practiceDecks.$inferSelect;
export type MultiplayerRank = typeof multiplayerRanks.$inferSelect;
export type CharacterMpMeta = typeof characterMpMeta.$inferSelect;
export type MultiplayerMatch = typeof multiplayerMatches.$inferSelect;
export type ShadowRecording = typeof shadowRecordings.$inferSelect;
export type HonorShopItem = typeof honorShopItems.$inferSelect;
export type CharacterCosmetic = typeof characterCosmetics.$inferSelect;
export type RateLimitRecord = typeof rateLimits.$inferSelect;
export type AdventureEncounter = typeof adventureEncounters.$inferSelect;

// --- 2 Tabel Moderasi & Blokir Chat (Global & Room Chat) ---

export const chatUserBlocks = sqliteTable(
  "chat_user_blocks",
  {
    id: text("id").primaryKey(),
    blockerCharacterId: text("blocker_character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    blockedCharacterId: text("blocked_character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("chat_blocks_pair_uidx").on(
      table.blockerCharacterId,
      table.blockedCharacterId,
    ),
    index("chat_blocks_blocker_idx").on(
      table.blockerCharacterId,
      table.createdAt,
    ),
  ],
);

export const chatSanctions = sqliteTable(
  "chat_sanctions",
  {
    characterId: text("character_id")
      .primaryKey()
      .references(() => characters.id, { onDelete: "cascade" }),
    strikeCount: integer("strike_count").notNull().default(0),
    mutedUntil: integer("muted_until"),
    isPermanentBan: integer("is_permanent_ban", { mode: "boolean" })
      .notNull()
      .default(false),
    lastReason: text("last_reason"),
    updatedByEmail: text("updated_by_email"),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [index("chat_sanctions_muted_until_idx").on(table.mutedUntil)],
);

export type ChatUserBlock = typeof chatUserBlocks.$inferSelect;
export type ChatSanction = typeof chatSanctions.$inferSelect;

// --- 3 Tabel Target Belajar, Log Harian & Klaim Misi (Fase 8C) ---

export const studyGoals = sqliteTable("study_goals", {
  characterId: text("character_id")
    .primaryKey()
    .references(() => characters.id, { onDelete: "cascade" }),
  goalMode: text("goal_mode")
    .$type<GoalMode>()
    .notNull()
    .default("daily_quota"),
  targetJlpt: text("target_jlpt")
    .$type<StudyGoalTargetJlpt>()
    .notNull()
    .default("N5"),
  targetDays: integer("target_days"),
  targetDeadlineDate: text("target_deadline_date"),
  dailyTargetCount: integer("daily_target_count").notNull().default(5),
  currentStreak: integer("current_streak").notNull().default(0),
  longestStreak: integer("longest_streak").notNull().default(0),
  lastStreakDate: text("last_streak_date"),
  updatedAt: integer("updated_at").notNull(),
});

export const dailyStudyLogs = sqliteTable(
  "daily_study_logs",
  {
    id: text("id").primaryKey(),
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    dateWib: text("date_wib").notNull(),
    newMasteredCount: integer("new_mastered_count").notNull().default(0),
    dojoPracticesCount: integer("dojo_practices_count").notNull().default(0),
    dojoQuizzesCount: integer("dojo_quizzes_count").notNull().default(0),
    questionsCorrectCount: integer("questions_correct_count")
      .notNull()
      .default(0),
    skillsCastCount: integer("skills_cast_count").notNull().default(0),
    targetSnapshotCount: integer("target_snapshot_count").notNull().default(5),
    targetMet: integer("target_met", { mode: "boolean" })
      .notNull()
      .default(false),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("daily_study_logs_char_date_uidx").on(
      table.characterId,
      table.dateWib,
    ),
    index("daily_study_logs_char_date_idx").on(
      table.characterId,
      table.dateWib,
    ),
  ],
);

export const dailyMissionClaims = sqliteTable(
  "daily_mission_claims",
  {
    id: text("id").primaryKey(),
    characterId: text("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    dateWib: text("date_wib").notNull(),
    missionKey: text("mission_key").$type<DailyMissionKey>().notNull(),
    rewardCoins: integer("reward_coins").notNull(),
    claimedAt: integer("claimed_at").notNull(),
  },
  (table) => [
    uniqueIndex("daily_mission_claims_char_date_key_uidx").on(
      table.characterId,
      table.dateWib,
      table.missionKey,
    ),
  ],
);

export type StudyGoal = typeof studyGoals.$inferSelect;
export type DailyStudyLog = typeof dailyStudyLogs.$inferSelect;
export type DailyMissionClaim = typeof dailyMissionClaims.$inferSelect;
