import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db, lessonProgress, lessons, srsCards } from "@/db";
import { apiError, noStoreJson, parseJsonBodySafe } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { scheduleFsrsCard } from "@/lib/fsrs";
import {
  isDailyTargetClaimedTodayInTx,
  recordDailyStudyProgressInTx,
} from "@/lib/goal-service";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import {
  formatDateWib,
  resolveLessonMasteryTransition,
} from "@/lib/study-goal";
import { practiceRateSchema } from "@/lib/validators";

export async function POST(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const bodyResult = await parseJsonBodySafe(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = practiceRateSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Payload penilaian tidak valid.",
    );
  }

  const data = parsed.data;
  const [validLesson] = await db
    .select({ id: lessons.id })
    .from(lessons)
    .where(eq(lessons.id, data.lessonId))
    .limit(1);

  if (!validLesson) {
    return apiError(404, "NOT_FOUND", "Materi latihan tidak ditemukan.");
  }

  const now = Date.now();

  const txResult = await db.transaction(async (tx) => {
    let srsFeedback: {
      cardKey: string;
      rating: 1 | 2 | 3 | 4;
      ratingLabel: string;
      nextReviewAt: number;
      intervalLabel: string;
    } | null = null;

    if (data.syncToSrs) {
      const [existingSrs] = await tx
        .select()
        .from(srsCards)
        .where(
          and(
            eq(srsCards.characterId, auth.character.id),
            eq(srsCards.cardKey, data.cardKey),
          ),
        )
        .limit(1);

      const scheduled = scheduleFsrsCard(existingSrs ?? null, data.rating, now);

      if (existingSrs) {
        await tx
          .update(srsCards)
          .set({
            srsState: scheduled.srsState,
            stability: scheduled.stability,
            difficulty: scheduled.difficulty,
            elapsedDays: scheduled.elapsedDays,
            scheduledDays: scheduled.scheduledDays,
            reps: scheduled.reps,
            lapses: scheduled.lapses,
            lastRating: scheduled.lastRating,
            correctCount: existingSrs.correctCount + (data.isCorrect ? 1 : 0),
            wrongCount: existingSrs.wrongCount + (data.isCorrect ? 0 : 1),
            nextReviewAt: scheduled.nextReviewAt,
            lastAnsweredAt: now,
          })
          .where(eq(srsCards.id, existingSrs.id));
      } else {
        await tx.insert(srsCards).values({
          id: `srs-${randomUUID()}`,
          characterId: auth.character.id,
          cardKey: data.cardKey,
          sourceType: "lesson",
          sourceId: data.lessonId,
          direction: data.direction,
          jlptLevel: data.jlptLevel,
          srsState: scheduled.srsState,
          stability: scheduled.stability,
          difficulty: scheduled.difficulty,
          elapsedDays: scheduled.elapsedDays,
          scheduledDays: scheduled.scheduledDays,
          reps: scheduled.reps,
          lapses: scheduled.lapses,
          lastRating: scheduled.lastRating,
          correctCount: data.isCorrect ? 1 : 0,
          wrongCount: data.isCorrect ? 0 : 1,
          nextReviewAt: scheduled.nextReviewAt,
          lastAnsweredAt: now,
        });
      }

      srsFeedback = {
        cardKey: data.cardKey,
        rating: data.rating,
        ratingLabel: scheduled.ratingLabel,
        nextReviewAt: scheduled.nextReviewAt,
        intervalLabel: scheduled.intervalLabel,
      };
    }

    const [existingProgress] = await tx
      .select()
      .from(lessonProgress)
      .where(
        and(
          eq(lessonProgress.characterId, auth.character.id),
          eq(lessonProgress.lessonId, data.lessonId),
        ),
      )
      .limit(1);

    const todayWib = formatDateWib(now);
    let newMasteredDelta = 0;

    if (existingProgress) {
      const nextPractice = existingProgress.practiceCount + 1;
      const shouldPromote =
        data.isCorrect &&
        data.rating >= 3 &&
        existingProgress.status === "learning" &&
        nextPractice >= 3;
      const nextStatus = shouldPromote
        ? "mastered"
        : existingProgress.status === "new" && data.isCorrect
          ? "learning"
          : existingProgress.status;
      const dailyTargetClaimedToday = shouldPromote
        ? await isDailyTargetClaimedTodayInTx(tx, auth.character.id, todayWib)
        : false;
      const masteryTransition = resolveLessonMasteryTransition({
        prevStatus: existingProgress.status,
        prevFirstMasteredDateWib: existingProgress.firstMasteredDateWib,
        nextStatus,
        todayWib,
        dailyTargetClaimedToday,
      });
      newMasteredDelta = masteryTransition.newMasteredDelta;

      await tx
        .update(lessonProgress)
        .set({
          status: nextStatus,
          practiceCount: nextPractice,
          firstMasteredDateWib: masteryTransition.firstMasteredDateWib,
          updatedAt: now,
        })
        .where(eq(lessonProgress.id, existingProgress.id));
    } else {
      await tx.insert(lessonProgress).values({
        id: `lp-${randomUUID()}`,
        characterId: auth.character.id,
        lessonId: data.lessonId,
        status: data.isCorrect ? "learning" : "new",
        practiceCount: 1,
        updatedAt: now,
      });
    }

    const newlyCompletedMissions = data.isCorrect
      ? await recordDailyStudyProgressInTx(tx, {
          characterId: auth.character.id,
          nowMs: now,
          newMasteredDelta,
          questionsCorrectDelta: 1,
        })
      : [];

    return { srsFeedback, newlyCompletedMissions };
  });

  return noStoreJson({
    ok: true,
    synced: data.syncToSrs,
    srsFeedback: txResult.srsFeedback,
    newlyCompletedMissions: txResult.newlyCompletedMissions,
  });
}
