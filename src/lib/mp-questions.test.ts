import { describe, expect, test } from "bun:test";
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
  });
});
