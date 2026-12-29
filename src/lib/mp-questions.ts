import { and, asc, eq, ne } from "drizzle-orm";
import { db, lessons, questions } from "@/db";
import type {
  JlptLevel,
  QuestionCategory,
  SrsSourceType,
  StudyMode,
} from "@/db/schema";
import { unsealAnswerData } from "./challenge-token";
import {
  COOP_CATEGORIES,
  type CoopQuestionCategory,
  getValidCoopCategories,
  normalizeCoopCategory,
} from "./mp-categories";
import {
  buildDynamicLessonQuestion,
  type EngineLessonRecord,
} from "./question-engine";

export type { CoopQuestionCategory };
export { COOP_CATEGORIES, getValidCoopCategories, normalizeCoopCategory };

const NON_LISTENING_DIRECTIONS: ReadonlyArray<
  Exclude<StudyMode, "mixed" | "listening">
> = ["jp_to_romaji", "jp_to_meaning", "romaji_to_jp", "meaning_to_jp"];

export interface MultiplayerInternalQuestion {
  cardKey: string;
  sourceType: SrsSourceType;
  sourceId: string;
  direction: StudyMode;
  jlptLevel: JlptLevel;
  category: QuestionCategory;
  prompt: string;
  subPrompt: string | null;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const roll = Number.isFinite(rng())
      ? Math.max(0, Math.min(0.999999, rng()))
      : 0;
    const j = Math.floor(roll * (i + 1));
    const tmp = copy[i] as T;
    copy[i] = copy[j] as T;
    copy[j] = tmp;
  }
  return copy;
}

function parseFourOptions(
  raw: string,
): [string, string, string, string] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      Array.isArray(parsed) &&
      parsed.length === 4 &&
      parsed.every((item) => typeof item === "string")
    ) {
      return [
        parsed[0] as string,
        parsed[1] as string,
        parsed[2] as string,
        parsed[3] as string,
      ];
    }
    return null;
  } catch {
    return null;
  }
}

function matchesCategory(
  itemCategory: QuestionCategory,
  filter: CoopQuestionCategory,
): boolean {
  if (filter === "mixed") return true;
  if (filter === "kana") {
    return itemCategory === "hiragana" || itemCategory === "katakana";
  }
  return itemCategory === filter;
}

function dedupeKey(item: {
  cardKey: string;
  prompt: string;
  subPrompt: string | null;
}): string {
  return `${item.prompt.trim().toLowerCase()}|${(item.subPrompt ?? "").trim().toLowerCase()}`;
}

export async function selectMultiplayerQuestions(params: {
  jlptLevel: JlptLevel;
  category?: CoopQuestionCategory;
  count?: number;
  rng?: () => number;
}): Promise<MultiplayerInternalQuestion[]> {
  const rng = params.rng ?? Math.random;
  const targetCount = Math.max(1, Math.min(20, Math.floor(params.count ?? 12)));
  const category = normalizeCoopCategory(
    params.jlptLevel,
    params.category ?? "mixed",
  );

  const [staticRows, allLessonRows] = await Promise.all([
    db
      .select({
        id: questions.id,
        jlptLevel: questions.jlptLevel,
        category: questions.category,
        difficulty: questions.difficulty,
        prompt: questions.prompt,
        subPrompt: questions.subPrompt,
        optionsJson: questions.optionsJson,
        correctIndex: questions.correctIndex,
        explanation: questions.explanation,
      })
      .from(questions)
      .where(
        and(
          eq(questions.jlptLevel, params.jlptLevel),
          eq(questions.questionFormat, "mcq"),
          ne(questions.difficulty, "boss_rage"),
        ),
      )
      .limit(200),
    db
      .select({
        id: lessons.id,
        category: lessons.category,
        jlptLevel: lessons.jlptLevel,
        symbol: lessons.symbol,
        reading: lessons.reading,
        meaning: lessons.meaning,
        mnemonicTrick: lessons.mnemonicTrick,
        visualHint: lessons.visualHint,
        orderIndex: lessons.orderIndex,
      })
      .from(lessons)
      .orderBy(asc(lessons.orderIndex))
      .limit(2000),
  ]);

  const staticAll: MultiplayerInternalQuestion[] = [];
  for (const row of staticRows) {
    const options = parseFourOptions(row.optionsJson);
    if (!options) continue;
    const safeIdx = Math.max(0, Math.min(3, row.correctIndex)) as 0 | 1 | 2 | 3;
    staticAll.push({
      cardKey: `q:${row.id}`,
      sourceType: "question",
      sourceId: row.id,
      direction: "mixed",
      jlptLevel: row.jlptLevel,
      category: row.category,
      prompt: row.prompt,
      subPrompt: row.subPrompt,
      options,
      correctIndex: safeIdx,
      explanation: row.explanation,
    });
  }

  // Bangun soal dinamis non-listening dari materi Dojo sesuai level JLPT
  const targetLessons: EngineLessonRecord[] = allLessonRows.filter((lesson) => {
    const levelMatch =
      params.jlptLevel === "N5"
        ? lesson.jlptLevel === "BASIC" || lesson.jlptLevel === "N5"
        : lesson.jlptLevel === params.jlptLevel;
    if (!levelMatch) return false;
    if (category === "kana") {
      return lesson.category === "hiragana" || lesson.category === "katakana";
    }
    if (category === "kanji") {
      return lesson.category === "kanji";
    }
    if (category === "vocab" || category === "grammar") {
      return false;
    }
    return true;
  });

  const dynamicMatching: MultiplayerInternalQuestion[] = [];
  const shuffledLessons = shuffle(targetLessons, rng).slice(0, 32);

  for (let i = 0; i < shuffledLessons.length; i += 1) {
    const lesson = shuffledLessons[i];
    if (!lesson) continue;
    const rawDir =
      lesson.category === "kanji"
        ? NON_LISTENING_DIRECTIONS[i % NON_LISTENING_DIRECTIONS.length]
        : (["jp_to_romaji", "romaji_to_jp"] as const)[i % 2];
    const dir = rawDir ?? "jp_to_romaji";

    const built = buildDynamicLessonQuestion(
      lesson,
      allLessonRows,
      dir,
      params.jlptLevel,
      rng,
    );
    if (built?.options.length !== 4) continue;
    const unsealed = unsealAnswerData(built.sealedAnswer);
    if (
      unsealed?.format !== "mcq" ||
      typeof unsealed.answerIndex !== "number"
    ) {
      continue;
    }

    const safeIdx = Math.max(0, Math.min(3, unsealed.answerIndex)) as
      | 0
      | 1
      | 2
      | 3;
    dynamicMatching.push({
      cardKey: built.cardKey,
      sourceType: "lesson",
      sourceId: lesson.id,
      direction: built.direction,
      jlptLevel: params.jlptLevel,
      category: built.category,
      prompt: built.prompt,
      subPrompt: built.subPrompt,
      options: [
        built.options[0] as string,
        built.options[1] as string,
        built.options[2] as string,
        built.options[3] as string,
      ],
      correctIndex: safeIdx,
      explanation: unsealed.explanation,
    });
  }

  const staticMatching = shuffle(
    staticAll.filter((q) => matchesCategory(q.category, category)),
    rng,
  );
  const shuffledDynamic = shuffle(dynamicMatching, rng);

  const selected: MultiplayerInternalQuestion[] = [];
  const usedCards = new Set<string>();
  const usedPrompts = new Set<string>();

  const tryPush = (item: MultiplayerInternalQuestion) => {
    if (selected.length >= targetCount) return;
    const pKey = dedupeKey(item);
    if (usedCards.has(item.cardKey) || usedPrompts.has(pKey)) return;
    usedCards.add(item.cardKey);
    usedPrompts.add(pKey);
    selected.push(item);
  };

  // Campur proporsional soal statis dan dinamis
  const staticQuota =
    shuffledDynamic.length > 0 ? Math.ceil(targetCount * 0.65) : targetCount;
  for (const item of staticMatching) {
    if (selected.length >= staticQuota) break;
    tryPush(item);
  }
  for (const item of shuffledDynamic) {
    tryPush(item);
  }
  for (const item of staticMatching) {
    tryPush(item);
  }
  // Fallback ke soal MCQ level yang sama bila kategori spesifik belum cukup panjang
  if (selected.length < targetCount) {
    for (const item of shuffle(staticAll, rng)) {
      tryPush(item);
    }
  }

  return shuffle(selected, rng);
}
