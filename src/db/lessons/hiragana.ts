import type { SeedLesson } from "./types";

export const HIRAGANA_LESSONS: SeedLesson[] = [
  // --- 15 Hiragana Dasar Lama (あ–そ) ---
  {
    id: "lesson-hira-a",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "あ",
    reading: "a",
    meaning: "Vokal 'a' (seperti 'a' pada 'api')",
    mnemonicTrick:
      "Bayangkan apel ('A'pel) yang tertusuk salib kecil di atasnya lalu melingkar di bawah.",
    visualHint:
      "Garis silang di atas + lengkungan bulat mirip huruf 'a' kecil.",
    orderIndex: 1,
  },
  {
    id: "lesson-hira-i",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "い",
    reading: "i",
    meaning: "Vokal 'i' (seperti 'i' pada 'ikan')",
    mnemonicTrick:
      "Dua ekor 'I'kan belut berenang sejajar: yang kiri sedikit lebih panjang dengan kait kecil.",
    visualHint: "Dua garis melengkung berdampingan, kiri berkait ke atas.",
    orderIndex: 2,
  },
  {
    id: "lesson-hira-u",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "う",
    reading: "u",
    meaning: "Vokal 'u' (bibir rileks, tidak terlalu monyong)",
    mnemonicTrick:
      "Telinga seseorang yang menoleh ke samping saat mendengar suara 'Uuu...!'",
    visualHint: "Topi pendek di atas lengkungan menyerupai daun telinga kanan.",
    orderIndex: 3,
  },
  {
    id: "lesson-hira-e",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "え",
    reading: "e",
    meaning: "Vokal 'e' (seperti 'e' pada 'ekor')",
    mnemonicTrick:
      "Seekor burung 'E'lang aneh yang berlari ke kanan sambil merentangkan sayapnya.",
    visualHint: "Coretan kecil di atas garis zigzag mirip huruf 'Z' berekor.",
    orderIndex: 4,
  },
  {
    id: "lesson-hira-o",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "お",
    reading: "o",
    meaning: "Vokal 'o' (seperti 'o' pada 'orang')",
    mnemonicTrick:
      "Pemain golf memukul bola 'O' sampai terbang ke kanan atas (titik kecil di sisi kanan).",
    visualHint: "Mirip 'あ' tetapi punya titik terpisah di kanan atas.",
    orderIndex: 5,
  },
  {
    id: "lesson-hira-ka",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "か",
    reading: "ka",
    meaning: "Suku kata 'ka'",
    mnemonicTrick:
      "Bilah pedang 'KA'tana memotong bambu sampai satu serpihan terpental ke kanan.",
    visualHint:
      "Lengkungan berkait dipotong garis miring + satu goresan di kanan.",
    orderIndex: 6,
  },
  {
    id: "lesson-hira-ki",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "き",
    reading: "ki",
    meaning: "Suku kata 'ki'",
    mnemonicTrick:
      "Bentuknya mirip kunci tua ('KI' / key) dengan dua gerigi di atas dan pegangan lengkung di bawah.",
    visualHint:
      "Dua garis mendatar ditembus miring, lalu kurva setengah lingkaran di bawah.",
    orderIndex: 7,
  },
  {
    id: "lesson-hira-ku",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "く",
    reading: "ku",
    meaning: "Suku kata 'ku'",
    mnemonicTrick:
      "Paruh burung 'KU'tilang yang terbuka ke kanan membentuk tanda lebih kecil (<).",
    visualHint: "Satu goresan bersudut tajam mengarah ke kiri (<).",
    orderIndex: 8,
  },
  {
    id: "lesson-hira-ke",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "け",
    reading: "ke",
    meaning: "Suku kata 'ke'",
    mnemonicTrick:
      "Tong kayu 'KE'g (barel) dengan sisi kiri tegak dan tutup berpalang di kanan.",
    visualHint: "Garis vertikal kiri + tanda silang melengkung di kanan.",
    orderIndex: 9,
  },
  {
    id: "lesson-hira-ko",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "こ",
    reading: "ko",
    meaning: "Suku kata 'ko'",
    mnemonicTrick:
      "Dua ekor ikan 'KO'i berenang berlawanan arah di kolam: satu di atas, satu di bawah.",
    visualHint: "Dua garis lengkung horizontal sejajar atas-bawah.",
    orderIndex: 10,
  },
  {
    id: "lesson-hira-sa",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "さ",
    reading: "sa",
    meaning: "Suku kata 'sa'",
    mnemonicTrick:
      "Mirip kunci 'き', tapi 'SA'tu gerigi saja di atas (ingat: SA = SAtu garis mendatar).",
    visualHint: "Satu garis mendatar ditembus miring + lengkungan bawah.",
    orderIndex: 11,
  },
  {
    id: "lesson-hira-shi",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "し",
    reading: "shi",
    meaning: "Suku kata 'shi'",
    mnemonicTrick:
      "Mata kail pancing untuk menangkap 'SI' ikan, melengkung mulus ke kanan seperti huruf J terbalik.",
    visualHint: "Satu garis turun lurus lalu melengkung lembut ke kanan atas.",
    orderIndex: 12,
  },
  {
    id: "lesson-hira-su",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "す",
    reading: "su",
    meaning: "Suku kata 'su'",
    mnemonicTrick:
      "Ayunan ('SU'ing) melingkar sekali di tengah lalu menjuntai ke bawah.",
    visualHint:
      "Garis datar di atas, garis turun membentuk simpul kecil lalu melengkung ke kiri.",
    orderIndex: 13,
  },
  {
    id: "lesson-hira-se",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "せ",
    reading: "se",
    meaning: "Suku kata 'se'",
    mnemonicTrick:
      "Orang sedang 'SE'nyum lebar memperlihatkan gigi depan yang menonjol di tengah.",
    visualHint:
      "Garis horizontal panjang dipotong dua garis vertikal, kiri membelok ke kanan.",
    orderIndex: 14,
  },
  {
    id: "lesson-hira-so",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "そ",
    reading: "so",
    meaning: "Suku kata 'so'",
    mnemonicTrick:
      "Jahitan benang ('SO'w / menjahit) zigzag di atas lalu menyambung lengkungan 'C' di bawah.",
    visualHint:
      "Satu goresan kontinu: huruf Z kecil di atas, busur C di bawah.",
    orderIndex: 15,
  },

  // --- 31 Hiragana Baru (た–ん) ---
  {
    id: "lesson-hira-ta",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "た",
    reading: "ta",
    meaning: "Suku kata 'ta'",
    mnemonicTrick:
      "Terlihat persis seperti huruf 't' ditambah huruf 'a' di kanannya — langsung terbaca 'TA'!",
    visualHint:
      "Salib miring di kiri + dua garis lengkung mirip 'こ' di kanan.",
    orderIndex: 16,
  },
  {
    id: "lesson-hira-chi",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "ち",
    reading: "chi",
    meaning: "Suku kata 'chi'",
    mnemonicTrick:
      "Angka 5 yang gemuk seperti seorang pemandu sorak ('CHI'-erleader) melompat gembira.",
    visualHint:
      "Garis mendatar di atas ditembus garis yang melingkar mirip angka 5.",
    orderIndex: 17,
  },
  {
    id: "lesson-hira-tsu",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "つ",
    reading: "tsu",
    meaning: "Suku kata 'tsu'",
    mnemonicTrick:
      "Gelombang 'TSU'nami raksasa yang menggulung dari kiri ke kanan lalu menukik turun.",
    visualHint: "Satu goresan busur besar melengkung ke kanan bawah.",
    orderIndex: 18,
  },
  {
    id: "lesson-hira-te",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "て",
    reading: "te",
    meaning: "Suku kata 'te'",
    mnemonicTrick:
      "Pegang gagang 'TE'ko panas — atap datar di atas lalu lengkungan pegangan ke bawah.",
    visualHint: "Satu goresan: garis mendatar atas lalu kurva huruf 'C'.",
    orderIndex: 19,
  },
  {
    id: "lesson-hira-to",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "と",
    reading: "to",
    meaning: "Suku kata 'to'",
    mnemonicTrick:
      "Sebuah duri tajam menancap di jari kaki ('TO'-e) — jarum miring menyentuh lengkungan.",
    visualHint: "Garis miring kecil turun mengenai busur huruf 'C' besar.",
    orderIndex: 20,
  },
  {
    id: "lesson-hira-na",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "な",
    reading: "na",
    meaning: "Suku kata 'na'",
    mnemonicTrick:
      "Biarawati ('NA'-n) berdoa di depan salib kecil dengan pita terikat di kanan bawah.",
    visualHint: "Salib kecil kiri atas + titik kanan atas + simpul bawah.",
    orderIndex: 21,
  },
  {
    id: "lesson-hira-ni",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "に",
    reading: "ni",
    meaning: "Suku kata 'ni'",
    mnemonicTrick:
      "Jarum ('NI'-edle) berdiri tegak di kiri dan dua utas benang ('こ') di sebelahnya.",
    visualHint:
      "Garis vertikal berkait di kiri + dua lengkungan horizontal di kanan.",
    orderIndex: 22,
  },
  {
    id: "lesson-hira-nu",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "ぬ",
    reading: "nu",
    meaning: "Suku kata 'nu'",
    mnemonicTrick:
      "Dua sumpit menyilang menggulung mi ('NU'-dle) dengan satu simpul bundar di ekornya.",
    visualHint: "Mirip 'め' tetapi di ujung kanan bawah punya simpul bundar.",
    orderIndex: 23,
  },
  {
    id: "lesson-hira-ne",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "ね",
    reading: "ne",
    meaning: "Suku kata 'ne'",
    mnemonicTrick:
      "Kucing ('NE'-ko) duduk dekat tiang pagar sambil menggulung ekornya membentuk simpul.",
    visualHint:
      "Tiang vertikal kiri + zigzag yang berakhir simpul kanan bawah.",
    orderIndex: 24,
  },
  {
    id: "lesson-hira-no",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "の",
    reading: "no",
    meaning: "Suku kata 'no'",
    mnemonicTrick:
      "Rambu larangan dilarang masuk ('NO' entry) yang melingkar penuh dalam satu tarikan.",
    visualHint:
      "Satu goresan melingkar dari tengah atas memutar searah jarum jam.",
    orderIndex: 25,
  },
  {
    id: "lesson-hira-ha",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "は",
    reading: "ha",
    meaning: "Suku kata 'ha' (juga dibaca 'wa' sebagai partikel)",
    mnemonicTrick:
      "Terlihat seperti huruf 'H' berdiri di samping angka 2 — tertawa 'HA-ha-ha!'",
    visualHint:
      "Garis vertikal kiri + garis mendatar dan simpul ekor kanan bawah.",
    orderIndex: 26,
  },
  {
    id: "lesson-hira-hi",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "ひ",
    reading: "hi",
    meaning: "Suku kata 'hi'",
    mnemonicTrick:
      "Senyuman lebar seseorang yang terkikik 'HI-hi-hi!' sambil meringis.",
    visualHint:
      "Satu goresan membentuk kantong/huruf U lebar bertelinga di kiri-kanan.",
    orderIndex: 27,
  },
  {
    id: "lesson-hira-fu",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "ふ",
    reading: "fu",
    meaning: "Suku kata 'fu' (antara 'fu' dan 'hu')",
    mnemonicTrick:
      "Gunung 'FU'-ji yang puncaknya tertutup awan kecil di atas dan dua batu di kiri-kanan.",
    visualHint:
      "Titik kecil di atas, lengkungan di tengah, dua goresan di kiri-kanan bawah.",
    orderIndex: 28,
  },
  {
    id: "lesson-hira-he",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "へ",
    reading: "he",
    meaning: "Suku kata 'he' (juga dibaca 'e' sebagai partikel)",
    mnemonicTrick:
      "Seperti gunung lancip atau panah mengarah ke langit 'HE'-aven — bentuknya sama dengan Katakana!",
    visualHint: "Satu goresan naik pendek lalu turun panjang ke kanan.",
    orderIndex: 29,
  },
  {
    id: "lesson-hira-ho",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "ほ",
    reading: "ho",
    meaning: "Suku kata 'ho'",
    mnemonicTrick:
      "Mirip 'は', tetapi punya dua palang mendatar di atas seperti topi 'HO' ho ho Santa.",
    visualHint:
      "Garis vertikal kiri + dua garis mendatar kanan + simpul ekor bawah.",
    orderIndex: 30,
  },
  {
    id: "lesson-hira-ma",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "ま",
    reading: "ma",
    meaning: "Suku kata 'ma'",
    mnemonicTrick:
      "Tiang 'MA'-skot (bendera) dengan dua palang layar horizontal dan simpul tali di bawah.",
    visualHint:
      "Dua garis mendatar ditembus tiang vertikal yang membentuk simpul bawah.",
    orderIndex: 31,
  },
  {
    id: "lesson-hira-mi",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "み",
    reading: "mi",
    meaning: "Suku kata 'mi'",
    mnemonicTrick: "Mirip angka 21 — ingat ulang tahun ke-21 'MI'-likku!",
    visualHint:
      "Angka 2 kecil bersimpul kiri bawah lalu disilang garis miring di kanan.",
    orderIndex: 32,
  },
  {
    id: "lesson-hira-mu",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "む",
    reading: "mu",
    meaning: "Suku kata 'mu'",
    mnemonicTrick:
      "Seekor sapi ('MU'-uu) sedang melingkar duduk sambil mengibaskan ekor ke kanan atas.",
    visualHint:
      "Salib bersimpul tengah, membelok jauh ke kanan atas + titik kecil.",
    orderIndex: 33,
  },
  {
    id: "lesson-hira-me",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "め",
    reading: "me",
    meaning: "Suku kata 'me'",
    mnemonicTrick:
      "Garis bulu dan kelopak 'ME' (mata) yang saling menyilang, tanpa simpul di ujung seperti 'ぬ'.",
    visualHint:
      "Mirip 'ぬ' tetapi ujung kanan bawah langsung berhenti tanpa simpul.",
    orderIndex: 34,
  },
  {
    id: "lesson-hira-mo",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "も",
    reading: "mo",
    meaning: "Suku kata 'mo'",
    mnemonicTrick:
      "Kail pancing ('し') diberi dua umpan cacing — jadi bisa dapat ikan 'MO'-re (lebih banyak)!",
    visualHint: "Lengkungan huruf 'J' dari atas ditembus dua garis mendatar.",
    orderIndex: 35,
  },
  {
    id: "lesson-hira-ya",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "や",
    reading: "ya",
    meaning: "Suku kata 'ya'",
    mnemonicTrick:
      "Tanduk dan kepala hewan 'YA'-k berbulu dengan satu garis miring di kiri sebagai leher.",
    visualHint:
      "Lengkungan atas berkait + titik kecil kanan atas + garis miring kiri.",
    orderIndex: 36,
  },
  {
    id: "lesson-hira-yu",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "ゆ",
    reading: "yu",
    meaning: "Suku kata 'yu'",
    mnemonicTrick:
      "Seekor ikan paus 'YU' (ikan berenang) yang melingkar di dalam kolam dengan satu sirip vertikal.",
    visualHint:
      "Garis turun berbelok melingkari kanan + garis vertikal memotong tengah.",
    orderIndex: 37,
  },
  {
    id: "lesson-hira-yo",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "よ",
    reading: "yo",
    meaning: "Suku kata 'yo'",
    mnemonicTrick:
      "Tali mainan 'YO'-yo yang menggantung lurus ke bawah dari tangan lalu berputar di dasar.",
    visualHint:
      "Garis mendatar pendek di kanan atas + tiang turun bersimpul kiri bawah.",
    orderIndex: 38,
  },
  {
    id: "lesson-hira-ra",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "ら",
    reading: "ra",
    meaning: "Suku kata 'ra'",
    mnemonicTrick:
      "Telinga kelinci ('RA'-bbit) di atas dan angka 5 besar sebagai tubuh duduknya.",
    visualHint:
      "Strip miring kecil di atas + lengkungan mirip angka 5 di bawah.",
    orderIndex: 39,
  },
  {
    id: "lesson-hira-ri",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "り",
    reading: "ri",
    meaning: "Suku kata 'ri'",
    mnemonicTrick:
      "Dua 'RI'-ak (batang alang-alang) di tepi sungai: kiri berkait kecil, kanan lebih panjang.",
    visualHint:
      "Mirip 'い' tetapi lebih ramping, tegak, dan sisi kanan lebih panjang.",
    orderIndex: 40,
  },
  {
    id: "lesson-hira-ru",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "る",
    reading: "ru",
    meaning: "Suku kata 'ru'",
    mnemonicTrick:
      "Angka 3 yang kakinya digulung membentuk 'RU'-mah siput (simpul kecil di ujung bawah).",
    visualHint:
      "Mirip 'ろ' tetapi memiliki simpul lingkaran kecil di kanan bawah.",
    orderIndex: 41,
  },
  {
    id: "lesson-hira-re",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "れ",
    reading: "re",
    meaning: "Suku kata 're'",
    mnemonicTrick:
      "Tiang vertikal dengan pita yang berkibar keluar ke kanan saat berlari ('RE'-lay).",
    visualHint:
      "Mirip 'ね' tetapi ujung kanan bawah mencuat terbuka ke kanan atas.",
    orderIndex: 42,
  },
  {
    id: "lesson-hira-ro",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "ろ",
    reading: "ro",
    meaning: "Suku kata 'ro'",
    mnemonicTrick:
      "Angka 3 polos tanpa simpul — ingat 'RO'-ad (jalan mulus tanpa putaran).",
    visualHint: "Satu goresan kontinu persis seperti angka 3 terbuka.",
    orderIndex: 43,
  },
  {
    id: "lesson-hira-wa",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "わ",
    reading: "wa",
    meaning: "Suku kata 'wa'",
    mnemonicTrick:
      "Lebah ('WA'-sp) berdengung dari tiang vertikal lalu membentuk perut bulat di sebelah kanan.",
    visualHint:
      "Mirip 'ね' dan 'れ' tetapi kanan berakhir lengkungan bulat polos.",
    orderIndex: 44,
  },
  {
    id: "lesson-hira-wo",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "を",
    reading: "wo / o",
    meaning: "Partikel objek 'o' (ditulis 'wo')",
    mnemonicTrick:
      "Seorang pesenam berteriak 'WO-o!' saat melangkah melewati huruf 'C' besar di bawah.",
    visualHint:
      "Garis mendatar atas + garis menukik miring + busur 'C' besar bawah.",
    orderIndex: 45,
  },
  {
    id: "lesson-hira-n",
    category: "hiragana",
    jlptLevel: "BASIC",
    symbol: "ん",
    reading: "n",
    meaning: "Konsonan sengau akhir 'n'",
    mnemonicTrick:
      "Bentuknya sangat mirip huruf latin 'h' atau 'n' tulisan tangan miring — langsung ingat 'N'!",
    visualHint:
      "Satu goresan turun miring lalu naik melengkung seperti huruf 'n'.",
    orderIndex: 46,
  },
];
