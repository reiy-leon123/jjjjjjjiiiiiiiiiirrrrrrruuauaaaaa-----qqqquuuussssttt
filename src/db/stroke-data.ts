import type { LessonStrokeData } from "@/lib/srs";
import { HIRAGANA_STROKE_DATA } from "./strokes/hiragana";
import { KANJI_ADVANCED_STROKE_DATA } from "./strokes/kanji-advanced";
import { KANJI_N2_STROKE_DATA_A } from "./strokes/kanji-n2-a";
import { KANJI_N2_STROKE_DATA_B } from "./strokes/kanji-n2-b";
import { KANJI_N2_STROKE_DATA_C } from "./strokes/kanji-n2-c";
import { KANJI_N2_STROKE_DATA_D } from "./strokes/kanji-n2-d";
import { KANJI_N2_STROKE_DATA_E } from "./strokes/kanji-n2-e";
import { KANJI_N2_STROKE_DATA_F } from "./strokes/kanji-n2-f";
import { KANJI_N3_STROKE_DATA_A } from "./strokes/kanji-n3-a";
import { KANJI_N3_STROKE_DATA_B } from "./strokes/kanji-n3-b";
import { KANJI_N3_STROKE_DATA_C } from "./strokes/kanji-n3-c";
import { KANJI_N3_STROKE_DATA_D } from "./strokes/kanji-n3-d";
import { KANJI_N3_STROKE_DATA_E } from "./strokes/kanji-n3-e";
import { KANJI_N3_STROKE_DATA_F } from "./strokes/kanji-n3-f";
import { KANJI_N4_STROKE_DATA_A } from "./strokes/kanji-n4-a";
import { KANJI_N4_STROKE_DATA_B } from "./strokes/kanji-n4-b";
import { KANJI_N4_STROKE_DATA_C } from "./strokes/kanji-n4-c";
import { KANJI_N4_STROKE_DATA_D } from "./strokes/kanji-n4-d";
import { KANJI_N5_STROKE_DATA_A } from "./strokes/kanji-n5-a";
import { KANJI_N5_STROKE_DATA_B } from "./strokes/kanji-n5-b";
import { KATAKANA_STROKE_DATA } from "./strokes/katakana";

/**
 * Data urutan guratan vektor ternormalisasi (koordinat 0..100) untuk animasi
 * panduan di WritingCanvas Dojo. Mengikuti urutan guratan standar Jepang
 * (kiri-ke-kanan, atas-ke-bawah).
 */
export const LESSON_STROKE_DATA: Record<string, LessonStrokeData> = {
  ...HIRAGANA_STROKE_DATA,
  ...KATAKANA_STROKE_DATA,
  ...KANJI_N5_STROKE_DATA_A,
  ...KANJI_N5_STROKE_DATA_B,
  ...KANJI_N4_STROKE_DATA_A,
  ...KANJI_N4_STROKE_DATA_B,
  ...KANJI_N4_STROKE_DATA_C,
  ...KANJI_N4_STROKE_DATA_D,
  ...KANJI_N3_STROKE_DATA_A,
  ...KANJI_N3_STROKE_DATA_B,
  ...KANJI_N3_STROKE_DATA_C,
  ...KANJI_N3_STROKE_DATA_D,
  ...KANJI_N3_STROKE_DATA_E,
  ...KANJI_N3_STROKE_DATA_F,
  ...KANJI_N2_STROKE_DATA_A,
  ...KANJI_N2_STROKE_DATA_B,
  ...KANJI_N2_STROKE_DATA_C,
  ...KANJI_N2_STROKE_DATA_D,
  ...KANJI_N2_STROKE_DATA_E,
  ...KANJI_N2_STROKE_DATA_F,
  ...KANJI_ADVANCED_STROKE_DATA,
};
