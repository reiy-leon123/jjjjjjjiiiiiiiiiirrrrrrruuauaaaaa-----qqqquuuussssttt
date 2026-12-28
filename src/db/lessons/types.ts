import type { LessonCategory, LessonJlptLevel } from "../schema";

export interface SeedLesson {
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
