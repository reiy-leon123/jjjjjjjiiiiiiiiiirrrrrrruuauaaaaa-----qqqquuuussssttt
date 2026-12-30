import { eq } from "drizzle-orm";
import { db, lessonProgress, srsCards } from "@/db";
import { apiError, noStoreJson, parseJsonBodySafe } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import type { FsrsCardWithCounts } from "@/lib/fsrs";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import { buildPracticeSessionItems } from "@/lib/question-engine";
import { getCachedLessonsLight } from "@/lib/static-catalog-cache";
import { practiceSessionSchema } from "@/lib/validators";

export async function POST(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const bodyResult = await parseJsonBodySafe(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = practiceSessionSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Konfigurasi latihan tidak valid.",
    );
  }

  const data = parsed.data;
  const [allLessons, progressRows, srsRows] = await Promise.all([
    getCachedLessonsLight(),
    db
      .select({
        lessonId: lessonProgress.lessonId,
        status: lessonProgress.status,
      })
      .from(lessonProgress)
      .where(eq(lessonProgress.characterId, auth.character.id))
      .limit(2000),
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
  ]);

  const levelSet = new Set(data.jlptLevels);
  const categorySet = new Set(data.categories);
  const lessonIdSet =
    data.lessonIds && data.lessonIds.length > 0
      ? new Set(data.lessonIds)
      : null;

  const targetLessons = allLessons.filter((lesson) => {
    if (lessonIdSet && !lessonIdSet.has(lesson.id)) return false;
    if (!lessonIdSet) {
      if (!categorySet.has(lesson.category)) return false;
      if (!levelSet.has(lesson.jlptLevel)) return false;
    }
    return true;
  });

  const srsMap = new Map<string, FsrsCardWithCounts>(
    srsRows.map((row) => [row.cardKey, row]),
  );
  const learningLessonIds = new Set(
    progressRows
      .filter((row) => row.status === "learning")
      .map((row) => row.lessonId),
  );

  const items = buildPracticeSessionItems({
    targetLessons,
    allLessons,
    srsMap,
    learningLessonIds,
    studyMode: data.studyMode,
    focus: data.focus,
    count: data.count,
    nowMs: Date.now(),
  });

  if (items.length === 0) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Belum ada materi yang cocok dengan filter tersebut. Untuk mode Arti, pastikan kategori Kanji aktif.",
    );
  }

  return noStoreJson({
    items,
    totalMatchingPool: targetLessons.length,
  });
}
