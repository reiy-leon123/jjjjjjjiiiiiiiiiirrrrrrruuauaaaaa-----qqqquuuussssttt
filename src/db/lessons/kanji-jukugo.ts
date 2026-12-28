import { KANJI_JUKUGO_N4_A } from "./kanji-jukugo-n4-a";
import { KANJI_JUKUGO_N4_B } from "./kanji-jukugo-n4-b";
import { KANJI_JUKUGO_N4_C } from "./kanji-jukugo-n4-c";
import {
  KANJI_JUKUGO_N5_AND_ADV,
  type KanjiJukugoExample,
} from "./kanji-jukugo-n5";

export type { KanjiJukugoExample };

export const KANJI_JUKUGO_BY_ID: Record<string, readonly KanjiJukugoExample[]> =
  {
    ...KANJI_JUKUGO_N5_AND_ADV,
    ...KANJI_JUKUGO_N4_A,
    ...KANJI_JUKUGO_N4_B,
    ...KANJI_JUKUGO_N4_C,
  };

export function getKanjiJukugo(lessonId: string): KanjiJukugoExample[] {
  const entries = KANJI_JUKUGO_BY_ID[lessonId];
  return entries ? [...entries] : [];
}
