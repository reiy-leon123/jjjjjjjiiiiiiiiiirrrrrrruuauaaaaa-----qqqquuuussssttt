import type { KanjiReadingGuide } from "./kanji-readings-types";

export const KANJI_READING_GUIDES_N3_F: Record<string, KanjiReadingGuide> = {
  "lesson-kanji-n3-suwaru": {
    kunyomi: [
      {
        kana: "すわ.る",
        romaji: "suwa.ru",
        examples: [
          { word: "座る", reading: "すわる", meaning: "Duduk" },
          {
            word: "座り心地",
            reading: "すわりごこち",
            meaning: "Kenyamanan duduk",
          },
        ],
        sentence: {
          jp: "空いている席に座ってください。",
          reading: "あいているせきにすわってください。",
          meaning: "Silakan duduk di kursi yang kosong.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ザ",
        romaji: "za",
        examples: [
          { word: "座席", reading: "ざせき", meaning: "Tempat duduk / Kursi" },
          {
            word: "正座",
            reading: "せいざ",
            meaning: "Duduk bersimpuh (seiza)",
          },
        ],
        sentence: {
          jp: "窓側の座席を予約しました。",
          reading: "まどがわのざせきをよやくしました。",
          meaning: "Saya sudah memesan kursi di dekat jendela.",
        },
      },
    ],
  },
  "lesson-kanji-n3-oru": {
    kunyomi: [
      {
        kana: "お.る",
        romaji: "o.ru",
        examples: [
          { word: "折る", reading: "おる", meaning: "Melipat / Mematahkan" },
          { word: "折り紙", reading: "おりがみ", meaning: "Origami" },
        ],
        sentence: {
          jp: "子どもと一緒に折り紙で鶴を折りました。",
          reading: "こどもといっしょにおりがみでつるをおりました。",
          meaning: "Saya melipat burung bangau dengan origami bersama anak.",
        },
      },
      {
        kana: "お.れる",
        romaji: "o.reru",
        examples: [
          { word: "折れる", reading: "おれる", meaning: "Patah / Terlipat" },
        ],
        sentence: {
          jp: "強い風で庭の木の枝が折れました。",
          reading: "つよいかぜでにわのきのえだがおれました。",
          meaning: "Dahan pohon di halaman patah karena angin kencang.",
        },
      },
    ],
    onyomi: [
      {
        kana: "セツ",
        romaji: "setsu",
        examples: [
          { word: "骨折", reading: "こっせつ", meaning: "Patah tulang" },
          { word: "右折", reading: "うせつ", meaning: "Belok kanan" },
        ],
        sentence: {
          jp: "次の交差点を右折してください。",
          reading: "つぎのこうさてんをうせつしてください。",
          meaning: "Silakan belok kanan di persimpangan berikutnya.",
        },
      },
    ],
  },
  "lesson-kanji-n3-yaku-bake": {
    kunyomi: [
      {
        kana: "や.く",
        romaji: "ya.ku",
        examples: [
          { word: "焼く", reading: "やく", meaning: "Memanggang / Membakar" },
          { word: "焼き肉", reading: "やきにく", meaning: "Daging panggang" },
        ],
        sentence: {
          jp: "今夜は家族みんなで焼き肉を食べに行きます。",
          reading: "こんやはかぞくみんなでやきにくをたべにいきます。",
          meaning:
            "Malam ini saya pergi makan daging panggang bersama keluarga.",
        },
      },
      {
        kana: "や.ける",
        romaji: "ya.keru",
        examples: [
          {
            word: "焼ける",
            reading: "やける",
            meaning: "Terpanggang / Terbakar",
          },
          {
            word: "日焼け",
            reading: "ひやけ",
            meaning: "Kulit terbakar matahari",
          },
        ],
        sentence: {
          jp: "おいしそうなパンが焼けましたよ。",
          reading: "おいしそうなパンがやけましたよ。",
          meaning: "Roti yang tampak lezat sudah matang dipanggang, lho.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ショウ",
        romaji: "shou",
        examples: [
          { word: "燃焼", reading: "ねんしょう", meaning: "Pembakaran" },
          { word: "全焼", reading: "ぜんしょう", meaning: "Terbakar habis" },
        ],
        sentence: {
          jp: "古い工場が火事で全焼したそうです。",
          reading: "ふるいこうじょうがかじでぜんしょうしたそうです。",
          meaning: "Katanya pabrik tua itu terbakar habis karena kebakaran.",
        },
      },
    ],
  },
  "lesson-kanji-n3-niru": {
    kunyomi: [
      {
        kana: "に.る",
        romaji: "ni.ru",
        examples: [
          { word: "煮る", reading: "にる", meaning: "Merebus / Memasak" },
          { word: "煮物", reading: "にもの", meaning: "Masakan rebusan" },
        ],
        sentence: {
          jp: "野菜を弱火でじっくり煮てください。",
          reading: "やさいをよわびでじっくりにてください。",
          meaning: "Silakan rebus sayurannya perlahan dengan api kecil.",
        },
      },
      {
        kana: "に.える",
        romaji: "ni.eru",
        examples: [
          { word: "煮える", reading: "にえる", meaning: "Matang direbus" },
        ],
        sentence: {
          jp: "じゃがいもが柔らかく煮えました。",
          reading: "じゃがいもがやわらかくにえました。",
          meaning: "Kentangnya sudah empuk dan matang direbus.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シャ",
        romaji: "sha",
        examples: [
          {
            word: "煮沸",
            reading: "しゃふつ",
            meaning: "Merebus hingga mendidih (sterilisasi)",
          },
        ],
        sentence: {
          jp: "赤ちゃんのおもちゃを煮沸して消毒します。",
          reading: "あかちゃんのおもちゃをしゃふつしてしょうどくします。",
          meaning: "Saya mensterilkan mainan bayi dengan cara merebusnya.",
        },
      },
    ],
  },
  "lesson-kanji-n3-haku-sweep": {
    kunyomi: [
      {
        kana: "は.く",
        romaji: "ha.ku",
        examples: [{ word: "掃く", reading: "はく", meaning: "Menyapu" }],
        sentence: {
          jp: "毎朝玄関の前をほうきで掃きます。",
          reading: "まいあさげんかんのまえをほうきではきます。",
          meaning: "Setiap pagi saya menyapu depan pintu masuk dengan sapu.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ソウ",
        romaji: "sou",
        examples: [
          { word: "掃除", reading: "そうじ", meaning: "Bersih-bersih" },
          { word: "掃除機", reading: "そうじき", meaning: "Penyedot debu" },
        ],
        sentence: {
          jp: "日曜日は部屋をきれいに掃除します。",
          reading: "にちようびはへやをきれいにそうじします。",
          meaning: "Pada hari Minggu saya membersihkan kamar hingga rapi.",
        },
      },
    ],
  },
  "lesson-kanji-n3-nozoku": {
    kunyomi: [
      {
        kana: "のぞ.く",
        romaji: "nozo.ku",
        examples: [
          {
            word: "除く",
            reading: "のぞく",
            meaning: "Menghilangkan / Kecuali",
          },
          { word: "取り除く", reading: "とりのぞく", meaning: "Menyingkirkan" },
        ],
        sentence: {
          jp: "日曜日を除いて毎日営業しています。",
          reading: "にちようびをのぞいてまいにちえいぎょうしています。",
          meaning: "Kami buka setiap hari kecuali hari Minggu.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ジョ",
        romaji: "jo",
        examples: [
          { word: "掃除", reading: "そうじ", meaning: "Bersih-bersih" },
          { word: "削除", reading: "さくじょ", meaning: "Menghapus (data)" },
        ],
        sentence: {
          jp: "不要なメールは全部削除しました。",
          reading: "ふようなメールはぜんぶさくじょしました。",
          meaning: "Saya sudah menghapus semua email yang tidak diperlukan.",
        },
      },
    ],
  },
  "lesson-kanji-n3-hirou": {
    kunyomi: [
      {
        kana: "ひろ.う",
        romaji: "hiro.u",
        examples: [{ word: "拾う", reading: "ひろう", meaning: "Memungut" }],
        sentence: {
          jp: "道に落ちていた財布を拾って警察に届けました。",
          reading: "みちにおちていたさいふをひろってけいさつにとどけました。",
          meaning:
            "Saya memungut dompet yang jatuh di jalan lalu menyerahkannya ke polisi.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シュウ",
        romaji: "shuu",
        examples: [
          {
            word: "拾得物",
            reading: "しゅうとくぶつ",
            meaning: "Barang temuan",
          },
          {
            word: "収拾",
            reading: "しゅうしゅう",
            meaning: "Mengendalikan / Merapikan situasi",
          },
        ],
        sentence: {
          jp: "駅に拾得物がたくさん届いています。",
          reading: "えきにしゅうとくぶつがたくさんとどいています。",
          meaning: "Banyak barang temuan yang diserahkan ke stasiun.",
        },
      },
    ],
  },
  "lesson-kanji-n3-suteru": {
    kunyomi: [
      {
        kana: "す.てる",
        romaji: "su.teru",
        examples: [
          { word: "捨てる", reading: "すてる", meaning: "Membuang" },
          { word: "使い捨て", reading: "つかいすて", meaning: "Sekali pakai" },
        ],
        sentence: {
          jp: "燃えるゴミは火曜日に捨ててください。",
          reading: "もえるゴミはかようびにすててください。",
          meaning: "Silakan buang sampah yang mudah terbakar pada hari Selasa.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シャ",
        romaji: "sha",
        examples: [
          {
            word: "取捨",
            reading: "しゅしゃ",
            meaning: "Memilah dan membuang",
          },
          {
            word: "四捨五入",
            reading: "ししゃごにゅう",
            meaning: "Pembulatan angka",
          },
        ],
        sentence: {
          jp: "大切な情報だけを選んで取捨しましょう。",
          reading: "たいせつなじょうほうだけをえらんでしゅしゃしましょう。",
          meaning: "Mari kita pilah dan ambil hanya informasi yang penting.",
        },
      },
    ],
  },
  "lesson-kanji-n3-kowasu": {
    kunyomi: [
      {
        kana: "こわ.す",
        romaji: "kowa.su",
        examples: [{ word: "壊す", reading: "こわす", meaning: "Merusak" }],
        sentence: {
          jp: "無理をして体調を壊さないでください。",
          reading: "むりをしてたいちょうをこわさないでください。",
          meaning: "Tolong jangan memaksakan diri sampai kesehatan terganggu.",
        },
      },
      {
        kana: "こわ.れる",
        romaji: "kowa.reru",
        examples: [
          { word: "壊れる", reading: "こわれる", meaning: "Menjadi rusak" },
        ],
        sentence: {
          jp: "昨日の夜、パソコンが急に壊れました。",
          reading: "きのうのよる、パソコンがきゅうにこわれました。",
          meaning: "Semalam komputer saya tiba-tiba rusak.",
        },
      },
    ],
    onyomi: [
      {
        kana: "カイ",
        romaji: "kai",
        examples: [
          {
            word: "破壊",
            reading: "はかい",
            meaning: "Kehancuran / Penghancuran",
          },
          { word: "崩壊", reading: "ほうかい", meaning: "Runtuh / Ambruk" },
        ],
        sentence: {
          jp: "自然環境を破壊しないように気をつけましょう。",
          reading: "しぜんかんきょうをはかいしないようにきをつけましょう。",
          meaning: "Mari kita berhati-hati agar tidak merusak lingkungan alam.",
        },
      },
    ],
  },
  "lesson-kanji-n3-yaburu": {
    kunyomi: [
      {
        kana: "やぶ.る",
        romaji: "yabu.ru",
        examples: [
          { word: "破る", reading: "やぶる", meaning: "Merobek / Melanggar" },
        ],
        sentence: {
          jp: "大切な約束を破ってはいけません。",
          reading: "たいせつなやくそくをやぶってはいけません。",
          meaning: "Tidak boleh melanggar janji yang penting.",
        },
      },
      {
        kana: "やぶ.れる",
        romaji: "yabu.reru",
        examples: [
          { word: "破れる", reading: "やぶれる", meaning: "Sobek / Koyak" },
        ],
        sentence: {
          jp: "紙袋が重くて底が破れてしまいました。",
          reading: "かみぶくろがおもくてそこがやぶれてしまいました。",
          meaning: "Tas kertasnya terlalu berat sampai bagian bawahnya sobek.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ハ",
        romaji: "ha",
        examples: [
          { word: "破壊", reading: "はかい", meaning: "Kehancuran" },
          { word: "破産", reading: "はさん", meaning: "Bangkrut" },
        ],
        sentence: {
          jp: "台風で古い橋の一部が破壊されました。",
          reading: "たいふうでふるいはしのいちぶがはかいされました。",
          meaning: "Sebagian jembatan tua itu hancur akibat topan.",
        },
      },
    ],
  },
  "lesson-kanji-n3-naosu-heal": {
    kunyomi: [
      {
        kana: "なお.る",
        romaji: "nao.ru",
        examples: [{ word: "治る", reading: "なおる", meaning: "Sembuh" }],
        sentence: {
          jp: "薬を飲んでゆっくり休んだら風邪が治りました。",
          reading: "くすりをのんでゆっくりやすんだらかぜがなおりました。",
          meaning: "Setelah minum obat dan istirahat cukup, pilek saya sembuh.",
        },
      },
      {
        kana: "なお.す",
        romaji: "nao.su",
        examples: [
          { word: "治す", reading: "なおす", meaning: "Menyembuhkan" },
        ],
        sentence: {
          jp: "早く病気を治して元気になりたいです。",
          reading: "はやくびょうきをなおしてげんきになりたいです。",
          meaning: "Saya ingin cepat menyembuhkan penyakit dan kembali sehat.",
        },
      },
    ],
    onyomi: [
      {
        kana: "チ",
        romaji: "chi",
        examples: [
          { word: "治療", reading: "ちりょう", meaning: "Pengobatan / Terapi" },
          { word: "自治", reading: "じち", meaning: "Otonomi" },
        ],
        sentence: {
          jp: "毎週火曜日に歯の治療に通っています。",
          reading: "まいしゅうかようびにはのちりょうにかよっています。",
          meaning: "Setiap hari Selasa saya pergi untuk pengobatan gigi.",
        },
      },
      {
        kana: "ジ",
        romaji: "ji",
        examples: [
          { word: "政治", reading: "せいじ", meaning: "Politik" },
          { word: "明治", reading: "めいじ", meaning: "Era Meiji" },
        ],
        sentence: {
          jp: "大学で日本の政治について勉強しています。",
          reading: "だいがくでにほんのせいじについてべんきょうしています。",
          meaning: "Saya sedang belajar tentang politik Jepang di universitas.",
        },
      },
    ],
  },
  "lesson-kanji-n3-ryou-treat": {
    kunyomi: [],
    onyomi: [
      {
        kana: "リョウ",
        romaji: "ryou",
        examples: [
          { word: "治療", reading: "ちりょう", meaning: "Terapi / Pengobatan" },
          { word: "医療", reading: "いりょう", meaning: "Layanan medis" },
        ],
        sentence: {
          jp: "この病院は最新の医療設備が整っています。",
          reading:
            "このびょういんはさいしんのいりょうせつびがととのっています。",
          meaning: "Rumah sakit ini dilengkapi fasilitas medis terbaru.",
        },
      },
    ],
  },
  "lesson-kanji-n3-yatou": {
    kunyomi: [
      {
        kana: "やと.う",
        romaji: "yato.u",
        examples: [
          { word: "雇う", reading: "やとう", meaning: "Mempekerjakan" },
        ],
        sentence: {
          jp: "店が忙しいので新しいアルバイトを雇いました。",
          reading: "みせがいそがしいのであたらしいアルバイトをやといました。",
          meaning:
            "Karena toko sedang sibuk, kami merekrut pekerja paruh waktu baru.",
        },
      },
    ],
    onyomi: [
      {
        kana: "コ",
        romaji: "ko",
        examples: [
          { word: "雇用", reading: "こよう", meaning: "Ketenagakerjaan" },
          { word: "解雇", reading: "かいこ", meaning: "Pemecatan (PHK)" },
        ],
        sentence: {
          jp: "若者の雇用を増やすことが大切な課題です。",
          reading: "わかもののこようをふやすことがたいせつなかだいです。",
          meaning:
            "Menambah lapangan kerja bagi anak muda adalah tantangan penting.",
        },
      },
    ],
  },
  "lesson-kanji-n3-shoku-job": {
    kunyomi: [],
    onyomi: [
      {
        kana: "ショク",
        romaji: "shoku",
        examples: [
          {
            word: "職業",
            reading: "しょくぎょう",
            meaning: "Profesi / Pekerjaan",
          },
          { word: "職場", reading: "しょくば", meaning: "Tempat kerja" },
        ],
        sentence: {
          jp: "今の職場はとても働きやすい雰囲気です。",
          reading: "いまのしょくばはとてもはたらきやすいふんいきです。",
          meaning:
            "Tempat kerja saya saat ini suasananya sangat nyaman untuk bekerja.",
        },
      },
    ],
  },
  "lesson-kanji-n3-tsutomeru": {
    kunyomi: [
      {
        kana: "つと.める",
        romaji: "tsuto.meru",
        examples: [
          {
            word: "勤める",
            reading: "つとめる",
            meaning: "Bekerja di perusahaan",
          },
        ],
        sentence: {
          jp: "姉は東京の銀行に勤めています。",
          reading: "あねはとうきょうのぎんこうにつとめています。",
          meaning: "Kakak perempuan saya bekerja di sebuah bank di Tokyo.",
        },
      },
    ],
    onyomi: [
      {
        kana: "キン",
        romaji: "kin",
        examples: [
          { word: "通勤", reading: "つうきん", meaning: "Pulang-pergi kerja" },
          { word: "出勤", reading: "しゅっきん", meaning: "Masuk kerja" },
        ],
        sentence: {
          jp: "毎朝電車で一時間かけて通勤しています。",
          reading: "まいあさでんしゃでいちじかんかけてつうきんしています。",
          meaning:
            "Setiap pagi saya berangkat kerja naik kereta selama satu jam.",
        },
      },
    ],
  },
  "lesson-kanji-n3-oyogu": {
    kunyomi: [
      {
        kana: "およ.ぐ",
        romaji: "oyo.gu",
        examples: [{ word: "泳ぐ", reading: "およぐ", meaning: "Berenang" }],
        sentence: {
          jp: "夏はよく海の近くのプールで泳ぎます。",
          reading: "なつはよくうみのちかくのプールでおよぎます。",
          meaning: "Saat musim panas saya sering berenang di kolam dekat laut.",
        },
      },
    ],
    onyomi: [
      {
        kana: "エイ",
        romaji: "ei",
        examples: [
          { word: "水泳", reading: "すいえい", meaning: "Olahraga renang" },
          { word: "遠泳", reading: "えんえい", meaning: "Berenang jarak jauh" },
        ],
        sentence: {
          jp: "健康のために週に二回水泳を習っています。",
          reading: "けんこうのためにしゅうににかいすいえいをならっています。",
          meaning: "Demi kesehatan, saya belajar renang dua kali seminggu.",
        },
      },
    ],
  },
  "lesson-kanji-n3-noboru": {
    kunyomi: [
      {
        kana: "のぼ.る",
        romaji: "nobo.ru",
        examples: [
          { word: "登る", reading: "のぼる", meaning: "Mendaki / Naik" },
        ],
        sentence: {
          jp: "去年の夏、友達と富士山に登りました。",
          reading: "きょねんのなつ、ともだちとふじさんにのぼりました。",
          meaning:
            "Musim panas tahun lalu saya mendaki Gunung Fuji bersama teman.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ト",
        romaji: "to",
        examples: [
          { word: "登山", reading: "とざん", meaning: "Mendaki gunung" },
        ],
        sentence: {
          jp: "秋の登山はとても気持ちがよかったです。",
          reading: "あきのとざんはとてもきもちがよかったです。",
          meaning: "Mendaki gunung di musim gugur terasa sangat menyenangkan.",
        },
      },
      {
        kana: "トウ",
        romaji: "tou",
        examples: [
          { word: "登録", reading: "とうろく", meaning: "Pendaftaran" },
          {
            word: "登場",
            reading: "とうじょう",
            meaning: "Muncul di panggung / hadir",
          },
        ],
        sentence: {
          jp: "このアプリを使うには会員登録が必要です。",
          reading: "このアプリをつかうにはかいいんとうろくがひつようです。",
          meaning: "Untuk memakai aplikasi ini diperlukan pendaftaran anggota.",
        },
      },
    ],
  },
  "lesson-kanji-n3-oriru": {
    kunyomi: [
      {
        kana: "お.りる",
        romaji: "o.riru",
        examples: [
          {
            word: "降りる",
            reading: "おりる",
            meaning: "Turun (dari kendaraan)",
          },
        ],
        sentence: {
          jp: "次の駅で電車を降りてバスに乗り換えます。",
          reading: "つぎのえきででんしゃをおりてバスにのりかえます。",
          meaning:
            "Saya turun dari kereta di stasiun berikutnya lalu pindah ke bus.",
        },
      },
      {
        kana: "ふ.る",
        romaji: "fu.ru",
        examples: [
          { word: "降る", reading: "ふる", meaning: "Turun (hujan / salju)" },
        ],
        sentence: {
          jp: "夕方から雨が降るかもしれません。",
          reading: "ゆうがたからあめがふるかもしれません。",
          meaning: "Mungkin hujan akan turun mulai sore hari.",
        },
      },
    ],
    onyomi: [
      {
        kana: "コウ",
        romaji: "kou",
        examples: [
          { word: "降水", reading: "こうすい", meaning: "Curah hujan" },
          { word: "以降", reading: "いこう", meaning: "Sejak / Setelah" },
        ],
        sentence: {
          jp: "明日の降水確率は八十パーセントです。",
          reading: "あしたのこうすいかくりつははちじゅっパーセントです。",
          meaning: "Kemungkinan turun hujan besok adalah delapan puluh persen.",
        },
      },
    ],
  },
  "lesson-kanji-n3-wataru": {
    kunyomi: [
      {
        kana: "わた.る",
        romaji: "wata.ru",
        examples: [{ word: "渡る", reading: "わたる", meaning: "Menyeberang" }],
        sentence: {
          jp: "信号が青になってから道を渡りましょう。",
          reading: "しんごうがあおになってからみちをわたりましょう。",
          meaning:
            "Mari menyeberang jalan setelah lampu lalu lintas berwarna hijau.",
        },
      },
      {
        kana: "わた.す",
        romaji: "wata.su",
        examples: [{ word: "渡す", reading: "わたす", meaning: "Menyerahkan" }],
        sentence: {
          jp: "この資料を課長に渡していただけますか。",
          reading: "このしりょうをかちょうにわたしていただけますか。",
          meaning: "Bisakah Anda menyerahkan dokumen ini kepada kepala seksi?",
        },
      },
    ],
    onyomi: [
      {
        kana: "ト",
        romaji: "to",
        examples: [
          {
            word: "渡航",
            reading: "とこう",
            meaning: "Perjalanan ke luar negeri",
          },
          {
            word: "譲渡",
            reading: "じょうと",
            meaning: "Penyerahan / Pengalihan",
          },
        ],
        sentence: {
          jp: "海外へ渡航する前にパスポートを確認します。",
          reading: "かいがいへとこうするまえにパスポートをかくにんします。",
          meaning: "Saya memeriksa paspor sebelum bepergian ke luar negeri.",
        },
      },
    ],
  },
  "lesson-kanji-n3-koeru": {
    kunyomi: [
      {
        kana: "こ.える",
        romaji: "ko.eru",
        examples: [
          {
            word: "越える",
            reading: "こえる",
            meaning: "Melampaui / Melewati",
          },
        ],
        sentence: {
          jp: "山の頂上を越えると美しい海が見えます。",
          reading: "やまのちょうじょうをこえるとうつくしいうみがみえます。",
          meaning:
            "Begitu melewati puncak gunung, laut yang indah akan terlihat.",
        },
      },
      {
        kana: "こ.す",
        romaji: "ko.su",
        examples: [
          { word: "越す", reading: "こす", meaning: "Melewati / Pindah" },
          { word: "引っ越し", reading: "ひっこし", meaning: "Pindahan rumah" },
        ],
        sentence: {
          jp: "来月大阪へ引っ越しする予定です。",
          reading: "らいげつおおさかへひっこしするよていです。",
          meaning: "Bulan depan saya berencana pindah rumah ke Osaka.",
        },
      },
    ],
    onyomi: [
      {
        kana: "エツ",
        romaji: "etsu",
        examples: [
          { word: "越境", reading: "えっきょう", meaning: "Lintas batas" },
          { word: "卓越", reading: "たくえつ", meaning: "Unggul / Luar biasa" },
        ],
        sentence: {
          jp: "彼女は卓越した語学力を持っています。",
          reading: "かのじょはたくえつしたごがくりょくをもっています。",
          meaning: "Dia memiliki kemampuan bahasa yang luar biasa.",
        },
      },
    ],
  },
  "lesson-kanji-n3-sugiru": {
    kunyomi: [
      {
        kana: "す.ぎる",
        romaji: "su.giru",
        examples: [
          { word: "過ぎる", reading: "すぎる", meaning: "Melewati / Terlalu" },
        ],
        sentence: {
          jp: "今日は少し食べ過ぎてお腹が痛いです。",
          reading: "きょうはすこしたべすぎておなかがいたいです。",
          meaning:
            "Hari ini saya makan terlalu banyak sehingga perut saya sakit.",
        },
      },
      {
        kana: "す.ごす",
        romaji: "su.gosu",
        examples: [
          { word: "過ごす", reading: "すごす", meaning: "Menghabiskan waktu" },
        ],
        sentence: {
          jp: "週末は家でゆっくり過ごしたいです。",
          reading: "しゅうまつはいえでゆっくりすごしたいです。",
          meaning: "Akhir pekan ini saya ingin bersantai di rumah.",
        },
      },
    ],
    onyomi: [
      {
        kana: "カ",
        romaji: "ka",
        examples: [
          { word: "過去", reading: "かこ", meaning: "Masa lalu" },
          {
            word: "経過",
            reading: "けいか",
            meaning: "Perkembangan / Berlalu",
          },
        ],
        sentence: {
          jp: "過去のことより未来のことを考えましょう。",
          reading: "かこのことよりみらいのことをかんがえましょう。",
          meaning: "Mari kita pikirkan masa depan daripada masa lalu.",
        },
      },
    ],
  },
  "lesson-kanji-n3-utsuru-move": {
    kunyomi: [
      {
        kana: "うつ.る",
        romaji: "utsu.ru",
        examples: [{ word: "移る", reading: "うつる", meaning: "Berpindah" }],
        sentence: {
          jp: "次の話題に移りましょう。",
          reading: "つぎのわだいにうつりましょう。",
          meaning: "Mari kita beralih ke topik berikutnya.",
        },
      },
      {
        kana: "うつ.す",
        romaji: "utsu.su",
        examples: [{ word: "移す", reading: "うつす", meaning: "Memindahkan" }],
        sentence: {
          jp: "机の上の本を本棚に移しました。",
          reading: "つくえのうえのほんをほんだなにうつしました。",
          meaning: "Saya memindahkan buku di atas meja ke rak buku.",
        },
      },
    ],
    onyomi: [
      {
        kana: "イ",
        romaji: "i",
        examples: [
          { word: "移動", reading: "いどう", meaning: "Perpindahan" },
          { word: "移転", reading: "いてん", meaning: "Relokasi" },
        ],
        sentence: {
          jp: "新幹線を使うと移動時間が短くなります。",
          reading: "しんかんせんをつかうといどうじかんがみじかくなります。",
          meaning:
            "Kalau memakai Shinkansen, waktu perjalanan menjadi lebih singkat.",
        },
      },
    ],
  },
  "lesson-kanji-n3-modoru": {
    kunyomi: [
      {
        kana: "もど.る",
        romaji: "modo.ru",
        examples: [{ word: "戻る", reading: "もどる", meaning: "Kembali" }],
        sentence: {
          jp: "昼ご飯を食べたらすぐ会社に戻ります。",
          reading: "ひるごはんをたべたらすぐかいしゃにもどります。",
          meaning: "Setelah makan siang, saya akan segera kembali ke kantor.",
        },
      },
      {
        kana: "もど.す",
        romaji: "modo.su",
        examples: [
          { word: "戻す", reading: "もどす", meaning: "Mengembalikan" },
        ],
        sentence: {
          jp: "使った道具は元の場所に戻してください。",
          reading: "つかったどうぐはもとのばしょにもどしてください。",
          meaning:
            "Silakan kembalikan peralatan yang sudah dipakai ke tempat semula.",
        },
      },
    ],
    onyomi: [
      {
        kana: "レイ",
        romaji: "rei",
        examples: [
          { word: "返戻", reading: "へんれい", meaning: "Pengembalian" },
        ],
        sentence: {
          jp: "書類に間違いがあり、返戻されてしまいました。",
          reading: "しょるいにまちがいがあり、へんれいされてしまいました。",
          meaning:
            "Karena ada kesalahan pada dokumen, dokumen itu dikembalikan.",
        },
      },
    ],
  },
  "lesson-kanji-n3-nigeru": {
    kunyomi: [
      {
        kana: "に.げる",
        romaji: "ni.geru",
        examples: [
          { word: "逃げる", reading: "にげる", meaning: "Melarikan diri" },
        ],
        sentence: {
          jp: "猫が玄関から外へ逃げてしまいました。",
          reading: "ねこがげんかんからそとへにげてしまいました。",
          meaning: "Kucingnya kabur keluar melalui pintu masuk.",
        },
      },
      {
        kana: "のが.す",
        romaji: "noga.su",
        examples: [
          {
            word: "逃す",
            reading: "のがす",
            meaning: "Melewatkan (kesempatan)",
          },
        ],
        sentence: {
          jp: "せっかくのチャンスを逃さないでください。",
          reading: "せっかくのチャンスをのがさないでください。",
          meaning: "Tolong jangan lewatkan kesempatan yang berharga ini.",
        },
      },
    ],
    onyomi: [
      {
        kana: "トウ",
        romaji: "tou",
        examples: [
          { word: "逃走", reading: "とうそう", meaning: "Pelarian" },
          { word: "逃亡", reading: "とうぼう", meaning: "Melarikan diri" },
        ],
        sentence: {
          jp: "犯人は車で逃走したとのことです。",
          reading: "はんにんはくるまでとうそうしたとのことです。",
          meaning: "Katanya pelaku melarikan diri menggunakan mobil.",
        },
      },
    ],
  },
  "lesson-kanji-n3-ou-chase": {
    kunyomi: [
      {
        kana: "お.う",
        romaji: "o.u",
        examples: [
          { word: "追う", reading: "おう", meaning: "Mengejar" },
          { word: "追いつく", reading: "おいつく", meaning: "Menyusul" },
        ],
        sentence: {
          jp: "犬がボールを追って公園を走っています。",
          reading: "いぬがボールをおってこうえんをはしっています。",
          meaning: "Anjing itu berlari di taman sambil mengejar bola.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ツイ",
        romaji: "tsui",
        examples: [
          { word: "追加", reading: "ついか", meaning: "Tambahan" },
          {
            word: "追求",
            reading: "ついきゅう",
            meaning: "Mengejar / Mencari kebenaran",
          },
        ],
        sentence: {
          jp: "デザートをもう一つ追加で注文しましょう。",
          reading: "デザートをもうひとつついかでちゅうもんしましょう。",
          meaning: "Mari kita pesan satu makanan penutup tambahan.",
        },
      },
    ],
  },
  "lesson-kanji-n3-mukaeru": {
    kunyomi: [
      {
        kana: "むか.える",
        romaji: "muka.eru",
        examples: [
          {
            word: "迎える",
            reading: "むかえる",
            meaning: "Menjemput / Menyambut",
          },
          { word: "お迎え", reading: "おむかえ", meaning: "Penjemputan" },
        ],
        sentence: {
          jp: "空港まで父を迎えに行きます。",
          reading: "くうこうまでちちをむかえにいきます。",
          meaning: "Saya pergi ke bandara untuk menjemput ayah.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ゲイ",
        romaji: "gei",
        examples: [
          { word: "歓迎", reading: "かんげい", meaning: "Sambutan hangat" },
          { word: "送迎", reading: "そうげい", meaning: "Antar-jemput" },
        ],
        sentence: {
          jp: "新しい社員の歓迎会を開きます。",
          reading: "あたらしいしゃいんのかんげいかいをひらきます。",
          meaning:
            "Kami akan mengadakan pesta penyambutan untuk karyawan baru.",
        },
      },
    ],
  },
  "lesson-kanji-n3-otozureru": {
    kunyomi: [
      {
        kana: "おとず.れる",
        romaji: "otozu.reru",
        examples: [
          { word: "訪れる", reading: "おとずれる", meaning: "Mengunjungi" },
        ],
        sentence: {
          jp: "春になると多くの観光客が京都を訪れます。",
          reading:
            "はるになるとおおくのかんこうきゃくがきょうとをおとずれます。",
          meaning: "Saat musim semi tiba, banyak wisatawan mengunjungi Kyoto.",
        },
      },
      {
        kana: "たず.ねる",
        romaji: "tazu.neru",
        examples: [
          {
            word: "訪ねる",
            reading: "たずねる",
            meaning: "Berkunjung ke rumah seseorang",
          },
        ],
        sentence: {
          jp: "週末に懐かしい先生を訪ねました。",
          reading: "しゅうまつになつかしいせんせいをたずねました。",
          meaning: "Pada akhir pekan saya mengunjungi guru yang saya rindukan.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ホウ",
        romaji: "hou",
        examples: [
          { word: "訪問", reading: "ほうもん", meaning: "Kunjungan" },
          { word: "訪日", reading: "ほうにち", meaning: "Kunjungan ke Jepang" },
        ],
        sentence: {
          jp: "明日の午後に取引先を訪問します。",
          reading: "あしたのごごにとりひきさきをほうもんします。",
          meaning: "Besok sore saya akan mengunjungi klien.",
        },
      },
    ],
  },
  "lesson-kanji-n3-ryuu-stay": {
    kunyomi: [
      {
        kana: "と.める",
        romaji: "to.meru",
        examples: [
          {
            word: "留める",
            reading: "とめる",
            meaning: "Menahan / Mengaitkan",
          },
        ],
        sentence: {
          jp: "大切なメモをボードに留めておきました。",
          reading: "たいせつなメモをボードにとめておきました。",
          meaning: "Saya sudah menempelkan catatan penting di papan.",
        },
      },
    ],
    onyomi: [
      {
        kana: "リュウ",
        romaji: "ryuu",
        examples: [
          {
            word: "留学",
            reading: "りゅうがく",
            meaning: "Studi di luar negeri",
          },
          { word: "保留", reading: "ほりゅう", meaning: "Menunda / Menahan" },
        ],
        sentence: {
          jp: "来年から日本の大学に留学します。",
          reading: "らいねんからにほんのだいがくにりゅうがくします。",
          meaning:
            "Mulai tahun depan saya akan belajar di universitas di Jepang.",
        },
      },
      {
        kana: "ル",
        romaji: "ru",
        examples: [
          { word: "留守", reading: "るす", meaning: "Sedang keluar rumah" },
          { word: "留守番", reading: "るすばん", meaning: "Menjaga rumah" },
        ],
        sentence: {
          jp: "母が留守の間、弟と留守番をしています。",
          reading: "ははがるすのあいだ、おとうととるすばんをしています。",
          meaning:
            "Selama ibu pergi, saya menjaga rumah bersama adik laki-laki.",
        },
      },
    ],
  },
  "lesson-kanji-n3-mairu": {
    kunyomi: [
      {
        kana: "まい.る",
        romaji: "mai.ru",
        examples: [
          {
            word: "参る",
            reading: "まいる",
            meaning: "Pergi / Datang (merendah)",
          },
        ],
        sentence: {
          jp: "ただいまそちらへ参ります。",
          reading: "ただいまそちらへまいります。",
          meaning: "Saya segera menuju ke tempat Anda.",
        },
      },
    ],
    onyomi: [
      {
        kana: "サン",
        romaji: "san",
        examples: [
          { word: "参加", reading: "さんか", meaning: "Ikut serta" },
          { word: "参考", reading: "さんこう", meaning: "Referensi" },
        ],
        sentence: {
          jp: "土曜日のイベントに参加する予定です。",
          reading: "どようびのイベントにさんかするよていです。",
          meaning: "Saya berencana ikut serta dalam acara hari Sabtu.",
        },
      },
    ],
  },
  "lesson-kanji-n3-kuwaeru": {
    kunyomi: [
      {
        kana: "くわ.える",
        romaji: "kuwa.eru",
        examples: [
          { word: "加える", reading: "くわえる", meaning: "Menambahkan" },
        ],
        sentence: {
          jp: "スープに少し塩を加えてください。",
          reading: "スープにすこししおをくわえてください。",
          meaning: "Silakan tambahkan sedikit garam ke dalam sup.",
        },
      },
      {
        kana: "くわ.わる",
        romaji: "kuwa.waru",
        examples: [
          {
            word: "加わる",
            reading: "くわわる",
            meaning: "Bergabung / Bertambah",
          },
        ],
        sentence: {
          jp: "新しいメンバーがチームに加わりました。",
          reading: "あたらしいメンバーがチームにくわわりました。",
          meaning: "Anggota baru telah bergabung ke dalam tim.",
        },
      },
    ],
    onyomi: [
      {
        kana: "カ",
        romaji: "ka",
        examples: [
          { word: "参加", reading: "さんか", meaning: "Berpartisipasi" },
          { word: "増加", reading: "ぞうか", meaning: "Peningkatan" },
        ],
        sentence: {
          jp: "会議の参加人数が予想より多かったです。",
          reading: "かいぎのさんかにんずうがよそうよりおおかったです。",
          meaning: "Jumlah peserta rapat lebih banyak dari perkiraan.",
        },
      },
    ],
  },
  "lesson-kanji-n3-tsureru": {
    kunyomi: [
      {
        kana: "つ.れる",
        romaji: "tsu.reru",
        examples: [
          { word: "連れる", reading: "つれる", meaning: "Mengajak serta" },
        ],
        sentence: {
          jp: "子どもを連れて動物園に行きました。",
          reading: "こどもをつれてどうぶつえんにいきました。",
          meaning: "Saya pergi ke kebun binatang bersama anak saya.",
        },
      },
    ],
    onyomi: [
      {
        kana: "レン",
        romaji: "ren",
        examples: [
          {
            word: "連絡",
            reading: "れんらく",
            meaning: "Kontak / Menghubungi",
          },
          { word: "連続", reading: "れんぞく", meaning: "Berturut-turut" },
        ],
        sentence: {
          jp: "遅れるときは必ず連絡してください。",
          reading: "おくれるときはかならずれんらくしてください。",
          meaning: "Kalau akan terlambat, pastikan untuk menghubungi ya.",
        },
      },
    ],
  },
  "lesson-kanji-n3-karamu": {
    kunyomi: [
      {
        kana: "から.む",
        romaji: "kara.mu",
        examples: [
          { word: "絡む", reading: "からむ", meaning: "Terlibat / Terlilit" },
        ],
        sentence: {
          jp: "イヤホンのコードがカバンの中で絡みました。",
          reading: "イヤホンのコードがカバンのなかでからみました。",
          meaning: "Kabel earphone kusut di dalam tas.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ラク",
        romaji: "raku",
        examples: [
          { word: "連絡", reading: "れんらく", meaning: "Menghubungi" },
          { word: "連絡先", reading: "れんらくさき", meaning: "Nomor kontak" },
        ],
        sentence: {
          jp: "この紙に名前と連絡先を書いてください。",
          reading: "このかみになまえとれんらくさきをかいてください。",
          meaning: "Silakan tulis nama dan nomor kontak di kertas ini.",
        },
      },
    ],
  },
  "lesson-kanji-n3-todoku": {
    kunyomi: [
      {
        kana: "とど.く",
        romaji: "todo.ku",
        examples: [
          { word: "届く", reading: "とどく", meaning: "Sampai / Tiba" },
        ],
        sentence: {
          jp: "さっき注文した荷物が家に届きました。",
          reading: "さっきちゅうもんしたにもつがいえにとどきました。",
          meaning: "Paket yang tadi saya pesan sudah tiba di rumah.",
        },
      },
      {
        kana: "とど.ける",
        romaji: "todo.keru",
        examples: [
          {
            word: "届ける",
            reading: "とどける",
            meaning: "Mengantarkan / Melaporkan",
          },
        ],
        sentence: {
          jp: "隣のおばあちゃんにお土産を届けました。",
          reading: "となりのおばあちゃんにおみやげをとどけました。",
          meaning: "Saya mengantarkan oleh-oleh ke nenek di rumah sebelah.",
        },
      },
    ],
    onyomi: [
      {
        kana: "カイ",
        romaji: "kai",
        examples: [
          { word: "届出", reading: "とどけで", meaning: "Pelaporan resmi" },
        ],
        sentence: {
          jp: "住所が変わったら市役所に届出を出します。",
          reading: "じゅうしょがかわったらしやくしょにとどけでをだします。",
          meaning:
            "Jika alamat berubah, saya mengajukan laporan ke balai kota.",
        },
      },
    ],
  },
  "lesson-kanji-n3-kaesu": {
    kunyomi: [
      {
        kana: "かえ.す",
        romaji: "kae.su",
        examples: [
          { word: "返す", reading: "かえす", meaning: "Mengembalikan" },
        ],
        sentence: {
          jp: "借りた本を図書館に返しに行きます。",
          reading: "かりたほんをとしょかんにかえしにいきます。",
          meaning:
            "Saya pergi ke perpustakaan untuk mengembalikan buku yang dipinjam.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ヘン",
        romaji: "hen",
        examples: [
          { word: "返事", reading: "へんじ", meaning: "Balasan / Jawaban" },
          { word: "返品", reading: "へんぴん", meaning: "Pengembalian barang" },
        ],
        sentence: {
          jp: "メールを送りましたが、まだ返事がありません。",
          reading: "メールをおくりましたが、まだへんじがありません。",
          meaning: "Saya sudah mengirim email, tetapi belum ada balasan.",
        },
      },
    ],
  },
  "lesson-kanji-n3-nokoru": {
    kunyomi: [
      {
        kana: "のこ.る",
        romaji: "noko.ru",
        examples: [
          { word: "残る", reading: "のこる", meaning: "Tersisa" },
          { word: "残り", reading: "のこり", meaning: "Sisa" },
        ],
        sentence: {
          jp: "冷蔵庫に牛乳が少しだけ残っています。",
          reading: "れいぞうこにぎゅうにゅうがすこしだけのこっています。",
          meaning: "Di kulkas masih tersisa sedikit susu.",
        },
      },
      {
        kana: "のこ.す",
        romaji: "noko.su",
        examples: [
          {
            word: "残す",
            reading: "のこす",
            meaning: "Menyisakan / Meninggalkan",
          },
        ],
        sentence: {
          jp: "食べ物を残さず全部食べました。",
          reading: "たべものをのこさずぜんぶたべました。",
          meaning:
            "Saya menghabiskan semua makanan tanpa menyisakan sedikit pun.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ザン",
        romaji: "zan",
        examples: [
          { word: "残念", reading: "ざんねん", meaning: "Sayang sekali" },
          { word: "残業", reading: "ざんぎょう", meaning: "Lembur" },
        ],
        sentence: {
          jp: "今日は仕事が多くて残業になりそうです。",
          reading: "きょうはしごとがおおくてざんぎょうになりそうです。",
          meaning: "Hari ini pekerjaannya banyak jadi sepertinya harus lembur.",
        },
      },
    ],
  },
  "lesson-kanji-n3-kieru": {
    kunyomi: [
      {
        kana: "き.える",
        romaji: "ki.eru",
        examples: [
          { word: "消える", reading: "きえる", meaning: "Padam / Menghilang" },
        ],
        sentence: {
          jp: "急に停電して部屋の電気が消えました。",
          reading: "きゅうにていでんしてへやのでんきがきえました。",
          meaning: "Tiba-tiba mati lampu sehingga listrik di kamar padam.",
        },
      },
      {
        kana: "け.す",
        romaji: "ke.su",
        examples: [
          { word: "消す", reading: "けす", meaning: "Mematikan / Menghapus" },
        ],
        sentence: {
          jp: "寝る前にエアコンを消してください。",
          reading: "ねるまえにエアコンをけしてください。",
          meaning: "Silakan matikan AC sebelum tidur.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ショウ",
        romaji: "shou",
        examples: [
          { word: "消防", reading: "しょうぼう", meaning: "Pemadam kebakaran" },
          { word: "消費", reading: "しょうひ", meaning: "Konsumsi" },
        ],
        sentence: {
          jp: "駅の前で消防車がサイレンを鳴らしていました。",
          reading: "えきのまえでしょうぼうしゃがサイレンをならしていました。",
          meaning:
            "Di depan stasiun mobil pemadam kebakaran membunyikan sirene.",
        },
      },
    ],
  },
  "lesson-kanji-n3-ochiru": {
    kunyomi: [
      {
        kana: "お.ちる",
        romaji: "o.chiru",
        examples: [{ word: "落ちる", reading: "おちる", meaning: "Jatuh" }],
        sentence: {
          jp: "秋になると木から葉っぱがたくさん落ちます。",
          reading: "あきになるときからはっぱがたくさんおちます。",
          meaning:
            "Ketika musim gugur tiba, banyak daun yang berguguran dari pohon.",
        },
      },
      {
        kana: "お.とす",
        romaji: "o.tosu",
        examples: [
          { word: "落とす", reading: "おとす", meaning: "Menjatuhkan" },
        ],
        sentence: {
          jp: "階段でスマホを落として画面が割れました。",
          reading: "かいだんでスマホをおとしてがめんがわれました。",
          meaning: "HP saya jatuh di tangga dan layarnya pecah.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ラク",
        romaji: "raku",
        examples: [
          { word: "落下", reading: "らっか", meaning: "Jatuh ke bawah" },
          { word: "転落", reading: "てんらく", meaning: "Jatuh terguling" },
        ],
        sentence: {
          jp: "強い風の日は看板の落下に注意してください。",
          reading: "つよいかぜのひはかんばんのらっかにちゅういしてください。",
          meaning:
            "Pada hari berangin kencang, harap waspada terhadap papan nama yang jatuh.",
        },
      },
    ],
  },
  "lesson-kanji-n3-fueru": {
    kunyomi: [
      {
        kana: "ふ.える",
        romaji: "fu.eru",
        examples: [{ word: "増える", reading: "ふえる", meaning: "Bertambah" }],
        sentence: {
          jp: "最近この町に住む外国人が増えています。",
          reading: "さいきんこのまちにすむがいこくじんがふえています。",
          meaning:
            "Belakangan ini jumlah warga asing yang tinggal di kota ini bertambah.",
        },
      },
      {
        kana: "ふ.やす",
        romaji: "fu.yasu",
        examples: [{ word: "増やす", reading: "ふやす", meaning: "Menambah" }],
        sentence: {
          jp: "毎日少しずつ漢字の知識を増やしたいです。",
          reading: "まいにちすこしずつかんじのちしきをふやしたいです。",
          meaning:
            "Saya ingin menambah pengetahuan kanji sedikit demi sedikit setiap hari.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ゾウ",
        romaji: "zou",
        examples: [
          { word: "増加", reading: "ぞうか", meaning: "Peningkatan" },
          { word: "増税", reading: "ぞうぜい", meaning: "Kenaikan pajak" },
        ],
        sentence: {
          jp: "今年は観光客の数が大きく増加しました。",
          reading: "ことしはかんこうきゃくのかずがおおきくぞうかしました。",
          meaning: "Tahun ini jumlah wisatawan meningkat pesat.",
        },
      },
    ],
  },
  "lesson-kanji-n3-heru": {
    kunyomi: [
      {
        kana: "へ.る",
        romaji: "he.ru",
        examples: [{ word: "減る", reading: "へる", meaning: "Berkurang" }],
        sentence: {
          jp: "たくさん歩いたのでお腹が減りました。",
          reading: "たくさんあるいたのでおなかがへりました。",
          meaning: "Karena banyak berjalan, perut saya jadi lapar.",
        },
      },
      {
        kana: "へ.らす",
        romaji: "he.rasu",
        examples: [
          { word: "減らす", reading: "へらす", meaning: "Mengurangi" },
        ],
        sentence: {
          jp: "健康のために砂糖の量を減らしています。",
          reading: "けんこうのためにさとうのりょうをへらしています。",
          meaning: "Demi kesehatan, saya sedang mengurangi takaran gula.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ゲン",
        romaji: "gen",
        examples: [
          { word: "減少", reading: "げんしょう", meaning: "Penurunan" },
          {
            word: "削減",
            reading: "さくげん",
            meaning: "Pemangkasan / Pengurangan",
          },
        ],
        sentence: {
          jp: "電気代が先月より少し減少しました。",
          reading: "でんきだいがせんげつよりすこしげんしょうしました。",
          meaning: "Tagihan listrik berkurang sedikit dibandingkan bulan lalu.",
        },
      },
    ],
  },
  "lesson-kanji-n3-kawaru": {
    kunyomi: [
      {
        kana: "か.わる",
        romaji: "ka.waru",
        examples: [{ word: "変わる", reading: "かわる", meaning: "Berubah" }],
        sentence: {
          jp: "季節が変わって風が涼しくなりました。",
          reading: "きせつがかわってかぜがすずしくなりました。",
          meaning: "Musim sudah berganti dan angin menjadi sejuk.",
        },
      },
      {
        kana: "か.える",
        romaji: "ka.eru",
        examples: [{ word: "変える", reading: "かえる", meaning: "Mengubah" }],
        sentence: {
          jp: "会議の時間を三時から四時に変えます。",
          reading: "かいぎのじかんをさんじからよじにかえます。",
          meaning: "Saya mengubah jadwal rapat dari jam tiga ke jam empat.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ヘン",
        romaji: "hen",
        examples: [
          { word: "大変", reading: "たいへん", meaning: "Berat / Sangat" },
          { word: "変化", reading: "へんか", meaning: "Perubahan" },
        ],
        sentence: {
          jp: "引っ越しの準備はとても大変でした。",
          reading: "ひっこしのじゅんびはとてもたいへんでした。",
          meaning: "Persiapan pindahan rumah sangat melelahkan.",
        },
      },
    ],
  },
  "lesson-kanji-n3-ka-change": {
    kunyomi: [
      {
        kana: "ば.ける",
        romaji: "ba.keru",
        examples: [
          { word: "化ける", reading: "ばける", meaning: "Berubah wujud" },
          { word: "お化け", reading: "おばけ", meaning: "Hantu" },
        ],
        sentence: {
          jp: "昔話ではキツネが人に化けることがあります。",
          reading: "むかしばなしではキツネがひとにばけることがあります。",
          meaning:
            "Dalam dongeng, rubah terkadang berubah wujud menjadi manusia.",
        },
      },
    ],
    onyomi: [
      {
        kana: "カ",
        romaji: "ka",
        examples: [
          { word: "文化", reading: "ぶんか", meaning: "Budaya" },
          { word: "変化", reading: "へんか", meaning: "Perubahan" },
        ],
        sentence: {
          jp: "日本の伝統文化にとても興味があります。",
          reading: "にほんのでんとうぶんかにとてもきょうみがあります。",
          meaning: "Saya sangat tertarik dengan budaya tradisional Jepang.",
        },
      },
      {
        kana: "ケ",
        romaji: "ke",
        examples: [
          { word: "化粧", reading: "けしょう", meaning: "Riasan wajah" },
        ],
        sentence: {
          jp: "出かける前に軽く化粧をします。",
          reading: "でかけるまえにかるくけしょうをします。",
          meaning: "Sebelum berangkat keluar saya berdandan tipis.",
        },
      },
    ],
  },
  "lesson-kanji-n3-aratameru": {
    kunyomi: [
      {
        kana: "あらた.める",
        romaji: "arata.meru",
        examples: [
          {
            word: "改める",
            reading: "あらためる",
            meaning: "Memperbaiki / Meninjau ulang",
          },
        ],
        sentence: {
          jp: "生活リズムを改めて早起きするようにしています。",
          reading: "せいかつリズムをあらためてはやおきするようにしています。",
          meaning: "Saya memperbaiki pola hidup agar terbiasa bangun pagi.",
        },
      },
    ],
    onyomi: [
      {
        kana: "カイ",
        romaji: "kai",
        examples: [
          {
            word: "改善",
            reading: "かいぜん",
            meaning: "Perbaikan / Peningkatan",
          },
          {
            word: "改札",
            reading: "かいさつ",
            meaning: "Gerbang tiket stasiun",
          },
        ],
        sentence: {
          jp: "駅の改札の前で友達と待ち合わせます。",
          reading: "えきのかいさつのまえでともだちとまちあわせます。",
          meaning: "Saya janjian bertemu teman di depan gerbang tiket stasiun.",
        },
      },
    ],
  },
  "lesson-kanji-n3-yoi-good": {
    kunyomi: [
      {
        kana: "よ.い",
        romaji: "yo.i",
        examples: [
          { word: "善い", reading: "よい", meaning: "Baik (secara moral)" },
        ],
        sentence: {
          jp: "毎日少しずつ善い行いを心がけています。",
          reading: "まいにちすこしずつよいおこないをこころがけています。",
          meaning:
            "Setiap hari saya berusaha melakukan perbuatan baik sedikit demi sedikit.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ゼン",
        romaji: "zen",
        examples: [
          { word: "改善", reading: "かいぜん", meaning: "Perbaikan" },
          { word: "善良", reading: "ぜんりょう", meaning: "Baik hati" },
        ],
        sentence: {
          jp: "みんなの意見のおかげで問題が改善しました。",
          reading: "みんなのいけんのおかげでもんだいがかいぜんしました。",
          meaning: "Berkat pendapat semua orang, masalahnya telah membaik.",
        },
      },
    ],
  },
  "lesson-kanji-n3-nobi-delay": {
    kunyomi: [
      {
        kana: "の.びる",
        romaji: "no.biru",
        examples: [
          {
            word: "延びる",
            reading: "のびる",
            meaning: "Tertunda / Diperpanjang",
          },
        ],
        sentence: {
          jp: "雨で野球の試合が来週に延びました。",
          reading: "あめでやきゅうのしあいがらいしゅうにのびました。",
          meaning: "Pertandingan bisbol ditunda ke minggu depan karena hujan.",
        },
      },
    ],
    onyomi: [
      {
        kana: "エン",
        romaji: "en",
        examples: [
          { word: "延期", reading: "えんき", meaning: "Penundaan" },
          { word: "延長", reading: "えんちょう", meaning: "Perpanjangan" },
        ],
        sentence: {
          jp: "台風のため旅行を延期することにしました。",
          reading: "たいふうのためりょこうをえんきすることにしました。",
          meaning: "Karena topan, kami memutuskan menunda perjalanan.",
        },
      },
    ],
  },
  "lesson-kanji-n3-chijimu": {
    kunyomi: [
      {
        kana: "ちぢ.む",
        romaji: "chiji.mu",
        examples: [{ word: "縮む", reading: "ちぢむ", meaning: "Menyusut" }],
        sentence: {
          jp: "お湯で洗ったらセーターが少し縮みました。",
          reading: "おゆであらったらセーターがすこしちぢみました。",
          meaning:
            "Saat dicuci dengan air hangat, sweter ini sedikit menyusut.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シュク",
        romaji: "shuku",
        examples: [
          { word: "短縮", reading: "たんしゅく", meaning: "Pemendekan waktu" },
          {
            word: "縮小",
            reading: "しゅくしょう",
            meaning: "Pengecilan ukuran",
          },
        ],
        sentence: {
          jp: "会議の時間を一時間に短縮しました。",
          reading: "かいぎのじかんをいちじかんにたんしゅくしました。",
          meaning: "Kami mempersingkat waktu rapat menjadi satu jam.",
        },
      },
    ],
  },
  "lesson-kanji-n3-nobiru": {
    kunyomi: [
      {
        kana: "の.びる",
        romaji: "no.biru",
        examples: [
          { word: "伸びる", reading: "のびる", meaning: "Memanjang / Tumbuh" },
        ],
        sentence: {
          jp: "最近髪がかなり伸びたので切りに行きます。",
          reading: "さいきんかみがかなりのびたのできりにいきます。",
          meaning:
            "Belakangan ini rambut saya cukup panjang jadi saya mau potong rambut.",
        },
      },
      {
        kana: "の.ばす",
        romaji: "no.basu",
        examples: [
          {
            word: "伸ばす",
            reading: "のばす",
            meaning: "Meregangkan / Memperpanjang",
          },
        ],
        sentence: {
          jp: "朝起きたらまず腕を上に伸ばします。",
          reading: "あさおきたらまずうでをうえにのばします。",
          meaning:
            "Begitu bangun pagi, hal pertama yang saya lakukan adalah meregangkan lengan ke atas.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シン",
        romaji: "shin",
        examples: [
          {
            word: "伸縮",
            reading: "しんしゅく",
            meaning: "Elastis / Mulur-mengkerut",
          },
        ],
        sentence: {
          jp: "このズボンは伸縮性があって動きやすいです。",
          reading: "このズボンはしんしゅくせいがあってうごきやすいです。",
          meaning: "Celana ini elastis sehingga mudah untuk bergerak.",
        },
      },
    ],
  },
  "lesson-kanji-n3-taoreru": {
    kunyomi: [
      {
        kana: "たお.れる",
        romaji: "tao.reru",
        examples: [
          { word: "倒れる", reading: "たおれる", meaning: "Roboh / Pingsan" },
        ],
        sentence: {
          jp: "強い風で駅前の自転車が倒れました。",
          reading: "つよいかぜでえきまえのじてんしゃがたおれました。",
          meaning: "Sepeda di depan stasiun tumbang karena angin kencang.",
        },
      },
    ],
    onyomi: [
      {
        kana: "トウ",
        romaji: "tou",
        examples: [
          { word: "面倒", reading: "めんどう", meaning: "Merepotkan" },
          {
            word: "倒産",
            reading: "とうさん",
            meaning: "Bangkrut (perusahaan)",
          },
        ],
        sentence: {
          jp: "毎日お弁当を作るのは少し面倒です。",
          reading: "まいにちおべんとうをつくるのはすこしめんどうです。",
          meaning: "Membuat bekal setiap hari terasa sedikit merepotkan.",
        },
      },
    ],
  },
  "lesson-kanji-n3-katamuku": {
    kunyomi: [
      {
        kana: "かたむ.く",
        romaji: "katamu.ku",
        examples: [
          { word: "傾く", reading: "かたむく", meaning: "Miring / Condong" },
        ],
        sentence: {
          jp: "夕方になり、太陽が西に傾いてきました。",
          reading: "ゆうがたになり、たいようがにしにかたむいてきました。",
          meaning: "Menjelang sore, matahari mulai condong ke barat.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ケイ",
        romaji: "kei",
        examples: [
          { word: "傾向", reading: "けいこう", meaning: "Kecenderungan" },
          { word: "傾斜", reading: "けいしゃ", meaning: "Kemiringan" },
        ],
        sentence: {
          jp: "最近は家で働く人が増える傾向があります。",
          reading: "さいきんはいえではたらくひとがふえるけいこうがあります。",
          meaning:
            "Belakangan ini ada kecenderungan semakin banyak orang bekerja dari rumah.",
        },
      },
    ],
  },
  "lesson-kanji-n3-yureru": {
    kunyomi: [
      {
        kana: "ゆ.れる",
        romaji: "yu.reru",
        examples: [
          {
            word: "揺れる",
            reading: "ゆれる",
            meaning: "Bergoyang / Bergetar",
          },
        ],
        sentence: {
          jp: "バスがかなり揺れるので手すりにつかまってください。",
          reading: "バスがかなりゆれるのでてすりにつかまってください。",
          meaning:
            "Busnya cukup bergoyang, jadi silakan berpegangan pada pegangan tangan.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ヨウ",
        romaji: "you",
        examples: [
          {
            word: "動揺",
            reading: "どうよう",
            meaning: "Gelisah / Terguncang",
          },
        ],
        sentence: {
          jp: "急な知らせを聞いて少し動揺しました。",
          reading: "きゅうなしらせをきいてすこしどうようしました。",
          meaning: "Saya sedikit terguncang saat mendengar kabar mendadak itu.",
        },
      },
    ],
  },
  "lesson-kanji-n3-nagareru": {
    kunyomi: [
      {
        kana: "なが.れる",
        romaji: "naga.reru",
        examples: [
          { word: "流れる", reading: "ながれる", meaning: "Mengalir" },
        ],
        sentence: {
          jp: "この川の向こうへきれいな水が流れています。",
          reading: "このかわのむこうへきれいなみずがながれています。",
          meaning: "Air yang jernih mengalir ke seberang sungai ini.",
        },
      },
    ],
    onyomi: [
      {
        kana: "リュウ",
        romaji: "ryuu",
        examples: [
          { word: "交流", reading: "こうりゅう", meaning: "Pertukaran budaya" },
          { word: "流行", reading: "りゅうこう", meaning: "Tren / Populer" },
        ],
        sentence: {
          jp: "留学生との交流会はとても楽しかったです。",
          reading: "りゅうがくせいとのこうりゅうかいはとてもたのしかったです。",
          meaning:
            "Acara pertukaran dengan mahasiswa asing sangat menyenangkan.",
        },
      },
    ],
  },
  "lesson-kanji-n3-uku": {
    kunyomi: [
      {
        kana: "う.く",
        romaji: "u.ku",
        examples: [{ word: "浮く", reading: "うく", meaning: "Mengapung" }],
        sentence: {
          jp: "池の上に白い花びらが浮いています。",
          reading: "いけのうえにしろいはなびらがういています。",
          meaning: "Kelopak bunga putih mengapung di atas kolam.",
        },
      },
      {
        kana: "う.かぶ",
        romaji: "u.kabu",
        examples: [
          {
            word: "浮かぶ",
            reading: "うかぶ",
            meaning: "Muncul di benak / Terapung",
          },
        ],
        sentence: {
          jp: "散歩をしているといいアイデアが浮かびます。",
          reading: "さんぽをしているといいアイデアがうかびます。",
          meaning:
            "Saat jalan-jalan santai, ide bagus sering muncul di benak saya.",
        },
      },
    ],
    onyomi: [
      {
        kana: "フ",
        romaji: "fu",
        examples: [
          { word: "浮上", reading: "ふじょう", meaning: "Muncul ke permukaan" },
        ],
        sentence: {
          jp: "新しい問題が会議で浮上しました。",
          reading: "あたらしいもんだいがかいぎでふじょうしました。",
          meaning: "Masalah baru muncul dalam rapat tersebut.",
        },
      },
    ],
  },
  "lesson-kanji-n3-shizumu": {
    kunyomi: [
      {
        kana: "しず.む",
        romaji: "shizu.mu",
        examples: [
          { word: "沈む", reading: "しずむ", meaning: "Tenggelam / Terbenam" },
        ],
        sentence: {
          jp: "夕日が海にゆっくりと沈んでいきました。",
          reading: "ゆうひがうみにゆっくりとしずんでいきました。",
          meaning: "Matahari senja perlahan terbenam di laut.",
        },
      },
    ],
    onyomi: [
      {
        kana: "チン",
        romaji: "chin",
        examples: [
          { word: "沈黙", reading: "ちんもく", meaning: "Keheningan" },
          {
            word: "沈着",
            reading: "ちんちゃく",
            meaning: "Tenang dan terkendali",
          },
        ],
        sentence: {
          jp: "部屋の中に長い沈黙が続きました。",
          reading: "へやのなかにながいちんもくがつづきました。",
          meaning: "Keheningan yang panjang berlangsung di dalam ruangan.",
        },
      },
    ],
  },
  "lesson-kanji-n3-chiru": {
    kunyomi: [
      {
        kana: "ち.る",
        romaji: "chi.ru",
        examples: [
          { word: "散る", reading: "ちる", meaning: "Berguguran / Tersebar" },
        ],
        sentence: {
          jp: "風で桜の花がきれいに散っています。",
          reading: "かぜでさくらのはながきれいにちっています。",
          meaning: "Bunga sakura berguguran dengan indah karena angin.",
        },
      },
    ],
    onyomi: [
      {
        kana: "サン",
        romaji: "san",
        examples: [
          { word: "散歩", reading: "さんぽ", meaning: "Jalan-jalan santai" },
          { word: "解散", reading: "かいさん", meaning: "Bubar" },
        ],
        sentence: {
          jp: "毎朝公園の周りを三十分ほど散歩します。",
          reading: "まいあさこうえんのまわりをさんじゅっぷんほどさんぽします。",
          meaning:
            "Setiap pagi saya jalan-jalan santai mengelilingi taman sekitar tiga puluh menit.",
        },
      },
    ],
  },
  "lesson-kanji-n3-tsumu": {
    kunyomi: [
      {
        kana: "つ.む",
        romaji: "tsu.mu",
        examples: [
          { word: "積む", reading: "つむ", meaning: "Menumpuk / Memuat" },
        ],
        sentence: {
          jp: "トラックに大きな荷物を積んでいます。",
          reading: "トラックにおおきなにもつをつんでいます。",
          meaning: "Mereka sedang memuat barang besar ke atas truk.",
        },
      },
      {
        kana: "つ.もる",
        romaji: "tsu.moru",
        examples: [
          { word: "積もる", reading: "つもる", meaning: "Menumpuk (salju)" },
        ],
        sentence: {
          jp: "一晩で庭に雪がたくさん積もりました。",
          reading: "ひとばんでにわにゆきがたくさんつもりました。",
          meaning: "Dalam semalam salju menumpuk banyak di halaman.",
        },
      },
    ],
    onyomi: [
      {
        kana: "セキ",
        romaji: "seki",
        examples: [
          { word: "積極的", reading: "せっきょくてき", meaning: "Proaktif" },
          { word: "面積", reading: "めんせき", meaning: "Luas area" },
        ],
        sentence: {
          jp: "授業では積極的に質問するようにしています。",
          reading:
            "じゅぎょうではせっきょくてきにしつもんするようにしています。",
          meaning: "Di kelas saya berusaha untuk aktif bertanya.",
        },
      },
    ],
  },
  "lesson-kanji-n3-tassuru": {
    kunyomi: [
      {
        kana: "-たち",
        romaji: "-tachi",
        examples: [
          { word: "友達", reading: "ともだち", meaning: "Teman" },
          { word: "子供達", reading: "こどもたち", meaning: "Anak-anak" },
        ],
        sentence: {
          jp: "週末に友達と映画を見に行きました。",
          reading: "しゅうまつにともだちとえいがをみにいきました。",
          meaning: "Pada akhir pekan saya pergi menonton film bersama teman.",
        },
      },
    ],
    onyomi: [
      {
        kana: "タツ",
        romaji: "tatsu",
        examples: [
          { word: "達成", reading: "たっせい", meaning: "Pencapaian" },
          { word: "発達", reading: "はったつ", meaning: "Perkembangan" },
        ],
        sentence: {
          jp: "今年の目標をやっと達成できました。",
          reading: "ことしのもくひょうをやっとたっせいできました。",
          meaning: "Saya akhirnya berhasil mencapai target tahun ini.",
        },
      },
    ],
  },
  "lesson-kanji-n3-itaru": {
    kunyomi: [
      {
        kana: "いた.る",
        romaji: "ita.ru",
        examples: [
          { word: "至る", reading: "いたる", meaning: "Mencapai / Tiba di" },
        ],
        sentence: {
          jp: "長い話し合いの結果、合意に至りました。",
          reading: "ながいはなしあいのけっか、ごういにいたりました。",
          meaning: "Sebagai hasil diskusi panjang, kami mencapai kesepakatan.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シ",
        romaji: "shi",
        examples: [
          { word: "必至", reading: "ひっし", meaning: "Tak terelakkan" },
          {
            word: "冬至",
            reading: "とうじ",
            meaning: "Titik balik matahari musim dingin",
          },
        ],
        sentence: {
          jp: "冬至の日にはゆず湯に入ります。",
          reading: "とうじのひにはゆずゆにはいります。",
          meaning:
            "Pada hari titik balik matahari musim dingin, orang Jepang berendam air jeruk yuzu.",
        },
      },
    ],
  },
  "lesson-kanji-n3-sumu-finish": {
    kunyomi: [
      {
        kana: "す.む",
        romaji: "su.mu",
        examples: [
          { word: "済む", reading: "すむ", meaning: "Selesai / Tuntas" },
        ],
        sentence: {
          jp: "今日の仕事は五時までに全部済みました。",
          reading: "きょうのしごとはごじまでにぜんぶすみました。",
          meaning: "Pekerjaan hari ini semuanya selesai sebelum jam lima.",
        },
      },
    ],
    onyomi: [
      {
        kana: "サイ",
        romaji: "sai",
        examples: [
          { word: "経済", reading: "けいざい", meaning: "Ekonomi" },
          { word: "返済", reading: "へんさい", meaning: "Pelunasan hutang" },
        ],
        sentence: {
          jp: "ニュースで日本の経済について話していました。",
          reading: "ニュースでにほんのけいざいについてはなしていました。",
          meaning: "Di berita sedang dibahas mengenai ekonomi Jepang.",
        },
      },
    ],
  },
  "lesson-kanji-n3-kan-complete": {
    kunyomi: [],
    onyomi: [
      {
        kana: "カン",
        romaji: "kan",
        examples: [
          { word: "完成", reading: "かんせい", meaning: "Selesai sempurna" },
          { word: "完全", reading: "かんぜん", meaning: "Lengkap / Sempurna" },
        ],
        sentence: {
          jp: "新しい駅の建物がついに完成しました。",
          reading: "あたらしいえきのたてものがついにかんせいしました。",
          meaning: "Bangunan stasiun yang baru akhirnya selesai sepenuhnya.",
        },
      },
    ],
  },
  "lesson-kanji-n3-ryou-finish": {
    kunyomi: [],
    onyomi: [
      {
        kana: "リョウ",
        romaji: "ryou",
        examples: [
          { word: "了解", reading: "りょうかい", meaning: "Dimengerti / Siap" },
          {
            word: "終了",
            reading: "しゅうりょう",
            meaning: "Berakhir / Selesai",
          },
        ],
        sentence: {
          jp: "テストは四時ちょうどに終了します。",
          reading: "テストはよじちょうどにしゅうりょうします。",
          meaning: "Ujian akan berakhir tepat pada jam empat.",
        },
      },
    ],
  },
  "lesson-kanji-n3-hayai-fast": {
    kunyomi: [
      {
        kana: "はや.い",
        romaji: "haya.i",
        examples: [{ word: "速い", reading: "はやい", meaning: "Cepat" }],
        sentence: {
          jp: "新幹線は飛行機と同じくらい移動が速いです。",
          reading: "しんかんせんはひこうきとおなじくらいいどうがはやいです。",
          meaning: "Shinkansen melaju secepat pesawat dalam hal perpindahan.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ソク",
        romaji: "soku",
        examples: [
          {
            word: "高速",
            reading: "こうそく",
            meaning: "Kecepatan tinggi / Tol",
          },
          { word: "速度", reading: "そくど", meaning: "Kecepatan" },
        ],
        sentence: {
          jp: "高速道路を使うと一時間で着きます。",
          reading: "こうそくどうろをつかうといちじかんでつきます。",
          meaning: "Kalau lewat jalan tol, akan tiba dalam satu jam.",
        },
      },
    ],
  },
};
