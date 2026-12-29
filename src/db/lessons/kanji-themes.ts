import type { LessonCategory } from "../schema";

export type KanjiThemeId =
  | "orang_tubuh"
  | "alam_waktu"
  | "tempat_arah"
  | "belajar_ilmu"
  | "benda_budaya"
  | "sifat_angka"
  | "kerja_aktivitas"
  | "gerak_perubahan";

export const KANJI_THEMES: ReadonlyArray<{ id: KanjiThemeId; label: string }> =
  [
    { id: "orang_tubuh", label: "Orang, Keluarga & Tubuh" },
    { id: "alam_waktu", label: "Alam, Musim & Waktu" },
    { id: "tempat_arah", label: "Tempat, Kota & Arah" },
    { id: "belajar_ilmu", label: "Sekolah, Bahasa & Ilmu" },
    { id: "benda_budaya", label: "Benda, Makanan & Budaya" },
    { id: "sifat_angka", label: "Sifat, Warna & Angka" },
    { id: "kerja_aktivitas", label: "Kata Kerja & Pekerjaan" },
    { id: "gerak_perubahan", label: "Gerakan & Perjalanan" },
  ];

export const KANJI_THEME_LABELS: Record<KanjiThemeId, string> = {
  orang_tubuh: "Orang, Keluarga & Tubuh",
  alam_waktu: "Alam, Musim & Waktu",
  tempat_arah: "Tempat, Kota & Arah",
  belajar_ilmu: "Sekolah, Bahasa & Ilmu",
  benda_budaya: "Benda, Makanan & Budaya",
  sifat_angka: "Sifat, Warna & Angka",
  kerja_aktivitas: "Kata Kerja & Pekerjaan",
  gerak_perubahan: "Gerakan & Perjalanan",
};

const ADVANCED_THEME_BY_ID: Record<string, KanjiThemeId> = {
  "lesson-kanji-n1-mou": "kerja_aktivitas",
  "lesson-kanji-n1-sui": "kerja_aktivitas",
};

export function getKanjiTheme(lesson: {
  id: string;
  category: LessonCategory;
  orderIndex: number;
}): KanjiThemeId | null {
  if (lesson.category !== "kanji") return null;

  const advancedTheme = ADVANCED_THEME_BY_ID[lesson.id];
  if (advancedTheme) return advancedTheme;

  const idx = lesson.orderIndex;

  // N5 (orderIndex 201..303)
  if (idx >= 201 && idx <= 209) return "alam_waktu";
  if (idx === 210) return "orang_tubuh";
  if (idx >= 211 && idx <= 224) return "sifat_angka";
  if (idx >= 225 && idx <= 236) return "alam_waktu";
  if (idx >= 237 && idx <= 246) return "tempat_arah";
  if (idx >= 247 && idx <= 258) return "orang_tubuh";
  if (idx >= 259 && idx <= 264) return "alam_waktu";
  if (idx === 265) return "tempat_arah";
  if (idx >= 266 && idx <= 271) return "belajar_ilmu";
  if (idx >= 272 && idx <= 276) return "tempat_arah";
  if (idx >= 277 && idx <= 287) return "sifat_angka";
  if (idx >= 288 && idx <= 291) return "gerak_perubahan";
  if (idx >= 292 && idx <= 303) return "kerja_aktivitas";

  // N4 (orderIndex 401..570)
  if (idx >= 401 && idx <= 422) return "belajar_ilmu";
  if (idx >= 423 && idx <= 442) return "orang_tubuh";
  if (idx >= 443 && idx <= 464) return "alam_waktu";
  if (idx >= 465 && idx <= 488) return "tempat_arah";
  if (idx >= 489 && idx <= 510) return "benda_budaya";
  if (idx >= 511 && idx <= 530) return "sifat_angka";
  if (idx >= 531 && idx <= 550) return "kerja_aktivitas";
  if (idx >= 551 && idx <= 570) return "gerak_perubahan";

  // N4 ekstra (orderIndex 571..600 -> genap 200 Kanji N4)
  if (idx >= 571 && idx <= 578) return "sifat_angka";
  if (idx >= 579 && idx <= 581) return "orang_tubuh";
  if (idx >= 582 && idx <= 585) return "alam_waktu";
  if (idx >= 586 && idx <= 587) return "tempat_arah";
  if (idx >= 588 && idx <= 589) return "benda_budaya";
  if (idx >= 590 && idx <= 595) return "belajar_ilmu";
  if (idx >= 596 && idx <= 598) return "kerja_aktivitas";
  if (idx >= 599 && idx <= 600) return "gerak_perubahan";

  // N3 (orderIndex 1001..1360 -> 360 Kanji, 45 per tema)
  if (idx >= 1001 && idx <= 1045) return "belajar_ilmu";
  if (idx >= 1046 && idx <= 1090) return "orang_tubuh";
  if (idx >= 1091 && idx <= 1135) return "alam_waktu";
  if (idx >= 1136 && idx <= 1180) return "tempat_arah";
  if (idx >= 1181 && idx <= 1225) return "benda_budaya";
  if (idx >= 1226 && idx <= 1270) return "sifat_angka";
  if (idx >= 1271 && idx <= 1315) return "kerja_aktivitas";
  if (idx >= 1316 && idx <= 1360) return "gerak_perubahan";

  // N2 (orderIndex 2001..2360 -> 360 Kanji, 45 per tema)
  if (idx >= 2001 && idx <= 2045) return "belajar_ilmu";
  if (idx >= 2046 && idx <= 2090) return "orang_tubuh";
  if (idx >= 2091 && idx <= 2135) return "alam_waktu";
  if (idx >= 2136 && idx <= 2180) return "tempat_arah";
  if (idx >= 2181 && idx <= 2225) return "benda_budaya";
  if (idx >= 2226 && idx <= 2270) return "sifat_angka";
  if (idx >= 2271 && idx <= 2315) return "kerja_aktivitas";
  if (idx >= 2316 && idx <= 2360) return "gerak_perubahan";

  return null;
}
