import { getKanjiJukugo } from "@/db/lessons/kanji-jukugo";
import { getKanjiReadingGuide } from "@/db/lessons/kanji-readings";
import { apiError, noStoreJson } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { parseStrokeDataJson } from "@/lib/srs";
import { getCachedLessonStrokeData } from "@/lib/static-catalog-cache";

const LESSON_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;

interface StrokeRouteContext {
  params: Promise<{ lessonId: string }>;
}

export async function GET(request: Request, context: StrokeRouteContext) {
  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const { lessonId } = await context.params;
  if (!LESSON_ID_RE.test(lessonId)) {
    return apiError(400, "VALIDATION_ERROR", "ID materi Dojo tidak valid.");
  }

  const result = await getCachedLessonStrokeData(lessonId);
  if (!result.found) {
    return apiError(404, "NOT_FOUND", "Materi Dojo tidak ditemukan.");
  }

  const strokePaths = parseStrokeDataJson(result.strokeDataJson);
  const jukugo = getKanjiJukugo(lessonId);
  const readingGuide = lessonId.startsWith("lesson-kanji-")
    ? getKanjiReadingGuide(lessonId)
    : null;
  return noStoreJson({ lessonId, strokePaths, jukugo, readingGuide });
}
