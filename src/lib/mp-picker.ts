import type { KanjiThemeId } from "@/db/lessons/kanji-themes";
import type {
  JlptLevel,
  LessonCategory,
  LessonJlptLevel,
  LessonStatus,
} from "@/db/schema";

export const MP_CUSTOM_MIN_LESSONS = 5;
export const MP_CUSTOM_FULL_REWARD_MIN = 15;
export const MP_CUSTOM_MAX_LESSONS = 400;

export const GOJUON_ROWS: ReadonlyArray<{
  label: string;
  chars: readonly string[];
}> = [
  {
    label: "あ行",
    chars: ["あ", "い", "う", "え", "お", "ア", "イ", "ウ", "エ", "オ"],
  },
  {
    label: "か行",
    chars: ["か", "き", "く", "け", "こ", "カ", "キ", "ク", "ケ", "コ"],
  },
  {
    label: "さ行",
    chars: ["さ", "し", "す", "せ", "そ", "サ", "シ", "ス", "セ", "ソ"],
  },
  {
    label: "た行",
    chars: ["た", "ち", "つ", "て", "と", "タ", "チ", "ツ", "テ", "ト"],
  },
  {
    label: "な行",
    chars: ["な", "に", "ぬ", "ね", "の", "ナ", "ニ", "ヌ", "ネ", "ノ"],
  },
  {
    label: "は行",
    chars: ["は", "ひ", "ふ", "へ", "ほ", "ハ", "ヒ", "フ", "ヘ", "ホ"],
  },
  {
    label: "ま行",
    chars: ["ま", "み", "む", "め", "も", "マ", "ミ", "ム", "メ", "モ"],
  },
  { label: "や行", chars: ["や", "ゆ", "よ", "ヤ", "ユ", "ヨ"] },
  {
    label: "ら行",
    chars: ["ら", "り", "る", "れ", "ろ", "ラ", "リ", "ル", "レ", "ロ"],
  },
  { label: "わ行", chars: ["わ", "を", "ん", "ワ", "ヲ", "ン"] },
];

export interface PickerLessonItem {
  id: string;
  category: LessonCategory;
  jlptLevel: LessonJlptLevel;
  symbol: string;
  reading: string;
  meaning: string;
  theme: KanjiThemeId | null;
  themeLabel: string | null;
  status: LessonStatus;
  orderIndex: number;
}

export interface PickerDeckItem {
  id: string;
  name: string;
  jlptLevels: LessonJlptLevel[];
  categories: LessonCategory[];
  lessonIds: string[];
}

export interface PickerDataResponse {
  lessons: PickerLessonItem[];
  leechLessonIds: string[];
  decks: PickerDeckItem[];
}

/** True bila jumlah huruf custom termasuk Mode Latihan Co-op (5–14 huruf). */
export function isPracticeSubsetCount(count: number): boolean {
  return count >= MP_CUSTOM_MIN_LESSONS && count < MP_CUSTOM_FULL_REWARD_MIN;
}

/** Saring materi Dojo yang valid untuk level JLPT ruang multiplayer. */
export function filterPickerLessonsByJlpt(
  lessons: readonly PickerLessonItem[],
  jlptLevel: JlptLevel,
): PickerLessonItem[] {
  if (jlptLevel === "N5") {
    return lessons.filter(
      (item) => item.jlptLevel === "BASIC" || item.jlptLevel === "N5",
    );
  }
  return lessons.filter((item) => item.jlptLevel === jlptLevel);
}
