import type { SeedQuestion } from "../seed-data";
import { N1_GRAMMAR_QUESTIONS } from "./n1-grammar";
import { N1_KANJI_QUESTIONS } from "./n1-kanji";
import { N1_VOCAB_QUESTIONS } from "./n1-vocab";

/**
 * 15 soal MCQ tambahan JLPT N1 (q-n1-006..q-n1-020) untuk memastikan pool
 * Multiplayer Co-op Boss Raid & 1v1 Versus memiliki >= 23 soal unik tanpa duplikat.
 */
export const N1_EXTRA_QUESTIONS: SeedQuestion[] = [
  // --- 5 Soal Kanji N1 ---
  {
    id: "q-n1-006",
    jlptLevel: "N1",
    category: "kanji",
    difficulty: "normal",
    prompt: "Bagaimana cara membaca kata berkanji N1 ini?",
    subPrompt: "妥当",
    options: ["datou", "tekitou", "soutou", "kanou"],
    correctIndex: 0,
    explanation: "妥当 (だとう / datou) berarti tepat, layak, atau masuk akal.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-007",
    jlptLevel: "N1",
    category: "kanji",
    difficulty: "normal",
    prompt: "Apa arti dari kosakata berkanji N1 berikut?",
    subPrompt: "把握とは異なる「懸念」(けねん)",
    options: [
      "Keyakinan penuh",
      "Kekhawatiran / kecemasan",
      "Kegembiraan",
      "Kebanggaan",
    ],
    correctIndex: 1,
    explanation:
      "懸念 (kenen) berarti rasa khawatir atau cemas terhadap suatu risiko/kemungkinan.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-008",
    jlptLevel: "N1",
    category: "kanji",
    difficulty: "normal",
    prompt: "Bagaimana cara membaca kata berkanji N1 ini?",
    subPrompt: "簡潔",
    options: ["kankei", "kankoku", "kanketsu", "kanzen"],
    correctIndex: 2,
    explanation:
      "簡潔 (かんけつ / kanketsu) berarti ringkas, padat, dan jelas.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-009",
    jlptLevel: "N1",
    category: "kanji",
    difficulty: "normal",
    prompt: "Apa arti dari kosakata berkanji N1 berikut?",
    subPrompt: "凌駕する (りょうがする)",
    options: [
      "Menyerah tanpa syarat",
      "Meniru secara diam-diam",
      "Mengulang dari awal",
      "Melampaui / mengungguli jauh",
    ],
    correctIndex: 3,
    explanation:
      "凌駕する (ryouga suru) berarti melampaui atau jauh mengungguli pihak lain.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-010",
    jlptLevel: "N1",
    category: "kanji",
    difficulty: "normal",
    prompt: "Bagaimana cara membaca kata berkanji N1 ini?",
    subPrompt: "迅速",
    options: ["jinsoku", "shinsoku", "kensoku", "tensoku"],
    correctIndex: 0,
    explanation:
      "迅速 (じんそく / jinsoku) berarti cepat, sigap, dan tangkas dalam bertindak.",
    lessonId: null,
    audioUrl: null,
  },

  // --- 5 Soal Kosakata N1 ---
  {
    id: "q-n1-011",
    jlptLevel: "N1",
    category: "vocab",
    difficulty: "normal",
    prompt: "Apa arti dari kosakata N1 berikut?",
    subPrompt: "巧妙 (こうみょう)",
    options: [
      "Sangat ceroboh",
      "Cerdik / terampil sekali",
      "Sangat lamban",
      "Biasa saja",
    ],
    correctIndex: 1,
    explanation:
      "巧妙 (koumyou) menggambarkan cara atau teknik yang sangat cerdik dan rapi.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-012",
    jlptLevel: "N1",
    category: "vocab",
    difficulty: "normal",
    prompt: "Apa arti dari kata sifat-na N1 berikut?",
    subPrompt: "壮大 (そうだい)",
    options: [
      "Sempit dan kecil",
      "Gelap dan sunyi",
      "Megah / kolosal",
      "Rapuh",
    ],
    correctIndex: 2,
    explanation: "壮大 (soudai) berarti berskala besar, megah, atau agung.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-013",
    jlptLevel: "N1",
    category: "vocab",
    difficulty: "normal",
    prompt: "Apa arti dari kata kerja N1 berikut?",
    subPrompt: "醸成する (じょうせいする)",
    options: [
      "Menghancurkan seketika",
      "Menyembunyikan jejak",
      "Menyalin dokumen",
      "Menumbuhkan / membentuk suasana bertahap",
    ],
    correctIndex: 3,
    explanation:
      "醸成する (jousei suru) berarti menumbuhkan atmosfer, budaya, atau kesadaran secara perlahan.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-014",
    jlptLevel: "N1",
    category: "vocab",
    difficulty: "normal",
    prompt: "Apa arti dari kosakata N1 berikut?",
    subPrompt: "不可欠 (ふかけつ)",
    options: [
      "Sangat penting / tak tergantikan",
      "Tidak diperlukan lagi",
      "Sulit dipahami",
      "Berbahaya sekali",
    ],
    correctIndex: 0,
    explanation:
      "不可欠 (fukaketsu) berarti mutlak diperlukan dan tidak boleh absen.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-015",
    jlptLevel: "N1",
    category: "vocab",
    difficulty: "normal",
    prompt: "Apa arti dari kosakata N1 berikut?",
    subPrompt: "軋轢 (あつれき)",
    options: [
      "Kerja sama erat",
      "Gesekan / perselisihan antar pihak",
      "Perayaan besar",
      "Perjanjian damai",
    ],
    correctIndex: 1,
    explanation:
      "軋轢 (atsureki) berarti ketegangan atau konflik akibat perbedaan pendapat.",
    lessonId: null,
    audioUrl: null,
  },

  // --- 5 Soal Tata Bahasa N1 ---
  {
    id: "q-n1-016",
    jlptLevel: "N1",
    category: "grammar",
    difficulty: "normal",
    prompt: "Pilih pola N1 bermakna 'tidak peduli / menghiraukan risiko':",
    subPrompt: "きけん を ( ___ )、かれ は ひとり で でかけた。",
    options: ["かぎりに", "よそに", "ものともせず", "かたがた"],
    correctIndex: 2,
    explanation:
      "〜をものともせず berarti tetap melangkah maju tanpa menghiraukan bahaya atau hambatan.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-017",
    jlptLevel: "N1",
    category: "grammar",
    difficulty: "normal",
    prompt: "Pilih pola N1 bermakna 'bukan mustahil bahwa / bisa saja':",
    subPrompt: "じゅんび ぶそく なら、しっぱい する こと も ( ___ )。",
    options: [
      "なりえる",
      "にすぎない",
      "とはかぎらない",
      "ありえないわけではない",
    ],
    correctIndex: 3,
    explanation:
      "〜ないわけではない / ありえないわけではない menyatakan kemungkinan masih ada (bukan sama sekali mustahil).",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-018",
    jlptLevel: "N1",
    category: "grammar",
    difficulty: "normal",
    prompt: "Pilih pola N1 bermakna 'mengesampingkan / tidak memedulikan':",
    subPrompt: "まわりの しんぱい を ( ___ )、かのじょ は ゆめ を おった。",
    options: ["よそに", "ともかく", "かぎりに", "きわまりない"],
    correctIndex: 0,
    explanation:
      "〜をよそに (wo yoso ni) menyatakan tetap bertindak tanpa memedulikan pandangan/kekhawatiran sekitar.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-019",
    jlptLevel: "N1",
    category: "grammar",
    difficulty: "normal",
    prompt:
      "Pilih pola N1 bermakna 'sangat / luar biasa (negatif atau ekstrem)':",
    subPrompt: "たいど が しつれい ( ___ )。",
    options: ["にすぎない", "きわまりない", "どころか", "かたわら"],
    correctIndex: 1,
    explanation:
      "〜きわまりない berarti sangat ekstrem / tidak terkira, umumnya untuk nada tegas/formal.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-020",
    jlptLevel: "N1",
    category: "grammar",
    difficulty: "normal",
    prompt: "Pilih pola N1 bermakna 'tidak mungkin tidak / tentu saja':",
    subPrompt: "しんじん な の だ から、まよう の も ( ___ )。",
    options: ["かたがた", "よそに", "むりもない", "ともなく"],
    correctIndex: 2,
    explanation:
      "〜のも無理もない (no mo muri mo nai) berarti wajar sekali / dapat dimaklumi.",
    lessonId: null,
    audioUrl: null,
  },
  ...N1_KANJI_QUESTIONS,
  ...N1_VOCAB_QUESTIONS,
  ...N1_GRAMMAR_QUESTIONS,
];
