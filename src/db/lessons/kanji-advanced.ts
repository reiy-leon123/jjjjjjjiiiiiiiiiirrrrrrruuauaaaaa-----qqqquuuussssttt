import type { SeedLesson } from "./types";

export const KANJI_ADVANCED_LESSONS: SeedLesson[] = [
  // --- 6 Kanji Starter N3–N1 (orderIndex anti-tabrakan: N3 1001+, N2 2001+, N1 3001+) ---
  {
    id: "lesson-kanji-n3-kaku",
    category: "kanji",
    jlptLevel: "N3",
    symbol: "確",
    reading: "kaku / tashi(ka)",
    meaning: "Pasti / Konfirmasi (dalam 確認)",
    mnemonicTrick:
      "Sekokoh batu (石) di bawah burung yang terbang tinggi — informasi yang sudah pasti dan terkonfirmasi.",
    visualHint: "Radikal batu 石 di kiri + atap kecil dan radikal burung 隹.",
    orderIndex: 1001,
  },
  {
    id: "lesson-kanji-n3-kai",
    category: "kanji",
    jlptLevel: "N3",
    symbol: "解",
    reading: "kai / to(ku)",
    meaning: "Mengurai / Solusi (dalam 解決)",
    mnemonicTrick:
      "Memakai pisau (刀) untuk membelah tanduk (角) kerbau (牛) hingga masalah terurai tuntas.",
    visualHint:
      "Tanduk 角 di kiri + pisau 刀 di kanan atas dan sapi 牛 di bawah.",
    orderIndex: 1002,
  },
  {
    id: "lesson-kanji-n2-ha",
    category: "kanji",
    jlptLevel: "N2",
    symbol: "把",
    reading: "ha",
    meaning: "Menggenggam / Memahami (dalam 把握)",
    mnemonicTrick:
      "Tangan (扌) menggenggam erat gulungan besar (巴) — melambangkan pemahaman menyeluruh.",
    visualHint: "Radikal tangan 扌 di kiri + bentuk gulungan 巴 di kanan.",
    orderIndex: 2001,
  },
  {
    id: "lesson-kanji-n2-i",
    category: "kanji",
    jlptLevel: "N2",
    symbol: "維",
    reading: "i",
    meaning: "Menjaga / Mempertahankan (dalam 維持)",
    mnemonicTrick:
      "Benang kuat (糸) mengikat burung (隹) tetap aman di tempatnya agar terus terjaga.",
    visualHint: "Radikal benang 糸 di kiri + radikal burung 隹 di kanan.",
    orderIndex: 2002,
  },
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
