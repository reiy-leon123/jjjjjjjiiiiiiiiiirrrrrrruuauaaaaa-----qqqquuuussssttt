import type { KanjiThemeId } from "@/db/lessons/kanji-themes";
import type { JlptLevel, LessonCategory } from "@/db/schema";
import type { DojoLessonDTO } from "./dojo-service";

export type DojoQuizType = "reading" | "meaning" | "listening";
export type DojoQuizFocus = "unmastered" | "all";

export interface DojoQuizConfig {
  category: LessonCategory;
  kanjiLevel: "ALL" | JlptLevel;
  kanjiTheme?: "ALL" | KanjiThemeId;
  quizType: DojoQuizType;
  focus: DojoQuizFocus;
  count: number;
  onlyLessonIds?: string[];
}

export interface DojoQuizOption {
  lessonId: string;
  label: string;
  subLabel?: string;
}

export interface DojoQuizItem {
  lesson: DojoLessonDTO;
  quizType: DojoQuizType;
  prompt: string;
  hideSymbolUntilAnswered: boolean;
  options: [DojoQuizOption, DojoQuizOption, DojoQuizOption, DojoQuizOption];
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.max(0, Math.min(0.999999, rng())) * (i + 1));
    const tmp = arr[i] as T;
    arr[i] = arr[j] as T;
    arr[j] = tmp;
  }
  return arr;
}

function getOptionLabel(lesson: DojoLessonDTO, quizType: DojoQuizType): string {
  if (quizType === "meaning") return lesson.meaning;
  if (quizType === "listening") return lesson.symbol;
  return lesson.reading;
}

function getPrompt(lesson: DojoLessonDTO, quizType: DojoQuizType): string {
  if (quizType === "listening") {
    return "Dengarkan audio pelafalan lalu pilih huruf yang tepat!";
  }
  if (quizType === "meaning") {
    return `Apa arti dari Kanji ${lesson.jlptLevel} ini?`;
  }
  if (lesson.category === "hiragana") {
    return "Bagaimana cara membaca huruf Hiragana ini?";
  }
  if (lesson.category === "katakana") {
    return "Bagaimana cara membaca huruf Katakana ini?";
  }
  return `Bagaimana cara membaca Kanji ${lesson.jlptLevel} ini?`;
}

export function buildDojoQuizSession(
  allLessons: DojoLessonDTO[],
  config: DojoQuizConfig,
  rng: () => number = Math.random,
): DojoQuizItem[] {
  const categoryPool = allLessons.filter(
    (item) => item.category === config.category,
  );
  if (categoryPool.length < 4) return [];

  const effectiveQuizType: DojoQuizType =
    config.quizType === "meaning" && config.category !== "kanji"
      ? "reading"
      : config.quizType;

  const levelPool =
    config.category === "kanji" && config.kanjiLevel !== "ALL"
      ? categoryPool.filter((item) => item.jlptLevel === config.kanjiLevel)
      : categoryPool;

  const themePool =
    config.category === "kanji" &&
    config.kanjiTheme &&
    config.kanjiTheme !== "ALL"
      ? levelPool.filter((item) => item.theme === config.kanjiTheme)
      : levelPool;

  const basePool =
    themePool.length > 0
      ? themePool
      : levelPool.length > 0
        ? levelPool
        : categoryPool;

  let questionPool: DojoLessonDTO[];
  if (config.onlyLessonIds && config.onlyLessonIds.length > 0) {
    const idSet = new Set(config.onlyLessonIds);
    questionPool = shuffle(
      basePool.filter((item) => idSet.has(item.id)),
      rng,
    );
  } else if (config.focus === "unmastered") {
    const unmastered = shuffle(
      basePool.filter((item) => item.status !== "mastered"),
      rng,
    );
    const mastered = shuffle(
      basePool.filter((item) => item.status === "mastered"),
      rng,
    );
    questionPool =
      unmastered.length >= config.count
        ? unmastered
        : [...unmastered, ...mastered];
  } else {
    questionPool = shuffle(basePool, rng);
  }

  const targetCount = Math.max(
    1,
    Math.min(config.count, questionPool.length, 30),
  );
  const selectedLessons = questionPool.slice(0, targetCount);
  const distractorPool = levelPool.length >= 4 ? levelPool : categoryPool;

  const items: DojoQuizItem[] = [];
  for (const lesson of selectedLessons) {
    const correctLabel = getOptionLabel(lesson, effectiveQuizType);
    const usedLabels = new Set<string>([correctLabel.trim().toLowerCase()]);
    const distractors: DojoLessonDTO[] = [];

    const candidates = shuffle(
      distractorPool.filter((c) => c.id !== lesson.id),
      rng,
    );
    for (const candidate of candidates) {
      const label = getOptionLabel(candidate, effectiveQuizType)
        .trim()
        .toLowerCase();
      if (usedLabels.has(label)) continue;
      usedLabels.add(label);
      distractors.push(candidate);
      if (distractors.length === 3) break;
    }

    if (distractors.length < 3) {
      const fallbackCandidates = shuffle(
        categoryPool.filter((c) => c.id !== lesson.id),
        rng,
      );
      for (const candidate of fallbackCandidates) {
        const label = getOptionLabel(candidate, effectiveQuizType)
          .trim()
          .toLowerCase();
        if (usedLabels.has(label)) continue;
        usedLabels.add(label);
        distractors.push(candidate);
        if (distractors.length === 3) break;
      }
    }

    if (distractors.length < 3) continue;

    const rawOptions: DojoQuizOption[] = [lesson, ...distractors].map(
      (entry) => ({
        lessonId: entry.id,
        label: getOptionLabel(entry, effectiveQuizType),
        subLabel: effectiveQuizType === "listening" ? entry.reading : undefined,
      }),
    );

    const shuffledOptions = shuffle(rawOptions, rng) as [
      DojoQuizOption,
      DojoQuizOption,
      DojoQuizOption,
      DojoQuizOption,
    ];

    items.push({
      lesson,
      quizType: effectiveQuizType,
      prompt: getPrompt(lesson, effectiveQuizType),
      hideSymbolUntilAnswered: effectiveQuizType === "listening",
      options: shuffledOptions,
    });
  }

  return items;
}
