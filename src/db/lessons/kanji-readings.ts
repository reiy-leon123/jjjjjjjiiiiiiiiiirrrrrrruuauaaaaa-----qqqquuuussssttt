import { KANJI_READING_GUIDES_ADVANCED } from "./kanji-readings-advanced";
import { KANJI_READING_GUIDES_N2_A } from "./kanji-readings-n2-a";
import { KANJI_READING_GUIDES_N2_B } from "./kanji-readings-n2-b";
import { KANJI_READING_GUIDES_N2_C } from "./kanji-readings-n2-c";
import { KANJI_READING_GUIDES_N2_D } from "./kanji-readings-n2-d";
import { KANJI_READING_GUIDES_N2_E } from "./kanji-readings-n2-e";
import { KANJI_READING_GUIDES_N2_F } from "./kanji-readings-n2-f";
import { KANJI_READING_GUIDES_N3_A } from "./kanji-readings-n3-a";
import { KANJI_READING_GUIDES_N3_B } from "./kanji-readings-n3-b";
import { KANJI_READING_GUIDES_N3_C } from "./kanji-readings-n3-c";
import { KANJI_READING_GUIDES_N3_D } from "./kanji-readings-n3-d";
import { KANJI_READING_GUIDES_N3_E } from "./kanji-readings-n3-e";
import { KANJI_READING_GUIDES_N3_F } from "./kanji-readings-n3-f";
import { KANJI_READING_GUIDES_N4_A } from "./kanji-readings-n4-a";
import { KANJI_READING_GUIDES_N4_B } from "./kanji-readings-n4-b";
import { KANJI_READING_GUIDES_N4_C } from "./kanji-readings-n4-c";
import { KANJI_READING_GUIDES_N4_D } from "./kanji-readings-n4-d";
import { KANJI_READING_GUIDES_N5_A } from "./kanji-readings-n5-a";
import { KANJI_READING_GUIDES_N5_B } from "./kanji-readings-n5-b";
import type {
  KanjiReadingGuide,
  KanjiReadingItem,
  KanjiSentenceExample,
  KanjiWordExample,
} from "./kanji-readings-types";

export type {
  KanjiReadingGuide,
  KanjiReadingItem,
  KanjiSentenceExample,
  KanjiWordExample,
};

export const KANJI_READING_GUIDES_BY_ID: Record<string, KanjiReadingGuide> = {
  ...KANJI_READING_GUIDES_N5_A,
  ...KANJI_READING_GUIDES_N5_B,
  ...KANJI_READING_GUIDES_N4_A,
  ...KANJI_READING_GUIDES_N4_B,
  ...KANJI_READING_GUIDES_N4_C,
  ...KANJI_READING_GUIDES_N4_D,
  ...KANJI_READING_GUIDES_N3_A,
  ...KANJI_READING_GUIDES_N3_B,
  ...KANJI_READING_GUIDES_N3_C,
  ...KANJI_READING_GUIDES_N3_D,
  ...KANJI_READING_GUIDES_N3_E,
  ...KANJI_READING_GUIDES_N3_F,
  ...KANJI_READING_GUIDES_N2_A,
  ...KANJI_READING_GUIDES_N2_B,
  ...KANJI_READING_GUIDES_N2_C,
  ...KANJI_READING_GUIDES_N2_D,
  ...KANJI_READING_GUIDES_N2_E,
  ...KANJI_READING_GUIDES_N2_F,
  ...KANJI_READING_GUIDES_ADVANCED,
};

export function getKanjiReadingGuide(
  lessonId: string,
): KanjiReadingGuide | null {
  return KANJI_READING_GUIDES_BY_ID[lessonId] ?? null;
}
