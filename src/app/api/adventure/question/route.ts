import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, lessonProgress, srsCards, stageProgress } from "@/db";
import type { QuestionDifficulty } from "@/db/schema";
import { apiError } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { createChallengeToken } from "@/lib/challenge-token";
import {
  getStageDifficultyProfile,
  getStageEnderForStage,
  isBossCheckpointSegment,
  shouldTriggerBossRage,
} from "@/lib/combat";
import { type FsrsCardWithCounts, selectSmartCandidate } from "@/lib/fsrs";
import {
  getDynamicAdventurePool,
  getStaticAdventurePool,
  type PreparedAdventureCandidate,
  pickStagePrioritizedCandidates,
} from "@/lib/question-engine";
import { getStageQuestionCurriculum } from "@/lib/stage-curriculum";
import { questionQuerySchema } from "@/lib/validators";

function parseOptionalInt(raw: string | null): number | undefined {
  if (raw === null || raw.trim() === "") return undefined;
  const num = Number.parseInt(raw, 10);
  return Number.isFinite(num) ? num : undefined;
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

  const { searchParams } = new URL(request.url);
  const rawMode = searchParams.get("studyMode");

  const parsedQuery = questionQuerySchema.safeParse({
    jlptLevel: (searchParams.get("jlptLevel") ?? "").trim().toUpperCase(),
    difficulty: (searchParams.get("difficulty") ?? "normal")
      .trim()
      .toLowerCase(),
    studyMode: rawMode ? rawMode.trim().toLowerCase() : undefined,
    excludeIds: splitList(searchParams.get("exclude"), 32),
    excludeLessonIds: splitList(searchParams.get("excludeLessons"), 16),
    rageCountUsed: parseOptionalInt(searchParams.get("rageCountUsed")),
    turnsSinceLastRage: parseOptionalInt(
      searchParams.get("turnsSinceLastRage"),
    ),
    monsterHp: parseOptionalInt(searchParams.get("monsterHp")),
    monsterMaxHp: parseOptionalInt(searchParams.get("monsterMaxHp")),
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

  const currentStage = stage?.currentStage ?? 1;
  const diffProfile = getStageDifficultyProfile(currentStage);

  if (difficulty === "boss" || difficulty === "boss_rage") {
    if (!stage || !isBossCheckpointSegment(stage.lastCheckpoint)) {
      return apiError(
        403,
        "FORBIDDEN",
        "Boss hanya muncul di akhir setiap 3 checkpoint.",
      );
    }

    const stageEnder = getStageEnderForStage(jlptLevel, currentStage);
    const shouldRage = shouldTriggerBossRage({
      isBoss: true,
      canRage: stageEnder.canRage,
      monsterHp: Math.min(
        stageEnder.maxHp,
        parsed.monsterHp ?? stageEnder.maxHp,
      ),
      monsterMaxHp: stageEnder.maxHp,
      rageCountUsed: parsed.rageCountUsed ?? 0,
      turnsSinceLastRage: parsed.turnsSinceLastRage ?? 0,
      maxRageCount: diffProfile.maxBossRageCount,
    });
    if (shouldRage) {
      effectiveDifficulty = "boss_rage";
    } else if (difficulty === "boss_rage") {
      effectiveDifficulty = "boss";
    }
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
      .where(eq(srsCards.characterId, auth.character.id))
      .limit(3000),
    db
      .select({ lessonId: lessonProgress.lessonId })
      .from(lessonProgress)
      .where(
        and(
          eq(lessonProgress.characterId, auth.character.id),
          eq(lessonProgress.status, "learning"),
        ),
      )
      .limit(2000),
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
    nowMs: Date.now(),
  });

  const selected = selection?.candidate;
  if (!selected) {
    return apiError(404, "NOT_FOUND", "Soal tidak ditemukan.");
  }

  const challengeToken = createChallengeToken({
    characterId: auth.character.id,
    questionId: selected.id,
    jlptLevel: selected.jlptLevel,
    difficulty: selected.difficulty,
    issuedAt: Date.now(),
    timeLimitMs: selected.timeLimitSec * 1000,
    sealedAnswer: selected.sealedAnswer,
  });

  return NextResponse.json({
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
      timeLimitSec: selected.timeLimitSec,
      lessonId: selected.lessonId,
      audioUrl: selected.audioUrl,
      isBossRage: selected.isBossRage,
    },
    challengeToken,
  });
}
