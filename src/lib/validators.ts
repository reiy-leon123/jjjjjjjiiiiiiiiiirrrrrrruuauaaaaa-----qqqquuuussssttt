import { z } from "zod";
import {
  DAILY_MISSION_KEYS,
  GOAL_MODES,
  HERO_IDS,
  JLPT_LEVELS,
  type JlptLevel,
  QUESTION_FORMATS,
  STUDY_GOAL_TARGETS,
  STUDY_MODES,
  type StudyMode,
} from "@/db/schema";
import { expToNextLevel } from "./combat";

export { expToNextLevel };

export const jlptLevelSchema = z.enum(JLPT_LEVELS);
export const heroIdSchema = z.enum(HERO_IDS);
export const characterGenderSchema = z.enum(["male", "female"]);
export const studyModeSchema = z.enum(STUDY_MODES);
export const questionFormatSchema = z.enum(QUESTION_FORMATS);
export const questionDifficultySchema = z.enum([
  "normal",
  "shortcut",
  "boss",
  "boss_rage",
]);
export const fsrsRatingSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
]);

export const characterNameSchema = z
  .string()
  .trim()
  .min(2, "Nama karakter minimal 2 karakter.")
  .max(20, "Nama karakter maksimal 20 karakter.")
  .regex(
    /^[a-zA-Z0-9 ]+$/,
    "Nama karakter hanya boleh berisi huruf, angka, dan spasi.",
  );

export const createCharacterSchema = z
  .object({
    name: characterNameSchema,
    heroId: heroIdSchema.optional(),
    gender: characterGenderSchema.optional(),
  })
  .strict()
  .refine((v) => v.heroId !== undefined || v.gender !== undefined, {
    message: "Pilih karakter terlebih dahulu.",
  });

export type CreateCharacterInput = z.infer<typeof createCharacterSchema>;

export const briefingQuerySchema = z
  .object({
    jlptLevel: jlptLevelSchema,
    stage: z.number().int().min(1).max(200).optional(),
  })
  .strict();

export const questionQuerySchema = z
  .object({
    jlptLevel: jlptLevelSchema,
    difficulty: questionDifficultySchema.default("normal"),
    studyMode: studyModeSchema.optional(),
    encounterIndex: z.number().int().min(0).max(5).optional(),
    isAmbush: z.boolean().optional(),
    excludeIds: z.array(z.string().min(1).max(96)).max(32).optional(),
    excludeLessonIds: z.array(z.string().min(1).max(64)).max(16).optional(),
  })
  .strict();

export const submitAnswerSchema = z
  .object({
    questionId: z.string().min(1).max(96),
    jlptLevel: jlptLevelSchema,
    difficulty: questionDifficultySchema,
    selectedIndex: z.number().int().min(0).max(3).nullable(),
    selectedTokens: z.array(z.string().min(1).max(64)).max(8).optional(),
    isTimeout: z.boolean().default(false),
    elapsedMs: z.number().int().min(0).max(120_000),
    encounterIndex: z.number().int().min(0).max(5).default(0),
    isAmbush: z.boolean().default(false),
    usedAssistItem: z.boolean().default(false),
    challengeToken: z.string().min(10).max(2400),
  })
  .strict();

export const updateCharacterPreferencesSchema = z
  .object({
    preferredStudyMode: studyModeSchema.optional(),
    heroId: heroIdSchema.optional(),
    gender: characterGenderSchema.optional(),
    name: characterNameSchema.optional(),
    onboardingGoalDone: z.boolean().optional(),
    onboardingHubTourDone: z.boolean().optional(),
    onboardingCombatTipDone: z.boolean().optional(),
  })
  .strict()
  .refine(
    (v) =>
      v.preferredStudyMode !== undefined ||
      v.heroId !== undefined ||
      v.gender !== undefined ||
      v.name !== undefined ||
      v.onboardingGoalDone !== undefined ||
      v.onboardingHubTourDone !== undefined ||
      v.onboardingCombatTipDone !== undefined,
    { message: "Minimal satu perubahan karakter harus disertakan." },
  );

export const goalModeSchema = z.enum(GOAL_MODES);
export const studyGoalTargetJlptSchema = z.enum(STUDY_GOAL_TARGETS);
export const dailyMissionKeySchema = z.enum(DAILY_MISSION_KEYS);

export const putStudyGoalSchema = z
  .object({
    goalMode: goalModeSchema,
    targetJlpt: studyGoalTargetJlptSchema,
    targetDays: z.number().int().min(7).max(730).nullable().optional(),
    dailyTargetCount: z.number().int().min(1).max(50).optional(),
  })
  .strict()
  .refine(
    (v) =>
      (v.goalMode === "deadline" &&
        typeof v.targetDays === "number" &&
        v.targetDays >= 7 &&
        v.targetDays <= 730) ||
      (v.goalMode === "daily_quota" &&
        typeof v.dailyTargetCount === "number" &&
        v.dailyTargetCount >= 1 &&
        v.dailyTargetCount <= 50),
    { message: "Isi durasi tenggat (7–730 hari) atau kuota harian (1–50)." },
  );

export const claimMissionSchema = z
  .object({
    missionKey: dailyMissionKeySchema,
  })
  .strict();

export const srsOverrideSchema = z
  .object({
    cardKey: z.string().min(2).max(128),
    rating: z.union([z.literal(1), z.literal(2)]),
  })
  .strict();

export const checkpointActionSchema = z
  .object({
    jlptLevel: jlptLevelSchema,
    mode: z.enum([
      "reach",
      "respawn",
      "restart_stage",
      "stage_clear",
      "select_stage",
    ]),
    targetStage: z.number().int().min(1).max(200).optional(),
    startedFromCheckpoint: z.number().int().min(0).max(9999).default(0),
    monstersDefeated: z.number().int().min(0).max(500).default(0),
    questionsCorrect: z.number().int().min(0).max(500).default(0),
    questionsWrong: z.number().int().min(0).max(500).default(0),
  })
  .strict();

export const createSaveSchema = z
  .object({
    slotName: z
      .string()
      .trim()
      .min(2, "Nama slot minimal 2 karakter.")
      .max(40, "Nama slot maksimal 40 karakter."),
    jlptLevel: jlptLevelSchema,
    overwriteSlotId: z.string().min(1).max(64).optional(),
    logSession: z
      .object({
        startedFromCheckpoint: z.number().int().min(0).max(9999),
        monstersDefeated: z.number().int().min(0).max(500),
        questionsCorrect: z.number().int().min(0).max(500),
        questionsWrong: z.number().int().min(0).max(500),
      })
      .strict()
      .optional(),
  })
  .strict();

export const loadSaveSchema = z
  .object({
    slotId: z.string().min(1).max(64),
  })
  .strict();

export const deleteSaveSchema = z
  .object({
    slotId: z.string().min(1).max(64),
  })
  .strict();

export const lessonCategorySchema = z.enum(["hiragana", "katakana", "kanji"]);
export const lessonJlptLevelSchema = z.enum([
  "BASIC",
  "N5",
  "N4",
  "N3",
  "N2",
  "N1",
]);
export const lessonStatusSchema = z.enum(["new", "learning", "mastered"]);

export const dojoLessonsQuerySchema = z
  .object({
    category: lessonCategorySchema.optional(),
    jlpt: lessonJlptLevelSchema.optional(),
    status: z.enum(["all", "new", "learning", "mastered"]).optional(),
  })
  .strict();

export const userStrokePointSchema = z
  .object({
    x: z.number().finite().min(0).max(100),
    y: z.number().finite().min(0).max(100),
  })
  .strict();

export const userStrokesSchema = z
  .array(z.array(userStrokePointSchema).min(1).max(64))
  .max(32);

export const skillTriggerModeSchema = z.enum(["writing", "mcq"]);

export const skillChallengeRequestSchema = z
  .object({
    jlptLevel: jlptLevelSchema,
    triggerMode: skillTriggerModeSchema,
    studyMode: studyModeSchema.optional(),
  })
  .strict();

export const skillResolveRequestSchema = z
  .object({
    jlptLevel: jlptLevelSchema,
    challengeToken: z.string().min(10).max(2400),
    triggerMode: skillTriggerModeSchema,
    strokes: userStrokesSchema.optional(),
    usedGuide: z.boolean().optional(),
    selectedIndex: z.number().int().min(0).max(3).nullable().optional(),
    timedOut: z.boolean().optional(),
  })
  .strict();

export const updateDojoProgressSchema = z
  .object({
    lessonId: z.string().min(1).max(64),
    status: lessonStatusSchema.optional(),
    incrementPractice: z.boolean().default(false),
    strokes: userStrokesSchema.optional(),
  })
  .strict()
  .refine((v) => v.status !== undefined || v.incrementPractice === true, {
    message: "Harus menyertakan status atau latihan selesai.",
  });

export const bulkDojoProgressSchema = z
  .object({
    lessonIds: z
      .array(z.string().min(1).max(64))
      .min(1, "Pilih minimal 1 huruf.")
      .max(1200, "Maksimal 1.200 huruf per aksi."),
    status: lessonStatusSchema,
  })
  .strict();

export const dojoQuizCompleteSchema = z
  .object({
    results: z
      .array(
        z
          .object({
            lessonId: z.string().min(1).max(64),
            isCorrect: z.boolean(),
          })
          .strict(),
      )
      .min(1)
      .max(30),
    promoteCorrectToMastered: z.boolean().default(false),
  })
  .strict();

export const consumableEffectSchema = z.enum([
  "heal_hp",
  "add_time",
  "reveal_furigana",
]);

export const shopItemEffectSchema = z
  .object({
    atkBonus: z.number().int().min(0).max(200).optional(),
    defBonus: z.number().int().min(0).max(200).optional(),
    consumableEffect: consumableEffectSchema.optional(),
    amount: z.number().int().min(1).max(500).optional(),
    description: z.string().min(1).max(200),
  })
  .strict();

export type ShopItemEffect = z.infer<typeof shopItemEffectSchema>;

export const buyShopItemSchema = z
  .object({
    itemId: z.string().min(1).max(64),
    quantity: z.number().int().min(1).max(10).default(1),
  })
  .strict();

export const equipShopItemSchema = z
  .object({
    itemId: z.string().min(1).max(64),
    equip: z.boolean(),
  })
  .strict();

export const useConsumableSchema = z
  .object({
    itemId: z.string().min(1).max(64),
    jlptLevel: jlptLevelSchema,
    questionId: z.string().min(1).max(96).optional(),
    challengeToken: z.string().min(10).max(2400).optional(),
  })
  .strict();

export const savePracticeDeckSchema = z
  .object({
    id: z.string().min(1).max(64).optional(),
    name: z
      .string()
      .trim()
      .min(2, "Nama deck minimal 2 karakter.")
      .max(40, "Nama deck maksimal 40 karakter."),
    jlptLevels: z.array(lessonJlptLevelSchema).min(1).max(6),
    categories: z.array(lessonCategorySchema).min(1).max(3),
    lessonIds: z.array(z.string().min(1).max(64)).max(400),
    studyMode: studyModeSchema,
  })
  .strict();

export const deletePracticeDeckSchema = z
  .object({
    deckId: z.string().min(1).max(64),
  })
  .strict();

export const practiceSessionSchema = z
  .object({
    jlptLevels: z.array(lessonJlptLevelSchema).min(1).max(6),
    categories: z.array(lessonCategorySchema).min(1).max(3),
    lessonIds: z.array(z.string().min(1).max(64)).max(400).optional(),
    studyMode: studyModeSchema.default("jp_to_romaji"),
    focus: z.enum(["smart", "unmastered", "leech", "all"]).default("smart"),
    count: z.number().int().min(1).max(30).default(10),
  })
  .strict();

export const practiceRateSchema = z
  .object({
    cardKey: z.string().min(2).max(128),
    lessonId: z.string().min(1).max(64),
    jlptLevel: lessonJlptLevelSchema,
    direction: studyModeSchema,
    isCorrect: z.boolean(),
    rating: fsrsRatingSchema,
    syncToSrs: z.boolean().default(true),
  })
  .strict();

export const INITIAL_CHARACTER_STATS = {
  level: 1,
  exp: 0,
  maxHp: 100,
  atk: 15,
  def: 5,
  coins: 0,
  lastPlayedJlpt: "N5" as JlptLevel,
  preferredStudyMode: "mixed" as StudyMode,
} as const;

export function parseJlptLevelParam(raw: string): JlptLevel | null {
  const parsed = jlptLevelSchema.safeParse(raw.trim().toUpperCase());
  return parsed.success ? parsed.data : null;
}
