import type { StudyMode } from "@/db/schema";

export type FsrsRatingValue = 1 | 2 | 3 | 4;

export interface StudyModeOption {
  value: StudyMode;
  label: string;
  shortLabel: string;
  description: string;
}

export const STUDY_MODE_OPTIONS: ReadonlyArray<StudyModeOption> = [
  {
    value: "mixed",
    label: "Campuran (Default)",
    shortLabel: "Campuran",
    description: "Semua arah Kana/Kanji + soal kosakata & tata bahasa.",
  },
  {
    value: "jp_to_romaji",
    label: "Kana/Kanji → Bacaan",
    shortLabel: "JP → Bacaan",
    description: "Baca huruf Jepang lalu pilih romaji/cara baca yang tepat.",
  },
  {
    value: "jp_to_meaning",
    label: "Kanji → Arti",
    shortLabel: "Kanji → Arti",
    description: "Pahami arti bahasa Indonesia dari Kanji yang tampil.",
  },
  {
    value: "romaji_to_jp",
    label: "Bacaan → Kana/Kanji",
    shortLabel: "Bacaan → JP",
    description: "Dari cara baca romaji, pilih huruf Kana/Kanji yang cocok.",
  },
  {
    value: "meaning_to_jp",
    label: "Arti → Kanji",
    shortLabel: "Arti → Kanji",
    description: "Dari arti bahasa Indonesia, pilih Kanji yang sesuai.",
  },
  {
    value: "listening",
    label: "Audio → Kana/Kanji",
    shortLabel: "Listening",
    description: "Dengarkan pelafalan lokal lalu pilih huruf yang benar.",
  },
];

export const STUDY_MODE_LABELS: Record<StudyMode, string> = {
  mixed: "Campuran (Default)",
  jp_to_romaji: "Kana/Kanji → Bacaan",
  jp_to_meaning: "Kanji → Arti",
  romaji_to_jp: "Bacaan → Kana/Kanji",
  meaning_to_jp: "Arti → Kanji",
  listening: "Audio → Kana/Kanji",
};

export const STUDY_MODE_SHORT_LABELS: Record<StudyMode, string> = {
  mixed: "Campuran",
  jp_to_romaji: "JP → Bacaan",
  jp_to_meaning: "Kanji → Arti",
  romaji_to_jp: "Bacaan → JP",
  meaning_to_jp: "Arti → Kanji",
  listening: "Listening",
};

export interface FsrsRatingMeta {
  label: string;
  shortLabel: string;
  hint: string;
  badgeClass: string;
  buttonClass: string;
}

export const FSRS_RATING_META: Record<FsrsRatingValue, FsrsRatingMeta> = {
  1: {
    label: "Ulang Cepat (Again)",
    shortLabel: "Ulang Cepat",
    hint: "Salah / lupa — ulang segera setelah jeda 3 soal.",
    badgeClass: "border-rose-500/45 bg-rose-500/15 text-rose-300",
    buttonClass:
      "border-rose-500/50 bg-rose-500/15 text-rose-100 hover:bg-rose-500/25",
  },
  2: {
    label: "Ulang Sedang (Hard)",
    shortLabel: "Ulang Sedang",
    hint: "Berhasil tapi masih ragu atau lambat.",
    badgeClass: "border-amber-500/45 bg-amber-500/15 text-amber-300",
    buttonClass:
      "border-amber-500/50 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25",
  },
  3: {
    label: "Ulang Normal (Good)",
    shortLabel: "Ulang Normal",
    hint: "Ingat dengan baik pada tempo wajar.",
    badgeClass: "border-emerald-500/45 bg-emerald-500/15 text-emerald-300",
    buttonClass:
      "border-emerald-500/50 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/25",
  },
  4: {
    label: "Beberapa Hari (Easy)",
    shortLabel: "Beberapa Hari",
    hint: "Langsung hafal di luar kepala (Critical).",
    badgeClass: "border-sky-500/45 bg-sky-500/15 text-sky-300",
    buttonClass:
      "border-sky-500/50 bg-sky-500/15 text-sky-100 hover:bg-sky-500/25",
  },
};

export function formatIntervalId(diffMs: number): string {
  const safeMs = Math.max(0, diffMs);
  const minuteMs = 60_000;
  const hourMs = 60 * minuteMs;
  const dayMs = 24 * hourMs;

  if (safeMs < minuteMs) return "< 1 mnt";
  if (safeMs < hourMs) {
    return `${Math.max(1, Math.round(safeMs / minuteMs))} mnt`;
  }
  if (safeMs < dayMs) {
    return `${Math.max(1, Math.round(safeMs / hourMs))} jam`;
  }
  const days = Math.max(1, Math.round(safeMs / dayMs));
  if (days < 30) return `${days} hari`;
  const months = Math.max(1, Math.round(days / 30));
  if (months < 12) return `${months} bln`;
  const years = Math.max(1, Math.round(days / 365));
  return `${years} thn`;
}

export function formatNextReviewLabel(
  nextReviewAt: number,
  nowMs = Date.now(),
): string {
  const diff = nextReviewAt - nowMs;
  if (diff <= 0) return "Siap diulang sekarang";
  return `Dalam ${formatIntervalId(diff)}`;
}
