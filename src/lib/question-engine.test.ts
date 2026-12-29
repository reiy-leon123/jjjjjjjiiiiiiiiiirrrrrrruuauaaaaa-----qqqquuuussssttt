import { describe, expect, test } from "bun:test";
import { unsealAnswerData } from "./challenge-token";
import {
  buildCardKey,
  buildDynamicLessonQuestion,
  buildPracticeSessionItems,
  type EngineLessonRecord,
} from "./question-engine";

const SAMPLE_LESSONS: EngineLessonRecord[] = [
  {
    id: "lesson-hira-a",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "あ",
    reading: "a",
    meaning: "Vokal 'a'",
    mnemonicTrick: "Seperti apel.",
    visualHint: "Lengkungan bulat.",
    orderIndex: 1,
  },
  {
    id: "lesson-hira-o",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "お",
    reading: "o",
    meaning: "Vokal 'o'",
    mnemonicTrick: "Seperti bola golf.",
    visualHint: "Titik di kanan atas.",
    orderIndex: 5,
  },
  {
    id: "lesson-hira-me",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "め",
    reading: "me",
    meaning: "Suku kata 'me'",
    mnemonicTrick: "Seperti mata.",
    visualHint: "Dua lengkungan bersilang.",
    orderIndex: 34,
  },
  {
    id: "lesson-hira-nu",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "ぬ",
    reading: "nu",
    meaning: "Suku kata 'nu'",
    mnemonicTrick: "Seperti mi.",
    visualHint: "Ekor melingkar.",
    orderIndex: 23,
  },
  {
    id: "lesson-kanji-hi",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "日",
    reading: "hi / nichi",
    meaning: "Matahari / Hari",
    mnemonicTrick: "Jendela menghadap matahari.",
    visualHint: "Kotak bergaris tengah.",
    orderIndex: 201,
  },
  {
    id: "lesson-kanji-tsuki",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "月",
    reading: "tsuki / getsu",
    meaning: "Bulan",
    mnemonicTrick: "Bulan sabit.",
    visualHint: "Kotak panjang terbuka.",
    orderIndex: 202,
  },
  {
    id: "lesson-kanji-mizu",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "水",
    reading: "mizu / sui",
    meaning: "Air",
    mnemonicTrick: "Aliran sungai.",
    visualHint: "Garis tengah + percikan.",
    orderIndex: 204,
  },
  {
    id: "lesson-kanji-ki",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "木",
    reading: "ki / moku",
    meaning: "Pohon / Kayu",
    mnemonicTrick: "Batang dan cabang.",
    visualHint: "Salib dengan dua kaki.",
    orderIndex: 205,
  },
  {
    id: "lesson-kanji-n2-ha",
    category: "kanji",
    jlptLevel: "N2",
    symbol: "把",
    reading: "ha",
    meaning: "Memahami / Menggenggam",
    mnemonicTrick: "Tangan menggenggam.",
    visualHint: "Radikal tangan di kiri.",
    orderIndex: 2001,
  },
  {
    id: "lesson-kanji-n2-i",
    category: "kanji",
    jlptLevel: "N2",
    symbol: "依",
    reading: "i / yo",
    meaning: "Bergantung",
    mnemonicTrick: "Orang bersandar.",
    visualHint: "Radikal orang di kiri.",
    orderIndex: 2002,
  },
];

describe("question-engine", () => {
  test("buildCardKey memisahkan kunci soal statis dan materi dinamis per arah", () => {
    expect(buildCardKey("question", "q-n5-001", "mixed")).toBe("q:q-n5-001");
    expect(buildCardKey("lesson", "lesson-kanji-hi", "jp_to_meaning")).toBe(
      "l:lesson-kanji-hi:jp_to_meaning",
    );
    expect(buildCardKey("lesson", "lesson-kanji-hi", "meaning_to_jp")).toBe(
      "l:lesson-kanji-hi:meaning_to_jp",
    );
  });

  test("buildDynamicLessonQuestion menghasilkan 4 opsi unik dengan sealedAnswer valid untuk semua arah", () => {
    const kanji = SAMPLE_LESSONS[4] as EngineLessonRecord;
    const dirs = [
      "jp_to_romaji",
      "jp_to_meaning",
      "romaji_to_jp",
      "meaning_to_jp",
      "listening",
    ] as const;

    for (const dir of dirs) {
      const q = buildDynamicLessonQuestion(
        kanji,
        SAMPLE_LESSONS,
        dir,
        "N5",
        () => 0.35,
        new Set(["lesson-kanji-hi.mp3"]),
      );
      expect(q).not.toBeNull();
      expect(q?.options.length).toBe(4);
      expect(new Set(q?.options).size).toBe(4);
      if (dir === "listening") {
        expect(q?.subPrompt).toBeNull();
        expect(q?.audioUrl).toBe("/assets/audio/ja/lesson-kanji-hi.mp3");
      }
      const unsealed = q ? unsealAnswerData(q.sealedAnswer) : null;
      expect(unsealed).not.toBeNull();
      expect(unsealed?.sourceType).toBe("lesson");
      expect(unsealed?.cardKey).toBe(`l:${kanji.id}:${dir}`);
      expect(q?.options[unsealed?.answerIndex ?? -1]).toBe(
        unsealed?.answerText,
      );
    }
  });

  test("Kanji N2 tetap mendapat 3 pengecoh unik dari fallback pool global", () => {
    const n2Kanji = SAMPLE_LESSONS[8] as EngineLessonRecord;
    const q = buildDynamicLessonQuestion(
      n2Kanji,
      SAMPLE_LESSONS,
      "jp_to_meaning",
      "N2",
      () => 0.2,
      new Set(),
    );
    expect(q?.options.length).toBe(4);
    expect(new Set(q?.options).size).toBe(4);
    expect(q?.options.includes(n2Kanji.meaning)).toBe(true);
  });

  test("buildPracticeSessionItems mengembalikan intervalPreviews 4 tombol AnkiDroid", () => {
    const items = buildPracticeSessionItems({
      targetLessons: SAMPLE_LESSONS.filter((l) => l.category === "kanji"),
      allLessons: SAMPLE_LESSONS,
      srsMap: new Map(),
      learningLessonIds: new Set(),
      studyMode: "meaning_to_jp",
      focus: "smart",
      count: 4,
      nowMs: 1_700_000_000_000,
      rng: () => 0.4,
      availableAudio: new Set(),
    });
    expect(items.length).toBe(4);
    for (const item of items) {
      expect(item.options.length).toBe(4);
      expect(item.options.some((o) => o.key === item.answerKey)).toBe(true);
      expect(item.intervalPreviews[1].length).toBeGreaterThan(0);
      expect(item.intervalPreviews[4]).toContain("hari");
    }
  });
});
