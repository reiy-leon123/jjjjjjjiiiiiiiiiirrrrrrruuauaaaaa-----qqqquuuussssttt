import { describe, expect, test } from "bun:test";
import { asc, eq } from "drizzle-orm";
import { db, lessons } from "@/db";
import { JLPT_LEVELS } from "@/db/schema";
import {
  getValidCoopCategories,
  selectMultiplayerQuestions,
} from "./mp-questions";

describe("mp-questions (Pool Statis + Dinamis Non-Listening)", () => {
  test("kategori kana hanya aktif di N5", () => {
    expect(getValidCoopCategories("N5")).toContain("kana");
    for (const level of ["N4", "N3", "N2", "N1"] as const) {
      expect(getValidCoopCategories(level)).not.toContain("kana");
    }
  });

  test("seluruh level N5–N1 mampu menarik 12 soal MCQ unik tanpa listening atau boss_rage", async () => {
    for (const jlptLevel of JLPT_LEVELS) {
      const items = await selectMultiplayerQuestions({
        jlptLevel,
        category: "mixed",
        count: 12,
      });

      expect(items.length).toBe(12);
      const uniqueKeys = new Set(items.map((q) => q.cardKey));
      expect(uniqueKeys.size).toBe(12);

      for (const q of items) {
        expect(q.options.length).toBe(4);
        expect(q.correctIndex).toBeGreaterThanOrEqual(0);
        expect(q.correctIndex).toBeLessThanOrEqual(3);
        expect(q.direction).not.toBe("listening");
      }
    }
  }, 15_000);

  test("customLessonIds 5 Hiragana menghasilkan 12 soal ketat tanpa kebocoran huruf luar", async () => {
    const hiraRows = await db
      .select({ id: lessons.id })
      .from(lessons)
      .where(eq(lessons.category, "hiragana"))
      .orderBy(asc(lessons.orderIndex))
      .limit(5);
    expect(hiraRows.length).toBe(5);
    const ids = hiraRows.map((r) => r.id);
    const allowedSet = new Set(ids);

    const items = await selectMultiplayerQuestions({
      jlptLevel: "N5",
      category: "mixed",
      count: 12,
      customLessonIds: ids,
    });

    expect(items.length).toBe(12);
    for (const q of items) {
      expect(q.options.length).toBe(4);
      expect(q.direction).not.toBe("listening");
      if (q.sourceType === "lesson") {
        expect(allowedSet.has(q.sourceId)).toBe(true);
      }
    }
  }, 15_000);

  test("customLessonIds 15 Kanji N5 menghasilkan 12 soal unik ketat", async () => {
    const kanjiRows = await db
      .select({ id: lessons.id })
      .from(lessons)
      .where(eq(lessons.jlptLevel, "N5"))
      .orderBy(asc(lessons.orderIndex))
      .limit(15);
    expect(kanjiRows.length).toBe(15);
    const ids = kanjiRows.map((r) => r.id);

    const items = await selectMultiplayerQuestions({
      jlptLevel: "N5",
      category: "kanji",
      count: 12,
      customLessonIds: ids,
    });

    expect(items.length).toBe(12);
    const uniqueKeys = new Set(items.map((q) => q.cardKey));
    expect(uniqueKeys.size).toBe(12);
  }, 15_000);
});
