import { KANJI_JUKUGO_N2_A } from "./kanji-jukugo-n2-a";
import { KANJI_JUKUGO_N2_B } from "./kanji-jukugo-n2-b";
import { KANJI_JUKUGO_N2_C } from "./kanji-jukugo-n2-c";
import { KANJI_JUKUGO_N2_D } from "./kanji-jukugo-n2-d";
import { KANJI_JUKUGO_N3_A } from "./kanji-jukugo-n3-a";
import { KANJI_JUKUGO_N3_B } from "./kanji-jukugo-n3-b";
import { KANJI_JUKUGO_N3_C } from "./kanji-jukugo-n3-c";
import { KANJI_JUKUGO_N3_D } from "./kanji-jukugo-n3-d";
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
    ...KANJI_JUKUGO_N3_A,
    ...KANJI_JUKUGO_N3_B,
    ...KANJI_JUKUGO_N3_C,
    ...KANJI_JUKUGO_N3_D,
    ...KANJI_JUKUGO_N2_A,
    ...KANJI_JUKUGO_N2_B,
    ...KANJI_JUKUGO_N2_C,
    ...KANJI_JUKUGO_N2_D,
  };

export function getKanjiJukugo(lessonId: string): KanjiJukugoExample[] {
  const entries = KANJI_JUKUGO_BY_ID[lessonId];
  return entries ? [...entries] : [];
}
