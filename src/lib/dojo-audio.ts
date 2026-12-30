import type { LessonCategory } from "@/db/schema";
import { resolveAssetUrl } from "./asset-url";

const KANA_ID_RE = /^lesson-(?:hira|kata)-(.+)$/;
const READING_PROMPT_RE = /cara\s+baca|membaca|bacalah/i;
const JAPANESE_CHAR_RE = /[\u3040-\u30ff\u3400-\u9fff]/;
const JA_AUDIO_URL_RE =
  /^(.*\/assets\/audio\/ja\/)(?:(?:female|male|chibi)\/)?((?:rg\/)?[^/?#]+\.mp3)([?#].*)?$/i;

export type JapaneseVoicePack = "female" | "male" | "chibi";

export const DEFAULT_JAPANESE_VOICE_PACK: JapaneseVoicePack = "female";

export const JAPANESE_VOICE_PACK_IDS: readonly JapaneseVoicePack[] = [
  "female",
  "male",
  "chibi",
];

export interface JapaneseVoicePackMeta {
  id: JapaneseVoicePack;
  label: string;
  shortLabel: string;
  description: string;
}

export const JAPANESE_VOICE_PACKS: readonly JapaneseVoicePackMeta[] = [
  {
    id: "female",
    label: "Wanita Dewasa",
    shortLabel: "Wanita",
    description: "Pelafalan wanita dewasa jernih (Nanami · Default)",
  },
  {
    id: "male",
    label: "Pria Dewasa",
    shortLabel: "Pria",
    description: "Pelafalan pria dewasa tegas (Daichi)",
  },
  {
    id: "chibi",
    label: "Chibi Anime",
    shortLabel: "Chibi",
    description: "Pelafalan anime ceria (AivisSpeech まお)",
  },
];

export function isJapaneseVoicePack(
  value: unknown,
): value is JapaneseVoicePack {
  return value === "female" || value === "male" || value === "chibi";
}

export function resolveVoicePackAudioUrl(
  url: string,
  pack: JapaneseVoicePack = DEFAULT_JAPANESE_VOICE_PACK,
): string {
  const match = url.match(JA_AUDIO_URL_RE);
  if (!match) return url;
  return `${match[1]}${pack}/${match[2]}${match[3] ?? ""}`;
}

export function hashReadingAudioKey(rawText: string): string {
  const normalized = rawText.trim();
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < normalized.length; i += 1) {
    const c = normalized.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= c ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}

export function getReadingAudioFilename(rawText: string): string | null {
  const normalized = rawText.trim();
  if (!normalized) return null;
  return `rg-${hashReadingAudioKey(normalized)}.mp3`;
}

export function getReadingAudioPath(
  rawText: string,
  baseUrlOverride?: string | null,
): string | null {
  const filename = getReadingAudioFilename(rawText);
  if (!filename) return null;
  return resolveAssetUrl(`/assets/audio/ja/rg/${filename}`, baseUrlOverride);
}

const ROMAJI_TRIPLE: Record<string, string> = {
  sha: "しゃ",
  shi: "し",
  shu: "しゅ",
  sho: "しょ",
  chi: "ち",
  cha: "ちゃ",
  chu: "ちゅ",
  cho: "ちょ",
  tsu: "つ",
  kya: "きゃ",
  kyu: "きゅ",
  kyo: "きょ",
  gya: "ぎゃ",
  gyu: "ぎゅ",
  gyo: "ぎょ",
  nya: "にゃ",
  nyu: "にゅ",
  nyo: "にょ",
  hya: "ひゃ",
  hyu: "ひゅ",
  hyo: "ひょ",
  bya: "びゃ",
  byu: "びゅ",
  byo: "びょ",
  pya: "ぴゃ",
  pyu: "ぴゅ",
  pyo: "ぴょ",
  mya: "みゃ",
  myu: "みゅ",
  myo: "みょ",
  rya: "りゃ",
  ryu: "りゅ",
  ryo: "りょ",
  jya: "じゃ",
  jyu: "じゅ",
  jyo: "じょ",
};

const ROMAJI_DOUBLE: Record<string, string> = {
  ka: "か",
  ki: "き",
  ku: "く",
  ke: "け",
  ko: "こ",
  ga: "が",
  gi: "ぎ",
  gu: "ぐ",
  ge: "げ",
  go: "ご",
  sa: "さ",
  si: "し",
  su: "す",
  se: "せ",
  so: "そ",
  za: "ざ",
  zi: "じ",
  ji: "じ",
  zu: "ず",
  ze: "ぜ",
  zo: "ぞ",
  ja: "じゃ",
  ju: "じゅ",
  jo: "じょ",
  ta: "た",
  ti: "ち",
  tu: "つ",
  te: "て",
  to: "と",
  da: "だ",
  di: "ぢ",
  du: "づ",
  de: "で",
  do: "ど",
  na: "な",
  ni: "に",
  nu: "ぬ",
  ne: "ね",
  no: "の",
  ha: "は",
  hi: "ひ",
  hu: "ふ",
  fu: "ふ",
  he: "へ",
  ho: "ほ",
  ba: "ば",
  bi: "び",
  bu: "ぶ",
  be: "べ",
  bo: "ぼ",
  pa: "ぱ",
  pi: "ぴ",
  pu: "ぷ",
  pe: "ぺ",
  po: "ぽ",
  ma: "ま",
  mi: "み",
  mu: "む",
  me: "め",
  mo: "も",
  ya: "や",
  yu: "ゆ",
  yo: "よ",
  ra: "ら",
  ri: "り",
  ru: "る",
  re: "れ",
  ro: "ろ",
  wa: "わ",
  wo: "お",
};

const ROMAJI_VOWELS: Record<string, string> = {
  a: "あ",
  i: "い",
  u: "う",
  e: "え",
  o: "お",
};

const DOUBLE_CONSONANTS = new Set([
  "k",
  "s",
  "t",
  "p",
  "c",
  "g",
  "z",
  "d",
  "b",
]);

export const BASIC_KANA_AUDIO_SLUGS: readonly string[] = [
  "a",
  "i",
  "u",
  "e",
  "o",
  "ka",
  "ki",
  "ku",
  "ke",
  "ko",
  "sa",
  "shi",
  "su",
  "se",
  "so",
  "ta",
  "chi",
  "tsu",
  "te",
  "to",
  "na",
  "ni",
  "nu",
  "ne",
  "no",
  "ha",
  "hi",
  "fu",
  "he",
  "ho",
  "ma",
  "mi",
  "mu",
  "me",
  "mo",
  "ya",
  "yu",
  "yo",
  "ra",
  "ri",
  "ru",
  "re",
  "ro",
  "wa",
  "wo",
  "n",
];

export function getBasicKanaAudioPaths(): string[] {
  return BASIC_KANA_AUDIO_SLUGS.map((slug) =>
    resolveAssetUrl(`/assets/audio/ja/kana-${slug}.mp3`),
  );
}

export function getLessonAudioPath(lessonId: string): string {
  const match = lessonId.match(KANA_ID_RE);
  if (match?.[1]) {
    return resolveAssetUrl(`/assets/audio/ja/kana-${match[1]}.mp3`);
  }
  return resolveAssetUrl(`/assets/audio/ja/${lessonId}.mp3`);
}

export function katakanaToHiragana(input: string): string {
  let out = "";
  for (const ch of input) {
    const code = ch.charCodeAt(0);
    if (code >= 0x30a1 && code <= 0x30f6) {
      out += String.fromCharCode(code - 0x60);
    } else {
      out += ch;
    }
  }
  return out;
}

export function romajiToHiragana(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  if (JAPANESE_CHAR_RE.test(trimmed)) {
    return katakanaToHiragana(trimmed);
  }

  const normalized = trimmed
    .toLowerCase()
    .replace(/['’\-_\s]+/g, "")
    .replace(/[()]/g, "");

  let out = "";
  let i = 0;

  while (i < normalized.length) {
    const rest = normalized.slice(i);

    if (rest.startsWith("tch")) {
      out += "っ";
      i += 1;
      continue;
    }

    const c0 = normalized[i] ?? "";
    const c1 = normalized[i + 1] ?? "";

    if (c0 === c1 && DOUBLE_CONSONANTS.has(c0)) {
      out += "っ";
      i += 1;
      continue;
    }

    if (c0 === "n") {
      if (c1 === "n") {
        out += "ん";
        i += 1;
        continue;
      }
      if (c1 === "" || (!"aiueoy".includes(c1) && c1 !== "")) {
        out += "ん";
        i += 1;
        continue;
      }
    }

    if (rest.length >= 3) {
      const tri = ROMAJI_TRIPLE[rest.slice(0, 3)];
      if (tri) {
        out += tri;
        i += 3;
        continue;
      }
    }

    if (rest.length >= 2) {
      const dbl = ROMAJI_DOUBLE[rest.slice(0, 2)];
      if (dbl) {
        out += dbl;
        i += 2;
        continue;
      }
    }

    const vow = ROMAJI_VOWELS[c0];
    if (vow) {
      out += vow;
      i += 1;
      continue;
    }

    if (c0 === "n") {
      out += "ん";
      i += 1;
      continue;
    }

    i += 1;
  }

  return out;
}

export function buildLessonSpeechText(lesson: {
  category: LessonCategory;
  symbol: string;
  reading: string;
}): string {
  if (lesson.category === "hiragana") {
    return lesson.symbol === "を" ? "お" : lesson.symbol;
  }
  if (lesson.category === "katakana") {
    return lesson.symbol === "ヲ" ? "お" : katakanaToHiragana(lesson.symbol);
  }

  const parts = lesson.reading
    .split("/")
    .map((part) => romajiToHiragana(part))
    .filter((part) => part.length > 0);

  const unique = [...new Set(parts)];
  return unique.join("、");
}

export function isReadingQuestionPrompt(prompt: string): boolean {
  return READING_PROMPT_RE.test(prompt);
}
