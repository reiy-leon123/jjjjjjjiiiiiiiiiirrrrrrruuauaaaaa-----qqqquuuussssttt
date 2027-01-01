import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import {
  adventureEncounters,
  db,
  lessonProgress,
  srsCards,
  stageProgress,
} from "@/db";
import type { LessonJlptLevel } from "@/db/schema";
import { getOrInitEncounterState } from "@/lib/adventure-encounter";
import { apiError, noStoreJson, parseJsonBodySafe } from "@/lib/api-response";
import { getHeroProfile } from "@/lib/assets";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { createSkillChallengeToken } from "@/lib/challenge-token";
import { SPIRIT_GAUGE_MAX } from "@/lib/combat";
import { type FsrsCardWithCounts, selectSmartCandidate } from "@/lib/fsrs";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import {
  getDynamicAdventurePool,
  getStaticAdventurePool,
  type PreparedAdventureCandidate,
} from "@/lib/question-engine";
import { enforceRateLimit, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";
import { parseStrokeDataJson } from "@/lib/srs";
import {
  getCachedLessonStrokeData,
  getCachedLessonsLight,
} from "@/lib/static-catalog-cache";
import { getSkillWritingTimeLimitSec } from "@/lib/stroke-evaluator";
import { skillChallengeRequestSchema } from "@/lib/validators";

function pickWritingLevelsForZone(jlptLevel: string): LessonJlptLevel[] {
  switch (jlptLevel) {
    case "N5":
      return ["BASIC", "N5"];
    case "N4":
      return ["N4", "N5"];
    case "N3":
      return ["N3", "N4"];
    case "N2":
      return ["N2", "N3"];
    case "N1":
      return ["N2", "N3", "N4", "N5"];
    default:
      return ["BASIC", "N5"];
  }
}

export async function POST(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const rateErr = await enforceRateLimit({
    policy: RATE_LIMIT_POLICIES.adventureSkillChallenge,
    subject: auth.character.id,
  });
  if (rateErr) return rateErr;

  const bodyResult = await parseJsonBodySafe(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = skillChallengeRequestSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Payload tantangan Jurus tidak valid.",
    );
  }

  const { jlptLevel, triggerMode, studyMode } = parsed.data;
  const character = auth.character;
  const hero = getHeroProfile(character.heroId, character.gender);

  const [stage] = await db
    .select({
      currentStage: stageProgress.currentStage,
      lastCheckpoint: stageProgress.lastCheckpoint,
      currentHp: stageProgress.currentHp,
    })
    .from(stageProgress)
    .where(
      and(
        eq(stageProgress.characterId, character.id),
        eq(stageProgress.jlptLevel, jlptLevel),
      ),
    )
    .limit(1);

  if (!stage) {
    return apiError(404, "NOT_FOUND", "Progres zona JLPT tidak ditemukan.");
  }

  if (stage.currentHp <= 0) {
    return apiError(
      409,
      "CONFLICT",
      "HP karakter sudah habis. Respawn terlebih dahulu.",
    );
  }

  const now = Date.now();
  const encounter = await getOrInitEncounterState(
    character.id,
    jlptLevel,
    stage.lastCheckpoint,
    db,
    now,
  );

  if (encounter.spiritGauge < SPIRIT_GAUGE_MAX) {
    return apiError(
      409,
      "CONFLICT",
      "Spirit Gauge (Ki) belum penuh (butuh 100%).",
    );
  }

  if (encounter.activeChallengeId?.startsWith("rage:")) {
    return apiError(
      409,
      "CONFLICT",
      "Selesaikan Boss Rage terlebih dahulu sebelum melepaskan Jurus.",
    );
  }

  if (
    encounter.activeEncounterKey === "shortcut" ||
    !encounter.activeEncounterKey ||
    encounter.monsterHp === null ||
    encounter.monsterHp <= 0
  ) {
    return apiError(
      409,
      "CONFLICT",
      "Tidak ada monster aktif untuk diserang dengan Jurus.",
    );
  }

  const challengeId = `skill:${randomUUID()}`;

  if (triggerMode === "writing") {
    const allowedLevels = pickWritingLevelsForZone(jlptLevel);
    const [allLessons, learningRows] = await Promise.all([
      getCachedLessonsLight(now),
      db
        .select({
          lessonId: lessonProgress.lessonId,
          status: lessonProgress.status,
          bestStrokeScore: lessonProgress.bestStrokeScore,
        })
        .from(lessonProgress)
        .where(eq(lessonProgress.characterId, character.id))
        .limit(1500),
    ]);

    const zoneLessons = allLessons.filter((l) =>
      allowedLevels.includes(l.jlptLevel),
    );
    const pool = zoneLessons.length > 0 ? zoneLessons : allLessons;
    const progressMap = new Map(learningRows.map((r) => [r.lessonId, r]));

    // Prioritaskan huruf yang sedang dipelajari atau belum mencapai skor sempurna
    const preferred = pool.filter((l) => {
      const p = progressMap.get(l.id);
      return p?.status !== "mastered" || p.bestStrokeScore < 80;
    });
    const sourcePool = preferred.length >= 6 ? preferred : pool;

    // Acak urutan lalu cari huruf pertama yang memiliki data guratan KanjiVG valid (<= 12 guratan diutamakan)
    const shuffled = [...sourcePool].sort(() => Math.random() - 0.5);
    let chosenLesson = shuffled[0];
    let chosenStrokeCount = 0;

    let fallbackLesson = chosenLesson;
    let fallbackStrokeCount = 0;

    for (const candidate of shuffled.slice(0, 24)) {
      const strokeRes = await getCachedLessonStrokeData(candidate.id);
      if (!strokeRes.found) continue;
      const paths = parseStrokeDataJson(strokeRes.strokeDataJson);
      if (paths.length === 0) continue;

      if (!fallbackLesson || fallbackStrokeCount === 0) {
        fallbackLesson = candidate;
        fallbackStrokeCount = paths.length;
      }

      if (paths.length <= 12) {
        chosenLesson = candidate;
        chosenStrokeCount = paths.length;
        break;
      }
    }

    if (chosenStrokeCount === 0 && fallbackLesson && fallbackStrokeCount > 0) {
      chosenLesson = fallbackLesson;
      chosenStrokeCount = fallbackStrokeCount;
    }

    if (!chosenLesson || chosenStrokeCount === 0) {
      return apiError(
        409,
        "CONFLICT",
        "Data guratan huruf untuk zona ini belum tersedia. Gunakan mode Soal Jurus.",
      );
    }

    const timeLimitSec = getSkillWritingTimeLimitSec(chosenStrokeCount);
    const challengeToken = createSkillChallengeToken({
      kind: "skill_writing",
      challengeId,
      characterId: character.id,
      jlptLevel,
      lessonId: chosenLesson.id,
      strokeCount: chosenStrokeCount,
      issuedAt: now,
      timeLimitMs: timeLimitSec * 1000,
    });

    await db
      .update(adventureEncounters)
      .set({
        activeChallengeId: challengeId,
        updatedAt: now,
      })
      .where(eq(adventureEncounters.id, encounter.id));

    return noStoreJson({
      triggerMode: "writing",
      challengeToken,
      timeLimitSec,
      heroSkill: {
        heroId: hero.id,
        name: hero.codeName,
        skillName: hero.skillName,
        skillSummary: hero.skillSummary,
      },
      writingTarget: {
        lessonId: chosenLesson.id,
        symbol: chosenLesson.symbol,
        reading: chosenLesson.reading,
        meaning: chosenLesson.meaning,
        strokeCount: chosenStrokeCount,
      },
    });
  }

  // Mode pemicu Soal Jurus (MCQ cepat tanpa membocorkan correctIndex)
  const effectiveMode = studyMode ?? character.preferredStudyMode;
  const [staticPool, dynamicPool] = await Promise.all([
    getStaticAdventurePool(
      jlptLevel,
      "normal",
      Math.random,
      stage.currentStage,
    ),
    getDynamicAdventurePool(jlptLevel, effectiveMode, Math.random, {
      difficulty: "normal",
      stage: stage.currentStage,
    }),
  ]);

  const candidates: PreparedAdventureCandidate[] = [
    ...dynamicPool,
    ...staticPool,
  ].filter((c) => c.questionFormat === "mcq" && c.options.length === 4);

  if (candidates.length === 0) {
    return apiError(
      404,
      "NOT_FOUND",
      `Belum ada Soal Jurus tersedia untuk tingkat ${jlptLevel}.`,
    );
  }

  const srsLevels: LessonJlptLevel[] =
    jlptLevel === "N5" ? ["BASIC", "N5"] : [jlptLevel];
  const srsRows = await db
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
        eq(srsCards.characterId, character.id),
        inArray(srsCards.jlptLevel, srsLevels),
      ),
    )
    .limit(1000);

  const srsMap = new Map<string, FsrsCardWithCounts>(
    srsRows.map((row) => [row.cardKey, row]),
  );

  const selection = selectSmartCandidate({
    candidates,
    srsMap,
    learningLessonIds: new Set(),
    excludeCardKeys: [],
    excludeLessonIds: [],
    nowMs: now,
  });

  const selected = selection?.candidate ?? candidates[0];
  if (!selected) {
    return apiError(404, "NOT_FOUND", "Soal Jurus tidak ditemukan.");
  }

  const timeLimitSec = Math.max(10, Math.min(15, selected.timeLimitSec));
  const challengeToken = createSkillChallengeToken({
    kind: "skill_mcq",
    challengeId,
    characterId: character.id,
    jlptLevel,
    lessonId: selected.lessonId ?? selected.id,
    issuedAt: now,
    timeLimitMs: timeLimitSec * 1000,
    sealedAnswer: selected.sealedAnswer,
  });

  await db
    .update(adventureEncounters)
    .set({
      activeChallengeId: challengeId,
      updatedAt: now,
    })
    .where(eq(adventureEncounters.id, encounter.id));

  return noStoreJson({
    triggerMode: "mcq",
    challengeToken,
    timeLimitSec,
    heroSkill: {
      heroId: hero.id,
      name: hero.codeName,
      skillName: hero.skillName,
      skillSummary: hero.skillSummary,
    },
    question: {
      id: selected.id,
      prompt: selected.prompt,
      subPrompt: selected.subPrompt,
      options: selected.options,
      audioUrl: selected.audioUrl,
      category: selected.category,
    },
  });
}
