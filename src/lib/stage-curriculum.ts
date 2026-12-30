import { and, asc, eq } from "drizzle-orm";
import { db, lessonProgress, lessons, questions } from "@/db";
import {
  getKanjiTheme,
  KANJI_THEME_LABELS,
  KANJI_THEMES,
} from "@/db/lessons/kanji-themes";
import type {
  JlptLevel,
  LessonCategory,
  LessonJlptLevel,
  LessonStatus,
  QuestionCategory,
} from "@/db/schema";
import {
  getStageDifficultyProfile,
  getStageEnderForStage,
  type MonsterSpec,
  STAGES_PER_BOSS_CYCLE,
  type StageDifficultyProfile,
} from "./combat";
import { resolveAvailableJaAudioFiles } from "./dojo-service";
import { resolveLessonAudioUrl } from "./question-engine";

export interface CurriculumLessonInput {
  id: string;
  category: LessonCategory;
  jlptLevel: LessonJlptLevel;
  symbol: string;
  reading: string;
  meaning: string;
  mnemonicTrick: string;
  orderIndex: number;
}

export interface CurriculumStaticQuestionInput {
  id: string;
  category: QuestionCategory;
  prompt: string;
  subPrompt: string | null;
  optionsJson: string;
  correctIndex: number;
  explanation: string;
  lessonId: string | null;
}

export interface StageCurriculumSlice {
  jlptLevel: JlptLevel;
  stage: number;
  chapterNumber: number;
  chapterTitle: string;
  chapterSubtitle: string;
  isBossExamStage: boolean;
  isReviewMasterStage: boolean;
  targetLessons: CurriculumLessonInput[];
  reviewLessons: CurriculumLessonInput[];
  preferredCategories: QuestionCategory[];
}

export interface StageBriefingItem {
  id: string;
  sourceType: "lesson" | "question";
  symbol: string;
  reading: string;
  meaning: string;
  category: LessonCategory | QuestionCategory;
  mnemonicTrick: string | null;
  audioUrl: string | null;
  status: LessonStatus;
}

export interface StageBriefingData {
  jlptLevel: JlptLevel;
  stage: number;
  highestUnlockedStage: number;
  chapterNumber: number;
  chapterTitle: string;
  chapterSubtitle: string;
  isBossExamStage: boolean;
  isReviewMasterStage: boolean;
  stageEnder: MonsterSpec;
  difficulty: StageDifficultyProfile;
  targetLessonIds: string[];
  reviewLessonIds: string[];
  items: StageBriefingItem[];
  masteredCount: number;
  learningCount: number;
  newCount: number;
}

interface CurriculumChapter {
  chapterNumber: number;
  title: string;
  subtitle: string;
  lessons: CurriculumLessonInput[];
  preferredCategories: QuestionCategory[];
}

function splitFourLearningStages<T>(
  items: readonly T[],
  stageInCycle: number,
): T[] {
  if (items.length === 0) return [];
  if (stageInCycle >= STAGES_PER_BOSS_CYCLE) {
    return [...items];
  }
  const slot = Math.max(1, Math.min(4, stageInCycle)) - 1;
  const start = Math.floor((slot * items.length) / 4);
  const end = Math.floor(((slot + 1) * items.length) / 4);
  const slice = items.slice(start, Math.max(start + 1, end));
  return slice.length > 0 ? slice : [...items];
}

function buildChaptersForLevel(
  jlptLevel: JlptLevel,
  allLevelLessons: readonly CurriculumLessonInput[],
): CurriculumChapter[] {
  const ordered = [...allLevelLessons].sort(
    (a, b) => a.orderIndex - b.orderIndex,
  );

  if (jlptLevel === "N5") {
    const hiragana = ordered.filter((l) => l.category === "hiragana");
    const katakana = ordered.filter((l) => l.category === "katakana");
    const kanji = ordered.filter((l) => l.category === "kanji");
    const midKanji = Math.ceil(kanji.length / 2);
    const chapters: CurriculumChapter[] = [];

    if (hiragana.length > 0) {
      chapters.push({
        chapterNumber: 1,
        title: "Bab 1 · Hiragana Dasar",
        subtitle: "46 huruf Hiragana wajib sebelum melangkah ke Katakana",
        lessons: hiragana,
        preferredCategories: ["hiragana"],
      });
    }
    if (katakana.length > 0) {
      chapters.push({
        chapterNumber: 2,
        title: "Bab 2 · Katakana Dasar",
        subtitle: "46 huruf Katakana untuk kata serapan & nama tempat",
        lessons: katakana,
        preferredCategories: ["katakana"],
      });
    }
    if (kanji.length > 0) {
      chapters.push({
        chapterNumber: 3,
        title: "Bab 3 · Kanji N5 Bagian 1",
        subtitle: "Angka, waktu, alam, arah, dan keluarga dasar",
        lessons: kanji.slice(0, midKanji),
        preferredCategories: ["kanji", "vocab"],
      });
      if (kanji.length > midKanji) {
        chapters.push({
          chapterNumber: 4,
          title: "Bab 4 · Kanji N5 Bagian 2",
          subtitle: "Sekolah, sifat, kata kerja, dan pola kalimat N5",
          lessons: kanji.slice(midKanji),
          preferredCategories: ["kanji", "vocab", "grammar"],
        });
      }
    }
    return chapters;
  }

  if (jlptLevel === "N3" || jlptLevel === "N2") {
    const chapters: CurriculumChapter[] = [];
    for (let i = 0; i < KANJI_THEMES.length; i += 1) {
      const theme = KANJI_THEMES[i];
      if (!theme) continue;
      const themed = ordered.filter((l) => getKanjiTheme(l) === theme.id);
      if (themed.length === 0) continue;
      chapters.push({
        chapterNumber: chapters.length + 1,
        title: `Bab ${chapters.length + 1} · ${theme.label}`,
        subtitle: `Tema Kanji ${jlptLevel}: ${theme.label} (${themed.length} huruf)`,
        lessons: themed,
        preferredCategories: ["kanji", "vocab", "grammar"],
      });
    }
    if (chapters.length > 0) return chapters;
  }

  if (ordered.length >= 20) {
    const chapterCount = Math.max(1, Math.round(ordered.length / 50));
    const chapters: CurriculumChapter[] = [];
    for (let c = 0; c < chapterCount; c += 1) {
      const start = Math.floor((c * ordered.length) / chapterCount);
      const end = Math.floor(((c + 1) * ordered.length) / chapterCount);
      const chunk = ordered.slice(start, end);
      if (chunk.length === 0) continue;

      const themeCounts = new Map<string, number>();
      for (const l of chunk) {
        const t = getKanjiTheme(l);
        if (t) themeCounts.set(t, (themeCounts.get(t) ?? 0) + 1);
      }
      const topThemes = [...themeCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2)
        .map(
          ([id]) =>
            KANJI_THEME_LABELS[id as keyof typeof KANJI_THEME_LABELS] ?? id,
        );

      chapters.push({
        chapterNumber: c + 1,
        title: `Bab ${c + 1} · Kanji ${jlptLevel} #${start + 1}–${end}`,
        subtitle:
          topThemes.length > 0
            ? `Fokus tema: ${topThemes.join(" & ")}`
            : `Paket hafalan Kanji ${jlptLevel} bagian ${c + 1}`,
        lessons: chunk,
        preferredCategories: ["kanji", "vocab", "grammar"],
      });
    }
    return chapters;
  }

  return [
    {
      chapterNumber: 1,
      title: `Bab 1 · Materi Inti ${jlptLevel}`,
      subtitle: `Kanji, kosakata, dan pola kalimat tingkat ${jlptLevel}`,
      lessons: ordered,
      preferredCategories: ["kanji", "vocab", "grammar"],
    },
  ];
}

export function computeStageCurriculum(
  jlptLevel: JlptLevel,
  stage: number,
  allLevelLessons: readonly CurriculumLessonInput[],
): StageCurriculumSlice {
  const safeStage = Math.max(1, Math.floor(stage));
  const cycleNumber = Math.ceil(safeStage / STAGES_PER_BOSS_CYCLE);
  const stageInCycle = ((safeStage - 1) % STAGES_PER_BOSS_CYCLE) + 1;
  const isBossExamStage = stageInCycle === STAGES_PER_BOSS_CYCLE;
  const chapters = buildChaptersForLevel(jlptLevel, allLevelLessons);

  const isReviewMasterStage = cycleNumber > chapters.length;
  const chapterIndex =
    chapters.length > 0 ? (cycleNumber - 1) % chapters.length : 0;
  const chapter = chapters[chapterIndex];

  if (!chapter || chapter.lessons.length === 0) {
    return {
      jlptLevel,
      stage: safeStage,
      chapterNumber: cycleNumber,
      chapterTitle: `Bab ${cycleNumber} · Materi ${jlptLevel}`,
      chapterSubtitle: `Latihan menyeluruh tingkat ${jlptLevel}`,
      isBossExamStage,
      isReviewMasterStage,
      targetLessons: [],
      reviewLessons: [],
      preferredCategories: ["kanji", "vocab", "grammar"],
    };
  }

  const targetLessons = splitFourLearningStages(chapter.lessons, stageInCycle);
  const targetIdSet = new Set(targetLessons.map((l) => l.id));

  // Kumpulkan huruf dari stage/bab sebelumnya untuk review SRS 25%
  const reviewLessons: CurriculumLessonInput[] = [];
  if (isReviewMasterStage) {
    for (const l of allLevelLessons) {
      if (!targetIdSet.has(l.id)) reviewLessons.push(l);
    }
  } else {
    for (let c = 0; c < chapterIndex; c += 1) {
      const prev = chapters[c];
      if (prev) reviewLessons.push(...prev.lessons);
    }
    if (!isBossExamStage) {
      for (let s = 1; s < stageInCycle; s += 1) {
        const prevSlice = splitFourLearningStages(chapter.lessons, s);
        for (const l of prevSlice) {
          if (!targetIdSet.has(l.id)) reviewLessons.push(l);
        }
      }
    }
  }

  const chapterTitle = isReviewMasterStage
    ? `Mode Master · ${chapter.title}`
    : isBossExamStage
      ? `Ujian ${chapter.title}`
      : chapter.title;
  const chapterSubtitle = isBossExamStage
    ? `Ujian Mega Boss — rangkuman seluruh ${chapter.lessons.length} huruf pada ${chapter.title}`
    : chapter.subtitle;

  return {
    jlptLevel,
    stage: safeStage,
    chapterNumber: cycleNumber,
    chapterTitle,
    chapterSubtitle,
    isBossExamStage,
    isReviewMasterStage,
    targetLessons,
    reviewLessons,
    preferredCategories: chapter.preferredCategories,
  };
}

function parseStaticAnswerText(
  optionsJson: string,
  correctIndex: number,
): string {
  try {
    const parsed: unknown = JSON.parse(optionsJson);
    if (Array.isArray(parsed) && typeof parsed[correctIndex] === "string") {
      return parsed[correctIndex] as string;
    }
    return "-";
  } catch {
    return "-";
  }
}

export async function getStageBriefingData(params: {
  characterId: string;
  jlptLevel: JlptLevel;
  stage: number;
  highestUnlockedStage: number;
}): Promise<StageBriefingData> {
  const safeStage = Math.max(1, Math.floor(params.stage));
  const [allLessons, progressRows] = await Promise.all([
    db
      .select({
        id: lessons.id,
        category: lessons.category,
        jlptLevel: lessons.jlptLevel,
        symbol: lessons.symbol,
        reading: lessons.reading,
        meaning: lessons.meaning,
        mnemonicTrick: lessons.mnemonicTrick,
        orderIndex: lessons.orderIndex,
      })
      .from(lessons)
      .orderBy(asc(lessons.orderIndex))
      .limit(2000),
    db
      .select({
        lessonId: lessonProgress.lessonId,
        status: lessonProgress.status,
      })
      .from(lessonProgress)
      .where(eq(lessonProgress.characterId, params.characterId))
      .limit(2000),
  ]);

  const levelLessons = allLessons.filter((l) =>
    params.jlptLevel === "N5"
      ? l.jlptLevel === "BASIC" || l.jlptLevel === "N5"
      : l.jlptLevel === params.jlptLevel,
  );

  const slice = computeStageCurriculum(
    params.jlptLevel,
    safeStage,
    levelLessons,
  );
  const progressMap = new Map<string, LessonStatus>(
    progressRows.map((r) => [r.lessonId, r.status]),
  );
  const availableAudio = resolveAvailableJaAudioFiles();

  const items: StageBriefingItem[] = slice.targetLessons.map((lesson) => ({
    id: lesson.id,
    sourceType: "lesson",
    symbol: lesson.symbol,
    reading: lesson.reading,
    meaning: lesson.meaning,
    category: lesson.category,
    mnemonicTrick: lesson.mnemonicTrick,
    audioUrl: resolveLessonAudioUrl(lesson.id, availableAudio),
    status: progressMap.get(lesson.id) ?? "new",
  }));

  // Fallback kaya materi untuk N1 (yang saat ini baru memiliki 2 Kanji Dojo + 200+ soal statis)
  if (items.length < 6) {
    const staticRows = await db
      .select({
        id: questions.id,
        category: questions.category,
        prompt: questions.prompt,
        subPrompt: questions.subPrompt,
        optionsJson: questions.optionsJson,
        correctIndex: questions.correctIndex,
        explanation: questions.explanation,
        lessonId: questions.lessonId,
      })
      .from(questions)
      .where(
        and(
          eq(questions.jlptLevel, params.jlptLevel),
          eq(questions.difficulty, "normal"),
        ),
      )
      .orderBy(asc(questions.id))
      .limit(200);

    const perStageBatch = slice.isBossExamStage ? 16 : 10;
    const offset =
      staticRows.length > 0 ? ((safeStage - 1) * 10) % staticRows.length : 0;
    const existingSymbols = new Set(items.map((it) => it.symbol));

    for (
      let i = 0;
      i < staticRows.length && items.length < perStageBatch;
      i += 1
    ) {
      const row = staticRows[(offset + i) % staticRows.length];
      if (!row?.subPrompt) continue;
      const cleanSymbol = row.subPrompt.trim();
      if (!cleanSymbol || existingSymbols.has(cleanSymbol)) continue;
      existingSymbols.add(cleanSymbol);
      items.push({
        id: row.id,
        sourceType: "question",
        symbol: cleanSymbol,
        reading: parseStaticAnswerText(row.optionsJson, row.correctIndex),
        meaning: row.explanation,
        category: row.category,
        mnemonicTrick: null,
        audioUrl: row.lessonId
          ? resolveLessonAudioUrl(row.lessonId, availableAudio)
          : null,
        status: "new",
      });
    }
  }

  let masteredCount = 0;
  let learningCount = 0;
  let newCount = 0;
  for (const item of items) {
    if (item.status === "mastered") masteredCount += 1;
    else if (item.status === "learning") learningCount += 1;
    else newCount += 1;
  }

  return {
    jlptLevel: params.jlptLevel,
    stage: safeStage,
    highestUnlockedStage: Math.max(safeStage, params.highestUnlockedStage),
    chapterNumber: slice.chapterNumber,
    chapterTitle: slice.chapterTitle,
    chapterSubtitle: slice.chapterSubtitle,
    isBossExamStage: slice.isBossExamStage,
    isReviewMasterStage: slice.isReviewMasterStage,
    stageEnder: getStageEnderForStage(params.jlptLevel, safeStage),
    difficulty: getStageDifficultyProfile(safeStage),
    targetLessonIds: slice.targetLessons.map((l) => l.id),
    reviewLessonIds: slice.reviewLessons.map((l) => l.id),
    items,
    masteredCount,
    learningCount,
    newCount,
  };
}

export async function getStageQuestionCurriculum(
  jlptLevel: JlptLevel,
  stage: number,
): Promise<{
  targetLessonIds: Set<string>;
  reviewLessonIds: Set<string>;
  preferredCategories: Set<QuestionCategory>;
}> {
  const allLessons = await db
    .select({
      id: lessons.id,
      category: lessons.category,
      jlptLevel: lessons.jlptLevel,
      symbol: lessons.symbol,
      reading: lessons.reading,
      meaning: lessons.meaning,
      mnemonicTrick: lessons.mnemonicTrick,
      orderIndex: lessons.orderIndex,
    })
    .from(lessons)
    .orderBy(asc(lessons.orderIndex))
    .limit(2000);

  const levelLessons = allLessons.filter((l) =>
    jlptLevel === "N5"
      ? l.jlptLevel === "BASIC" || l.jlptLevel === "N5"
      : l.jlptLevel === jlptLevel,
  );
  const slice = computeStageCurriculum(jlptLevel, stage, levelLessons);
  return {
    targetLessonIds: new Set(slice.targetLessons.map((l) => l.id)),
    reviewLessonIds: new Set(slice.reviewLessons.map((l) => l.id)),
    preferredCategories: new Set(slice.preferredCategories),
  };
}
