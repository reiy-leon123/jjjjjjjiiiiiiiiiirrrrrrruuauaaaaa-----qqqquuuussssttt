import path from "node:path";
import { eq } from "drizzle-orm";
import { db, lessonProgress } from "@/db";
import {
  getKanjiJukugo,
  type KanjiJukugoExample,
} from "@/db/lessons/kanji-jukugo";
import {
  getKanjiReadingGuide,
  type KanjiReadingGuide,
} from "@/db/lessons/kanji-readings";
import {
  getKanjiTheme,
  KANJI_THEME_LABELS,
  type KanjiThemeId,
} from "@/db/lessons/kanji-themes";
import type {
  LessonCategory,
  LessonJlptLevel,
  LessonStatus,
} from "@/db/schema";
import staticManifest from "./asset-manifest.generated.json";
import { buildLessonSpeechText, getLessonAudioPath } from "./dojo-audio";
import type { LessonStrokeData } from "./srs";
import { getCachedLessonsLight } from "./static-catalog-cache";

const AVAILABLE_JA_AUDIO_FILES: ReadonlySet<string> = new Set(
  staticManifest.jaAudioFiles,
);

export function resolveAvailableJaAudioFiles(): Set<string> {
  return new Set(AVAILABLE_JA_AUDIO_FILES);
}

export interface DojoLessonDTO {
  id: string;
  category: LessonCategory;
  jlptLevel: LessonJlptLevel;
  symbol: string;
  reading: string;
  meaning: string;
  mnemonicTrick: string;
  visualHint: string;
  strokePaths: LessonStrokeData;
  audioUrl: string | null;
  speechText: string;
  theme: KanjiThemeId | null;
  themeLabel: string | null;
  jukugo: KanjiJukugoExample[];
  readingGuide: KanjiReadingGuide | null;
  orderIndex: number;
  status: LessonStatus;
  practiceCount: number;
  bestStrokeScore: number;
  updatedAt: number | null;
}

export interface DojoProgressCounts {
  total: number;
  newCount: number;
  learningCount: number;
  masteredCount: number;
}

export interface DojoLessonListResult {
  lessons: DojoLessonDTO[];
  summary: DojoProgressCounts;
}

export interface DojoLessonFilters {
  category?: LessonCategory;
  jlpt?: LessonJlptLevel;
  status?: "all" | LessonStatus;
  /** Muat kamus jukugo & readingGuide sekaligus; default false agar hemat RAM klien */
  includeDetails?: boolean;
  /** Kosongkan teks panjang mnemonic/visualHint untuk halaman picker ringan seperti /practice */
  lightweight?: boolean;
}

export async function getDojoLessonsForCharacter(
  characterId: string,
  filters: DojoLessonFilters = {},
): Promise<DojoLessonListResult> {
  const includeDetails = filters.includeDetails === true;
  const lightweight = filters.lightweight === true;
  const [allLessonRows, progressRows] = await Promise.all([
    getCachedLessonsLight(),
    db
      .select({
        lessonId: lessonProgress.lessonId,
        status: lessonProgress.status,
        practiceCount: lessonProgress.practiceCount,
        bestStrokeScore: lessonProgress.bestStrokeScore,
        updatedAt: lessonProgress.updatedAt,
      })
      .from(lessonProgress)
      .where(eq(lessonProgress.characterId, characterId))
      .limit(2000),
  ]);

  const lessonRows = allLessonRows.filter((lesson) => {
    if (filters.category && lesson.category !== filters.category) return false;
    if (filters.jlpt && lesson.jlptLevel !== filters.jlpt) return false;
    return true;
  });

  const progressMap = new Map(progressRows.map((row) => [row.lessonId, row]));
  const availableAudio = resolveAvailableJaAudioFiles();

  let newCount = 0;
  let learningCount = 0;
  let masteredCount = 0;

  const merged: DojoLessonDTO[] = lessonRows.map((lesson) => {
    const progress = progressMap.get(lesson.id);
    const status: LessonStatus = progress?.status ?? "new";
    const candidateAudioPath = getLessonAudioPath(lesson.id);
    const candidateFilename = path.basename(candidateAudioPath);

    if (status === "mastered") masteredCount += 1;
    else if (status === "learning") learningCount += 1;
    else newCount += 1;

    const theme = getKanjiTheme(lesson);

    return {
      id: lesson.id,
      category: lesson.category,
      jlptLevel: lesson.jlptLevel,
      symbol: lesson.symbol,
      reading: lesson.reading,
      meaning: lesson.meaning,
      mnemonicTrick: lightweight ? "" : lesson.mnemonicTrick,
      visualHint: lightweight ? "" : lesson.visualHint,
      // Dimuat malas (lazy-load) melalui /api/dojo/lessons/[lessonId]/stroke saat modal detail dibuka
      strokePaths: [],
      audioUrl: lightweight
        ? null
        : availableAudio.has(candidateFilename)
          ? candidateAudioPath
          : null,
      speechText: lightweight ? lesson.symbol : buildLessonSpeechText(lesson),
      theme,
      themeLabel: theme ? KANJI_THEME_LABELS[theme] : null,
      jukugo: includeDetails ? getKanjiJukugo(lesson.id) : [],
      readingGuide:
        includeDetails && lesson.category === "kanji"
          ? getKanjiReadingGuide(lesson.id)
          : null,
      orderIndex: lesson.orderIndex,
      status,
      practiceCount: progress?.practiceCount ?? 0,
      bestStrokeScore: progress?.bestStrokeScore ?? 0,
      updatedAt: progress?.updatedAt ?? null,
    };
  });

  const filteredLessons =
    filters.status && filters.status !== "all"
      ? merged.filter((item) => item.status === filters.status)
      : merged;

  return {
    lessons: filteredLessons,
    summary: {
      total: merged.length,
      newCount,
      learningCount,
      masteredCount,
    },
  };
}
