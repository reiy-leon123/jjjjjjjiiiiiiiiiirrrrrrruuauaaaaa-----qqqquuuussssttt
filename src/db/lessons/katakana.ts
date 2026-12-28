import type { SeedLesson } from "./types";

export const KATAKANA_LESSONS: SeedLesson[] = [
  // --- 10 Katakana Dasar Lama (ア–コ) ---
  {
    id: "lesson-kata-a",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ア",
    reading: "a",
    meaning: "Vokal Katakana 'a'",
    mnemonicTrick: "Kepala kapak ('A'xe) tajam yang siap mengayun ke bawah.",
    visualHint:
      "Garis atas menyiku tajam ke kiri bawah, ditopang garis melengkung turun.",
    orderIndex: 101,
  },
  {
    id: "lesson-kata-i",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "イ",
    reading: "i",
    meaning: "Vokal Katakana 'i'",
    mnemonicTrick:
      "Bentuknya seperti huruf 'I' berdiri tegak memakai topi miring.",
    visualHint:
      "Garis diagonal turun ke kiri lalu batang lurus vertikal di tengah.",
    orderIndex: 102,
  },
  {
    id: "lesson-kata-u",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ウ",
    reading: "u",
    meaning: "Vokal Katakana 'u'",
    mnemonicTrick:
      "Atap rumah 'U'kir yang runcing dengan satu cerobong pendek di tengah atas. Beda dari ワ yang tanpa cerobong.",
    visualHint:
      "Tiga goresan tegas: strip vertikal atas + sisi kiri + atap meluncur ke kiri bawah.",
    orderIndex: 103,
  },
  {
    id: "lesson-kata-e",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "エ",
    reading: "e",
    meaning: "Vokal Katakana 'e'",
    mnemonicTrick:
      "Rel besi berbentuk huruf I kapital milik 'E'levator (lift) atau konstruksi jembatan.",
    visualHint:
      "Garis atas pendek, tiang tengah vertikal, alas bawah lebih lebar.",
    orderIndex: 104,
  },
  {
    id: "lesson-kata-o",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "オ",
    reading: "o",
    meaning: "Vokal Katakana 'o'",
    mnemonicTrick:
      "Penyanyi 'O'pera merentangkan kedua tangan sambil melangkahkan satu kaki ke kiri.",
    visualHint:
      "Salib tegak dengan kaki diagonal keluar dari persimpangan ke kiri bawah.",
    orderIndex: 105,
  },
  {
    id: "lesson-kata-ka",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "カ",
    reading: "ka",
    meaning: "Suku kata Katakana 'ka'",
    mnemonicTrick:
      "Sama persis dengan Hiragana 'か', tapi dibuat tajam dan tanpa serpihan di kanan!",
    visualHint: "Sudut tajam berkait dipotong satu garis miring panjang.",
    orderIndex: 106,
  },
  {
    id: "lesson-kata-ki",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "キ",
    reading: "ki",
    meaning: "Suku kata Katakana 'ki'",
    mnemonicTrick:
      "Bagian atas kunci ('KI') dari Hiragana 'き' tanpa pegangan lengkung bawahnya.",
    visualHint: "Dua garis sejajar miring ditembus satu batang panjang miring.",
    orderIndex: 107,
  },
  {
    id: "lesson-kata-ku",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ク",
    reading: "ku",
    meaning: "Suku kata Katakana 'ku'",
    mnemonicTrick:
      "Topi koki ('KU'k / cook) yang miring ke kanan. Beda dari ワ karena sisi kirinya miring, bukan tegak.",
    visualHint: "Goresan pendek ke kiri atas + atap melengkung turun panjang.",
    orderIndex: 108,
  },
  {
    id: "lesson-kata-ke",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ケ",
    reading: "ke",
    meaning: "Suku kata Katakana 'ke'",
    mnemonicTrick:
      "Mirip huruf 'K' yang terbalik dan sedikit miring — langsung ingat 'KE'!",
    visualHint:
      "Goresan kiri pendek, palang horizontal, dan kaki tengah turun melengkung.",
    orderIndex: 109,
  },
  {
    id: "lesson-kata-ko",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "コ",
    reading: "ko",
    meaning: "Suku kata Katakana 'ko'",
    mnemonicTrick:
      "Tiga sisi 'KO'tak yang terbuka di sebelah kiri (sudut siku-siku).",
    visualHint:
      "Atas-kanan menyiku tajam 90 derajat, ditutup garis alas di bawah.",
    orderIndex: 110,
  },

  // --- 36 Katakana Baru (サ–ン) ---
  {
    id: "lesson-kata-sa",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "サ",
    reading: "sa",
    meaning: "Suku kata Katakana 'sa'",
    mnemonicTrick:
      "Pagar pelana ('SA'-ddle) kuda yang kokoh: satu batang panjang di atas dan dua kaki, kaki kanan melengkung.",
    visualHint:
      "Garis horizontal + kaki vertikal kiri pendek + kaki kanan melengkung.",
    orderIndex: 111,
  },
  {
    id: "lesson-kata-shi",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "シ",
    reading: "shi",
    meaning: "Suku kata Katakana 'shi'",
    mnemonicTrick:
      "Wajah tersenyum ('SHI' = senyum) dari kiri ke kanan: dua titik bertumpuk hampir vertikal dan tarikan menyapu ke ATAS. Jangan tertukar dengan ツ!",
    visualHint:
      "Dua goresan pendek mendatar di kiri + goresan panjang menyapu dari kiri-bawah ke kanan-atas.",
    orderIndex: 112,
  },
  {
    id: "lesson-kata-su",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ス",
    reading: "su",
    meaning: "Suku kata Katakana 'su'",
    mnemonicTrick:
      "Seorang peluncur 'SU'-per ski menukik tajam ke kiri sambil menyepak satu kaki ke kanan.",
    visualHint:
      "Atap meluncur ke kiri bawah + satu garis diagonal kecil ke kanan bawah.",
    orderIndex: 113,
  },
  {
    id: "lesson-kata-se",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "セ",
    reading: "se",
    meaning: "Suku kata Katakana 'se'",
    mnemonicTrick:
      "Sama seperti Hiragana 'せ' tetapi lebih kaku dan bersudut — ingat 'SE'-nyum tegas.",
    visualHint:
      "Garis mendatar berkait ke bawah + tiang vertikal kiri berbelok datar.",
    orderIndex: 114,
  },
  {
    id: "lesson-kata-so",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ソ",
    reading: "so",
    meaning: "Suku kata Katakana 'so'",
    mnemonicTrick:
      "Satu jarum jahit ('SO'-w) menusuk dari atas ke bawah. Beda dari ン: titik ソ lebih tegak dan goresan panjangnya turun dari ATAS-kanan ke bawah-kiri.",
    visualHint:
      "Satu goresan pendek turun + satu goresan panjang menukik dari kanan atas ke kiri bawah.",
    orderIndex: 115,
  },
  {
    id: "lesson-kata-ta",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "タ",
    reading: "ta",
    meaning: "Suku kata Katakana 'ta'",
    mnemonicTrick:
      "Mirip kartu 'TA'-rot miring atau potongan tahu yang diberi satu goresan kecil di tengah.",
    visualHint:
      "Garis diagonal pendek kiri + atap melengkung panjang + strip miring di dalam.",
    orderIndex: 116,
  },
  {
    id: "lesson-kata-chi",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "チ",
    reading: "chi",
    meaning: "Suku kata Katakana 'chi'",
    mnemonicTrick:
      "Topi kecil seorang ('CHI'-ef) kepala suku dengan alis tegas dan hidung melengkung ke kiri.",
    visualHint:
      "Goresan pendek miring di atas + garis horizontal + tiang tengah melengkung ke kiri.",
    orderIndex: 117,
  },
  {
    id: "lesson-kata-tsu",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ツ",
    reading: "tsu",
    meaning: "Suku kata Katakana 'tsu'",
    mnemonicTrick:
      "Tiga tetes air 'TSU'-nami jatuh dari ATAS ke bawah. Beda dari シ: dua titik ツ berjajar mendatar dan goresan panjangnya turun ke kiri bawah.",
    visualHint:
      "Dua goresan pendek tegak berjajar di atas + satu goresan panjang turun dari kanan atas.",
    orderIndex: 118,
  },
  {
    id: "lesson-kata-te",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "テ",
    reading: "te",
    meaning: "Suku kata Katakana 'te'",
    mnemonicTrick:
      "Tiang 'TE'-lepon tinggi dengan dua palang kabel di atas dan satu tiang melengkung di bawah.",
    visualHint:
      "Garis pendek di atas, garis panjang di bawahnya, lalu kaki tengah turun ke kiri.",
    orderIndex: 119,
  },
  {
    id: "lesson-kata-to",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ト",
    reading: "to",
    meaning: "Suku kata Katakana 'to'",
    mnemonicTrick:
      "Tiang 'TO'-tem kokoh dengan satu ranting kecil mencuat ke kanan.",
    visualHint:
      "Satu garis vertikal lurus + satu goresan diagonal pendek ke kanan bawah.",
    orderIndex: 120,
  },
  {
    id: "lesson-kata-na",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ナ",
    reading: "na",
    meaning: "Suku kata Katakana 'na'",
    mnemonicTrick:
      "Pisau ('NA'-if / knife) sederhana yang menyilang miring di tengah.",
    visualHint:
      "Satu garis horizontal + satu garis vertikal yang melengkung ke kiri di bawah.",
    orderIndex: 121,
  },
  {
    id: "lesson-kata-ni",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ニ",
    reading: "ni",
    meaning: "Suku kata Katakana 'ni'",
    mnemonicTrick:
      "Dua ('NI' dalam bahasa Jepang = 2) garis horizontal sejajar, bawah lebih panjang.",
    visualHint:
      "Garis atas pendek sejajar dengan garis alas bawah yang lebih lebar.",
    orderIndex: 122,
  },
  {
    id: "lesson-kata-nu",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ヌ",
    reading: "nu",
    meaning: "Suku kata Katakana 'nu'",
    mnemonicTrick:
      "Sama seperti ujung sumpit pada 'ス' tapi strip kanan menyilang penuh membentuk 'X' — ingat 'NU'-dle.",
    visualHint:
      "Atap meluncur ke kiri bawah + garis diagonal menyilang penuh dari kiri tengah ke kanan bawah.",
    orderIndex: 123,
  },
  {
    id: "lesson-kata-ne",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ネ",
    reading: "ne",
    meaning: "Suku kata Katakana 'ne'",
    mnemonicTrick:
      "Sarang burung ('NE'-st) di atas cabang pohon yang bertumpu pada satu tiang kuat.",
    visualHint:
      "Titik atas + bentuk zigzag ke kiri + tiang vertikal tengah + kaki kanan.",
    orderIndex: 124,
  },
  {
    id: "lesson-kata-no",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ノ",
    reading: "no",
    meaning: "Suku kata Katakana 'no'",
    mnemonicTrick:
      "Tebasan pedang 'NO'-s (slash) tunggal miring tajam dari kanan atas ke kiri bawah.",
    visualHint: "Satu goresan diagonal melengkung lembut ke kiri bawah.",
    orderIndex: 125,
  },
  {
    id: "lesson-kata-ha",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ハ",
    reading: "ha",
    meaning: "Suku kata Katakana 'ha'",
    mnemonicTrick:
      "Atap gubuk atau huruf 'H' yang terbuka lebar seperti mulut sedang tertawa 'HA!'.",
    visualHint:
      "Dua garis miring terbuka ke bawah dan tidak saling menyentuh di atas.",
    orderIndex: 126,
  },
  {
    id: "lesson-kata-hi",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ヒ",
    reading: "hi",
    meaning: "Suku kata Katakana 'hi'",
    mnemonicTrick:
      "Seseorang tersenyum menyeringai 'HI-hi!' dengan satu gigi tajam mengarah ke kiri atas.",
    visualHint:
      "Garis pendek miring ke kiri atas + huruf 'L' membulat di sudut kanan.",
    orderIndex: 127,
  },
  {
    id: "lesson-kata-fu",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "フ",
    reading: "fu",
    meaning: "Suku kata Katakana 'fu'",
    mnemonicTrick:
      "Sudut atap gunung 'FU'-ji yang tajam — cukup satu goresan siku melengkung ke kiri bawah.",
    visualHint:
      "Garis horizontal atas langsung turun melengkung tajam ke kiri bawah.",
    orderIndex: 128,
  },
  {
    id: "lesson-kata-he",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ヘ",
    reading: "he",
    meaning: "Suku kata Katakana 'he'",
    mnemonicTrick:
      "Identik dengan Hiragana 'へ' — gunung lancip mengarah ke langit ('HE'-aven).",
    visualHint: "Satu goresan naik pendek lalu turun panjang ke kanan.",
    orderIndex: 129,
  },
  {
    id: "lesson-kata-ho",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ホ",
    reading: "ho",
    meaning: "Suku kata Katakana 'ho'",
    mnemonicTrick:
      "Salib suci 'HO'-ly dengan dua titik cahaya kecil di kiri dan kanan bawah.",
    visualHint:
      "Tanda tambah '+' bertiang bawah berkait, diapit dua goresan miring bawah.",
    orderIndex: 130,
  },
  {
    id: "lesson-kata-ma",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "マ",
    reading: "ma",
    meaning: "Suku kata Katakana 'ma'",
    mnemonicTrick:
      "Garis sudut tajam yang mengarah ke bawah seperti topeng 'MA'-sk ninja.",
    visualHint:
      "Garis horizontal menukik miring ke bawah + satu goresan pendek menyentuh ujungnya.",
    orderIndex: 131,
  },
  {
    id: "lesson-kata-mi",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ミ",
    reading: "mi",
    meaning: "Suku kata Katakana 'mi'",
    mnemonicTrick:
      "Tiga garis cakar atau tiga balok 'MI'-e tersusun bertingkat miring ke kanan.",
    visualHint:
      "Tiga goresan pendek diagonal sejajar turun dari kiri ke kanan.",
    orderIndex: 132,
  },
  {
    id: "lesson-kata-mu",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ム",
    reading: "mu",
    meaning: "Suku kata Katakana 'mu'",
    mnemonicTrick:
      "Bentuk hidung sapi yang siap berteriak 'MU'-uu dengan satu titik pengunci di kanan.",
    visualHint:
      "Garis diagonal kiri membelok datar ke kanan + strip kecil di kanan bawah.",
    orderIndex: 133,
  },
  {
    id: "lesson-kata-me",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "メ",
    reading: "me",
    meaning: "Suku kata Katakana 'me'",
    mnemonicTrick:
      "Bekas luka 'X' melintang dekat mata ('ME' dalam bahasa Jepang = mata).",
    visualHint:
      "Garis panjang miring ke kiri bawah disilang satu garis pendek diagonal.",
    orderIndex: 134,
  },
  {
    id: "lesson-kata-mo",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "モ",
    reading: "mo",
    meaning: "Suku kata Katakana 'mo'",
    mnemonicTrick:
      "Dua garis horizontal seperti Hiragana 'も' tapi versi robotik bersiku.",
    visualHint:
      "Dua garis sejajar atas + garis vertikal tengah membelok datar di alas.",
    orderIndex: 135,
  },
  {
    id: "lesson-kata-ya",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ヤ",
    reading: "ya",
    meaning: "Suku kata Katakana 'ya'",
    mnemonicTrick:
      "Persis versi kaku dari Hiragana 'や' tanpa titik — cepat diingat sebagai 'YA'!",
    visualHint:
      "Garis miring atas berkait tajam + satu batang miring lurus di tengah.",
    orderIndex: 136,
  },
  {
    id: "lesson-kata-yu",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ユ",
    reading: "yu",
    meaning: "Suku kata Katakana 'yu'",
    mnemonicTrick:
      "Bentuk kait besi atau huruf U menyamping seperti 'U'-boat (dibaca 'YU').",
    visualHint:
      "Sudut 'コ' di atas + garis alas bawah yang menjulur panjang ke kiri dan kanan.",
    orderIndex: 137,
  },
  {
    id: "lesson-kata-yo",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ヨ",
    reading: "yo",
    meaning: "Suku kata Katakana 'yo'",
    mnemonicTrick:
      "Huruf 'E' besar yang menghadap ke kiri — sapa temanmu: 'YO!'",
    visualHint:
      "Siku kotak terbuka di kiri dengan tiga garis mendatar sejajar.",
    orderIndex: 138,
  },
  {
    id: "lesson-kata-ra",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ラ",
    reading: "ra",
    meaning: "Suku kata Katakana 'ra'",
    mnemonicTrick:
      "Topi kecil melayang di atas kursi santai untuk ber-'RA'-keting.",
    visualHint: "Satu garis pendek atas + bentuk sudut 'フ' di bawahnya.",
    orderIndex: 139,
  },
  {
    id: "lesson-kata-ri",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "リ",
    reading: "ri",
    meaning: "Suku kata Katakana 'ri'",
    mnemonicTrick:
      "Mirip Hiragana 'り' versi tajam: batang kiri pendek tegak, kanan lebih panjang melengkung.",
    visualHint:
      "Dua garis vertikal berdampingan, kanan lebih panjang ke bawah kiri.",
    orderIndex: 140,
  },
  {
    id: "lesson-kata-ru",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ル",
    reading: "ru",
    meaning: "Suku kata Katakana 'ru'",
    mnemonicTrick:
      "Dua akar pohon ('RU'-ot) yang tumbuh turun ke tanah dan mencuat ke kanan.",
    visualHint:
      "Garis kiri melengkung ke kiri + garis kanan turun lalu mencuat tajam ke kanan atas.",
    orderIndex: 141,
  },
  {
    id: "lesson-kata-re",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "レ",
    reading: "re",
    meaning: "Suku kata Katakana 're'",
    mnemonicTrick:
      "Tanda centang tajam yang langsung mengarah ke atas kanan — bersiap 'RE'-ady!",
    visualHint: "Satu goresan turun lurus lalu memantul miring ke kanan atas.",
    orderIndex: 142,
  },
  {
    id: "lesson-kata-ro",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ロ",
    reading: "ro",
    meaning: "Suku kata Katakana 'ro'",
    mnemonicTrick:
      "Kotak 'RO'-bot sempurna empat sisi tertutup (persis seperti kanji 口).",
    visualHint: "Persegi empat tertutup: kiri, atas-kanan, lalu alas bawah.",
    orderIndex: 143,
  },
  {
    id: "lesson-kata-wa",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ワ",
    reading: "wa",
    meaning: "Suku kata Katakana 'wa'",
    mnemonicTrick:
      "Bentuk gelas 'WA'-ter (air) tanpa tutup atas. Beda dari ウ (punya strip atas) dan ク (sisi kiri miring).",
    visualHint:
      "Tiang kiri pendek tegak + garis atas menyambung melengkung turun ke kiri bawah.",
    orderIndex: 144,
  },
  {
    id: "lesson-kata-wo",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ヲ",
    reading: "wo / o",
    meaning: "Suku kata Katakana 'wo' (jarang dipakai, dibaca 'o')",
    mnemonicTrick:
      "Dua garis horizontal atas seperti 'フ' yang dibelah oleh garis datar di tengah — wow 'WO'!",
    visualHint:
      "Garis atas meluncur ke bawah kiri + garis horizontal pendek di tengah.",
    orderIndex: 145,
  },
  {
    id: "lesson-kata-n",
    category: "katakana",
    jlptLevel: "BASIC",
    symbol: "ン",
    reading: "n",
    meaning: "Konsonan sengau akhir Katakana 'n'",
    mnemonicTrick:
      "Satu mata mengedip sambil menyapu senyum ke ATAS kanan. Beda dari ソ: titik ン mendatar dan goresan panjangnya menyapu dari KIRI-bawah ke KANAN-atas.",
    visualHint:
      "Satu goresan pendek mendatar di kiri atas + goresan panjang menyapu naik ke kanan.",
    orderIndex: 146,
  },
];
