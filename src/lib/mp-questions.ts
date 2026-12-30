import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { db, lessons, questions } from "@/db";
import type {
  JlptLevel,
  QuestionCategory,
  SrsSourceType,
  StudyMode,
} from "@/db/schema";
import { unsealAnswerData } from "./challenge-token";
import { resolveAvailableJaAudioFiles } from "./dojo-service";
import {
  COOP_CATEGORIES,
  type CoopQuestionCategory,
  getValidCoopCategories,
  normalizeCoopCategory,
} from "./mp-categories";
import {
  buildDynamicLessonQuestion,
  type EngineLessonRecord,
  resolveLessonAudioUrl,
} from "./question-engine";

export type { CoopQuestionCategory };
export { COOP_CATEGORIES, getValidCoopCategories, normalizeCoopCategory };

const NON_LISTENING_DIRECTIONS: ReadonlyArray<
  Exclude<StudyMode, "mixed" | "listening">
> = ["jp_to_romaji", "jp_to_meaning", "romaji_to_jp", "meaning_to_jp"];

export type MpDifficulty = "normal" | "hard" | "extreme";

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
  audioUrl?: string | null;
  /** Bobot internal kesulitan untuk pengurutan progresif ronde 1..N (tidak dikirim ke client). */
  difficultyRank?: number;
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
  customLessonIds?: readonly string[];
  difficulty?: MpDifficulty;
  progressive?: boolean;
  rng?: () => number;
}): Promise<MultiplayerInternalQuestion[]> {
  const rng = params.rng ?? Math.random;
  const targetCount = Math.max(1, Math.min(20, Math.floor(params.count ?? 12)));
  const category = normalizeCoopCategory(
    params.jlptLevel,
    params.category ?? "mixed",
  );
  const mpDifficulty: MpDifficulty = params.difficulty ?? "normal";
  const progressive = Boolean(params.progressive);

  const uniqueCustomIds = params.customLessonIds
    ? [
        ...new Set(
          params.customLessonIds.map((id) => id.trim()).filter(Boolean),
        ),
      ].slice(0, 400)
    : [];

  // Jalur 100% ketat khusus Custom Kana/Kanji Picker (Co-op & Friendly Duel)
  if (uniqueCustomIds.length > 0) {
    if (uniqueCustomIds.length < 5) return [];

    const [allLessonRows, linkedStaticRows] = await Promise.all([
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
          lessonId: questions.lessonId,
        })
        .from(questions)
        .where(
          and(
            eq(questions.questionFormat, "mcq"),
            ne(questions.difficulty, "boss_rage"),
            inArray(questions.lessonId, uniqueCustomIds),
          ),
        )
        .limit(400),
    ]);

    const customSet = new Set(uniqueCustomIds);
    const chosenLessons: EngineLessonRecord[] = allLessonRows.filter((l) =>
      customSet.has(l.id),
    );
    if (chosenLessons.length < 5) return [];

    const availableAudio = resolveAvailableJaAudioFiles();
    const isListeningCategory = category === "listening";

    const buildOneDynamic = (
      lesson: EngineLessonRecord,
      dir: Exclude<StudyMode, "mixed">,
    ): MultiplayerInternalQuestion | null => {
      const built = buildDynamicLessonQuestion(
        lesson,
        allLessonRows,
        dir,
        params.jlptLevel,
        rng,
        availableAudio,
      );
      if (built?.options.length !== 4) return null;
      const unsealed = unsealAnswerData(built.sealedAnswer);
      if (
        unsealed?.format !== "mcq" ||
        typeof unsealed.answerIndex !== "number"
      ) {
        return null;
      }
      const safeIdx = Math.max(0, Math.min(3, unsealed.answerIndex)) as
        | 0
        | 1
        | 2
        | 3;
      return {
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
        audioUrl: built.audioUrl,
      };
    };

    if (isListeningCategory) {
      const withAudio = chosenLessons.filter(
        (l) => resolveLessonAudioUrl(l.id, availableAudio) !== null,
      );
      const pool = withAudio.length > 0 ? withAudio : chosenLessons;
      const out: MultiplayerInternalQuestion[] = [];
      let cursor = 0;
      const ordered = shuffle(pool, rng);
      while (out.length < targetCount && cursor < targetCount * 4) {
        const lesson = ordered[cursor % ordered.length];
        cursor += 1;
        if (!lesson) break;
        const built = buildOneDynamic(lesson, "listening");
        if (built) out.push(built);
      }
      return shuffle(out, rng);
    }

    const staticCandidates: MultiplayerInternalQuestion[] = [];
    for (const row of linkedStaticRows) {
      const options = parseFourOptions(row.optionsJson);
      if (!options) continue;
      const safeIdx = Math.max(0, Math.min(3, row.correctIndex)) as
        | 0
        | 1
        | 2
        | 3;
      staticCandidates.push({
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

    const dynamicCandidates: MultiplayerInternalQuestion[] = [];
    const shuffledChosen = shuffle(chosenLessons, rng);
    for (let i = 0; i < shuffledChosen.length; i += 1) {
      const lesson = shuffledChosen[i];
      if (!lesson) continue;
      const dirs: ReadonlyArray<Exclude<StudyMode, "mixed" | "listening">> =
        lesson.category === "kanji"
          ? NON_LISTENING_DIRECTIONS
          : (["jp_to_romaji", "romaji_to_jp"] as const);
      for (const dir of dirs) {
        const built = buildOneDynamic(lesson, dir);
        if (built) dynamicCandidates.push(built);
      }
    }

    const selected: MultiplayerInternalQuestion[] = [];
    const usedCards = new Set<string>();
    const usedPrompts = new Set<string>();
    const tryPushUnique = (item: MultiplayerInternalQuestion) => {
      if (selected.length >= targetCount) return;
      const pKey = dedupeKey(item);
      if (usedCards.has(item.cardKey) || usedPrompts.has(pKey)) return;
      usedCards.add(item.cardKey);
      usedPrompts.add(pKey);
      selected.push(item);
    };

    const shuffledStatic = shuffle(staticCandidates, rng);
    const shuffledDynamic = shuffle(dynamicCandidates, rng);
    const staticQuota = Math.min(
      shuffledStatic.length,
      Math.ceil(targetCount * 0.4),
    );
    for (const item of shuffledStatic) {
      if (selected.length >= staticQuota) break;
      tryPushUnique(item);
    }
    for (const item of shuffledDynamic) {
      tryPushUnique(item);
    }
    for (const item of shuffledStatic) {
      tryPushUnique(item);
    }

    // Putaran ulang rapi bila variasi unik < targetCount (tetap 100% dari customLessonIds)
    let safetyCounter = 0;
    let cursor = 0;
    const cycleLessons = shuffle(chosenLessons, rng);
    while (selected.length < targetCount && safetyCounter < targetCount * 6) {
      safetyCounter += 1;
      const lesson = cycleLessons[cursor % cycleLessons.length];
      cursor += 1;
      if (!lesson) break;
      const dirs: ReadonlyArray<Exclude<StudyMode, "mixed" | "listening">> =
        lesson.category === "kanji"
          ? NON_LISTENING_DIRECTIONS
          : (["jp_to_romaji", "romaji_to_jp"] as const);
      const dir = dirs[safetyCounter % dirs.length] ?? "jp_to_romaji";
      const fresh = buildOneDynamic(lesson, dir);
      if (!fresh) continue;
      const last = selected[selected.length - 1];
      if (
        last &&
        dedupeKey(last) === dedupeKey(fresh) &&
        cycleLessons.length > 1
      ) {
        continue;
      }
      selected.push(fresh);
    }

    return shuffle(selected, rng);
  }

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
      .limit(300),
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
      difficultyRank:
        row.difficulty === "boss" ? 3 : row.difficulty === "shortcut" ? 2 : 1,
    });
  }

  // Kategori khusus Listening (Co-op & Friendly Duel): 100% soal audio dari materi Dojo dengan MP3 valid
  if (category === "listening") {
    const availableAudio = resolveAvailableJaAudioFiles();
    const listeningLessons = allLessonRows.filter((lesson) => {
      const levelMatch =
        params.jlptLevel === "N5"
          ? lesson.jlptLevel === "BASIC" || lesson.jlptLevel === "N5"
          : lesson.jlptLevel === params.jlptLevel;
      if (!levelMatch) return false;
      return resolveLessonAudioUrl(lesson.id, availableAudio) !== null;
    });

    if (listeningLessons.length > 0) {
      const ordered = shuffle(listeningLessons, rng);
      const selectedListening: MultiplayerInternalQuestion[] = [];
      let cursor = 0;
      while (
        selectedListening.length < targetCount &&
        cursor < targetCount * 3
      ) {
        const lesson = ordered[cursor % ordered.length];
        cursor += 1;
        if (!lesson) break;
        const built = buildDynamicLessonQuestion(
          lesson,
          allLessonRows,
          "listening",
          params.jlptLevel,
          rng,
          availableAudio,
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
        selectedListening.push({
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
          audioUrl: built.audioUrl,
        });
      }
      if (selectedListening.length > 0) {
        return shuffle(selectedListening, rng);
      }
    }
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
      difficultyRank:
        lesson.category === "kanji"
          ? dir === "meaning_to_jp" || dir === "romaji_to_jp"
            ? 2
            : 1
          : 1,
    });
  }

  const rawStaticMatching = staticAll.filter((q) =>
    matchesCategory(q.category, category),
  );
  const hardStatic = shuffle(
    rawStaticMatching.filter((q) => (q.difficultyRank ?? 1) >= 2),
    rng,
  );
  const normalStatic = shuffle(
    rawStaticMatching.filter((q) => (q.difficultyRank ?? 1) < 2),
    rng,
  );
  const staticMatching =
    mpDifficulty === "extreme"
      ? [...hardStatic, ...normalStatic]
      : mpDifficulty === "hard"
        ? [
            ...hardStatic.slice(0, Math.ceil(targetCount * 0.5)),
            ...normalStatic,
            ...hardStatic,
          ]
        : shuffle(rawStaticMatching, rng);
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
  const staticRatio =
    mpDifficulty === "extreme" ? 0.8 : mpDifficulty === "hard" ? 0.72 : 0.65;
  const staticQuota =
    shuffledDynamic.length > 0
      ? Math.ceil(targetCount * staticRatio)
      : targetCount;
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

  const orderedResult = progressive
    ? [...selected].sort((a, b) => {
        const rankDiff = (a.difficultyRank ?? 1) - (b.difficultyRank ?? 1);
        if (rankDiff !== 0) return rankDiff;
        return rng() - 0.5;
      })
    : shuffle(selected, rng);

  return orderedResult.map(({ difficultyRank: _rank, ...clean }) => clean);
}
