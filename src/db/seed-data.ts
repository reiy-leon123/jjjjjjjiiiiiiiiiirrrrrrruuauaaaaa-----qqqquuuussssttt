import type { ShopItemEffect } from "@/lib/validators";
import { HIRAGANA_LESSONS } from "./lessons/hiragana";
import { KANJI_ADVANCED_LESSONS } from "./lessons/kanji-advanced";
import { KANJI_N2_LESSONS_A } from "./lessons/kanji-n2-a";
import { KANJI_N2_LESSONS_B } from "./lessons/kanji-n2-b";
import { KANJI_N2_LESSONS_C } from "./lessons/kanji-n2-c";
import { KANJI_N2_LESSONS_D } from "./lessons/kanji-n2-d";
import { KANJI_N2_LESSONS_E } from "./lessons/kanji-n2-e";
import { KANJI_N2_LESSONS_F } from "./lessons/kanji-n2-f";
import { KANJI_N3_LESSONS_A } from "./lessons/kanji-n3-a";
import { KANJI_N3_LESSONS_B } from "./lessons/kanji-n3-b";
import { KANJI_N3_LESSONS_C } from "./lessons/kanji-n3-c";
import { KANJI_N3_LESSONS_D } from "./lessons/kanji-n3-d";
import { KANJI_N3_LESSONS_E } from "./lessons/kanji-n3-e";
import { KANJI_N3_LESSONS_F } from "./lessons/kanji-n3-f";
import { KANJI_N4_LESSONS_A } from "./lessons/kanji-n4-a";
import { KANJI_N4_LESSONS_B } from "./lessons/kanji-n4-b";
import { KANJI_N4_LESSONS_C } from "./lessons/kanji-n4-c";
import { KANJI_N4_LESSONS_D } from "./lessons/kanji-n4-d";
import { KANJI_N5_LESSONS_A } from "./lessons/kanji-n5-a";
import { KANJI_N5_LESSONS_B } from "./lessons/kanji-n5-b";
import { KATAKANA_LESSONS } from "./lessons/katakana";
import type { SeedLesson } from "./lessons/types";
import { BOSS_RAGE_QUESTIONS } from "./questions/boss-rage";
import { N1_EXTRA_QUESTIONS } from "./questions/n1";
import { N2_EXTRA_QUESTIONS } from "./questions/n2";
import { N3_EXTRA_QUESTIONS } from "./questions/n3";
import { N4_EXTRA_QUESTIONS } from "./questions/n4";
import { N5_EXTRA_QUESTIONS } from "./questions/n5";
import type {
  JlptLevel,
  QuestionCategory,
  QuestionDifficulty,
  QuestionFormat,
  ShopItemType,
} from "./schema";

export type { SeedLesson };

export interface SeedShopItem {
  id: string;
  name: string;
  type: ShopItemType;
  price: number;
  effect: ShopItemEffect;
}

export interface SeedQuestion {
  id: string;
  jlptLevel: JlptLevel;
  category: QuestionCategory;
  difficulty: QuestionDifficulty;
  questionFormat?: QuestionFormat;
  prompt: string;
  subPrompt: string | null;
  options: string[];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  lessonId: string | null;
  audioUrl: string | null;
}

export const SEED_LESSONS: SeedLesson[] = [
  ...HIRAGANA_LESSONS,
  ...KATAKANA_LESSONS,
  ...KANJI_N5_LESSONS_A,
  ...KANJI_N5_LESSONS_B,
  ...KANJI_N4_LESSONS_A,
  ...KANJI_N4_LESSONS_B,
  ...KANJI_N4_LESSONS_C,
  ...KANJI_N4_LESSONS_D,
  ...KANJI_N3_LESSONS_A,
  ...KANJI_N3_LESSONS_B,
  ...KANJI_N3_LESSONS_C,
  ...KANJI_N3_LESSONS_D,
  ...KANJI_N3_LESSONS_E,
  ...KANJI_N3_LESSONS_F,
  ...KANJI_N2_LESSONS_A,
  ...KANJI_N2_LESSONS_B,
  ...KANJI_N2_LESSONS_C,
  ...KANJI_N2_LESSONS_D,
  ...KANJI_N2_LESSONS_E,
  ...KANJI_N2_LESSONS_F,
  ...KANJI_ADVANCED_LESSONS,
];

export const SEED_QUESTIONS: SeedQuestion[] = [
  // ======================== N5 (25 Soal: 19 normal, 6 shortcut) ========================
  {
    id: "q-n5-001",
    jlptLevel: "N5",
    category: "hiragana",
    difficulty: "normal",
    prompt: "Bagaimana cara membaca huruf Hiragana ini?",
    subPrompt: "あ",
    options: ["a", "o", "i", "u"],
    correctIndex: 0,
    explanation:
      "あ dibaca 'a'. Berbeda dari お ('o') yang memiliki titik kecil di kanan atas.",
    lessonId: "lesson-hira-a",
    audioUrl: null,
  },
  {
    id: "q-n5-002",
    jlptLevel: "N5",
    category: "hiragana",
    difficulty: "normal",
    prompt: "Bagaimana cara membaca huruf Hiragana ini?",
    subPrompt: "い",
    options: ["u", "i", "e", "ko"],
    correctIndex: 1,
    explanation:
      "い dibaca 'i' — dua goresan vertikal melengkung berdampingan.",
    lessonId: "lesson-hira-i",
    audioUrl: null,
  },
  {
    id: "q-n5-003",
    jlptLevel: "N5",
    category: "hiragana",
    difficulty: "normal",
    prompt: "Bagaimana cara membaca huruf Hiragana ini?",
    subPrompt: "き",
    options: ["sa", "ke", "ki", "ka"],
    correctIndex: 2,
    explanation:
      "き dibaca 'ki' (dua garis mendatar seperti gerigi kunci), sedangkan さ ('sa') hanya satu.",
    lessonId: "lesson-hira-ki",
    audioUrl: null,
  },
  {
    id: "q-n5-004",
    jlptLevel: "N5",
    category: "hiragana",
    difficulty: "normal",
    prompt: "Bagaimana cara membaca huruf Hiragana ini?",
    subPrompt: "さ",
    options: ["ki", "su", "so", "sa"],
    correctIndex: 3,
    explanation: "さ dibaca 'sa' (ingat: SA = SAtu garis horizontal di atas).",
    lessonId: "lesson-hira-sa",
    audioUrl: null,
  },
  {
    id: "q-n5-005",
    jlptLevel: "N5",
    category: "hiragana",
    difficulty: "normal",
    prompt: "Bagaimana cara membaca kata Hiragana berikut?",
    subPrompt: "あさ",
    options: ["asa (pagi)", "aki (musim gugur)", "ao (biru)", "ashi (kaki)"],
    correctIndex: 0,
    explanation: "あ (a) + さ (sa) = あさ (asa), yang artinya pagi hari.",
    lessonId: "lesson-hira-sa",
    audioUrl: null,
  },
  {
    id: "q-n5-006",
    jlptLevel: "N5",
    category: "hiragana",
    difficulty: "shortcut",
    prompt: "JALAN PINTAS: Bacalah kata Hiragana ini dengan cepat!",
    subPrompt: "すし",
    options: ["suki", "sushi", "kushi", "seki"],
    correctIndex: 1,
    explanation: "す (su) + し (shi) = すし (sushi).",
    lessonId: "lesson-hira-shi",
    audioUrl: null,
  },
  {
    id: "q-n5-007",
    jlptLevel: "N5",
    category: "katakana",
    difficulty: "normal",
    prompt: "Bagaimana cara membaca huruf Katakana ini?",
    subPrompt: "ア",
    options: ["e", "o", "a", "u"],
    correctIndex: 2,
    explanation: "ア adalah Katakana untuk vokal 'a'.",
    lessonId: "lesson-kata-a",
    audioUrl: null,
  },
  {
    id: "q-n5-008",
    jlptLevel: "N5",
    category: "katakana",
    difficulty: "normal",
    prompt: "Bagaimana cara membaca huruf Katakana ini?",
    subPrompt: "エ",
    options: ["i", "ko", "ku", "e"],
    correctIndex: 3,
    explanation:
      "エ dibaca 'e' (bentuknya mirip tiang besi huruf I kapital / elevator).",
    lessonId: "lesson-kata-e",
    audioUrl: null,
  },
  {
    id: "q-n5-009",
    jlptLevel: "N5",
    category: "katakana",
    difficulty: "normal",
    prompt: "Bagaimana cara membaca huruf Katakana ini?",
    subPrompt: "カ",
    options: ["ka", "ke", "ki", "ko"],
    correctIndex: 0,
    explanation:
      "カ dibaca 'ka', bentuk tajam dari Hiragana か tanpa garis kecil di kanan.",
    lessonId: "lesson-kata-ka",
    audioUrl: null,
  },
  {
    id: "q-n5-010",
    jlptLevel: "N5",
    category: "katakana",
    difficulty: "normal",
    prompt: "Bagaimana cara membaca huruf Katakana ini?",
    subPrompt: "コ",
    options: ["u", "ko", "ku", "ke"],
    correctIndex: 1,
    explanation: "コ dibaca 'ko' — ingat tiga sisi KOtak yang terbuka di kiri.",
    lessonId: "lesson-kata-ko",
    audioUrl: null,
  },
  {
    id: "q-n5-011",
    jlptLevel: "N5",
    category: "katakana",
    difficulty: "shortcut",
    prompt: "JALAN PINTAS: Bacalah kata serapan Katakana ini!",
    subPrompt: "アイス",
    options: ["akusu", "eisu", "aisu (es krim)", "oisu"],
    correctIndex: 2,
    explanation: "ア (a) + イ (i) + ス (su) = アイス (aisu / ice cream).",
    lessonId: "lesson-kata-a",
    audioUrl: null,
  },
  {
    id: "q-n5-012",
    jlptLevel: "N5",
    category: "kanji",
    difficulty: "normal",
    prompt: "Apa arti dari Kanji N5 ini?",
    subPrompt: "日",
    options: ["Bulan", "Api", "Gunung", "Matahari / Hari"],
    correctIndex: 3,
    explanation: "日 (hi / nichi) berarti Matahari atau Hari.",
    lessonId: "lesson-kanji-hi",
    audioUrl: null,
  },
  {
    id: "q-n5-013",
    jlptLevel: "N5",
    category: "kanji",
    difficulty: "normal",
    prompt: "Apa arti dari Kanji N5 ini?",
    subPrompt: "水",
    options: ["Air", "Api", "Pohon", "Tanah"],
    correctIndex: 0,
    explanation: "水 (mizu / sui) berarti Air.",
    lessonId: "lesson-kanji-mizu",
    audioUrl: null,
  },
  {
    id: "q-n5-014",
    jlptLevel: "N5",
    category: "kanji",
    difficulty: "normal",
    prompt: "Apa arti dari Kanji N5 ini?",
    subPrompt: "山",
    options: ["Sungai", "Gunung", "Pohon", "Orang"],
    correctIndex: 1,
    explanation: "山 (yama / san) berarti Gunung, berbentuk tiga puncak.",
    lessonId: "lesson-kanji-yama",
    audioUrl: null,
  },
  {
    id: "q-n5-015",
    jlptLevel: "N5",
    category: "kanji",
    difficulty: "normal",
    prompt: "Bagaimana cara baca Kun'yomi dari Kanji ini?",
    subPrompt: "川",
    options: ["yama", "mizu", "kawa", "hito"],
    correctIndex: 2,
    explanation: "川 dibaca 'kawa' dan berarti Sungai.",
    lessonId: "lesson-kanji-kawa",
    audioUrl: null,
  },
  {
    id: "q-n5-016",
    jlptLevel: "N5",
    category: "kanji",
    difficulty: "normal",
    prompt: "Apa arti dari Kanji N5 ini?",
    subPrompt: "火",
    options: ["Air", "Emas", "Tanah", "Api"],
    correctIndex: 3,
    explanation: "火 (hi / ka) berarti Api.",
    lessonId: "lesson-kanji-ka",
    audioUrl: null,
  },
  {
    id: "q-n5-017",
    jlptLevel: "N5",
    category: "kanji",
    difficulty: "normal",
    prompt: "Apa arti dari Kanji N5 ini?",
    subPrompt: "木",
    options: ["Pohon / Kayu", "Orang", "Bulan", "Sungai"],
    correctIndex: 0,
    explanation: "木 (ki / moku) berarti Pohon atau Kayu.",
    lessonId: "lesson-kanji-ki",
    audioUrl: null,
  },
  {
    id: "q-n5-018",
    jlptLevel: "N5",
    category: "kanji",
    difficulty: "shortcut",
    prompt: "JALAN PINTAS: Apa arti gabungan Kanji ini?",
    subPrompt: "火山 (かざん)",
    options: ["Air terjun", "Gunung berapi", "Hutan kayu", "Matahari terbit"],
    correctIndex: 1,
    explanation:
      "火 (api) + 山 (gunung) = 火山 (kazan), artinya Gunung Berapi.",
    lessonId: "lesson-kanji-yama",
    audioUrl: null,
  },
  {
    id: "q-n5-019",
    jlptLevel: "N5",
    category: "vocab",
    difficulty: "normal",
    prompt: "Apa arti kosakata N5 berikut dalam bahasa Indonesia?",
    subPrompt: "おはよう ございます",
    options: [
      "Selamat malam",
      "Terima kasih",
      "Selamat pagi (sopan)",
      "Sampai jumpa",
    ],
    correctIndex: 2,
    explanation:
      "おはようございます (ohayou gozaimasu) adalah salam selamat pagi bentuk sopan.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n5-020",
    jlptLevel: "N5",
    category: "vocab",
    difficulty: "normal",
    prompt: "Apa arti kata kerja N5 ini?",
    subPrompt: "たべます (食べます)",
    options: ["Minum", "Tidur", "Membaca", "Makan"],
    correctIndex: 3,
    explanation: "たべます (tabemasu) berarti Makan.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n5-021",
    jlptLevel: "N5",
    category: "vocab",
    difficulty: "normal",
    prompt: "Apa arti kata benda N5 ini?",
    subPrompt: "がっこう (学校)",
    options: ["Sekolah", "Rumah sakit", "Stasiun", "Perpustakaan"],
    correctIndex: 0,
    explanation: "がっこう (gakkou) berarti Sekolah.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n5-022",
    jlptLevel: "N5",
    category: "vocab",
    difficulty: "normal",
    prompt: "Apa arti kata sifat N5 ini?",
    subPrompt: "おおきい (大きい)",
    options: ["Kecil", "Besar", "Panas", "Baru"],
    correctIndex: 1,
    explanation: "おおきい (ookii) adalah kata sifat-i yang berarti Besar.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n5-023",
    jlptLevel: "N5",
    category: "vocab",
    difficulty: "shortcut",
    prompt: "JALAN PINTAS: Pilih pasangan arti yang tepat untuk 'にほんじん'!",
    subPrompt: "日本人",
    options: [
      "Bahasa Jepang",
      "Negara Jepang",
      "Orang Jepang",
      "Bendera Jepang",
    ],
    correctIndex: 2,
    explanation:
      "日本 (Jepang) + 人 (orang) = 日本人 (nihonjin), berarti Orang Jepang.",
    lessonId: "lesson-kanji-hito",
    audioUrl: null,
  },
  {
    id: "q-n5-024",
    jlptLevel: "N5",
    category: "vocab",
    difficulty: "shortcut",
    prompt: "JALAN PINTAS: Apa arti dari 'みず を のみます'?",
    subPrompt: "水 を のみます",
    options: ["Makan nasi", "Membeli teh", "Melihat sungai", "Minum air"],
    correctIndex: 3,
    explanation:
      "水 (mizu = air) + を + のみます (nomimasu = minum) = Minum air.",
    lessonId: "lesson-kanji-mizu",
    audioUrl: null,
  },
  {
    id: "q-n5-025",
    jlptLevel: "N5",
    category: "grammar",
    difficulty: "shortcut",
    prompt:
      "JALAN PINTAS: Partikel mana yang melengkapi kalimat 'Saya pergi KE sekolah'?",
    subPrompt: "わたし は がっこう ( ___ ) いきます。",
    options: ["へ (e)", "が (ga)", "の (no)", "と (to)"],
    correctIndex: 0,
    explanation:
      "Partikel へ (dibaca 'e') atau に dipakai untuk menunjukkan arah tujuan kata kerja gerak seperti いきます.",
    lessonId: null,
    audioUrl: null,
  },

  // ======================== N4 (5 Soal Sampel) ========================
  {
    id: "q-n4-001",
    jlptLevel: "N4",
    category: "kanji",
    difficulty: "normal",
    prompt: "Bagaimana cara membaca kata berkanji N4 ini?",
    subPrompt: "勉強",
    options: [
      "benkyou (belajar)",
      "undou (olahraga)",
      "shigoto (pekerjaan)",
      "ryokou (wisata)",
    ],
    correctIndex: 0,
    explanation: "勉強 dibaca べんきょう (benkyou) dan berarti Belajar.",
    lessonId: "lesson-kanji-n4-ben",
    audioUrl: null,
  },
  {
    id: "q-n4-002",
    jlptLevel: "N4",
    category: "vocab",
    difficulty: "normal",
    prompt: "Apa arti kata kerja N4 ini?",
    subPrompt: "あつめる (集める)",
    options: ["Membuang", "Mengumpulkan", "Menutup", "Meminjamkan"],
    correctIndex: 1,
    explanation:
      "集める (atsumeru) adalah kata kerja transitif yang berarti Mengumpulkan.",
    lessonId: "lesson-kanji-n4-atsumeru",
    audioUrl: null,
  },
  {
    id: "q-n4-003",
    jlptLevel: "N4",
    category: "grammar",
    difficulty: "normal",
    prompt: "Lengkapi pola kalimat 'bisa berbicara bahasa Jepang':",
    subPrompt: "にほんご を はなす ( ___ ) が できます。",
    options: ["もの", "とき", "こと", "ところ"],
    correctIndex: 2,
    explanation:
      "Pola [Kata Kerja bentuk kamus + ことができます] menyatakan kemampuan ('bisa melakukan ...').",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n4-004",
    jlptLevel: "N4",
    category: "kanji",
    difficulty: "normal",
    prompt: "Apa arti dari kosakata N4 berikut?",
    subPrompt: "経験 (けいけん)",
    options: ["Rencana", "Kesehatan", "Kebiasaan", "Pengalaman"],
    correctIndex: 3,
    explanation: "経験 (keiken) berarti Pengalaman.",
    lessonId: "lesson-kanji-n4-kei",
    audioUrl: null,
  },
  {
    id: "q-n4-005",
    jlptLevel: "N4",
    category: "grammar",
    difficulty: "shortcut",
    prompt: "JALAN PINTAS N4: Pola 'sebaiknya minum obat' yang tepat adalah...",
    subPrompt: "くすり を ( ___ ) ほう が いい です。",
    options: ["のんだ", "のんで", "のむ", "のまないで"],
    correctIndex: 0,
    explanation:
      "Untuk memberi saran positif, gunakan bentuk lampau (た-form): のんだ ほうがいいです.",
    lessonId: null,
    audioUrl: null,
  },

  // ======================== N3 (5 Soal Sampel) ========================
  {
    id: "q-n3-001",
    jlptLevel: "N3",
    category: "kanji",
    difficulty: "normal",
    prompt: "Bagaimana cara membaca kata N3 ini?",
    subPrompt: "確認",
    options: [
      "kakunin (konfirmasi)",
      "kakushin (keyakinan)",
      "shounin (persetujuan)",
      "ninshiki (persepsi)",
    ],
    correctIndex: 0,
    explanation:
      "確認 (かくにん / kakunin) berarti Konfirmasi atau memastikan kembali.",
    lessonId: "lesson-kanji-n3-kaku",
    audioUrl: null,
  },
  {
    id: "q-n3-002",
    jlptLevel: "N3",
    category: "vocab",
    difficulty: "normal",
    prompt: "Apa arti kosakata N3 berikut?",
    subPrompt: "解決 (かいけつ)",
    options: [
      "Penundaan",
      "Penyelesaian masalah",
      "Perbandingan",
      "Peringatan",
    ],
    correctIndex: 1,
    explanation:
      "解決 (kaiketsu) berarti Penyelesaian atau solusi atas suatu masalah.",
    lessonId: "lesson-kanji-n3-kai",
    audioUrl: null,
  },
  {
    id: "q-n3-003",
    jlptLevel: "N3",
    category: "grammar",
    difficulty: "normal",
    prompt: "Pilih tata bahasa N3 yang bermakna 'berkat (pengaruh positif)':",
    subPrompt: "せんせい の ( ___ ) で、しけん に ごうかく した。",
    options: ["せい", "かわり", "おかげ", "ばかり"],
    correctIndex: 2,
    explanation:
      "おかげで menyatakan penyebab yang menghasilkan akibat baik ('berkat ...'), sedangkan せいで untuk akibat buruk.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n3-004",
    jlptLevel: "N3",
    category: "vocab",
    difficulty: "normal",
    prompt: "Apa arti kata kerja N3 berikut?",
    subPrompt: "諦める (あきらめる)",
    options: ["Berjuang keras", "Mengingat", "Mencurigai", "Menyerah"],
    correctIndex: 3,
    explanation: "諦める (akirameru) berarti Menyerah.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n3-005",
    jlptLevel: "N3",
    category: "grammar",
    difficulty: "shortcut",
    prompt:
      "JALAN PINTAS N3: Lengkapi kalimat 'tidak peduli seberapa sulit pun':",
    subPrompt: "どんな に むずかしく ( ___ )、やって みます。",
    options: ["ても", "なら", "のに", "ので"],
    correctIndex: 0,
    explanation:
      "Pola [どんなに ... ても] bermakna 'bagaimanapun / seberapa ... pun'.",
    lessonId: null,
    audioUrl: null,
  },

  // ======================== N2 (5 Soal Sampel) ========================
  {
    id: "q-n2-001",
    jlptLevel: "N2",
    category: "kanji",
    difficulty: "normal",
    prompt: "Apa arti dari kosakata N2 berikut?",
    subPrompt: "把握 (はあく)",
    options: [
      "Memahami/menguasai situasi secara menyeluruh",
      "Menolak usulan",
      "Membatalkan jadwal",
      "Mengurangi anggaran",
    ],
    correctIndex: 0,
    explanation:
      "把握 (haaku) berarti menggenggam atau memahami informasi/situasi secara utuh.",
    lessonId: "lesson-kanji-n2-ha",
    audioUrl: null,
  },
  {
    id: "q-n2-002",
    jlptLevel: "N2",
    category: "vocab",
    difficulty: "normal",
    prompt: "Apa arti dari kosakata N2 berikut?",
    subPrompt: "改善 (かいぜん)",
    options: [
      "Kerusakan",
      "Perbaikan / peningkatan mutu",
      "Persaingan",
      "Pengulangan",
    ],
    correctIndex: 1,
    explanation:
      "改善 (kaizen) berarti Perbaikan berkelanjutan agar menjadi lebih baik.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n2-003",
    jlptLevel: "N2",
    category: "grammar",
    difficulty: "normal",
    prompt:
      "Pilih tata bahasa N2 yang bermakna 'seiring dengan / bersamaan dengan':",
    subPrompt: "じだい の へんか ( ___ )、せいかつ も かわって きた。",
    options: ["にかかわらず", "にもかかわらず", "にともなって", "にくらべて"],
    correctIndex: 2,
    explanation:
      "〜に伴って (ni tomonatte) menyatakan satu perubahan terjadi seiring perubahan lainnya.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n2-004",
    jlptLevel: "N2",
    category: "kanji",
    difficulty: "normal",
    prompt: "Bagaimana cara membaca kata N2 ini?",
    subPrompt: "維持",
    options: ["ijou", "ishiki", "imada", "iji (pemeliharaan/mempertahankan)"],
    correctIndex: 3,
    explanation:
      "維持 (いじ / iji) berarti mempertahankan atau memelihara kondisi yang ada.",
    lessonId: "lesson-kanji-n2-i",
    audioUrl: null,
  },
  {
    id: "q-n2-005",
    jlptLevel: "N2",
    category: "grammar",
    difficulty: "shortcut",
    prompt: "JALAN PINTAS N2: Makna pola '〜わけにはいかない' adalah...",
    subPrompt: "やくそく した から、やめる わけにはいかない。",
    options: [
      "Tidak mungkin bisa / tidak boleh begitu saja (alasan moral/sosial)",
      "Sudah pasti akan terjadi",
      "Tidak perlu dilakukan",
      "Baru saja selesai dilakukan",
    ],
    correctIndex: 0,
    explanation:
      "〜わけにはいかない menyatakan ketidakmungkinan melakukan sesuatu karena alasan norma, janji, atau situasi.",
    lessonId: null,
    audioUrl: null,
  },

  // ======================== N1 (5 Soal Sampel) ========================
  {
    id: "q-n1-001",
    jlptLevel: "N1",
    category: "kanji",
    difficulty: "normal",
    prompt: "Apa arti dari kosakata N1 berikut?",
    subPrompt: "網羅 (もうら)",
    options: [
      "Mencakup seluruhnya tanpa terkecuali",
      "Menyembunyikan fakta",
      "Menunda eksekusi",
      "Membagi secara acak",
    ],
    correctIndex: 0,
    explanation:
      "網羅 (moura) berarti mencakup atau merangkum keseluruhan aspek secara lengkap.",
    lessonId: "lesson-kanji-n1-mou",
    audioUrl: null,
  },
  {
    id: "q-n1-002",
    jlptLevel: "N1",
    category: "vocab",
    difficulty: "normal",
    prompt: "Apa arti dari kosakata N1 berikut?",
    subPrompt: "顕著 (けんちょ)",
    options: [
      "Samar-samar",
      "Sangat mencolok / nyata terlihat",
      "Sementara waktu",
      "Terlalu rumit",
    ],
    correctIndex: 1,
    explanation:
      "顕著 (kencho) adalah kata sifat-na yang berarti sangat jelas, mencolok, atau signifikan.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-003",
    jlptLevel: "N1",
    category: "grammar",
    difficulty: "normal",
    prompt:
      "Pilih pola N1 bermakna 'tidak mungkin melakukan X (karena tidak sanggup menahan emosi/rasa)':",
    subPrompt: "その ニュース を きいて、おどろき を ( ___ )。",
    options: ["かぎりに", "よそに", "禁じ得ない", "ものともせず"],
    correctIndex: 2,
    explanation:
      "〜を禁じ得ない (wo kinjienai) menyatakan tidak dapat menahan perasaan tertentu (seperti terkejut atau kagum).",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-004",
    jlptLevel: "N1",
    category: "kanji",
    difficulty: "normal",
    prompt: "Bagaimana cara membaca kata N1 ini?",
    subPrompt: "遂行",
    options: ["tsuikou", "seikou", "shuukou", "suikou (pelaksanaan tuntas)"],
    correctIndex: 3,
    explanation:
      "遂行 (すいこう / suikou) berarti melaksanakan suatu tugas hingga tuntas.",
    lessonId: "lesson-kanji-n1-sui",
    audioUrl: null,
  },
  {
    id: "q-n1-005",
    jlptLevel: "N1",
    category: "grammar",
    difficulty: "shortcut",
    prompt: "JALAN PINTAS N1: Makna pola '〜を余儀なくされる' adalah...",
    subPrompt: "たいふう で けいかく の へんこう を 余儀なくされた。",
    options: [
      "Terpaksa harus (tidak ada pilihan lain)",
      "Memilih dengan sukarela",
      "Berhasil menghindari",
      "Menunda tanpa batas waktu",
    ],
    correctIndex: 0,
    explanation:
      "〜を余儀なくされる (wo yoginaku sareru) berarti terpaksa melakukan sesuatu karena keadaan mendesak.",
    lessonId: null,
    audioUrl: null,
  },

  // ======================== BOSS (15 Soal: 3 per tingkat N5–N1) ========================
  {
    id: "q-n5-boss-01",
    jlptLevel: "N5",
    category: "kanji",
    difficulty: "boss",
    prompt: "BOSS N5: Apa arti gabungan Kanji ini?",
    subPrompt: "水曜日 (すいようび)",
    options: ["Hari Selasa", "Hari Rabu", "Hari Kamis", "Hari Jumat"],
    correctIndex: 1,
    explanation: "水 (air) + 曜日 (hari) = 水曜日 (suiyoubi), yaitu Hari Rabu.",
    lessonId: "lesson-kanji-mizu",
    audioUrl: null,
  },
  {
    id: "q-n5-boss-02",
    jlptLevel: "N5",
    category: "grammar",
    difficulty: "boss",
    prompt: "BOSS N5: Lengkapi kalimat 'Saya membaca buku di perpustakaan':",
    subPrompt: "としょかん ( ___ ) ほん を よみます。",
    options: ["に", "へ", "で", "を"],
    correctIndex: 2,
    explanation:
      "Partikel で menandai tempat berlangsungnya suatu aktivitas seperti membaca (よみます).",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n5-boss-03",
    jlptLevel: "N5",
    category: "vocab",
    difficulty: "boss",
    prompt: "BOSS N5: Apa arti kalimat salam ini?",
    subPrompt: "よろしく おねがいします",
    options: [
      "Mohon bantuannya / senang bekerja sama",
      "Permisi, saya mau lewat",
      "Hati-hati di jalan",
      "Selamat makan",
    ],
    correctIndex: 0,
    explanation:
      "よろしくお願いします adalah ungkapan sopan untuk mohon bimbingan, kerja sama, atau bantuan.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n4-boss-01",
    jlptLevel: "N4",
    category: "grammar",
    difficulty: "boss",
    prompt:
      "BOSS N4: Pilih bentuk sopan untuk meminta izin 'Bolehkah saya duduk?':",
    subPrompt: "ここ に すわって ( ___ ) いい です か。",
    options: ["も", "は", "が", "に"],
    correctIndex: 0,
    explanation:
      "Pola [Kata Kerja bentuk-て + もいいですか] digunakan untuk meminta izin.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n4-boss-02",
    jlptLevel: "N4",
    category: "kanji",
    difficulty: "boss",
    prompt: "BOSS N4: Apa arti kosakata berkanji berikut?",
    subPrompt: "勉強する (べんきょうする)",
    options: ["Bekerja", "Belajar", "Berjalan", "Beristirahat"],
    correctIndex: 1,
    explanation: "勉強する (benkyou suru) berarti belajar.",
    lessonId: "lesson-kanji-n4-ben",
    audioUrl: null,
  },
  {
    id: "q-n4-boss-03",
    jlptLevel: "N4",
    category: "vocab",
    difficulty: "boss",
    prompt: "BOSS N4: Apa arti dari kata 'けいけん が ある'?",
    subPrompt: "日本 に いった 経験 が あります。",
    options: [
      "Ingin pergi ke Jepang",
      "Tidak boleh pergi ke Jepang",
      "Pernah memiliki pengalaman pergi ke Jepang",
      "Baru saja pulang dari Jepang",
    ],
    correctIndex: 2,
    explanation:
      "Pola [bentuk-た + ことがあります] atau 経験がある menyatakan pengalaman di masa lalu.",
    lessonId: "lesson-kanji-n4-kei",
    audioUrl: null,
  },
  {
    id: "q-n3-boss-01",
    jlptLevel: "N3",
    category: "grammar",
    difficulty: "boss",
    prompt: "BOSS N3: Makna pola '〜ようにする' pada kalimat ini adalah...",
    subPrompt: "まいにち 漢字 を おぼえる ようにして います。",
    options: [
      "Berpura-pura menghafal Kanji",
      "Sudah lupa cara menghafal Kanji",
      "Berusaha membiasakan diri menghafal Kanji setiap hari",
      "Dilarang menghafal Kanji",
    ],
    correctIndex: 2,
    explanation:
      "〜ようにする menunjukkan usaha sadar untuk membentuk kebiasaan atau menjaga kondisi tertentu.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n3-boss-02",
    jlptLevel: "N3",
    category: "kanji",
    difficulty: "boss",
    prompt: "BOSS N3: Pilih arti paling tepat untuk kata '確かめる':",
    subPrompt: "もう いちど じかん を 確かめます。",
    options: [
      "Memastikan / mengecek ulang",
      "Mengabaikan",
      "Mengulur waktu",
      "Menyembunyikan",
    ],
    correctIndex: 0,
    explanation:
      "確かめる (tashikameru) berarti memastikan atau mengonfirmasi kembali sesuatu.",
    lessonId: "lesson-kanji-n3-kaku",
    audioUrl: null,
  },
  {
    id: "q-n3-boss-03",
    jlptLevel: "N3",
    category: "vocab",
    difficulty: "boss",
    prompt: "BOSS N3: Apa arti dari ungkapan '問題 を 解決する'?",
    subPrompt: "チーム で 問題 を 解決しました。",
    options: [
      "Menambah masalah",
      "Membuat laporan",
      "Menunda rapat",
      "Menyelesaikan masalah",
    ],
    correctIndex: 3,
    explanation:
      "解決する (kaiketsu suru) berarti menyelesaikan atau mencari solusi atas masalah.",
    lessonId: "lesson-kanji-n3-kai",
    audioUrl: null,
  },
  {
    id: "q-n2-boss-01",
    jlptLevel: "N2",
    category: "grammar",
    difficulty: "boss",
    prompt:
      "BOSS N2: Pilih konjungsi yang tepat bermakna 'walaupun / meskipun':",
    subPrompt: "あめ が つよい ( ___ )、イベント は かいさい された。",
    options: ["にもかかわらず", "のおかげで", "にくわえて", "をもとに"],
    correctIndex: 0,
    explanation:
      "にもかかわらず bermakna 'meskipun / walaupun' dalam ragam formal atau tulisan.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n2-boss-02",
    jlptLevel: "N2",
    category: "kanji",
    difficulty: "boss",
    prompt: "BOSS N2: Apa arti dari frasa 'じょうきょう を 把握する'?",
    subPrompt: "最新 の 状況 を 把握して ください。",
    options: [
      "Melupakan kondisi",
      "Memahami dan menguasai situasi terkini",
      "Menghindari tanggung jawab",
      "Menyebarkan rumor",
    ],
    correctIndex: 1,
    explanation:
      "把握する (haaku suru) berarti menggenggam atau memahami informasi/situasi secara menyeluruh.",
    lessonId: "lesson-kanji-n2-ha",
    audioUrl: null,
  },
  {
    id: "q-n2-boss-03",
    jlptLevel: "N2",
    category: "vocab",
    difficulty: "boss",
    prompt: "BOSS N2: Apa arti dari 'けんこう を 維持する'?",
    subPrompt: "運動 で 健康 を 維持して いる。",
    options: [
      "Menurunkan kondisi",
      "Memeriksa jadwal",
      "Mempertahankan / menjaga kesehatan",
      "Mengubah gaya bicara",
    ],
    correctIndex: 2,
    explanation:
      "維持する (iji suru) berarti mempertahankan kondisi yang baik agar terus terjaga.",
    lessonId: "lesson-kanji-n2-i",
    audioUrl: null,
  },
  {
    id: "q-n1-boss-01",
    jlptLevel: "N1",
    category: "kanji",
    difficulty: "boss",
    prompt: "BOSS N1: Apa makna idiom '網羅的 (もうらてき)'?",
    subPrompt: "網羅的 な ちょうさ を おこなった。",
    options: [
      "Bersifat parsial",
      "Bersifat spekulatif",
      "Bersifat rahasia",
      "Menyeluruh dan mencakup semua aspek",
    ],
    correctIndex: 3,
    explanation:
      "網羅的 (mourateki) menggambarkan sesuatu yang komprehensif dan mencakup seluruh bagian.",
    lessonId: "lesson-kanji-n1-mou",
    audioUrl: null,
  },
  {
    id: "q-n1-boss-02",
    jlptLevel: "N1",
    category: "kanji",
    difficulty: "boss",
    prompt: "BOSS N1: Apa arti dari 'にんむ を 遂行する'?",
    subPrompt: "かれ は 困難 な 任務 を 遂行した。",
    options: [
      "Melaksanakan tugas hingga tuntas",
      "Mengembalikan tugas",
      "Mengkritik atasan",
      "Menolak perintah",
    ],
    correctIndex: 0,
    explanation:
      "遂行する (suikou suru) berarti menjalankan dan menuntaskan misi/tugas sampai akhir.",
    lessonId: "lesson-kanji-n1-sui",
    audioUrl: null,
  },
  {
    id: "q-n1-boss-03",
    jlptLevel: "N1",
    category: "grammar",
    difficulty: "boss",
    prompt: "BOSS N1: Pilih makna pola '〜ないではいられない':",
    subPrompt: "その 話 を きいて、わらわ ないではいられない。",
    options: [
      "Tidak boleh tertawa",
      "Tidak bisa menahan diri untuk tidak tertawa",
      "Tidak perlu tertawa",
      "Berhenti tertawa seketika",
    ],
    correctIndex: 1,
    explanation:
      "〜ないではいられない menyatakan dorongan emosi/spontan yang tidak dapat ditahan lagi.",
    lessonId: null,
    audioUrl: null,
  },

  ...N5_EXTRA_QUESTIONS,
  ...N4_EXTRA_QUESTIONS,
  ...N3_EXTRA_QUESTIONS,
  ...N2_EXTRA_QUESTIONS,
  ...N1_EXTRA_QUESTIONS,
  ...BOSS_RAGE_QUESTIONS,
];

export const SEED_SHOP_ITEMS: SeedShopItem[] = [
  // --- 4 Senjata (Weapon) ---
  {
    id: "item-weapon-bokken",
    name: "Bokken Latihan",
    type: "weapon",
    price: 50,
    effect: {
      atkBonus: 4,
      description: "Pedang kayu seimbang untuk pendekar pemula (+4 ATK).",
    },
  },
  {
    id: "item-weapon-wakizashi",
    name: "Wakizashi Baja",
    type: "weapon",
    price: 150,
    effect: {
      atkBonus: 9,
      description: "Pedang pendek tempaan cepat (+9 ATK).",
    },
  },
  {
    id: "item-weapon-katana",
    name: "Katana Bulan Sabit",
    type: "weapon",
    price: 350,
    effect: {
      atkBonus: 16,
      description: "Bilah tajam bercahaya perak (+16 ATK).",
    },
  },
  {
    id: "item-weapon-masamune",
    name: "Katana Aruji",
    type: "weapon",
    price: 700,
    effect: {
      atkBonus: 26,
      description: "Pedang pusaka sang master Nihongo (+26 ATK).",
    },
  },

  // --- 4 Zirah (Armor) ---
  {
    id: "item-armor-haori",
    name: "Haori Tenun",
    type: "armor",
    price: 50,
    effect: {
      defBonus: 3,
      description: "Jubah ringan penahan serangan dasar (+3 DEF).",
    },
  },
  {
    id: "item-armor-do",
    name: "Zirah Bambu",
    type: "armor",
    price: 150,
    effect: {
      defBonus: 7,
      description: "Pelindung dada anyaman bambu berlapis (+7 DEF).",
    },
  },
  {
    id: "item-armor-yoroi",
    name: "Yoroi Merah Crimson",
    type: "armor",
    price: 350,
    effect: {
      defBonus: 13,
      description: "Zirah samurai merah berkekuatan tinggi (+13 DEF).",
    },
  },
  {
    id: "item-armor-shogun",
    name: "Zirah Shogun Agung",
    type: "armor",
    price: 700,
    effect: {
      defBonus: 22,
      description: "Baju zirah legendaris penakluk Boss (+22 DEF).",
    },
  },

  // --- 3 Item Pakai (Consumable) ---
  {
    id: "item-consumable-onigiri",
    name: "Onigiri Hangat",
    type: "consumable",
    price: 25,
    effect: {
      consumableEffect: "heal_hp",
      amount: 40,
      description: "Memulihkan +40 HP secara instan saat bertarung.",
    },
  },
  {
    id: "item-consumable-time-scroll",
    name: "Gulungan Waktu",
    type: "consumable",
    price: 35,
    effect: {
      consumableEffect: "add_time",
      amount: 5,
      description: "Menambah +5 detik pada timer soal yang sedang aktif.",
    },
  },
  {
    id: "item-consumable-furigana-glasses",
    name: "Kacamata Furigana",
    type: "consumable",
    price: 40,
    effect: {
      consumableEffect: "reveal_furigana",
      amount: 1,
      description:
        "Menampilkan petunjuk bacaan/furigana untuk soal Kanji aktif.",
    },
  },
];
