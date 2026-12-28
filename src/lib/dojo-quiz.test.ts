import { describe, expect, test } from "bun:test";
import { buildDojoQuizSession } from "./dojo-quiz";
import type { DojoLessonDTO } from "./dojo-service";

function makeLesson(
  overrides: Partial<DojoLessonDTO> & Pick<DojoLessonDTO, "id" | "symbol">,
): DojoLessonDTO {
  return {
    category: "hiragana",
    jlptLevel: "BASIC",
    reading: overrides.id,
    meaning: `Arti ${overrides.id}`,
    mnemonicTrick: "Trik contoh untuk pengujian kuis Dojo.",
    visualHint: "Petunjuk visual.",
    strokePaths: [],
    audioUrl: null,
    speechText: overrides.symbol,
    orderIndex: 1,
    status: "new",
    practiceCount: 0,
    updatedAt: null,
    ...overrides,
  };
}

const HIRA_LESSONS: DojoLessonDTO[] = [
  makeLesson({ id: "h1", symbol: "あ", reading: "a", status: "mastered" }),
  makeLesson({ id: "h2", symbol: "い", reading: "i", status: "new" }),
  makeLesson({ id: "h3", symbol: "う", reading: "u", status: "learning" }),
  makeLesson({ id: "h4", symbol: "え", reading: "e", status: "new" }),
  makeLesson({ id: "h5", symbol: "お", reading: "o", status: "mastered" }),
];

const KANJI_LESSONS: DojoLessonDTO[] = [
  makeLesson({
    id: "k1",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "日",
    reading: "hi / nichi",
    meaning: "Matahari",
  }),
  makeLesson({
    id: "k2",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "月",
    reading: "tsuki / getsu",
    meaning: "Bulan",
  }),
  makeLesson({
    id: "k3",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "火",
    reading: "hi / ka",
    meaning: "Api",
  }),
  makeLesson({
    id: "k4",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "水",
    reading: "mizu / sui",
    meaning: "Air",
  }),
];

describe("buildDojoQuizSession", () => {
  test("membuat sesi reading dengan 4 opsi unik dan memprioritaskan materi belum hafal", () => {
    const items = buildDojoQuizSession(
      HIRA_LESSONS,
      {
        category: "hiragana",
        kanjiLevel: "ALL",
        quizType: "reading",
        focus: "unmastered",
        count: 3,
      },
      () => 0.25,
    );

    expect(items.length).toBe(3);
    for (const item of items) {
      expect(item.lesson.status).not.toBe("mastered");
      expect(item.options.length).toBe(4);
      expect(item.hideSymbolUntilAnswered).toBe(false);
      const labels = new Set(item.options.map((o) => o.label));
      expect(labels.size).toBe(4);
      expect(item.options.some((o) => o.lessonId === item.lesson.id)).toBe(
        true,
      );
    }
  });

  test("membuat sesi listening yang menyembunyikan huruf hingga dijawab", () => {
    const items = buildDojoQuizSession(HIRA_LESSONS, {
      category: "hiragana",
      kanjiLevel: "ALL",
      quizType: "listening",
      focus: "all",
      count: 4,
    });

    expect(items.length).toBe(4);
    for (const item of items) {
      expect(item.hideSymbolUntilAnswered).toBe(true);
      expect(item.options.every((o) => Boolean(o.subLabel))).toBe(true);
    }
  });

  test("membuat sesi meaning khusus Kanji dan fallback ke reading untuk Kana", () => {
    const kanjiItems = buildDojoQuizSession(KANJI_LESSONS, {
      category: "kanji",
      kanjiLevel: "N5",
      quizType: "meaning",
      focus: "all",
      count: 4,
    });
    expect(kanjiItems.length).toBe(4);
    expect(kanjiItems[0]?.quizType).toBe("meaning");

    const hiraFallback = buildDojoQuizSession(HIRA_LESSONS, {
      category: "hiragana",
      kanjiLevel: "ALL",
      quizType: "meaning",
      focus: "all",
      count: 4,
    });
    expect(hiraFallback.length).toBe(4);
    expect(hiraFallback[0]?.quizType).toBe("reading");
  });
});
