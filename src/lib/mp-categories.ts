import type { JlptLevel } from "@/db/schema";

export const COOP_CATEGORIES = [
  "mixed",
  "kana",
  "kanji",
  "vocab",
  "grammar",
] as const;
export type CoopQuestionCategory = (typeof COOP_CATEGORIES)[number];

export function getValidCoopCategories(
  jlptLevel: JlptLevel,
): CoopQuestionCategory[] {
  if (jlptLevel === "N5") {
    return ["mixed", "kana", "kanji", "vocab", "grammar"];
  }
  return ["mixed", "kanji", "vocab", "grammar"];
}

export function normalizeCoopCategory(
  jlptLevel: JlptLevel,
  category: CoopQuestionCategory,
): CoopQuestionCategory {
  const valid = getValidCoopCategories(jlptLevel);
  return valid.includes(category) ? category : "mixed";
}
