import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { db, lessonProgress } from "@/db";
import { apiError, noStoreJson, parseJsonBodySafe } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { getDojoSummary } from "@/lib/character-service";
import {
  isDailyTargetClaimedTodayInTx,
  recordDailyStudyProgressInTx,
} from "@/lib/goal-service";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import { enforceRateLimit, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";
import { getCachedLessonsLight } from "@/lib/static-catalog-cache";
import {
  formatDateWib,
  resolveBulkLessonMasteryTransition,
} from "@/lib/study-goal";
import { bulkDojoProgressSchema } from "@/lib/validators";

const CHUNK_SIZE = 250;

export async function POST(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const rateErr = await enforceRateLimit({
    policy: RATE_LIMIT_POLICIES.dojoBulkProgress,
    subject: auth.character.id,
  });
  if (rateErr) return rateErr;

  const bodyResult = await parseJsonBodySafe(request, 65_536);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = bulkDojoProgressSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ??
        "Payload perubahan massal Dojo tidak valid.",
    );
  }

  const uniqueIds = [...new Set(parsed.data.lessonIds)];
  const nextStatus = parsed.data.status;

  const catalogLessons = await getCachedLessonsLight();
  const validLessonIds = new Set(catalogLessons.map((item) => item.id));
  const invalidId = uniqueIds.find((id) => !validLessonIds.has(id));
  if (invalidId) {
    return apiError(404, "NOT_FOUND", "Sebagian materi Dojo tidak ditemukan.");
  }

  const now = Date.now();
  const todayWib = formatDateWib(now);

  await db.transaction(async (tx) => {
    const dailyTargetClaimedToday = await isDailyTargetClaimedTodayInTx(
      tx,
      auth.character.id,
      todayWib,
    );

    let totalNewMasteredDelta = 0;

    for (let i = 0; i < uniqueIds.length; i += CHUNK_SIZE) {
      const chunk = uniqueIds.slice(i, i + CHUNK_SIZE);
      const existingRows = await tx
        .select({
          id: lessonProgress.id,
          lessonId: lessonProgress.lessonId,
          status: lessonProgress.status,
          firstMasteredDateWib: lessonProgress.firstMasteredDateWib,
        })
        .from(lessonProgress)
        .where(
          and(
            eq(lessonProgress.characterId, auth.character.id),
            inArray(lessonProgress.lessonId, chunk),
          ),
        )
        .limit(300);

      const existingMap = new Map(
        existingRows.map((row) => [row.lessonId, row]),
      );

      for (const lessonId of chunk) {
        const existing = existingMap.get(lessonId);
        const transition = resolveBulkLessonMasteryTransition({
          prevStatus: existing?.status ?? null,
          prevFirstMasteredDateWib: existing?.firstMasteredDateWib ?? null,
          nextStatus,
          todayWib,
          dailyTargetClaimedToday,
        });
        totalNewMasteredDelta += transition.newMasteredDelta;

        if (existing) {
          await tx
            .update(lessonProgress)
            .set({
              status: nextStatus,
              firstMasteredDateWib: transition.firstMasteredDateWib,
              updatedAt: now,
            })
            .where(eq(lessonProgress.id, existing.id));
        } else {
          await tx.insert(lessonProgress).values({
            id: `lp-${randomUUID()}`,
            characterId: auth.character.id,
            lessonId,
            status: nextStatus,
            practiceCount: 0,
            bestStrokeScore: 0,
            firstMasteredDateWib: transition.firstMasteredDateWib,
            updatedAt: now,
          });
        }
      }
    }

    if (totalNewMasteredDelta !== 0) {
      await recordDailyStudyProgressInTx(tx, {
        characterId: auth.character.id,
        nowMs: now,
        newMasteredDelta: totalNewMasteredDelta,
      });
    }
  });

  const summary = await getDojoSummary(auth.character.id);
  return noStoreJson({
    updatedIds: uniqueIds,
    status: nextStatus,
    updatedAt: now,
    summary,
  });
}
