import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db, lessonProgress, lessons } from "@/db";
import type { LessonStatus } from "@/db/schema";
import { apiError, noStoreJson, parseJsonBodySafe } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { getDojoSummary } from "@/lib/character-service";
import {
  isDailyTargetClaimedTodayInTx,
  recordDailyStudyProgressInTx,
} from "@/lib/goal-service";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import { parseStrokeDataJson } from "@/lib/srs";
import { getCachedLessonStrokeData } from "@/lib/static-catalog-cache";
import {
  evaluateHandwritingStrokes,
  type StrokeEvaluationResult,
} from "@/lib/stroke-evaluator";
import {
  formatDateWib,
  resolveLessonMasteryTransition,
} from "@/lib/study-goal";
import { updateDojoProgressSchema } from "@/lib/validators";

export async function POST(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const bodyResult = await parseJsonBodySafe(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = updateDojoProgressSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Payload progres Dojo tidak valid.",
    );
  }

  const { lessonId, status, incrementPractice, strokes } = parsed.data;

  const [lesson] = await db
    .select({ id: lessons.id })
    .from(lessons)
    .where(eq(lessons.id, lessonId))
    .limit(1);

  if (!lesson) {
    return apiError(404, "NOT_FOUND", "Materi Dojo tidak ditemukan.");
  }

  let strokeEvaluation: StrokeEvaluationResult | null = null;
  if (strokes && strokes.length > 0) {
    const strokeData = await getCachedLessonStrokeData(lessonId);
    const refPaths = strokeData.found
      ? parseStrokeDataJson(strokeData.strokeDataJson)
      : [];
    if (refPaths.length > 0) {
      strokeEvaluation = evaluateHandwritingStrokes(strokes, refPaths);
    }
  }

  const now = Date.now();
  const todayWib = formatDateWib(now);
  const dojoPracticesDelta =
    strokeEvaluation &&
    !strokeEvaluation.sanityRejected &&
    strokeEvaluation.score >= 55
      ? 1
      : 0;

  const txResult = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        id: lessonProgress.id,
        status: lessonProgress.status,
        practiceCount: lessonProgress.practiceCount,
        bestStrokeScore: lessonProgress.bestStrokeScore,
        firstMasteredDateWib: lessonProgress.firstMasteredDateWib,
      })
      .from(lessonProgress)
      .where(
        and(
          eq(lessonProgress.characterId, auth.character.id),
          eq(lessonProgress.lessonId, lessonId),
        ),
      )
      .limit(1);

    const nextPracticeCount =
      (existing?.practiceCount ?? 0) + (incrementPractice ? 1 : 0);
    const evaluatedBest =
      strokeEvaluation && !strokeEvaluation.sanityRejected
        ? strokeEvaluation.score
        : 0;
    const nextBestStrokeScore = Math.max(
      existing?.bestStrokeScore ?? 0,
      evaluatedBest,
    );

    let nextStatus: LessonStatus;
    if (status !== undefined) {
      nextStatus = status;
    } else if (!existing || existing.status === "new") {
      nextStatus = "learning";
    } else {
      nextStatus = existing.status;
    }

    const dailyTargetClaimedToday = await isDailyTargetClaimedTodayInTx(
      tx,
      auth.character.id,
      todayWib,
    );
    const masteryTransition = resolveLessonMasteryTransition({
      prevStatus: existing?.status ?? null,
      prevFirstMasteredDateWib: existing?.firstMasteredDateWib ?? null,
      nextStatus,
      todayWib,
      dailyTargetClaimedToday,
    });

    let savedProgress: typeof lessonProgress.$inferSelect | undefined;
    if (existing) {
      const [updated] = await tx
        .update(lessonProgress)
        .set({
          status: nextStatus,
          practiceCount: nextPracticeCount,
          bestStrokeScore: nextBestStrokeScore,
          firstMasteredDateWib: masteryTransition.firstMasteredDateWib,
          updatedAt: now,
        })
        .where(eq(lessonProgress.id, existing.id))
        .returning();
      savedProgress = updated;
    } else {
      const [inserted] = await tx
        .insert(lessonProgress)
        .values({
          id: `lp-${randomUUID()}`,
          characterId: auth.character.id,
          lessonId,
          status: nextStatus,
          practiceCount: nextPracticeCount,
          bestStrokeScore: nextBestStrokeScore,
          firstMasteredDateWib: masteryTransition.firstMasteredDateWib,
          updatedAt: now,
        })
        .returning();
      savedProgress = inserted;
    }

    const newlyCompletedMissions = await recordDailyStudyProgressInTx(tx, {
      characterId: auth.character.id,
      nowMs: now,
      newMasteredDelta: masteryTransition.newMasteredDelta,
      dojoPracticesDelta,
    });

    return { updatedProgress: savedProgress, newlyCompletedMissions };
  });

  const summary = await getDojoSummary(auth.character.id);
  return noStoreJson({
    progress: txResult.updatedProgress,
    summary,
    strokeEvaluation,
    newlyCompletedMissions: txResult.newlyCompletedMissions,
  });
}
