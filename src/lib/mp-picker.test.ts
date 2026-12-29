import { describe, expect, test } from "bun:test";
import {
  filterPickerLessonsByJlpt,
  isPracticeSubsetCount,
  type PickerLessonItem,
} from "./mp-picker";

const SAMPLE_LESSONS: PickerLessonItem[] = [
  {
    id: "h-a",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "あ",
    reading: "a",
    meaning: "a",
    theme: null,
    themeLabel: null,
    status: "mastered",
    orderIndex: 1,
  },
  {
    id: "k-n5",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "日",
    reading: "nichi",
    meaning: "hari",
    theme: "alam_waktu",
    themeLabel: "Alam, Musim & Waktu",
    status: "learning",
    orderIndex: 201,
  },
  {
    id: "k-n4",
    category: "kanji",
    jlptLevel: "N4",
    symbol: "勉",
    reading: "ben",
    meaning: "giat",
    theme: "belajar_ilmu",
    themeLabel: "Sekolah, Bahasa & Ilmu",
    status: "new",
    orderIndex: 401,
  },
];

describe("mp-picker (Threshold Latihan & Filter JLPT)", () => {
  test("isPracticeSubsetCount hanya bernilai true untuk 5–14 huruf", () => {
    expect(isPracticeSubsetCount(0)).toBe(false);
    expect(isPracticeSubsetCount(4)).toBe(false);
    expect(isPracticeSubsetCount(5)).toBe(true);
    expect(isPracticeSubsetCount(14)).toBe(true);
    expect(isPracticeSubsetCount(15)).toBe(false);
    expect(isPracticeSubsetCount(100)).toBe(false);
  });

  test("filterPickerLessonsByJlpt menyertakan BASIC + N5 pada N5 dan ketat di level lain", () => {
    expect(
      filterPickerLessonsByJlpt(SAMPLE_LESSONS, "N5").map((l) => l.id),
    ).toEqual(["h-a", "k-n5"]);
    expect(
      filterPickerLessonsByJlpt(SAMPLE_LESSONS, "N4").map((l) => l.id),
    ).toEqual(["k-n4"]);
    expect(filterPickerLessonsByJlpt(SAMPLE_LESSONS, "N3")).toEqual([]);
  });
});
