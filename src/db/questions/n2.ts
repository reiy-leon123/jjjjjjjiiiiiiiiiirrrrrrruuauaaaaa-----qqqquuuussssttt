import type { SeedQuestion } from "../seed-data";
import { N2_GRAMMAR_QUESTIONS } from "./n2-grammar";
import { N2_KANJI_QUESTIONS } from "./n2-kanji";
import { N2_VOCAB_QUESTIONS } from "./n2-vocab";

/**
 * 15 soal MCQ tambahan JLPT N2 (q-n2-006..q-n2-020) untuk memastikan pool
 * Multiplayer Co-op Boss Raid & 1v1 Versus memiliki >= 23 soal unik tanpa duplikat.
 */
export const N2_EXTRA_QUESTIONS: SeedQuestion[] = [
  // --- 5 Soal Kanji N2 ---
  {
    id: "q-n2-006",
    jlptLevel: "N2",
    category: "kanji",
    difficulty: "normal",
    prompt: "Bagaimana cara membaca kata berkanji N2 ini?",
    subPrompt: "影響",
    options: ["eikyou", "eisei", "kagehibiki", "eizou"],
    correctIndex: 0,
    explanation:
      "影響 (えいきょう / eikyou) berarti pengaruh atau dampak terhadap sesuatu.",
    lessonId: "lesson-kanji-n2-ei-shadow",
    audioUrl: null,
  },
  {
    id: "q-n2-007",
    jlptLevel: "N2",
    category: "kanji",
    difficulty: "normal",
    prompt: "Apa arti dari kosakata berkanji N2 berikut?",
    subPrompt: "確認 (かくにん)",
    options: [
      "Pembatalan mendadak",
      "Konfirmasi / pengecekan ulang",
      "Perubahan jadwal",
      "Penolakan resmi",
    ],
    correctIndex: 1,
    explanation:
      "確認 (kakunin) berarti memastikan atau mengonfirmasi kebenaran suatu hal.",
    lessonId: "lesson-kanji-n3-kaku",
    audioUrl: null,
  },
  {
    id: "q-n2-008",
    jlptLevel: "N2",
    category: "kanji",
    difficulty: "normal",
    prompt: "Bagaimana cara membaca kata berkanji N2 ini?",
    subPrompt: "効率",
    options: ["kouritsu", "kousatsu", "kouryou", "kouraku"],
    correctIndex: 0,
    explanation:
      "効率 (こうりつ / kouritsu) berarti efisiensi dalam kerja atau proses.",
    lessonId: "lesson-kanji-n2-kou-effect",
    audioUrl: null,
  },
  {
    id: "q-n2-009",
    jlptLevel: "N2",
    category: "kanji",
    difficulty: "normal",
    prompt: "Apa arti dari kata berkanji N2 berikut?",
    subPrompt: "批判 (ひはん)",
    options: ["Pujian", "Dukungan", "Kritik", "Ringkasan"],
    correctIndex: 2,
    explanation:
      "批判 (hihan) berarti kritik atau penilaian tajam terhadap suatu pendapat/tindakan.",
    lessonId: "lesson-kanji-n2-hi-critique",
    audioUrl: null,
  },
  {
    id: "q-n2-010",
    jlptLevel: "N2",
    category: "kanji",
    difficulty: "normal",
    prompt: "Bagaimana cara membaca kata berkanji N2 ini?",
    subPrompt: "現象",
    options: ["genjitsu", "genzai", "genin", "genshou"],
    correctIndex: 3,
    explanation:
      "現象 (げんしょう / genshou) berarti fenomena atau gejala yang tampak.",
    lessonId: "lesson-kanji-n2-shou-elephant",
    audioUrl: null,
  },

  // --- 5 Soal Kosakata N2 ---
  {
    id: "q-n2-011",
    jlptLevel: "N2",
    category: "vocab",
    difficulty: "normal",
    prompt: "Apa arti dari kosakata N2 berikut?",
    subPrompt: "普及 (ふきゅう)",
    options: [
      "Penyebaran luas / menjadi umum",
      "Penyusutan drastis",
      "Penundaan sementara",
      "Penyimpanan rahasia",
    ],
    correctIndex: 0,
    explanation:
      "普及 (fukyuu) berarti penyebaran luas suatu teknologi, budaya, atau barang.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n2-012",
    jlptLevel: "N2",
    category: "vocab",
    difficulty: "normal",
    prompt: "Apa arti dari kata sifat-na N2 berikut?",
    subPrompt: "曖昧 (あいまい)",
    options: [
      "Sangat tegas",
      "Samar-samar / tidak jelas",
      "Sangat cepat",
      "Ramah tamah",
    ],
    correctIndex: 1,
    explanation: "曖昧 (aimai) berarti ambigu, samar-samar, atau tidak tegas.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n2-013",
    jlptLevel: "N2",
    category: "vocab",
    difficulty: "normal",
    prompt: "Apa arti dari kosakata N2 berikut?",
    subPrompt: "節約 (せつやく)",
    options: ["Pemborosan", "Peminjaman", "Penghematan", "Pengiriman"],
    correctIndex: 2,
    explanation:
      "節約 (setsuyaku) berarti menghemat uang, waktu, energi, atau sumber daya.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n2-014",
    jlptLevel: "N2",
    category: "vocab",
    difficulty: "normal",
    prompt: "Apa arti dari kata kerja N2 berikut?",
    subPrompt: "克服する (こくふくする)",
    options: [
      "Menghindari masalah",
      "Menunda keputusan",
      "Menyalahkan orang lain",
      "Mengatasi / menaklukkan kesulitan",
    ],
    correctIndex: 3,
    explanation:
      "克服する (kokufuku suru) berarti berhasil mengatasi kesulitan atau kelemahan.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n2-015",
    jlptLevel: "N2",
    category: "vocab",
    difficulty: "normal",
    prompt: "Apa arti dari kosakata N2 berikut?",
    subPrompt: "柔軟 (じゅうなん)",
    options: [
      "Fleksibel / luwes",
      "Kaku dan keras",
      "Tua dan rapuh",
      "Mahal dan langka",
    ],
    correctIndex: 0,
    explanation:
      "柔軟 (juunan) berarti fleksibel, lentur, baik secara fisik maupun pola pikir.",
    lessonId: null,
    audioUrl: null,
  },

  // --- 5 Soal Tata Bahasa N2 ---
  {
    id: "q-n2-016",
    jlptLevel: "N2",
    category: "grammar",
    difficulty: "normal",
    prompt: "Pilih pola N2 bermakna 'berdasarkan / merujuk pada':",
    subPrompt: "ちょうさ の けっか ( ___ )、あたらしい ほうしん を きめた。",
    options: ["にもかかわらず", "にもとづいて", "にくわえて", "にたいして"],
    correctIndex: 1,
    explanation:
      "〜に基づいて (ni motozuite) menyatakan tindakan dilakukan berdasarkan data atau fakta.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n2-017",
    jlptLevel: "N2",
    category: "grammar",
    difficulty: "normal",
    prompt: "Pilih pola N2 bermakna 'selain itu / ditambah lagi':",
    subPrompt: "かれ は えいご ( ___ )、ちゅうごくご も はなせる。",
    options: ["にかかわらず", "につれて", "にくわえて", "にすぎない"],
    correctIndex: 2,
    explanation:
      "〜に加えて (ni kuwaete) dipakai untuk menambahkan fakta atau kemampuan lain.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n2-018",
    jlptLevel: "N2",
    category: "grammar",
    difficulty: "normal",
    prompt: "Pilih pola N2 bermakna 'hanya / sekadar':",
    subPrompt: "それ は ただ の うわさ ( ___ )。",
    options: ["にすぎない", "にほかならない", "にかぎらない", "にともなわない"],
    correctIndex: 0,
    explanation:
      "〜にすぎない (ni suginai) menyatakan sesuatu hanyalah hal kecil atau sekadar itu saja.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n2-019",
    jlptLevel: "N2",
    category: "grammar",
    difficulty: "normal",
    prompt: "Pilih pola N2 bermakna 'demi / sebagai tanggapan atas':",
    subPrompt: "しつもん ( ___ )、ていねい に こたえた。",
    options: ["をもとに", "をめぐって", "をきっかけに", "にたいして"],
    correctIndex: 3,
    explanation:
      "〜に対して (ni taishite) menunjukkan objek atau pihak yang menjadi sasaran sikap/jawaban.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n2-020",
    jlptLevel: "N2",
    category: "grammar",
    difficulty: "normal",
    prompt: "Pilih pola N2 bermakna 'terlepas dari / tanpa memandang':",
    subPrompt: "ねんれい や せいべつ ( ___ )、だれ でも さんか できます。",
    options: ["にともなって", "にかかわらず", "のおかげで", "をもとに"],
    correctIndex: 1,
    explanation:
      "〜にかかわらず (ni kakawarazu) menyatakan kondisi berlaku tanpa memandang perbedaan.",
    lessonId: null,
    audioUrl: null,
  },
  ...N2_KANJI_QUESTIONS,
  ...N2_VOCAB_QUESTIONS,
  ...N2_GRAMMAR_QUESTIONS,
];
