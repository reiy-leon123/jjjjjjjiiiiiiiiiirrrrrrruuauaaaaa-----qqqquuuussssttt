import { describe, expect, test } from "bun:test";
import { shopItemEffectSchema } from "@/lib/validators";
import { JLPT_LEVELS } from "./schema";
import { SEED_LESSONS, SEED_QUESTIONS, SEED_SHOP_ITEMS } from "./seed-data";

describe("seed-data integrity", () => {
  test("memenuhi jumlah minimal materi Dojo (15 Hiragana, 10 Katakana, 10 Kanji N5)", () => {
    const hiragana = SEED_LESSONS.filter((l) => l.category === "hiragana");
    const katakana = SEED_LESSONS.filter((l) => l.category === "katakana");
    const kanji = SEED_LESSONS.filter((l) => l.category === "kanji");

    expect(hiragana.length).toBeGreaterThanOrEqual(15);
    expect(katakana.length).toBeGreaterThanOrEqual(10);
    expect(kanji.length).toBeGreaterThanOrEqual(10);

    const ids = new Set(SEED_LESSONS.map((l) => l.id));
    expect(ids.size).toBe(SEED_LESSONS.length);

    for (const lesson of SEED_LESSONS) {
      expect(lesson.mnemonicTrick.trim().length).toBeGreaterThan(10);
      expect(lesson.visualHint.trim().length).toBeGreaterThan(5);
    }
  });

  test("memenuhi jumlah minimal soal per JLPT (25 N5, 5 masing-masing N4-N1) dan validitas opsi", () => {
    const lessonIds = new Set(SEED_LESSONS.map((l) => l.id));
    const questionIds = new Set(SEED_QUESTIONS.map((q) => q.id));
    expect(questionIds.size).toBe(SEED_QUESTIONS.length);

    for (const level of JLPT_LEVELS) {
      const levelQuestions = SEED_QUESTIONS.filter(
        (q) => q.jlptLevel === level,
      );
      const minimum = level === "N5" ? 25 : 5;
      expect(levelQuestions.length).toBeGreaterThanOrEqual(minimum);
    }

    const n5Shortcuts = SEED_QUESTIONS.filter(
      (q) => q.jlptLevel === "N5" && q.difficulty === "shortcut",
    );
    expect(n5Shortcuts.length).toBeGreaterThanOrEqual(4);

    for (const q of SEED_QUESTIONS) {
      expect(q.options.length).toBe(4);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThanOrEqual(3);
      expect(q.explanation.trim().length).toBeGreaterThan(5);
      if (q.lessonId !== null) {
        expect(lessonIds.has(q.lessonId)).toBe(true);
      }
    }
  });

  test("menyediakan minimal 3 soal Boss per JLPT dan katalog Shop Fase 4 yang valid", () => {
    for (const level of JLPT_LEVELS) {
      const bossQuestions = SEED_QUESTIONS.filter(
        (q) => q.jlptLevel === level && q.difficulty === "boss",
      );
      expect(bossQuestions.length).toBeGreaterThanOrEqual(3);
    }

    expect(SEED_SHOP_ITEMS.length).toBeGreaterThanOrEqual(11);
    const ids = new Set(SEED_SHOP_ITEMS.map((item) => item.id));
    expect(ids.size).toBe(SEED_SHOP_ITEMS.length);

    expect(SEED_SHOP_ITEMS.some((i) => i.type === "weapon")).toBe(true);
    expect(SEED_SHOP_ITEMS.some((i) => i.type === "armor")).toBe(true);
    expect(
      SEED_SHOP_ITEMS.some((i) => i.effect.consumableEffect === "heal_hp"),
    ).toBe(true);
    expect(
      SEED_SHOP_ITEMS.some((i) => i.effect.consumableEffect === "add_time"),
    ).toBe(true);
    expect(
      SEED_SHOP_ITEMS.some(
        (i) => i.effect.consumableEffect === "reveal_furigana",
      ),
    ).toBe(true);

    for (const item of SEED_SHOP_ITEMS) {
      expect(item.price).toBeGreaterThan(0);
      expect(shopItemEffectSchema.safeParse(item.effect).success).toBe(true);
    }
  });
});
