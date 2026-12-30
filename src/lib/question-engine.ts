import path from "node:path";
import { and, asc, eq } from "drizzle-orm";
import { db, lessons, questions } from "@/db";
import { getKanjiTheme } from "@/db/lessons/kanji-themes";
import type {
  JlptLevel,
  LessonCategory,
  LessonJlptLevel,
  QuestionCategory,
  QuestionDifficulty,
  QuestionFormat,
  SrsSourceType,
  StudyMode,
} from "@/db/schema";
import { sealAnswerData } from "./challenge-token";
import { getQuestionTimeLimitSec } from "./combat";
import { buildLessonSpeechText, getLessonAudioPath } from "./dojo-audio";
import { resolveAvailableJaAudioFiles } from "./dojo-service";
import {
  type FsrsCardWithCounts,
  previewFsrsIntervals,
  selectSmartCandidate,
} from "./fsrs";
import type { FsrsRatingValue } from "./study-modes";

export interface EngineLessonRecord {
  id: string;
  category: LessonCategory;
  jlptLevel: LessonJlptLevel;
  symbol: string;
  reading: string;
  meaning: string;
  mnemonicTrick: string;
  visualHint: string;
  orderIndex: number;
}

export interface PreparedAdventureCandidate {
  cardKey: string;
  id: string;
  jlptLevel: JlptLevel;
  category: QuestionCategory;
  difficulty: QuestionDifficulty;
  questionFormat: QuestionFormat;
  direction: StudyMode;
  prompt: string;
  subPrompt: string | null;
  options: string[];
  lessonId: string | null;
  audioUrl: string | null;
  isBossRage: boolean;
  timeLimitSec: number;
  sealedAnswer: string;
}

export interface PracticeOptionDTO {
  key: string;
  label: string;
  subLabel?: string;
}

export interface PracticeQuestionDTO {
  cardKey: string;
  lessonId: string;
  jlptLevel: LessonJlptLevel;
  category: LessonCategory;
  direction: Exclude<StudyMode, "mixed">;
  prompt: string;
  subPrompt: string | null;
  hideSymbolUntilAnswered: boolean;
  audioUrl: string | null;
  speechText: string;
  symbol: string;
  reading: string;
  meaning: string;
  mnemonicTrick: string;
  visualHint: string;
  options: PracticeOptionDTO[];
  answerKey: string;
  intervalPreviews: Record<FsrsRatingValue, string>;
}

const CONFUSABLE_HIRAGANA: ReadonlyArray<readonly string[]> = [
  ["あ", "お", "め", "ぬ"],
  ["わ", "れ", "ね"],
  ["さ", "き", "ち"],
  ["は", "ほ", "ま", "よ"],
  ["る", "ろ"],
  ["い", "こ", "り"],
  ["う", "つ", "ら"],
  ["く", "へ", "し"],
  ["た", "な", "に"],
  ["す", "む", "お"],
  ["せ", "そ", "て"],
  ["の", "め", "ぬ"],
];

const CONFUSABLE_KATAKANA: ReadonlyArray<readonly string[]> = [
  ["シ", "ツ", "ソ", "ン", "ノ"],
  ["ク", "ケ", "タ", "ワ", "ウ"],
  ["ア", "マ", "ム", "ヤ"],
  ["コ", "ユ", "ヨ", "エ"],
  ["ナ", "メ", "ヌ", "ス"],
  ["フ", "ラ", "ヲ", "テ"],
  ["ハ", "ル", "レ", "ヒ"],
  ["イ", "ト", "ニ", "ミ"],
  ["カ", "ガ", "キ", "サ", "セ"],
  ["チ", "モ", "ロ", "ホ"],
];

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const roll = Number.isFinite(rng())
      ? Math.max(0, Math.min(0.999999, rng()))
      : 0;
    const j = Math.floor(roll * (i + 1));
    const tmp = arr[i] as T;
    arr[i] = arr[j] as T;
    arr[j] = tmp;
  }
  return arr;
}

function shuffleSentenceTokens(
  expected: readonly string[],
  rng: () => number,
): string[] {
  if (expected.length <= 1) return [...expected];
  let shuffled = shuffle(expected, rng);
  let attempts = 0;
  while (
    attempts < 6 &&
    shuffled.every((token, idx) => token === expected[idx])
  ) {
    shuffled = shuffle(expected, rng);
    attempts += 1;
  }
  if (shuffled.every((token, idx) => token === expected[idx])) {
    const copy = [...expected];
    const first = copy[0] as string;
    copy[0] = copy[1] as string;
    copy[1] = first;
    return copy;
  }
  return shuffled;
}

export function buildCardKey(
  sourceType: SrsSourceType,
  sourceId: string,
  direction: StudyMode,
): string {
  if (sourceType === "question") {
    return `q:${sourceId}`;
  }
  return `l:${sourceId}:${direction}`;
}

export function resolveLessonAudioUrl(
  lessonId: string,
  availableFiles?: ReadonlySet<string>,
): string | null {
  const candidatePath = getLessonAudioPath(lessonId);
  const available = availableFiles ?? resolveAvailableJaAudioFiles();
  return available.has(path.basename(candidatePath)) ? candidatePath : null;
}

function getConfusableSymbols(lesson: EngineLessonRecord): Set<string> {
  const groups =
    lesson.category === "hiragana"
      ? CONFUSABLE_HIRAGANA
      : lesson.category === "katakana"
        ? CONFUSABLE_KATAKANA
        : [];
  const related = new Set<string>();
  for (const group of groups) {
    if (group.includes(lesson.symbol)) {
      for (const ch of group) {
        if (ch !== lesson.symbol) related.add(ch);
      }
    }
  }
  return related;
}

function getOptionLabelForDirection(
  lesson: EngineLessonRecord,
  direction: Exclude<StudyMode, "mixed">,
): string {
  if (direction === "jp_to_romaji") return lesson.reading;
  if (direction === "jp_to_meaning") return lesson.meaning;
  return lesson.symbol;
}

function pickSmartDistractors(
  lesson: EngineLessonRecord,
  allLessons: readonly EngineLessonRecord[],
  direction: Exclude<StudyMode, "mixed">,
  rng: () => number,
): EngineLessonRecord[] {
  const correctLabel = getOptionLabelForDirection(lesson, direction)
    .trim()
    .toLowerCase();
  const usedLabels = new Set<string>([correctLabel]);
  const picked: EngineLessonRecord[] = [];

  const sameCategory = allLessons.filter(
    (entry) => entry.category === lesson.category && entry.id !== lesson.id,
  );

  const tryAddFrom = (pool: EngineLessonRecord[]) => {
    for (const candidate of shuffle(pool, rng)) {
      if (picked.length >= 3) break;
      const label = getOptionLabelForDirection(candidate, direction)
        .trim()
        .toLowerCase();
      if (!label || usedLabels.has(label)) continue;
      usedLabels.add(label);
      picked.push(candidate);
    }
  };

  if (lesson.category === "kanji") {
    const theme = getKanjiTheme(lesson);
    if (theme) {
      tryAddFrom(
        sameCategory.filter(
          (c) => c.jlptLevel === lesson.jlptLevel && getKanjiTheme(c) === theme,
        ),
      );
    }
    tryAddFrom(sameCategory.filter((c) => c.jlptLevel === lesson.jlptLevel));
    tryAddFrom(sameCategory);
  } else {
    const confusables = getConfusableSymbols(lesson);
    if (confusables.size > 0) {
      tryAddFrom(sameCategory.filter((c) => confusables.has(c.symbol)));
    }
    tryAddFrom(sameCategory);
  }

  if (picked.length < 3) {
    tryAddFrom(allLessons.filter((entry) => entry.id !== lesson.id));
  }

  return picked;
}

function getPromptForDirection(
  lesson: EngineLessonRecord,
  direction: Exclude<StudyMode, "mixed">,
): { prompt: string; subPrompt: string | null } {
  const kindLabel =
    lesson.category === "hiragana"
      ? "Hiragana"
      : lesson.category === "katakana"
        ? "Katakana"
        : `Kanji ${lesson.jlptLevel}`;

  switch (direction) {
    case "jp_to_romaji":
      return {
        prompt: `Bagaimana cara membaca ${kindLabel} ini?`,
        subPrompt: lesson.symbol,
      };
    case "jp_to_meaning":
      return {
        prompt: `Apa arti dari ${kindLabel} ini?`,
        subPrompt: lesson.symbol,
      };
    case "romaji_to_jp":
      return {
        prompt: `Pilih huruf ${kindLabel} untuk cara baca berikut:`,
        subPrompt: lesson.reading,
      };
    case "meaning_to_jp":
      return {
        prompt: `Pilih ${kindLabel} yang memiliki arti berikut:`,
        subPrompt: lesson.meaning,
      };
    case "listening":
      return {
        prompt: `Dengarkan audio lalu pilih huruf ${kindLabel} yang tepat!`,
        subPrompt: null,
      };
  }
}

export function normalizeDirectionForLesson(
  lesson: EngineLessonRecord,
  direction: Exclude<StudyMode, "mixed">,
): Exclude<StudyMode, "mixed"> {
  if (
    lesson.category !== "kanji" &&
    (direction === "jp_to_meaning" || direction === "meaning_to_jp")
  ) {
    return direction === "jp_to_meaning" ? "jp_to_romaji" : "romaji_to_jp";
  }
  return direction;
}

function buildLessonExplanation(lesson: EngineLessonRecord): string {
  return `${lesson.symbol} dibaca '${lesson.reading}' — artinya: ${lesson.meaning}. Trik: ${lesson.mnemonicTrick}`;
}

function buildLessonFuriganaHint(
  lesson: EngineLessonRecord,
  direction: Exclude<StudyMode, "mixed">,
): string {
  if (direction === "jp_to_romaji" || direction === "romaji_to_jp") {
    return `Petunjuk bentuk (${lesson.category}): ${lesson.visualHint} · Arti: ${lesson.meaning}`;
  }
  if (direction === "listening") {
    return `Petunjuk bentuk huruf: ${lesson.visualHint}`;
  }
  return `Bacaan: ${lesson.reading} · ${lesson.visualHint}`;
}

export function buildDynamicLessonQuestion(
  lesson: EngineLessonRecord,
  allLessons: readonly EngineLessonRecord[],
  rawDirection: Exclude<StudyMode, "mixed">,
  jlptContext: JlptLevel,
  rng: () => number = Math.random,
  availableAudio?: ReadonlySet<string>,
  options?: {
    difficulty?: QuestionDifficulty;
    stage?: number;
  },
): PreparedAdventureCandidate | null {
  const direction = normalizeDirectionForLesson(lesson, rawDirection);
  const distractors = pickSmartDistractors(lesson, allLessons, direction, rng);
  if (distractors.length < 3) return null;

  const entries = shuffle([lesson, ...distractors], rng);
  const optionsList = entries.map((item) =>
    getOptionLabelForDirection(item, direction),
  );
  const answerIndex = entries.findIndex((item) => item.id === lesson.id);
  if (answerIndex < 0) return null;

  const { prompt, subPrompt } = getPromptForDirection(lesson, direction);
  const category: QuestionCategory = lesson.category;
  const difficulty: QuestionDifficulty = options?.difficulty ?? "normal";
  const cardKey = buildCardKey("lesson", lesson.id, direction);
  const id = `dyn:${lesson.id}:${direction}`;
  const audioUrl = resolveLessonAudioUrl(lesson.id, availableAudio);
  const timeLimitSec = getQuestionTimeLimitSec(
    jlptContext,
    category,
    difficulty,
    { stage: options?.stage },
  );

  const sealedAnswer = sealAnswerData({
    format: "mcq",
    answerIndex,
    answerText: optionsList[answerIndex] ?? "",
    explanation: buildLessonExplanation(lesson),
    sourceType: "lesson",
    sourceId: lesson.id,
    cardKey,
    direction,
    lessonId: lesson.id,
    furiganaHint: buildLessonFuriganaHint(lesson, direction),
  });

  return {
    cardKey,
    id,
    jlptLevel: jlptContext,
    category,
    difficulty,
    questionFormat: "mcq",
    direction,
    prompt,
    subPrompt,
    options: optionsList,
    lessonId: lesson.id,
    audioUrl,
    isBossRage: false,
    timeLimitSec,
    sealedAnswer,
  };
}

function parseOptionsArray(raw: string): string[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      Array.isArray(parsed) &&
      parsed.length >= 2 &&
      parsed.every((item) => typeof item === "string")
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function getStaticAdventurePool(
  jlptLevel: JlptLevel,
  difficulty: QuestionDifficulty,
  rng: () => number = Math.random,
  stage?: number,
): Promise<PreparedAdventureCandidate[]> {
  let rows = await db
    .select({
      id: questions.id,
      jlptLevel: questions.jlptLevel,
      category: questions.category,
      difficulty: questions.difficulty,
      questionFormat: questions.questionFormat,
      prompt: questions.prompt,
      subPrompt: questions.subPrompt,
      optionsJson: questions.optionsJson,
      correctIndex: questions.correctIndex,
      explanation: questions.explanation,
      lessonId: questions.lessonId,
      audioUrl: questions.audioUrl,
    })
    .from(questions)
    .where(
      and(
        eq(questions.jlptLevel, jlptLevel),
        eq(questions.difficulty, difficulty),
      ),
    )
    .limit(250);

  if (
    rows.length === 0 &&
    difficulty !== "normal" &&
    difficulty !== "boss_rage"
  ) {
    rows = await db
      .select({
        id: questions.id,
        jlptLevel: questions.jlptLevel,
        category: questions.category,
        difficulty: questions.difficulty,
        questionFormat: questions.questionFormat,
        prompt: questions.prompt,
        subPrompt: questions.subPrompt,
        optionsJson: questions.optionsJson,
        correctIndex: questions.correctIndex,
        explanation: questions.explanation,
        lessonId: questions.lessonId,
        audioUrl: questions.audioUrl,
      })
      .from(questions)
      .where(
        and(
          eq(questions.jlptLevel, jlptLevel),
          eq(questions.difficulty, "normal"),
        ),
      )
      .limit(250);
  }

  const availableAudio = resolveAvailableJaAudioFiles();
  const candidates: PreparedAdventureCandidate[] = [];

  for (const row of rows) {
    const parsedOptions = parseOptionsArray(row.optionsJson);
    if (!parsedOptions) continue;

    const cardKey = buildCardKey("question", row.id, "mixed");
    const effectiveDifficulty =
      difficulty === "shortcut"
        ? "shortcut"
        : difficulty === "boss"
          ? "boss"
          : difficulty === "boss_rage"
            ? "boss_rage"
            : row.difficulty;

    const timeLimitSec = getQuestionTimeLimitSec(
      row.jlptLevel,
      row.category,
      effectiveDifficulty,
      {
        textLength: (row.subPrompt ?? row.prompt).length,
        questionFormat: row.questionFormat,
        stage,
      },
    );

    let resolvedAudioUrl = row.audioUrl;
    if (
      !resolvedAudioUrl &&
      row.lessonId &&
      row.subPrompt?.trim().length === 1
    ) {
      resolvedAudioUrl = resolveLessonAudioUrl(row.lessonId, availableAudio);
    }

    if (row.questionFormat === "sentence_builder") {
      const shuffledTokens = shuffleSentenceTokens(parsedOptions, rng);
      const sealedAnswer = sealAnswerData({
        format: "sentence_builder",
        expectedTokens: parsedOptions,
        answerText: parsedOptions.join(" "),
        explanation: row.explanation,
        sourceType: "question",
        sourceId: row.id,
        cardKey,
        direction: "mixed",
        lessonId: row.lessonId,
      });

      candidates.push({
        cardKey,
        id: row.id,
        jlptLevel: row.jlptLevel,
        category: row.category,
        difficulty: effectiveDifficulty,
        questionFormat: "sentence_builder",
        direction: "mixed",
        prompt: row.prompt,
        subPrompt: row.subPrompt,
        options: shuffledTokens,
        lessonId: row.lessonId,
        audioUrl: resolvedAudioUrl,
        isBossRage: effectiveDifficulty === "boss_rage",
        timeLimitSec,
        sealedAnswer,
      });
      continue;
    }

    if (parsedOptions.length !== 4) continue;

    const safeIndex = Math.max(0, Math.min(3, row.correctIndex));
    const sealedAnswer = sealAnswerData({
      format: "mcq",
      answerIndex: safeIndex,
      answerText: parsedOptions[safeIndex] ?? "",
      explanation: row.explanation,
      sourceType: "question",
      sourceId: row.id,
      cardKey,
      direction: "mixed",
      lessonId: row.lessonId,
    });

    candidates.push({
      cardKey,
      id: row.id,
      jlptLevel: row.jlptLevel,
      category: row.category,
      difficulty: effectiveDifficulty,
      questionFormat: "mcq",
      direction: "mixed",
      prompt: row.prompt,
      subPrompt: row.subPrompt,
      options: parsedOptions,
      lessonId: row.lessonId,
      audioUrl: resolvedAudioUrl,
      isBossRage: effectiveDifficulty === "boss_rage",
      timeLimitSec,
      sealedAnswer,
    });
  }

  return candidates;
}

export async function getDynamicAdventurePool(
  jlptLevel: JlptLevel,
  studyMode: StudyMode,
  rng: () => number = Math.random,
  options?: {
    difficulty?: QuestionDifficulty;
    stage?: number;
  },
): Promise<PreparedAdventureCandidate[]> {
  const allLessons = await db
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
    .limit(2000);

  if (allLessons.length < 4) return [];

  const availableAudio = resolveAvailableJaAudioFiles();
  let targetLessons = allLessons.filter((lesson) =>
    jlptLevel === "N5"
      ? lesson.jlptLevel === "BASIC" || lesson.jlptLevel === "N5"
      : lesson.jlptLevel === jlptLevel,
  );

  if (studyMode === "jp_to_meaning" || studyMode === "meaning_to_jp") {
    targetLessons = targetLessons.filter(
      (lesson) => lesson.category === "kanji",
    );
  }

  if (studyMode === "listening") {
    const withAudio = targetLessons.filter(
      (lesson) => resolveLessonAudioUrl(lesson.id, availableAudio) !== null,
    );
    if (withAudio.length > 0) targetLessons = withAudio;
  }

  const kanjiMixedDirs: Array<Exclude<StudyMode, "mixed">> = [
    "jp_to_romaji",
    "jp_to_meaning",
    "romaji_to_jp",
    "meaning_to_jp",
    "listening",
  ];
  const kanaMixedDirs: Array<Exclude<StudyMode, "mixed">> = [
    "jp_to_romaji",
    "romaji_to_jp",
    "listening",
  ];

  const pool: PreparedAdventureCandidate[] = [];
  for (let i = 0; i < targetLessons.length; i += 1) {
    const lesson = targetLessons[i] as EngineLessonRecord;
    let direction: Exclude<StudyMode, "mixed">;

    if (studyMode === "mixed") {
      const hasAudio =
        resolveLessonAudioUrl(lesson.id, availableAudio) !== null;
      const choices =
        lesson.category === "kanji"
          ? hasAudio
            ? kanjiMixedDirs
            : kanjiMixedDirs.filter((d) => d !== "listening")
          : hasAudio
            ? kanaMixedDirs
            : kanaMixedDirs.filter((d) => d !== "listening");
      direction = choices[i % choices.length] as Exclude<StudyMode, "mixed">;
    } else {
      direction = normalizeDirectionForLesson(lesson, studyMode);
    }

    const built = buildDynamicLessonQuestion(
      lesson,
      allLessons,
      direction,
      jlptLevel,
      rng,
      availableAudio,
      options,
    );
    if (built) pool.push(built);
  }

  return pool;
}

export function pickStagePrioritizedCandidates(params: {
  candidates: readonly PreparedAdventureCandidate[];
  targetLessonIds: ReadonlySet<string>;
  reviewLessonIds: ReadonlySet<string>;
  preferredCategories: ReadonlySet<QuestionCategory>;
  targetRatio?: number;
  rng?: () => number;
}): PreparedAdventureCandidate[] {
  const {
    candidates,
    targetLessonIds,
    reviewLessonIds,
    preferredCategories,
    targetRatio = 0.75,
    rng = Math.random,
  } = params;
  if (candidates.length === 0) return [];
  if (targetLessonIds.size === 0) return [...candidates];

  const stageTargetPool: PreparedAdventureCandidate[] = [];
  const reviewPool: PreparedAdventureCandidate[] = [];

  for (const candidate of candidates) {
    if (candidate.lessonId && targetLessonIds.has(candidate.lessonId)) {
      stageTargetPool.push(candidate);
    } else if (candidate.lessonId && reviewLessonIds.has(candidate.lessonId)) {
      reviewPool.push(candidate);
    } else if (
      !candidate.lessonId &&
      preferredCategories.has(candidate.category)
    ) {
      stageTargetPool.push(candidate);
    } else if (reviewLessonIds.size > 0) {
      reviewPool.push(candidate);
    }
  }

  if (stageTargetPool.length === 0) return [...candidates];
  if (reviewPool.length === 0) return stageTargetPool;
  return rng() < targetRatio ? stageTargetPool : reviewPool;
}

export interface BuildPracticeSessionInput {
  targetLessons: readonly EngineLessonRecord[];
  allLessons: readonly EngineLessonRecord[];
  srsMap: ReadonlyMap<string, FsrsCardWithCounts>;
  learningLessonIds: ReadonlySet<string>;
  studyMode: StudyMode;
  focus: "smart" | "unmastered" | "leech" | "all";
  count: number;
  nowMs: number;
  rng?: () => number;
  availableAudio?: ReadonlySet<string>;
}

export function buildPracticeSessionItems({
  targetLessons,
  allLessons,
  srsMap,
  learningLessonIds,
  studyMode,
  focus,
  count,
  nowMs,
  rng = Math.random,
  availableAudio,
}: BuildPracticeSessionInput): PracticeQuestionDTO[] {
  if (targetLessons.length === 0 || allLessons.length < 4) return [];

  const audioSet = availableAudio ?? resolveAvailableJaAudioFiles();
  const safeCount = Math.max(1, Math.min(30, count));

  const eligible =
    studyMode === "jp_to_meaning" || studyMode === "meaning_to_jp"
      ? targetLessons.filter((lesson) => lesson.category === "kanji")
      : [...targetLessons];

  if (eligible.length === 0) return [];

  const kanjiDirs: Array<Exclude<StudyMode, "mixed">> = [
    "jp_to_romaji",
    "jp_to_meaning",
    "romaji_to_jp",
    "meaning_to_jp",
    "listening",
  ];
  const kanaDirs: Array<Exclude<StudyMode, "mixed">> = [
    "jp_to_romaji",
    "romaji_to_jp",
    "listening",
  ];

  const expanded: Array<{
    cardKey: string;
    lessonId: string;
    lesson: EngineLessonRecord;
    direction: Exclude<StudyMode, "mixed">;
  }> = [];

  for (let i = 0; i < eligible.length; i += 1) {
    const lesson = eligible[i] as EngineLessonRecord;
    const dirs = lesson.category === "kanji" ? kanjiDirs : kanaDirs;
    const direction =
      studyMode === "mixed"
        ? (dirs[i % dirs.length] as Exclude<StudyMode, "mixed">)
        : normalizeDirectionForLesson(lesson, studyMode);
    const cardKey = buildCardKey("lesson", lesson.id, direction);
    expanded.push({ cardKey, lessonId: lesson.id, lesson, direction });
  }

  let filtered = expanded;
  if (focus === "unmastered") {
    const unmastered = expanded.filter((entry) => {
      const srs = srsMap.get(entry.cardKey);
      return !srs || !(srs.srsState === "review" && srs.stability >= 5);
    });
    if (unmastered.length > 0) filtered = unmastered;
  } else if (focus === "leech") {
    const leeches = expanded.filter((entry) => {
      const srs = srsMap.get(entry.cardKey);
      return Boolean(
        srs &&
          (srs.wrongCount > srs.correctCount ||
            srs.lapses > 0 ||
            srs.lastRating === 1),
      );
    });
    if (leeches.length > 0) filtered = leeches;
  }

  const chosen: typeof expanded = [];
  const usedKeys: string[] = [];
  const usedLessons: string[] = [];

  if (focus === "all") {
    chosen.push(...shuffle(filtered, rng).slice(0, safeCount));
  } else {
    const limit = Math.min(safeCount, filtered.length);
    for (let i = 0; i < limit; i += 1) {
      const pick = selectSmartCandidate({
        candidates: filtered,
        srsMap,
        learningLessonIds,
        excludeCardKeys: usedKeys,
        excludeLessonIds: usedLessons,
        nowMs,
        rng,
      });
      if (!pick) break;
      if (
        usedKeys.includes(pick.candidate.cardKey) &&
        filtered.length > chosen.length
      ) {
        const remaining = filtered.find(
          (entry) => !usedKeys.includes(entry.cardKey),
        );
        if (remaining) {
          chosen.push(remaining);
          usedKeys.unshift(remaining.cardKey);
          usedLessons.unshift(remaining.lessonId);
          continue;
        }
      }
      chosen.push(pick.candidate);
      usedKeys.unshift(pick.candidate.cardKey);
      usedLessons.unshift(pick.candidate.lessonId);
    }
  }

  const items: PracticeQuestionDTO[] = [];
  for (const entry of chosen) {
    const { lesson, direction, cardKey } = entry;
    const distractors = pickSmartDistractors(
      lesson,
      allLessons,
      direction,
      rng,
    );
    if (distractors.length < 3) continue;

    const options = shuffle([lesson, ...distractors], rng).map((item) => ({
      key: item.id,
      label: getOptionLabelForDirection(item, direction),
      subLabel: direction === "listening" ? item.reading : undefined,
    }));

    const { prompt, subPrompt } = getPromptForDirection(lesson, direction);
    const existingSrs = srsMap.get(cardKey) ?? null;

    items.push({
      cardKey,
      lessonId: lesson.id,
      jlptLevel: lesson.jlptLevel,
      category: lesson.category,
      direction,
      prompt,
      subPrompt,
      hideSymbolUntilAnswered: direction === "listening",
      audioUrl: resolveLessonAudioUrl(lesson.id, audioSet),
      speechText: buildLessonSpeechText(lesson),
      symbol: lesson.symbol,
      reading: lesson.reading,
      meaning: lesson.meaning,
      mnemonicTrick: lesson.mnemonicTrick,
      visualHint: lesson.visualHint,
      options,
      answerKey: lesson.id,
      intervalPreviews: previewFsrsIntervals(existingSrs, nowMs),
    });
  }

  return items;
}
