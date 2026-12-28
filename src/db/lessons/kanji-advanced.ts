import type { SeedLesson } from "./types";

export const KANJI_ADVANCED_LESSONS: SeedLesson[] = [
  // --- 8 Kanji Starter N4–N1 ---
  {
    id: "lesson-kanji-n4-ben",
    category: "kanji",
    jlptLevel: "N4",
    symbol: "勉",
    reading: "ben",
    meaning: "Berusaha / Belajar (dalam 勉強)",
    mnemonicTrick:
      "Tenaga (力) dikerahkan tanpa menyerah agar tidak kalah — itulah semangat belajar (BENkyou).",
    visualHint: "Radikal 免 di kiri yang memeluk kanji kekuatan 力 di kanan.",
    orderIndex: 401,
  },
  {
    id: "lesson-kanji-n4-kei",
    category: "kanji",
    jlptLevel: "N4",
    symbol: "経",
    reading: "kei / he(ru)",
    meaning: "Melewati / Pengalaman (dalam 経験)",
    mnemonicTrick:
      "Benang waktu (糸) yang ditenun di atas tanah (土) merangkai seluruh pengalaman hidup.",
    visualHint: "Radikal benang 糸 di kiri + bentuk atap di atas tanah 土.",
    orderIndex: 402,
  },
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
    orderIndex: 501,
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
    orderIndex: 502,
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
    orderIndex: 601,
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
    orderIndex: 602,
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
    orderIndex: 701,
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
    orderIndex: 702,
  },
];
