import type { SeedLesson } from "./types";

export const KANJI_ADVANCED_LESSONS: SeedLesson[] = [
  // --- 2 Kanji Starter N1 (orderIndex anti-tabrakan: N1 3001+) ---
  {
    id: "lesson-kanji-n1-mou",
    category: "kanji",
    jlptLevel: "N1",
    symbol: "網",
    reading: "mou / ami",
    meaning: "Jaring / Mencakup (dalam 網羅)",
    mnemonicTrick:
      "Jaring rajutan benang (糸) lebar yang menangkap dan mencakup segalanya tanpa celah.",
    visualHint: "Radikal benang 糸 di kiri + bingkai jaring 罔 di kanan.",
    orderIndex: 3001,
  },
  {
    id: "lesson-kanji-n1-sui",
    category: "kanji",
    jlptLevel: "N1",
    symbol: "遂",
    reading: "sui / to(geru)",
    meaning: "Menuntaskan / Melaksanakan (dalam 遂行)",
    mnemonicTrick:
      "Melangkah jauh di jalan (辶) tanpa berhenti sampai misi benar-benar tuntas dijalankan.",
    visualHint:
      "Radikal jalan 辶 di kiri-bawah menopang komponen 遂 bagian dalam.",
    orderIndex: 3002,
  },
];
