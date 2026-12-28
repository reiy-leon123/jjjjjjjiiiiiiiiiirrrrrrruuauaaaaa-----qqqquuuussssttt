import type { SeedLesson } from "./types";

export const KANJI_N5_LESSONS_A: SeedLesson[] = [
  // --- 10 Kanji N5 Dasar Lama (orderIndex 201..210) ---
  {
    id: "lesson-kanji-hi",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "日",
    reading: "hi / nichi / jitsu",
    meaning: "Matahari / Hari",
    mnemonicTrick:
      "Jendela kotak yang membingkai sinar matahari pagi terbelah garis horizon di tengah.",
    visualHint:
      "Persegi panjang vertikal dengan satu garis horizontal di tengah.",
    orderIndex: 201,
  },
  {
    id: "lesson-kanji-tsuki",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "月",
    reading: "tsuki / getsu / gatsu",
    meaning: "Bulan",
    mnemonicTrick:
      "Bulan sabit yang melengkung ke kiri bawah dengan dua garis kawah di dalamnya.",
    visualHint:
      "Kaki kiri melengkung keluar, dua garis mendatar di bagian atas.",
    orderIndex: 202,
  },
  {
    id: "lesson-kanji-ka",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "火",
    reading: "hi / ka",
    meaning: "Api",
    mnemonicTrick:
      "Bentuk orang (人) yang kedua tangannya memercikkan bunga api di kiri dan kanan!",
    visualHint: "Kanji orang '人' diapit dua percikan kecil di kiri dan kanan.",
    orderIndex: 203,
  },
  {
    id: "lesson-kanji-mizu",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "水",
    reading: "mizu / sui",
    meaning: "Air",
    mnemonicTrick:
      "Aliran sungai di tengah dengan cipratan air memancar ke sisi kiri dan kanan.",
    visualHint:
      "Garis vertikal berkait di tengah + bentuk '>' di kiri dan '<' di kanan.",
    orderIndex: 204,
  },
  {
    id: "lesson-kanji-ki",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "木",
    reading: "ki / moku",
    meaning: "Pohon / Kayu",
    mnemonicTrick:
      "Batang pohon tegak, dahan mendatar di atas, dan dua akar menjalar ke kiri-kanan bawah.",
    visualHint:
      "Tanda tambah '+' dengan dua garis miring ke bawah dari pusatnya.",
    orderIndex: 205,
  },
  {
    id: "lesson-kanji-kane",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "金",
    reading: "kane / kin",
    meaning: "Emas / Uang / Logam",
    mnemonicTrick:
      "Atap tambang di atas melindungi bongkahan emas berkilau (dua titik kecil) di bawah tanah.",
    visualHint:
      "Atap segitiga '人' di atas huruf 王 ditambah dua titik di kiri-kanan bawah.",
    orderIndex: 206,
  },
  {
    id: "lesson-kanji-tsuchi",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "土",
    reading: "tsuchi / do",
    meaning: "Tanah",
    mnemonicTrick:
      "Tunas kecil (tanda +) yang tumbuh kokoh di atas permukaan tanah datar yang panjang di bawah.",
    visualHint:
      "Garis mendatar atas lebih pendek daripada alas tanah di bawah.",
    orderIndex: 207,
  },
  {
    id: "lesson-kanji-yama",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "山",
    reading: "yama / san",
    meaning: "Gunung",
    mnemonicTrick:
      "Tiga puncak pegunungan dengan puncak tertinggi tepat di tengah.",
    visualHint:
      "Tiang tengah paling tinggi, diapit dua sisi lebih pendek dan alas datar.",
    orderIndex: 208,
  },
  {
    id: "lesson-kanji-kawa",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "川",
    reading: "kawa / sen",
    meaning: "Sungai",
    mnemonicTrick:
      "Tiga arus air sungai mengalir beriringan dari atas ke bawah.",
    visualHint:
      "Tiga garis vertikal sejajar; garis paling kiri melengkung lembut ke kiri.",
    orderIndex: 209,
  },
  {
    id: "lesson-kanji-hito",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "人",
    reading: "hito / jin / nin",
    meaning: "Orang / Manusia",
    mnemonicTrick:
      "Siluet dua kaki manusia yang sedang melangkah berjalan ke depan.",
    visualHint: "Dua garis miring saling menopang membentuk huruf V terbalik.",
    orderIndex: 210,
  },

  // --- Angka & Satuan (orderIndex 211..224) ---
  {
    id: "lesson-kanji-n5-ichi",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "一",
    reading: "ichi / hito(tsu)",
    meaning: "Satu",
    mnemonicTrick: "Satu garis mendatar saja — melambangkan angka 1.",
    visualHint: "Satu goresan horizontal lurus dari kiri ke kanan.",
    orderIndex: 211,
  },
  {
    id: "lesson-kanji-n5-ni",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "二",
    reading: "ni / futa(tsu)",
    meaning: "Dua",
    mnemonicTrick:
      "Dua garis mendatar bertumpuk rapi; atas lebih pendek agar terlihat stabil seperti piramida.",
    visualHint: "Dua goresan horizontal sejajar, garis bawah lebih panjang.",
    orderIndex: 212,
  },
  {
    id: "lesson-kanji-n5-san",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "三",
    reading: "san / mit(tsu)",
    meaning: "Tiga",
    mnemonicTrick:
      "Tiga tingkat kue lapis: atas sedang, tengah paling pendek, bawah paling lebar.",
    visualHint: "Tiga goresan horizontal bertingkat dari atas ke bawah.",
    orderIndex: 213,
  },
  {
    id: "lesson-kanji-n5-yon",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "四",
    reading: "yon / shi / yot(tsu)",
    meaning: "Empat",
    mnemonicTrick:
      "Kotak jendela empat sudut dengan tirai terbuka di bagian dalam (dua kaki kecil).",
    visualHint: "Kotak luar persegi panjang berisi kaki 儿 lalu ditutup bawah.",
    orderIndex: 214,
  },
  {
    id: "lesson-kanji-n5-go",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "五",
    reading: "go / itsu(tsu)",
    meaning: "Lima",
    mnemonicTrick:
      "Bentuknya mirip angka 5 digital dengan atap dan alas mendatar yang kokoh.",
    visualHint:
      "Garis atas, tiang miring ke bawah, siku tengah, dan alas lebar.",
    orderIndex: 215,
  },
  {
    id: "lesson-kanji-n5-roku",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "六",
    reading: "roku / mut(tsu)",
    meaning: "Enam",
    mnemonicTrick:
      "Bayangkan orang bertopi lebar yang berdiri dengan dua kaki terbuka sambil berhitung enam.",
    visualHint: "Titik atas + garis mendatar + dua kaki diagonal di bawah.",
    orderIndex: 216,
  },
  {
    id: "lesson-kanji-n5-nana",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "七",
    reading: "nana / shichi / nana(tsu)",
    meaning: "Tujuh",
    mnemonicTrick:
      "Angka 7 yang dibalik menghadap ke kanan dan dicoret sedikit miring di tengah.",
    visualHint: "Garis miring mendatar ditembus huruf 'L' berkait ke atas.",
    orderIndex: 217,
  },
  {
    id: "lesson-kanji-n5-hachi",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "八",
    reading: "hachi / yat(tsu)",
    meaning: "Delapan",
    mnemonicTrick:
      "Jalan terbuka ke bawah seperti angka 8 yang terbelah dua — simbol keberuntungan di Jepang.",
    visualHint: "Dua goresan miring terbuka melebar ke kiri-kanan bawah.",
    orderIndex: 218,
  },
  {
    id: "lesson-kanji-n5-kyuu",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "九",
    reading: "kyuu / ku / kokono(tsu)",
    meaning: "Sembilan",
    mnemonicTrick:
      "Seseorang membungkuk tajam sambil melompat rintangan setinggi 9 meter!",
    visualHint:
      "Garis diagonal kiri dipotong kurva siku berkait ke kanan atas.",
    orderIndex: 219,
  },
  {
    id: "lesson-kanji-n5-juu",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "十",
    reading: "juu / too",
    meaning: "Sepuluh",
    mnemonicTrick:
      "Tanda tambah '+' sempurna — ingat dua tangan dengan 10 jari disilangkan.",
    visualHint: "Satu garis mendatar dipotong tegak lurus garis vertikal.",
    orderIndex: 220,
  },
  {
    id: "lesson-kanji-n5-hyaku",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "百",
    reading: "hyaku / byaku / pyaku",
    meaning: "Seratus",
    mnemonicTrick:
      "Satu (一) lembar di atas warna putih (白) — bayangkan selembar uang kertas bernilai seratus.",
    visualHint: "Garis atas + strip miring pendek + kotak 白 di bawahnya.",
    orderIndex: 221,
  },
  {
    id: "lesson-kanji-n5-sen",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "千",
    reading: "sen / chi",
    meaning: "Seribu",
    mnemonicTrick:
      "Angka sepuluh (十) diberi topi miring di atas — nilainya melonjak menjadi seribu!",
    visualHint:
      "Goresan miring pendek di puncak + palang mendatar + tiang tengah.",
    orderIndex: 222,
  },
  {
    id: "lesson-kanji-n5-man",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "万",
    reading: "man / ban",
    meaning: "Sepuluh ribu",
    mnemonicTrick:
      "Seperti tanda atap datar dengan tiang melengkung menahan beban sepuluh ribu koin.",
    visualHint:
      "Garis atas panjang + siku kanan berkait + garis miring ke kiri.",
    orderIndex: 223,
  },
  {
    id: "lesson-kanji-n5-en",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "円",
    reading: "en / maru(i)",
    meaning: "Yen / Lingkaran / Bulat",
    mnemonicTrick:
      "Bingkai gerbang toko tempat harga barang selalu tertera dalam mata uang yen.",
    visualHint:
      "Bingkai luar terbuka bawah dengan pembagi tengah vertikal-horizontal.",
    orderIndex: 224,
  },

  // --- Waktu & Kalender (orderIndex 225..236) ---
  {
    id: "lesson-kanji-n5-toshi",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "年",
    reading: "toshi / nen",
    meaning: "Tahun",
    mnemonicTrick:
      "Satu kali panen padi dalam setahun: batang tegak dengan tiga rak gabah bertingkat.",
    visualHint:
      "Goresan miring kiri atas + dua palang bertingkat + tiang tengah.",
    orderIndex: 225,
  },
  {
    id: "lesson-kanji-n5-toki",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "時",
    reading: "toki / ji",
    meaning: "Waktu / Jam",
    mnemonicTrick:
      "Matahari (日) bergerak di atas kuil (寺) — orang dahulu membaca waktu dari bayangan kuil.",
    visualHint: "Kanji 日 kecil di kiri + kanji kuil 寺 di kanan.",
    orderIndex: 226,
  },
  {
    id: "lesson-kanji-n5-fun",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "分",
    reading: "fun / pun / wa(keru)",
    meaning: "Menit / Membagi",
    mnemonicTrick:
      "Pisau (刀) membelah sesuatu menjadi delapan (八) bagian — membagi waktu menjadi menit.",
    visualHint: "Atap 八 di atas + kanji pisau 刀 di bawah.",
    orderIndex: 227,
  },
  {
    id: "lesson-kanji-n5-han",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "半",
    reading: "han / naka(ba)",
    meaning: "Setengah",
    mnemonicTrick:
      "Sebuah objek dibagi persis menjadi dua bagian simetris oleh garis vertikal di tengah.",
    visualHint: "Dua titik atas + dua garis mendatar + tiang tengah panjang.",
    orderIndex: 228,
  },
  {
    id: "lesson-kanji-n5-mai",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "毎",
    reading: "mai",
    meaning: "Setiap",
    mnemonicTrick:
      "Ibu (母) memakai topi kerja setiap hari tanpa pernah libur.",
    visualHint: "Atap miring pendek di atas + bentuk ibu 母 di bawah.",
    orderIndex: 229,
  },
  {
    id: "lesson-kanji-n5-ima",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "今",
    reading: "ima / kon",
    meaning: "Sekarang",
    mnemonicTrick:
      "Atap besar menaungi jarum jam kecil di bawahnya — fokuslah pada saat ini.",
    visualHint: "Atap 人 besar + garis pendek tengah + siku miring bawah.",
    orderIndex: 230,
  },
  {
    id: "lesson-kanji-n5-saki",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "先",
    reading: "saki / sen",
    meaning: "Sebelumnya / Depan / Duluan",
    mnemonicTrick:
      "Sepasang kaki (儿) melangkah di bawah tanah (土) mendahului orang lain.",
    visualHint:
      "Strip miring kiri + bentuk salib bertingkat + dua kaki 儿 bawah.",
    orderIndex: 231,
  },
  {
    id: "lesson-kanji-n5-go-noon",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "午",
    reading: "go",
    meaning: "Tengah hari / Siang (午前・午後)",
    mnemonicTrick:
      "Tiang jam matahari tepat tegak di tengah saat tengah hari — bentuknya mirip kanji sapi 牛 tanpa tanduk menembus.",
    visualHint:
      "Strip miring kiri atas + dua garis mendatar + tiang tengah dari bawah garis atas.",
    orderIndex: 232,
  },
  {
    id: "lesson-kanji-n5-mae",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "前",
    reading: "mae / zen",
    meaning: "Depan / Sebelum",
    mnemonicTrick:
      "Menyiapkan potongan daging (月) dengan pisau (刂) di atas meja di depanmu.",
    visualHint:
      "Dua titik + garis mendatar + bulan 月 di kiri bawah + pisau 刂 kanan.",
    orderIndex: 233,
  },
  {
    id: "lesson-kanji-n5-ato",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "後",
    reading: "ato / ushi(ro) / go",
    meaning: "Belakang / Sesudah",
    mnemonicTrick:
      "Langkah kaki pelan (彳) yang mengikuti benang (糸) di belakang rombongan.",
    visualHint:
      "Radikal 彳 di kiri + komponen 幺 di atas dan langkah 夂 di bawah.",
    orderIndex: 234,
  },
  {
    id: "lesson-kanji-n5-aida",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "間",
    reading: "aida / ma / kan",
    meaning: "Di antara / Jarak / Waktu",
    mnemonicTrick:
      "Cahaya matahari (日) menyelinap tepat di antara celah pintu gerbang (門).",
    visualHint: "Kanji gerbang 門 di luar memeluk kanji matahari 日 di tengah.",
    orderIndex: 235,
  },
  {
    id: "lesson-kanji-n5-shuu",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "週",
    reading: "shuu",
    meaning: "Minggu / Pekan",
    mnemonicTrick:
      "Berputar mengelilingi (周) sepanjang jalan waktu (辶) — satu putaran penuh adalah 1 minggu.",
    visualHint:
      "Komponen 周 di kanan atas ditopang radikal jalan 辶 di kiri-bawah.",
    orderIndex: 236,
  },

  // --- Arah & Posisi (orderIndex 237..246) ---
  {
    id: "lesson-kanji-n5-ue",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "上",
    reading: "ue / a(geru) / jou",
    meaning: "Atas / Naik",
    mnemonicTrick:
      "Garis dasar panjang di bawah, dan bendera kecil menunjuk ke ATAS.",
    visualHint:
      "Tiang vertikal di atas alas datar dengan cabang pendek ke kanan.",
    orderIndex: 237,
  },
  {
    id: "lesson-kanji-n5-shita",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "下",
    reading: "shita / sa(geru) / ka",
    meaning: "Bawah / Turun",
    mnemonicTrick:
      "Garis atas seperti langit-langit, dan panah kecil menunjuk ke BAWAH.",
    visualHint:
      "Garis mendatar atas + tiang turun dengan cabang pendek ke kanan.",
    orderIndex: 238,
  },
  {
    id: "lesson-kanji-n5-naka",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "中",
    reading: "naka / chuu",
    meaning: "Tengah / Dalam",
    mnemonicTrick:
      "Sebuah anak panah menancap tepat di tengah-tengah sasaran kotak.",
    visualHint:
      "Persegi panjang mendatar dibelah satu tiang vertikal di pusat.",
    orderIndex: 239,
  },
  {
    id: "lesson-kanji-n5-soto",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "外",
    reading: "soto / gai",
    meaning: "Luar / Asing",
    mnemonicTrick:
      "Pada malam hari (夕), orang keluar ke luar rumah untuk meramal (卜) melihat bintang.",
    visualHint: "Kanji malam 夕 di kiri + tanda tegak bercabang ト di kanan.",
    orderIndex: 240,
  },
  {
    id: "lesson-kanji-n5-migi",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "右",
    reading: "migi / u / yuu",
    meaning: "Kanan",
    mnemonicTrick: "Tangan kanan dipakai untuk menyuap makanan ke mulut (口).",
    visualHint:
      "Garis miring panjang + mendatar di atas + kotak 口 di kanan bawah.",
    orderIndex: 241,
  },
  {
    id: "lesson-kanji-n5-hidari",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "左",
    reading: "hidari / sa",
    meaning: "Kiri",
    mnemonicTrick:
      "Tangan kiri membantu memegang penggaris/alat kerja pertukangan (工).",
    visualHint: "Mirip 右 tetapi bagian bawahnya adalah huruf 工 (bukan 口).",
    orderIndex: 242,
  },
  {
    id: "lesson-kanji-n5-higashi",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "東",
    reading: "higashi / tou",
    meaning: "Timur",
    mnemonicTrick:
      "Matahari (日) terbit di balik pepohonan (木) — itulah arah timur.",
    visualHint: "Kanji pohon 木 ditembus kotak matahari 日 tepat di tengahnya.",
    orderIndex: 243,
  },
  {
    id: "lesson-kanji-n5-nishi",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "西",
    reading: "nishi / sei / sai",
    meaning: "Barat",
    mnemonicTrick:
      "Burung kembali ke sarangnya di sebelah barat saat matahari mulai terbenam.",
    visualHint: "Garis atas + kotak lebar berisi dua kaki melengkung ke dalam.",
    orderIndex: 244,
  },
  {
    id: "lesson-kanji-n5-minami",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "南",
    reading: "minami / nan",
    meaning: "Selatan",
    mnemonicTrick:
      "Tenda hangat bertiang salib (十) menghadap selatan supaya terkena sinar matahari.",
    visualHint: "Salib 十 di atas kotak terbuka berisi bentuk uang/tunas 羊.",
    orderIndex: 245,
  },
  {
    id: "lesson-kanji-n5-kita",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "北",
    reading: "kita / hoku",
    meaning: "Utara",
    mnemonicTrick:
      "Dua orang duduk saling membelakangi untuk berlindung dari angin dingin dari arah utara.",
    visualHint: "Sisi kiri menghadap ke kiri, sisi kanan mirip katakana ヒ.",
    orderIndex: 246,
  },

  // --- Keluarga Awal (orderIndex 247..250) ---
  {
    id: "lesson-kanji-n5-ko",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "子",
    reading: "ko / shi",
    meaning: "Anak",
    mnemonicTrick:
      "Seorang bayi/anak kecil sedang merentangkan kedua tangannya minta digendong.",
    visualHint:
      "Kait kepala di atas + tiang melengkung + satu palang tangan mendatar.",
    orderIndex: 247,
  },
  {
    id: "lesson-kanji-n5-onna",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "女",
    reading: "onna / jo / me",
    meaning: "Perempuan / Wanita",
    mnemonicTrick:
      "Siluet perempuan anggun yang duduk bersimpuh dengan kedua tangan terlipat.",
    visualHint:
      "Sudut 'く' bertumpu di kiri + garis diagonal kanan + palang atas.",
    orderIndex: 248,
  },
  {
    id: "lesson-kanji-n5-otoko",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "男",
    reading: "otoko / dan / nan",
    meaning: "Laki-laki / Pria",
    mnemonicTrick:
      "Orang yang mengerahkan tenaga (力) bekerja keras di sawah (田).",
    visualHint: "Kanji sawah 田 di atas + kanji kekuatan 力 di bawah.",
    orderIndex: 249,
  },
  {
    id: "lesson-kanji-n5-chichi",
    category: "kanji",
    jlptLevel: "N5",
    symbol: "父",
    reading: "chichi / fu",
    meaning: "Ayah",
    mnemonicTrick:
      "Dua goresan menyilang seperti kumis tegas atau dua alat kerja yang selalu dipegang ayah.",
    visualHint:
      "Dua garis miring terbuka di atas + tanda silang 'X' besar di bawah.",
    orderIndex: 250,
  },
];
