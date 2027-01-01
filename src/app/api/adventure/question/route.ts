import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import {
  adventureEncounters,
  db,
  lessonProgress,
  srsCards,
  stageProgress,
} from "@/db";
import type { LessonJlptLevel, QuestionDifficulty } from "@/db/schema";
import {
  buildEncounterKey,
  canAttemptShortcut,
  canStartBossEncounter,
  clampEncounterIndex,
  getOrInitEncounterState,
  parseActiveSkillBuff,
} from "@/lib/adventure-encounter";
import { apiError, noStoreJson } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { createChallengeToken } from "@/lib/challenge-token";
import {
  getMonsterForEncounter,
  getShortcutAmbushMiniBoss,
  getStageDifficultyProfile,
  getStageEnderForStage,
  shouldTriggerBossRage,
} from "@/lib/combat";
import { type FsrsCardWithCounts, selectSmartCandidate } from "@/lib/fsrs";
import {
  getDynamicAdventurePool,
  getStaticAdventurePool,
  type PreparedAdventureCandidate,
  pickStagePrioritizedCandidates,
} from "@/lib/question-engine";
import { enforceRateLimit, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";
import { getStageQuestionCurriculum } from "@/lib/stage-curriculum";
import { questionQuerySchema } from "@/lib/validators";

function parseOptionalInt(raw: string | null): number | undefined {
  if (raw === null || raw.trim() === "") return undefined;
  const num = Number.parseInt(raw, 10);
  return Number.isFinite(num) ? num : undefined;
}

function parseOptionalBool(raw: string | null): boolean | undefined {
  if (raw === null || raw.trim() === "") return undefined;
  const lower = raw.trim().toLowerCase();
  if (lower === "1" || lower === "true") return true;
  if (lower === "0" || lower === "false") return false;
  return undefined;
}

function splitList(raw: string | null, maxItems: number): string[] | undefined {
  if (!raw) return undefined;
  const items = raw
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .slice(0, maxItems);
  return items.length > 0 ? items : undefined;
}

export async function GET(request: Request) {
  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const rateErr = await enforceRateLimit({
    policy: RATE_LIMIT_POLICIES.adventureQuestion,
    subject: auth.character.id,
  });
  if (rateErr) return rateErr;

  const { searchParams } = new URL(request.url);
  const rawMode = searchParams.get("studyMode");

  const parsedQuery = questionQuerySchema.safeParse({
    jlptLevel: (searchParams.get("jlptLevel") ?? "").trim().toUpperCase(),
    difficulty: (searchParams.get("difficulty") ?? "normal")
      .trim()
      .toLowerCase(),
    studyMode: rawMode ? rawMode.trim().toLowerCase() : undefined,
    encounterIndex: parseOptionalInt(searchParams.get("encounterIndex")),
    isAmbush: parseOptionalBool(searchParams.get("isAmbush")),
    excludeIds: splitList(searchParams.get("exclude"), 32),
    excludeLessonIds: splitList(searchParams.get("excludeLessons"), 16),
  });

  if (!parsedQuery.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Parameter pertanyaan tidak valid.",
    );
  }

  const parsed = parsedQuery.data;
  const { jlptLevel, difficulty } = parsed;
  let effectiveDifficulty: QuestionDifficulty = difficulty;

  const [stage] = await db
    .select({
      currentStage: stageProgress.currentStage,
      lastCheckpoint: stageProgress.lastCheckpoint,
    })
    .from(stageProgress)
    .where(
      and(
        eq(stageProgress.characterId, auth.character.id),
        eq(stageProgress.jlptLevel, jlptLevel),
      ),
    )
    .limit(1);

  if (!stage) {
    return apiError(404, "NOT_FOUND", "Progres zona JLPT tidak ditemukan.");
  }

  const currentStage = stage.currentStage;
  const diffProfile = getStageDifficultyProfile(currentStage);
  const now = Date.now();
  const encounter = await getOrInitEncounterState(
    auth.character.id,
    jlptLevel,
    stage.lastCheckpoint,
    db,
    now,
  );

  if (difficulty === "shortcut" && !canAttemptShortcut(encounter)) {
    return apiError(
      409,
      "CONFLICT",
      "Gerbang Jalan Pintas belum siap atau sudah digunakan pada segmen ini.",
    );
  }

  const effectiveIsAmbush =
    difficulty === "normal" &&
    Boolean(parsed.isAmbush) &&
    encounter.ambushPending;
  const safeEncounterIndex = clampEncounterIndex(parsed.encounterIndex ?? 0);
  const encounterKey = buildEncounterKey({
    difficulty,
    encounterIndex: safeEncounterIndex,
    isAmbush: effectiveIsAmbush,
  });

  let nextMonsterHp: number | null = null;
  let nextMonsterMaxHp: number | null = null;
  let nextBossRageCountUsed = encounter.bossRageCountUsed;
  let nextTurnsSinceLastRage = encounter.turnsSinceLastRage;

  if (difficulty === "boss" || difficulty === "boss_rage") {
    if (!canStartBossEncounter(encounter, stage.lastCheckpoint)) {
      return apiError(
        403,
        "FORBIDDEN",
        "Kalahkan monster pada segmen ini terlebih dahulu sebelum menghadapi Boss.",
      );
    }

    const stageEnder = getStageEnderForStage(jlptLevel, currentStage);
    const continuingBoss =
      encounter.activeEncounterKey === "boss" &&
      encounter.monsterHp !== null &&
      encounter.monsterHp > 0;
    nextMonsterMaxHp = stageEnder.maxHp;
    nextMonsterHp = continuingBoss
      ? Math.min(stageEnder.maxHp, encounter.monsterHp ?? stageEnder.maxHp)
      : stageEnder.maxHp;

    if (!continuingBoss) {
      nextBossRageCountUsed = 0;
      nextTurnsSinceLastRage = 0;
    }

    const shouldRage = shouldTriggerBossRage({
      isBoss: true,
      canRage: stageEnder.canRage,
      monsterHp: nextMonsterHp,
      monsterMaxHp: stageEnder.maxHp,
      rageCountUsed: nextBossRageCountUsed,
      turnsSinceLastRage: nextTurnsSinceLastRage,
      maxRageCount: diffProfile.maxBossRageCount,
    });
    if (shouldRage) {
      effectiveDifficulty = "boss_rage";
      nextBossRageCountUsed += 1;
      nextTurnsSinceLastRage = 0;
    } else if (difficulty === "boss_rage") {
      effectiveDifficulty = "boss";
    }
  } else if (difficulty === "normal") {
    const monsterSpec = effectiveIsAmbush
      ? getShortcutAmbushMiniBoss(jlptLevel, currentStage, stage.lastCheckpoint)
      : getMonsterForEncounter(
          jlptLevel,
          currentStage,
          stage.lastCheckpoint,
          safeEncounterIndex,
        );
    const continuingSame =
      encounter.activeEncounterKey === encounterKey &&
      encounter.monsterHp !== null &&
      encounter.monsterHp > 0;
    nextMonsterMaxHp = monsterSpec.maxHp;
    nextMonsterHp = continuingSame
      ? Math.min(monsterSpec.maxHp, encounter.monsterHp ?? monsterSpec.maxHp)
      : monsterSpec.maxHp;
  }

  const effectiveMode = parsed.studyMode ?? auth.character.preferredStudyMode;
  let candidates: PreparedAdventureCandidate[] = [];

  if (effectiveDifficulty === "boss_rage") {
    candidates = await getStaticAdventurePool(
      jlptLevel,
      "boss_rage",
      Math.random,
      currentStage,
    );
    if (candidates.length === 0) {
      effectiveDifficulty = "boss";
      candidates = await getStaticAdventurePool(
        jlptLevel,
        "boss",
        Math.random,
        currentStage,
      );
    }
  } else if (effectiveDifficulty === "boss") {
    const [staticBossPool, dynamicBossPool] = await Promise.all([
      getStaticAdventurePool(jlptLevel, "boss", Math.random, currentStage),
      getDynamicAdventurePool(jlptLevel, effectiveMode, Math.random, {
        difficulty: "boss",
        stage: currentStage,
      }),
    ]);
    candidates = [...dynamicBossPool, ...staticBossPool];
  } else if (effectiveDifficulty === "shortcut") {
    const [staticShortcutPool, dynamicShortcutPool] = await Promise.all([
      getStaticAdventurePool(jlptLevel, "shortcut", Math.random, currentStage),
      getDynamicAdventurePool(jlptLevel, effectiveMode, Math.random, {
        difficulty: "shortcut",
        stage: currentStage,
      }),
    ]);
    candidates = [...staticShortcutPool, ...dynamicShortcutPool];
  } else if (effectiveMode === "mixed") {
    const [staticPool, dynamicPool] = await Promise.all([
      getStaticAdventurePool(jlptLevel, "normal", Math.random, currentStage),
      getDynamicAdventurePool(jlptLevel, "mixed", Math.random, {
        difficulty: "normal",
        stage: currentStage,
      }),
    ]);
    candidates = [...staticPool, ...dynamicPool];
  } else {
    const dynamicPool = await getDynamicAdventurePool(
      jlptLevel,
      effectiveMode,
      Math.random,
      { difficulty: "normal", stage: currentStage },
    );
    if (dynamicPool.length < 8) {
      const staticPool = await getStaticAdventurePool(
        jlptLevel,
        "normal",
        Math.random,
        currentStage,
      );
      candidates = [...dynamicPool, ...staticPool];
    } else {
      candidates = dynamicPool;
    }
  }

  if (candidates.length === 0) {
    return apiError(
      404,
      "NOT_FOUND",
      `Belum ada soal tersedia untuk tingkat ${jlptLevel}.`,
    );
  }

  // Sinkronisasi kurikulum 75% target Stage + 25% review SRS stage sebelumnya
  if (effectiveDifficulty !== "boss_rage") {
    const stageCurriculum = await getStageQuestionCurriculum(
      jlptLevel,
      currentStage,
    );
    candidates = pickStagePrioritizedCandidates({
      candidates,
      targetLessonIds: stageCurriculum.targetLessonIds,
      reviewLessonIds: stageCurriculum.reviewLessonIds,
      preferredCategories: stageCurriculum.preferredCategories,
      targetRatio: 0.75,
    });
  }

  const srsJlptLevels: LessonJlptLevel[] =
    jlptLevel === "N5" ? ["BASIC", "N5"] : [jlptLevel];

  const [srsRows, learningLessonRows] = await Promise.all([
    db
      .select({
        cardKey: srsCards.cardKey,
        srsState: srsCards.srsState,
        stability: srsCards.stability,
        difficulty: srsCards.difficulty,
        elapsedDays: srsCards.elapsedDays,
        scheduledDays: srsCards.scheduledDays,
        reps: srsCards.reps,
        lapses: srsCards.lapses,
        lastRating: srsCards.lastRating,
        correctCount: srsCards.correctCount,
        wrongCount: srsCards.wrongCount,
        nextReviewAt: srsCards.nextReviewAt,
        lastAnsweredAt: srsCards.lastAnsweredAt,
      })
      .from(srsCards)
      .where(
        and(
          eq(srsCards.characterId, auth.character.id),
          inArray(srsCards.jlptLevel, srsJlptLevels),
        ),
      )
      .limit(1500),
    db
      .select({ lessonId: lessonProgress.lessonId })
      .from(lessonProgress)
      .where(
        and(
          eq(lessonProgress.characterId, auth.character.id),
          eq(lessonProgress.status, "learning"),
        ),
      )
      .limit(1500),
  ]);

  const srsMap = new Map<string, FsrsCardWithCounts>(
    srsRows.map((row) => [row.cardKey, row]),
  );
  const learningLessonIds = new Set(
    learningLessonRows.map((entry) => entry.lessonId),
  );

  const selection = selectSmartCandidate({
    candidates,
    srsMap,
    learningLessonIds,
    excludeCardKeys: parsed.excludeIds ?? [],
    excludeLessonIds: parsed.excludeLessonIds ?? [],
    nowMs: now,
  });

  const selected = selection?.candidate;
  if (!selected) {
    return apiError(404, "NOT_FOUND", "Soal tidak ditemukan.");
  }

  const currentBuff = parseActiveSkillBuff(encounter.activeSkillBuffJson);
  const yukiBonusSec =
    currentBuff?.type === "yuki_extra_time"
      ? (currentBuff.extraTimeSec ?? 4)
      : 0;
  const effectiveTimeLimitSec = selected.timeLimitSec + yukiBonusSec;
  const nextActiveBuffJson =
    currentBuff?.type === "yuki_extra_time"
      ? null
      : encounter.activeSkillBuffJson;

  // Prefiks "rage:" mencegah bypass Boss Rage melalui endpoint Skill Jurus
  const challengeId =
    effectiveDifficulty === "boss_rage" ? `rage:${randomUUID()}` : randomUUID();
  const challengeToken = createChallengeToken({
    challengeId,
    characterId: auth.character.id,
    questionId: selected.id,
    jlptLevel: selected.jlptLevel,
    difficulty: selected.difficulty,
    issuedAt: Date.now(),
    timeLimitMs: effectiveTimeLimitSec * 1000,
    sealedAnswer: selected.sealedAnswer,
  });

  await db
    .update(adventureEncounters)
    .set({
      activeChallengeId: challengeId,
      activeEncounterKey: encounterKey,
      monsterHp: nextMonsterHp,
      monsterMaxHp: nextMonsterMaxHp,
      ambushPending: effectiveIsAmbush,
      bossRageCountUsed: nextBossRageCountUsed,
      turnsSinceLastRage: nextTurnsSinceLastRage,
      activeSkillBuffJson: nextActiveBuffJson,
      updatedAt: Date.now(),
    })
    .where(eq(adventureEncounters.id, encounter.id));

  return noStoreJson({
    question: {
      id: selected.id,
      jlptLevel: selected.jlptLevel,
      category: selected.category,
      difficulty: selected.difficulty,
      questionFormat: selected.questionFormat,
      cardKey: selected.cardKey,
      direction: selected.direction,
      prompt: selected.prompt,
      subPrompt: selected.subPrompt,
      options: selected.options,
      timeLimitSec: effectiveTimeLimitSec,
      lessonId: selected.lessonId,
      audioUrl: selected.audioUrl,
      isBossRage: selected.isBossRage,
    },
    challengeToken,
    yukiTimeBonusApplied: Math.max(yukiBonusSec, 0),
    encounterState:
      nextMonsterHp !== null && nextMonsterMaxHp !== null
        ? {
            monsterHp: nextMonsterHp,
            monsterMaxHp: nextMonsterMaxHp,
            spiritGauge: encounter.spiritGauge,
            activeSkillBuff: parseActiveSkillBuff(nextActiveBuffJson),
          }
        : {
            spiritGauge: encounter.spiritGauge,
            activeSkillBuff: parseActiveSkillBuff(nextActiveBuffJson),
          },
  });
}
