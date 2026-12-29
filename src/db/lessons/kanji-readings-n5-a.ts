import type { KanjiReadingGuide } from "./kanji-readings-types";

export const KANJI_READING_GUIDES_N5_A: Record<string, KanjiReadingGuide> = {
  "lesson-kanji-hi": {
    kunyomi: [
      {
        kana: "ひ",
        romaji: "hi",
        examples: [
          { word: "日", reading: "ひ", meaning: "Hari / Matahari" },
          { word: "朝日", reading: "あさひ", meaning: "Matahari pagi" },
        ],
        sentence: {
          jp: "晴れた日は公園を散歩すると気持ちがいいです。",
          reading: "はれたひはこうえんをさんぽするときもちがいいです。",
          meaning:
            "Pada hari yang cerah, berjalan santai di taman terasa menyegarkan.",
        },
      },
      {
        kana: "-び",
        romaji: "-bi",
        examples: [
          { word: "日曜日", reading: "にちようび", meaning: "Hari Minggu" },
          {
            word: "誕生日",
            reading: "たんじょうび",
            meaning: "Hari ulang tahun",
          },
        ],
        sentence: {
          jp: "来週の日曜日に友達と映画を見に行きます。",
          reading: "らいしゅうのにちようびにともだちとえいがをみにいきます。",
          meaning:
            "Hari Minggu minggu depan saya akan pergi menonton film bersama teman.",
        },
      },
      {
        kana: "-か",
        romaji: "-ka",
        examples: [
          {
            word: "三日",
            reading: "みっか",
            meaning: "Tanggal tiga / Tiga hari",
          },
          {
            word: "五日",
            reading: "いつか",
            meaning: "Tanggal lima / Lima hari",
          },
        ],
        sentence: {
          jp: "来月の五日から新しい授業が始まります。",
          reading: "らいげつのいつからあたらしいじゅぎょうがはじまります。",
          meaning: "Kelas baru akan dimulai pada tanggal lima bulan depan.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ニチ",
        romaji: "nichi",
        examples: [
          { word: "毎日", reading: "まいにち", meaning: "Setiap hari" },
          { word: "日曜日", reading: "にちようび", meaning: "Hari Minggu" },
        ],
        sentence: {
          jp: "私は毎日日本語の新聞を少し読んでいます。",
          reading: "わたしはまいにちにほんごのしんぶんをすこしよんでいます。",
          meaning:
            "Saya membaca koran bahasa Jepang sedikit demi sedikit setiap hari.",
        },
      },
      {
        kana: "ジツ",
        romaji: "jitsu",
        examples: [
          { word: "休日", reading: "きゅうじつ", meaning: "Hari libur" },
          { word: "本日", reading: "ほんじつ", meaning: "Hari ini (formal)" },
        ],
        sentence: {
          jp: "休日は家でゆっくり音楽を聴いて過ごします。",
          reading: "きゅうじつはいえでゆっくりおんがくをきいてすごします。",
          meaning:
            "Saat hari libur saya bersantai di rumah sambil mendengarkan musik.",
        },
      },
    ],
  },
  "lesson-kanji-tsuki": {
    kunyomi: [
      {
        kana: "つき",
        romaji: "tsuki",
        examples: [
          { word: "月", reading: "つき", meaning: "Bulan" },
          { word: "満月", reading: "まんげつ", meaning: "Bulan purnama" },
        ],
        sentence: {
          jp: "今夜は雲がなくて、きれいな月がよく見えます。",
          reading: "こんやはくもがなくて、きれいなつきがよくみえます。",
          meaning:
            "Malam ini tidak berawan sehingga bulan yang indah terlihat jelas.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ゲツ",
        romaji: "getsu",
        examples: [
          { word: "月曜日", reading: "げつようび", meaning: "Hari Senin" },
          { word: "今月", reading: "こんげつ", meaning: "Bulan ini" },
        ],
        sentence: {
          jp: "今月の月曜日から朝のジョギングを始めました。",
          reading: "こんげつのげつようびからあさのじょぎんぐをはじめました。",
          meaning: "Saya mulai jogging pagi sejak hari Senin bulan ini.",
        },
      },
      {
        kana: "ガツ",
        romaji: "gatsu",
        examples: [
          { word: "四月", reading: "しがつ", meaning: "Bulan April" },
          { word: "一月", reading: "いちがつ", meaning: "Bulan Januari" },
        ],
        sentence: {
          jp: "日本の多くの学校は四月に新学期が始まります。",
          reading:
            "にほんのおおくのがっこうはしがつにしんがっきがはじまります。",
          meaning:
            "Sebagian besar sekolah di Jepang memulai semester baru pada bulan April.",
        },
      },
    ],
  },
  "lesson-kanji-ka": {
    kunyomi: [
      {
        kana: "ひ",
        romaji: "hi",
        examples: [
          { word: "火", reading: "ひ", meaning: "Api" },
          {
            word: "火の用心",
            reading: "ひのようじん",
            meaning: "Waspada bahaya api",
          },
        ],
        sentence: {
          jp: "料理が終わったら、忘れずに火を消してください。",
          reading: "りょうりがおわったら、わすれずにひをけしてください。",
          meaning: "Setelah selesai memasak, jangan lupa matikan apinya.",
        },
      },
      {
        kana: "-び",
        romaji: "-bi",
        examples: [
          { word: "花火", reading: "はなび", meaning: "Kembang api" },
          { word: "焚き火", reading: "たきび", meaning: "Api unggun" },
        ],
        sentence: {
          jp: "夏祭りの夜に川の近くで花火を見ました。",
          reading: "なつまつりのよるにかわのちかくではなびをみました。",
          meaning:
            "Pada malam festival musim panas saya menonton kembang api di dekat sungai.",
        },
      },
    ],
    onyomi: [
      {
        kana: "カ",
        romaji: "ka",
        examples: [
          { word: "火曜日", reading: "かようび", meaning: "Hari Selasa" },
          { word: "火山", reading: "かざん", meaning: "Gunung berapi" },
          { word: "火事", reading: "かじ", meaning: "Kebakaran" },
        ],
        sentence: {
          jp: "火曜日の授業で日本の火山について調べました。",
          reading: "かようびのじゅぎょうでにほんのかざんについてしらべました。",
          meaning:
            "Pada pelajaran hari Selasa kami meneliti tentang gunung berapi di Jepang.",
        },
      },
    ],
  },
  "lesson-kanji-mizu": {
    kunyomi: [
      {
        kana: "みず",
        romaji: "mizu",
        examples: [
          { word: "水", reading: "みず", meaning: "Air" },
          { word: "飲み水", reading: "のみみず", meaning: "Air minum" },
        ],
        sentence: {
          jp: "走った後でのどが渇いたので、冷たい水を飲みました。",
          reading:
            "はしったあとでのどがかわいたので、つめたいみずをのみました。",
          meaning: "Karena haus setelah berlari, saya minum air dingin.",
        },
      },
    ],
    onyomi: [
      {
        kana: "スイ",
        romaji: "sui",
        examples: [
          { word: "水曜日", reading: "すいようび", meaning: "Hari Rabu" },
          { word: "水泳", reading: "すいえい", meaning: "Berenang" },
        ],
        sentence: {
          jp: "毎週水曜日にスポーツセンターで水泳を習っています。",
          reading:
            "まいしゅうすいようびにすぽーつせんたーですいえいをならっています。",
          meaning: "Setiap hari Rabu saya berlatih renang di pusat olahraga.",
        },
      },
    ],
  },
  "lesson-kanji-ki": {
    kunyomi: [
      {
        kana: "き",
        romaji: "ki",
        examples: [
          { word: "木", reading: "き", meaning: "Pohon / Kayu" },
          {
            word: "植木",
            reading: "うえき",
            meaning: "Tanaman pot / pohon hias",
          },
        ],
        sentence: {
          jp: "公園の大きな木の下に座って本を読みました。",
          reading: "こうえんのおおきなきのしたにすわってほんをよみました。",
          meaning: "Saya duduk di bawah pohon besar di taman dan membaca buku.",
        },
      },
      {
        kana: "こ-",
        romaji: "ko-",
        examples: [
          { word: "木陰", reading: "こかげ", meaning: "Bayangan pohon" },
          {
            word: "木漏れ日",
            reading: "こもれび",
            meaning: "Cahaya matahari di sela daun",
          },
        ],
        sentence: {
          jp: "暑い午後は涼しい木陰で少し休みましょう。",
          reading: "あついごごはすずしいこかげですこしやすみましょう。",
          meaning:
            "Pada siang yang terik mari beristirahat sebentar di bawah bayangan pohon yang sejuk.",
        },
      },
    ],
    onyomi: [
      {
        kana: "モク",
        romaji: "moku",
        examples: [
          { word: "木曜日", reading: "もくようび", meaning: "Hari Kamis" },
          { word: "木材", reading: "もくざい", meaning: "Kayu bahan bangunan" },
        ],
        sentence: {
          jp: "木曜日の午後に木工のワークショップがあります。",
          reading: "もくようびのごごにもっこうのわーくしょっぷがあります。",
          meaning: "Ada lokakarya kerajinan kayu pada Kamis siang.",
        },
      },
      {
        kana: "ボク",
        romaji: "boku",
        examples: [
          { word: "大木", reading: "たいぼく", meaning: "Pohon raksasa" },
          { word: "土木", reading: "どぼく", meaning: "Teknik sipil" },
        ],
        sentence: {
          jp: "古いお寺の庭に立派な大木が立っています。",
          reading: "ふるいおてらのにわにりっぱなたいぼくがたっています。",
          meaning: "Sebuah pohon besar yang megah berdiri di halaman kuil tua.",
        },
      },
    ],
  },
  "lesson-kanji-kane": {
    kunyomi: [
      {
        kana: "かね",
        romaji: "kane",
        examples: [
          { word: "お金", reading: "おかね", meaning: "Uang" },
          { word: "金持ち", reading: "かねもち", meaning: "Orang kaya" },
        ],
        sentence: {
          jp: "旅行に行くためにお金を少しずつ貯めています。",
          reading: "りょこうにいくためにおかねをすこしずつためています。",
          meaning:
            "Saya menabung uang sedikit demi sedikit untuk pergi berwisata.",
        },
      },
      {
        kana: "かな-",
        romaji: "kana-",
        examples: [
          { word: "金物", reading: "かなもの", meaning: "Perkakas logam" },
          { word: "金槌", reading: "かなづち", meaning: "Palu besi" },
        ],
        sentence: {
          jp: "本棚を修理するために父から金槌を借りました。",
          reading: "ほんだなをしゅうりするためにちちからかなづちをかりました。",
          meaning:
            "Saya meminjam palu besi dari ayah untuk memperbaiki rak buku.",
        },
      },
    ],
    onyomi: [
      {
        kana: "キン",
        romaji: "kin",
        examples: [
          { word: "金曜日", reading: "きんようび", meaning: "Hari Jumat" },
          { word: "金メダル", reading: "きんめだる", meaning: "Medali emas" },
        ],
        sentence: {
          jp: "金曜日の夜に家族みんなで晩ご飯を食べます。",
          reading: "きんようびのよるにかぞくみんなでばんごはんをたべます。",
          meaning:
            "Pada Jumat malam kami makan malam bersama seluruh keluarga.",
        },
      },
      {
        kana: "コン",
        romaji: "kon",
        examples: [
          { word: "金色", reading: "こんじき", meaning: "Warna keemasan" },
        ],
        sentence: {
          jp: "夕暮れの海が金色に光ってとてもきれいでした。",
          reading: "ゆうぐれのうみがこんじきにひかってとてもきれいでした。",
          meaning:
            "Laut saat senja berkilau keemasan dan terlihat sangat indah.",
        },
      },
    ],
  },
  "lesson-kanji-tsuchi": {
    kunyomi: [
      {
        kana: "つち",
        romaji: "tsuchi",
        examples: [
          { word: "土", reading: "つち", meaning: "Tanah" },
          { word: "赤土", reading: "あかつち", meaning: "Tanah liat merah" },
        ],
        sentence: {
          jp: "庭の柔らかい土にきれいな花の種を植えました。",
          reading: "にわのやわらかいつちにきれいなはなのたねをうえました。",
          meaning:
            "Saya menanam benih bunga yang indah di tanah halaman yang gembur.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ド",
        romaji: "do",
        examples: [
          { word: "土曜日", reading: "どようび", meaning: "Hari Sabtu" },
          { word: "粘土", reading: "ねんど", meaning: "Tanah liat" },
        ],
        sentence: {
          jp: "土曜日の朝は近くの市場へ買い物に出かけます。",
          reading: "どようびのあさはちかくのいちばへかいものにでかけます。",
          meaning: "Sabtu pagi saya pergi berbelanja ke pasar terdekat.",
        },
      },
      {
        kana: "ト",
        romaji: "to",
        examples: [{ word: "土地", reading: "とち", meaning: "Tanah / Lahan" }],
        sentence: {
          jp: "駅から近い土地はいつも人気が高いです。",
          reading: "えきからちかいとちはいつもにんきがたかいです。",
          meaning: "Lahan yang dekat dari stasiun selalu banyak diminati.",
        },
      },
    ],
  },
  "lesson-kanji-yama": {
    kunyomi: [
      {
        kana: "やま",
        romaji: "yama",
        examples: [
          { word: "山", reading: "やま", meaning: "Gunung" },
          { word: "山道", reading: "やまみち", meaning: "Jalan pegunungan" },
        ],
        sentence: {
          jp: "秋になると山の木々が赤や黄色に変わります。",
          reading: "あきになるとやまのきぎがあかやきいろにかわります。",
          meaning:
            "Saat musim gugur tiba, pepohonan di gunung berubah menjadi merah dan kuning.",
        },
      },
    ],
    onyomi: [
      {
        kana: "サン",
        romaji: "san",
        examples: [
          { word: "富士山", reading: "ふじさん", meaning: "Gunung Fuji" },
          { word: "火山", reading: "かざん", meaning: "Gunung berapi" },
          { word: "登山", reading: "とざん", meaning: "Pendakian gunung" },
        ],
        sentence: {
          jp: "来年の夏休みに富士山へ登ってみたいです。",
          reading: "らいねんのなつやすみにふじさんへのぼってみたいです。",
          meaning:
            "Saya ingin mencoba mendaki Gunung Fuji pada liburan musim panas tahun depan.",
        },
      },
    ],
  },
  "lesson-kanji-kawa": {
    kunyomi: [
      {
        kana: "かわ",
        romaji: "kawa",
        examples: [
          { word: "川", reading: "かわ", meaning: "Sungai" },
          { word: "川岸", reading: "かわぎし", meaning: "Tepi sungai" },
          { word: "小川", reading: "おがわ", meaning: "Sungai kecil" },
        ],
        sentence: {
          jp: "町の真ん中を流れる川で子どもたちが遊んでいます。",
          reading: "まちのまんなかをながれるかわでこどもたちがあそんでいます。",
          meaning:
            "Anak-anak sedang bermain di sungai yang mengalir di tengah kota.",
        },
      },
    ],
    onyomi: [
      {
        kana: "セン",
        romaji: "sen",
        examples: [
          { word: "河川", reading: "かせん", meaning: "Sungai dan aliran air" },
          { word: "山川", reading: "さんせん", meaning: "Gunung dan sungai" },
        ],
        sentence: {
          jp: "この地域の河川は水がとても澄んでいてきれいです。",
          reading: "このちいきのかせんはみずがとてもすんでいてきれいです。",
          meaning:
            "Sungai-sungai di daerah ini airnya sangat jernih dan bersih.",
        },
      },
    ],
  },
  "lesson-kanji-hito": {
    kunyomi: [
      {
        kana: "ひと",
        romaji: "hito",
        examples: [
          { word: "人", reading: "ひと", meaning: "Orang" },
          { word: "人々", reading: "ひとびと", meaning: "Orang-orang" },
        ],
        sentence: {
          jp: "朝の駅の前には通勤する人がたくさんいます。",
          reading: "あさのえきのまえにはつうきんするひとがたくさんいます。",
          meaning:
            "Di depan stasiun pada pagi hari ada banyak orang yang berangkat kerja.",
        },
      },
      {
        kana: "-り",
        romaji: "-ri",
        examples: [
          {
            word: "一人",
            reading: "ひとり",
            meaning: "Satu orang / Sendirian",
          },
          { word: "二人", reading: "ふたり", meaning: "Dua orang" },
        ],
        sentence: {
          jp: "週末は友達と二人で京都へ旅行に行きます。",
          reading:
            "しゅうまつはともだちとふたりできょうとへりょこうにいきます。",
          meaning:
            "Akhir pekan ini saya pergi berwisata berdua bersama teman ke Kyoto.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ジン",
        romaji: "jin",
        examples: [
          { word: "日本人", reading: "にほんじん", meaning: "Orang Jepang" },
          { word: "外国人", reading: "がいこくじん", meaning: "Orang asing" },
        ],
        sentence: {
          jp: "私の日本語クラスにはいろいろな国の外国人がいます。",
          reading:
            "わたしのにほんごくらすにはいろいろなくにのがいこくじんがいます。",
          meaning:
            "Di kelas bahasa Jepang saya ada orang asing dari berbagai negara.",
        },
      },
      {
        kana: "ニン",
        romaji: "nin",
        examples: [
          { word: "三人", reading: "さんにん", meaning: "Tiga orang" },
          { word: "人間", reading: "にんげん", meaning: "Manusia" },
        ],
        sentence: {
          jp: "テーブルの上に三人分のランチを並べました。",
          reading: "てーぶるのうえにさんにんぶんのらんちをならべました。",
          meaning: "Saya menata makan siang untuk tiga orang di atas meja.",
        },
      },
    ],
  },
  "lesson-kanji-n5-ichi": {
    kunyomi: [
      {
        kana: "ひと.つ",
        romaji: "hito(tsu)",
        examples: [
          { word: "一つ", reading: "ひとつ", meaning: "Satu buah" },
          { word: "一つ目", reading: "ひとつめ", meaning: "Yang pertama" },
        ],
        sentence: {
          jp: "かばんの中に赤いりんごが一つ入っています。",
          reading: "かばんのなかにあかいりんごがひとつはいっています。",
          meaning: "Di dalam tas terdapat satu buah apel merah.",
        },
      },
      {
        kana: "ひと-",
        romaji: "hito-",
        examples: [
          {
            word: "一人",
            reading: "ひとり",
            meaning: "Satu orang / Sendirian",
          },
          { word: "一言", reading: "ひとこと", meaning: "Sepatah kata" },
        ],
        sentence: {
          jp: "卒業式の日に先生から温かい一言をもらいました。",
          reading:
            "そつぎょうしきのひにせんせいからあたたかいひとことをもらいました。",
          meaning:
            "Pada hari kelulusan saya menerima sepatah kata hangat dari guru.",
        },
      },
    ],
    onyomi: [
      {
        kana: "イチ",
        romaji: "ichi",
        examples: [
          { word: "一日", reading: "いちにち", meaning: "Satu hari" },
          { word: "一番", reading: "いちばん", meaning: "Nomor satu / Paling" },
        ],
        sentence: {
          jp: "四つの季節の中で春が一番好きです。",
          reading: "よっつのきせつのなかではるがいちばんすきです。",
          meaning: "Di antara empat musim, saya paling menyukai musim semi.",
        },
      },
      {
        kana: "イツ",
        romaji: "itsu",
        examples: [
          {
            word: "統一",
            reading: "とういつ",
            meaning: "Penyatuan / Unifikasi",
          },
        ],
        sentence: {
          jp: "話し合いの後で、クラス全体の意見を統一しました。",
          reading:
            "はなしあいのあとで、くらすぜんたいのいけんをとういつしました。",
          meaning:
            "Setelah berdiskusi, kami menyatukan pendapat seluruh kelas.",
        },
      },
    ],
  },
  "lesson-kanji-n5-ni": {
    kunyomi: [
      {
        kana: "ふた.つ",
        romaji: "futa(tsu)",
        examples: [{ word: "二つ", reading: "ふたつ", meaning: "Dua buah" }],
        sentence: {
          jp: "お皿に甘いみかんを二つ載せて持って来ました。",
          reading: "おさらにあまいみかんをふたつのせてってきました。",
          meaning: "Saya membawa dua buah jeruk manis di atas piring.",
        },
      },
      {
        kana: "ふた",
        romaji: "futa",
        examples: [
          { word: "二人", reading: "ふたり", meaning: "Dua orang" },
          {
            word: "二日",
            reading: "ふつか",
            meaning: "Tanggal dua / Dua hari",
          },
        ],
        sentence: {
          jp: "弟と二人で夕方まで公園を散歩しました。",
          reading: "おとうととふたりでゆうがたまでこうえんをさんぽしました。",
          meaning:
            "Saya berjalan-jalan berdua bersama adik laki-laki di taman hingga sore.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ニ",
        romaji: "ni",
        examples: [
          { word: "二月", reading: "にがつ", meaning: "Bulan Februari" },
          { word: "二階", reading: "にかい", meaning: "Lantai dua" },
        ],
        sentence: {
          jp: "私の教室はこの建物の二階にあります。",
          reading: "わたしのきょうしつはこのたてもののにかいにあります。",
          meaning: "Ruang kelas saya berada di lantai dua gedung ini.",
        },
      },
    ],
  },
  "lesson-kanji-n5-san": {
    kunyomi: [
      {
        kana: "みっ.つ",
        romaji: "mit(tsu)",
        examples: [{ word: "三つ", reading: "みっつ", meaning: "Tiga buah" }],
        sentence: {
          jp: "机の上に新しい鉛筆が三つ並んでいます。",
          reading: "つくえのうえにあたらしいえんぴつがみっつならんでいます。",
          meaning: "Ada tiga pensil baru berjajar di atas meja.",
        },
      },
      {
        kana: "み",
        romaji: "mi",
        examples: [
          {
            word: "三日",
            reading: "みっか",
            meaning: "Tanggal tiga / Tiga hari",
          },
          { word: "三日月", reading: "みかづき", meaning: "Bulan sabit" },
        ],
        sentence: {
          jp: "西の空に細い三日月がきれいに浮かんでいます。",
          reading: "にしのそらにほそいみかづきがきれいにうかんでいます。",
          meaning:
            "Bulan sabit yang tipis tampak indah mengambang di langit barat.",
        },
      },
    ],
    onyomi: [
      {
        kana: "サン",
        romaji: "san",
        examples: [
          { word: "三時", reading: "さんじ", meaning: "Pukul tiga" },
          { word: "三月", reading: "さんがつ", meaning: "Bulan Maret" },
        ],
        sentence: {
          jp: "午後三時に駅前のカフェで会いましょう。",
          reading: "ごごさんじにえきまえのかふぇであいましょう。",
          meaning: "Mari bertemu di kafe depan stasiun pada pukul tiga sore.",
        },
      },
    ],
  },
  "lesson-kanji-n5-yon": {
    kunyomi: [
      {
        kana: "よん",
        romaji: "yon",
        examples: [
          { word: "四階", reading: "よんかい", meaning: "Lantai empat" },
          { word: "四百", reading: "よんひゃく", meaning: "Empat ratus" },
        ],
        sentence: {
          jp: "エレベーターに乗って四階の本屋へ行きました。",
          reading: "えれべーたーにのってよんかいのほんやへいきました。",
          meaning: "Saya naik lift menuju toko buku di lantai empat.",
        },
      },
      {
        kana: "よっ.つ",
        romaji: "yot(tsu)",
        examples: [
          { word: "四つ", reading: "よっつ", meaning: "Empat buah" },
          { word: "四つ角", reading: "よつかど", meaning: "Perempatan jalan" },
        ],
        sentence: {
          jp: "箱の中にチョコレートが四つ残っています。",
          reading: "はこのなかにちょこれーとがよっつのこっています。",
          meaning: "Di dalam kotak masih tersisa empat potong cokelat.",
        },
      },
      {
        kana: "よ",
        romaji: "yo",
        examples: [
          { word: "四時", reading: "よじ", meaning: "Pukul empat" },
          {
            word: "四日",
            reading: "よっか",
            meaning: "Tanggal empat / Empat hari",
          },
        ],
        sentence: {
          jp: "毎朝四時に起きて勉強するのは少し大変です。",
          reading: "まいあさよじにおきてべんきょうするのはすこしたいへんです。",
          meaning:
            "Bangun pukul empat setiap pagi untuk belajar terasa agak berat.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シ",
        romaji: "shi",
        examples: [
          { word: "四月", reading: "しがつ", meaning: "Bulan April" },
          { word: "四季", reading: "しき", meaning: "Empat musim" },
        ],
        sentence: {
          jp: "四月になると町じゅうの桜が一斉に咲きます。",
          reading: "しがつになるとまちじゅうのさくらがいっせいにさきます。",
          meaning:
            "Saat bulan April tiba, bunga sakura di seluruh kota bermekaran serentak.",
        },
      },
    ],
  },
  "lesson-kanji-n5-go": {
    kunyomi: [
      {
        kana: "いつ.つ",
        romaji: "itsu(tsu)",
        examples: [{ word: "五つ", reading: "いつつ", meaning: "Lima buah" }],
        sentence: {
          jp: "近くのスーパーでりんごを五つ買いました。",
          reading: "ちかくのすーぱーでりんごをいつつかいました。",
          meaning: "Saya membeli lima buah apel di supermarket terdekat.",
        },
      },
      {
        kana: "いつ",
        romaji: "itsu",
        examples: [
          {
            word: "五日",
            reading: "いつか",
            meaning: "Tanggal lima / Lima hari",
          },
        ],
        sentence: {
          jp: "長い夏休みもあと五日で終わってしまいます。",
          reading: "ながいなつやすみもあといつかでおわってしまいます。",
          meaning:
            "Liburan musim panas yang panjang tinggal lima hari lagi akan berakhir.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ゴ",
        romaji: "go",
        examples: [
          { word: "五分", reading: "ごふん", meaning: "Lima menit" },
          { word: "五月", reading: "ごがつ", meaning: "Bulan Mei" },
        ],
        sentence: {
          jp: "家から一番近い駅まで歩いて五分かかります。",
          reading: "いえからいちばんちかいえきまであるいてごふんかかります。",
          meaning:
            "Dari rumah ke stasiun terdekat memakan waktu lima menit berjalan kaki.",
        },
      },
    ],
  },
  "lesson-kanji-n5-roku": {
    kunyomi: [
      {
        kana: "むっ.つ",
        romaji: "mut(tsu)",
        examples: [{ word: "六つ", reading: "むっつ", meaning: "Enam buah" }],
        sentence: {
          jp: "テーブルの上にガラスのコップを六つ並べました。",
          reading: "てーぶるのうえにがらすのこっぷをむっつならべました。",
          meaning: "Saya menata enam buah gelas kaca di atas meja.",
        },
      },
      {
        kana: "むい",
        romaji: "mui",
        examples: [
          {
            word: "六日",
            reading: "むいか",
            meaning: "Tanggal enam / Enam hari",
          },
        ],
        sentence: {
          jp: "家族旅行の出発日は来月の六日に決まりました。",
          reading:
            "かぞくりょこうのしゅっぱつびはらいげつのむいかにきまりました。",
          meaning:
            "Hari keberangkatan wisata keluarga ditetapkan tanggal enam bulan depan.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ロク",
        romaji: "roku",
        examples: [
          { word: "六月", reading: "ろくがつ", meaning: "Bulan Juni" },
          { word: "六時", reading: "ろくじ", meaning: "Pukul enam" },
        ],
        sentence: {
          jp: "日本の六月は雨の日が多くて少し蒸し暑いです。",
          reading: "にほんのろくがつはあめのひがおおくてすこしむしあついです。",
          meaning:
            "Bulan Juni di Jepang banyak hari hujan dan terasa agak lembap.",
        },
      },
    ],
  },
  "lesson-kanji-n5-nana": {
    kunyomi: [
      {
        kana: "なな",
        romaji: "nana",
        examples: [
          { word: "七人", reading: "ななにん", meaning: "Tujuh orang" },
          {
            word: "七時半",
            reading: "ななじはん",
            meaning: "Pukul setengah delapan",
          },
        ],
        sentence: {
          jp: "今日の午後の会議には七人の社員が参加します。",
          reading: "きょうのごごのかいぎにはななにんのしゃいんがさんかします。",
          meaning: "Ada tujuh karyawan yang mengikuti rapat siang ini.",
        },
      },
      {
        kana: "なな.つ",
        romaji: "nana(tsu)",
        examples: [{ word: "七つ", reading: "ななつ", meaning: "Tujuh buah" }],
        sentence: {
          jp: "遠足のために朝から大きいおにぎりを七つ作りました。",
          reading:
            "えんそくのためにあさからおおきいおにぎりをななつつくりました。",
          meaning: "Untuk piknik, saya membuat tujuh onigiri besar sejak pagi.",
        },
      },
      {
        kana: "なの",
        romaji: "nano",
        examples: [
          {
            word: "七日",
            reading: "なのか",
            meaning: "Tanggal tujuh / Tujuh hari",
          },
        ],
        sentence: {
          jp: "注文した本は七日の午前に届く予定です。",
          reading: "ちゅうもんしたほんはなのかのごぜんにとどくよていです。",
          meaning:
            "Buku yang saya pesan dijadwalkan tiba pada pagi tanggal tujuh.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シチ",
        romaji: "shichi",
        examples: [
          { word: "七月", reading: "しちがつ", meaning: "Bulan Juli" },
          { word: "七時", reading: "しちじ", meaning: "Pukul tujuh" },
        ],
        sentence: {
          jp: "七月に入ると海へ泳ぎに行く人が急に増えます。",
          reading:
            "しちがつにはいるとうみへおよぎにいくひとがきゅうにふえます。",
          meaning:
            "Memasuki bulan Juli, jumlah orang yang pergi berenang ke pantai meningkat drastis.",
        },
      },
    ],
  },
  "lesson-kanji-n5-hachi": {
    kunyomi: [
      {
        kana: "やっ.つ",
        romaji: "yat(tsu)",
        examples: [
          { word: "八つ", reading: "やっつ", meaning: "Delapan buah" },
        ],
        sentence: {
          jp: "丸いケーキをナイフで均等に八つに切りました。",
          reading: "まるいけーきをないふできんとうにやっつにきりました。",
          meaning:
            "Saya memotong kue bulat itu menjadi delapan bagian sama rata dengan pisau.",
        },
      },
      {
        kana: "よう",
        romaji: "you",
        examples: [
          {
            word: "八日",
            reading: "ようか",
            meaning: "Tanggal delapan / Delapan hari",
          },
        ],
        sentence: {
          jp: "今月の八日に高校時代の友達と食事をします。",
          reading:
            "こんげつのようかにこうこうじだいのともだちとしょくじをします。",
          meaning:
            "Pada tanggal delapan bulan ini saya makan bersama teman masa SMA.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ハチ",
        romaji: "hachi",
        examples: [
          { word: "八月", reading: "はちがつ", meaning: "Bulan Agustus" },
          { word: "八時", reading: "はちじ", meaning: "Pukul delapan" },
        ],
        sentence: {
          jp: "八月の昼間はとても暑いので帽子が必要です。",
          reading: "はちがつのひるまはとてもあついのでぼうしがひつようです。",
          meaning:
            "Siang hari di bulan Agustus sangat panas sehingga perlu memakai topi.",
        },
      },
    ],
  },
  "lesson-kanji-n5-kyuu": {
    kunyomi: [
      {
        kana: "ここの.つ",
        romaji: "kokono(tsu)",
        examples: [
          { word: "九つ", reading: "ここのつ", meaning: "Sembilan buah" },
        ],
        sentence: {
          jp: "かごの中に甘そうなみかんが九つ入っています。",
          reading: "かごのなかにあまそうなみかんがここのつはいっています。",
          meaning:
            "Di dalam keranjang terdapat sembilan buah jeruk yang tampak manis.",
        },
      },
      {
        kana: "ここの",
        romaji: "kokono",
        examples: [
          {
            word: "九日",
            reading: "ここのか",
            meaning: "Tanggal sembilan / Sembilan hari",
          },
        ],
        sentence: {
          jp: "来月の九日の夜に町で花火大会が開かれます。",
          reading:
            "らいげつのここのかのよるにまちではなびたいかいがひらかれます。",
          meaning:
            "Festival kembang api akan diadakan di kota pada malam tanggal sembilan bulan depan.",
        },
      },
    ],
    onyomi: [
      {
        kana: "キュウ",
        romaji: "kyuu",
        examples: [
          { word: "九百", reading: "きゅうひゃく", meaning: "Sembilan ratus" },
          { word: "九人", reading: "きゅうにん", meaning: "Sembilan orang" },
        ],
        sentence: {
          jp: "駅前の本屋でこの辞書を九百円で買いました。",
          reading:
            "えきまえのほんやでこのじしょをきゅうひゃくえんでかいました。",
          meaning:
            "Saya membeli kamus ini seharga sembilan ratus yen di toko buku depan stasiun.",
        },
      },
      {
        kana: "ク",
        romaji: "ku",
        examples: [
          { word: "九月", reading: "くがつ", meaning: "Bulan September" },
          { word: "九時", reading: "くじ", meaning: "Pukul sembilan" },
        ],
        sentence: {
          jp: "大学の授業は毎朝九時に始まります。",
          reading: "だいがくのじゅぎょうはまいあさくじにはじまります。",
          meaning: "Kuliah di universitas dimulai pukul sembilan setiap pagi.",
        },
      },
    ],
  },
  "lesson-kanji-n5-juu": {
    kunyomi: [
      {
        kana: "とお",
        romaji: "too",
        examples: [
          { word: "十", reading: "とお", meaning: "Sepuluh buah" },
          {
            word: "十日",
            reading: "とおか",
            meaning: "Tanggal sepuluh / Sepuluh hari",
          },
        ],
        sentence: {
          jp: "新しい街に引っ越してからちょうど十日たちました。",
          reading: "あたらしいまちにひっこしてからちょうどとおかたちました。",
          meaning:
            "Tepat sepuluh hari sudah berlalu sejak saya pindah ke kota baru.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ジュウ",
        romaji: "juu",
        examples: [
          { word: "十月", reading: "じゅうがつ", meaning: "Bulan Oktober" },
          { word: "十一", reading: "じゅういち", meaning: "Sebelas" },
        ],
        sentence: {
          jp: "十月になると夕方の風がだんだん涼しくなります。",
          reading:
            "じゅうがつになるとゆうがたのかぜがだんだんすずしくなります。",
          meaning:
            "Saat bulan Oktober tiba, angin sore perlahan menjadi sejuk.",
        },
      },
      {
        kana: "ジュッ",
        romaji: "ju'",
        examples: [
          { word: "十分", reading: "じゅっぷん", meaning: "Sepuluh menit" },
          { word: "十冊", reading: "じゅっさつ", meaning: "Sepuluh jilid" },
        ],
        sentence: {
          jp: "あと十分で次の急行電車がホームに来ます。",
          reading: "あとじゅっぷんでつぎのきゅうこうでんしゃがほーむにきます。",
          meaning:
            "Sepuluh menit lagi kereta ekspres berikutnya akan tiba di peron.",
        },
      },
    ],
  },
  "lesson-kanji-n5-hyaku": {
    kunyomi: [],
    onyomi: [
      {
        kana: "ヒャク",
        romaji: "hyaku",
        examples: [
          { word: "百円", reading: "ひゃくえん", meaning: "Seratus yen" },
          { word: "百人", reading: "ひゃくにん", meaning: "Seratus orang" },
        ],
        sentence: {
          jp: "百円ショップでノートとペンをまとめて買いました。",
          reading: "ひゃくえんしょっぷでのーととぺんをまとめてかいました。",
          meaning:
            "Saya membeli buku catatan dan pena sekaligus di toko serba seratus yen.",
        },
      },
      {
        kana: "ビャク",
        romaji: "byaku",
        examples: [
          { word: "三百", reading: "さんびゃく", meaning: "Tiga ratus" },
        ],
        sentence: {
          jp: "この焼き立てのパンは一つ三百円です。",
          reading: "このやきたてのぱんはひとつさんびゃくえんです。",
          meaning:
            "Roti yang baru dipanggang ini harganya tiga ratus yen per buah.",
        },
      },
      {
        kana: "ピャク",
        romaji: "pyaku",
        examples: [
          { word: "六百", reading: "ろっぴゃく", meaning: "Enam ratus" },
          { word: "八百", reading: "はっぴゃく", meaning: "Delapan ratus" },
        ],
        sentence: {
          jp: "歴史博物館の入場料は大人一人六百円でした。",
          reading:
            "れきしはくぶつかんのにゅうじょうりょうはおとなひとりろっぴゃくえんでした。",
          meaning:
            "Tiket masuk museum sejarah untuk satu orang dewasa adalah enam ratus yen.",
        },
      },
    ],
  },
  "lesson-kanji-n5-sen": {
    kunyomi: [
      {
        kana: "ち",
        romaji: "chi",
        examples: [
          { word: "千鳥", reading: "ちどり", meaning: "Burung plover" },
        ],
        sentence: {
          jp: "朝の静かな海辺で小さな千鳥を見かけました。",
          reading: "あさのしずかなうみべでちいさなちどりをみかけました。",
          meaning:
            "Saya melihat burung plover kecil di pantai yang tenang pada pagi hari.",
        },
      },
    ],
    onyomi: [
      {
        kana: "セン",
        romaji: "sen",
        examples: [
          { word: "千円", reading: "せんえん", meaning: "Seribu yen" },
          { word: "千人", reading: "せんにん", meaning: "Seribu orang" },
        ],
        sentence: {
          jp: "今日の昼ご飯に千円札を一枚使いました。",
          reading: "きょうのひるごはんにせんえんさつをいちまいつかいました。",
          meaning:
            "Saya menggunakan satu lembar uang seribu yen untuk makan siang hari ini.",
        },
      },
      {
        kana: "ゼン",
        romaji: "zen",
        examples: [{ word: "三千", reading: "さんぜん", meaning: "Tiga ribu" }],
        sentence: {
          jp: "この丈夫なかばんはセールで三千円で買えました。",
          reading: "このじょうぶなかばんはせーるでさんぜんえんでかえました。",
          meaning:
            "Tas yang kuat ini bisa saya beli seharga tiga ribu yen saat diskon.",
        },
      },
    ],
  },
  "lesson-kanji-n5-man": {
    kunyomi: [],
    onyomi: [
      {
        kana: "マン",
        romaji: "man",
        examples: [
          {
            word: "一万円",
            reading: "いちまんえん",
            meaning: "Sepuluh ribu yen",
          },
          { word: "百万", reading: "ひゃくまん", meaning: "Satu juta" },
        ],
        sentence: {
          jp: "通学用の新しい自転車は三万円くらいでした。",
          reading:
            "つうがくようのあたらしいじてんしゃはさんまんえんくらいでした。",
          meaning:
            "Sepeda baru untuk berangkat sekolah harganya sekitar tiga puluh ribu yen.",
        },
      },
      {
        kana: "バン",
        romaji: "ban",
        examples: [
          { word: "万歳", reading: "ばんざい", meaning: "Hore / Panjang umur" },
          { word: "万国", reading: "ばんこく", meaning: "Segala bangsa" },
        ],
        sentence: {
          jp: "大会で優勝した瞬間、みんなで思わず万歳をしました。",
          reading:
            "たいかいでゆうしょうしたしゅんかん、みんなでおもわずばんざいをしました。",
          meaning:
            "Begitu menang turnamen, kami semua spontan bersorak gembira.",
        },
      },
    ],
  },
  "lesson-kanji-n5-en": {
    kunyomi: [
      {
        kana: "まる.い",
        romaji: "maru(i)",
        examples: [
          { word: "円い", reading: "まるい", meaning: "Bulat / Lingkaran" },
        ],
        sentence: {
          jp: "テーブルの上に白い円いお皿を丁寧に並べました。",
          reading:
            "てーぶるのうえにしろいまるいおさらをていねいにならべました。",
          meaning:
            "Saya menata piring putih yang bulat dengan rapi di atas meja.",
        },
      },
    ],
    onyomi: [
      {
        kana: "エン",
        romaji: "en",
        examples: [
          { word: "百円", reading: "ひゃくえん", meaning: "Seratus yen" },
          {
            word: "円高",
            reading: "えんだか",
            meaning: "Menguatnya nilai yen",
          },
        ],
        sentence: {
          jp: "自動販売機で百二十円の冷たいお茶を買いました。",
          reading:
            "じどうはんばいきでひゃくにじゅうえんのつめたいおちゃをかいました。",
          meaning:
            "Saya membeli teh dingin seharga seratus dua puluh yen di mesin penjual otomatis.",
        },
      },
    ],
  },
  "lesson-kanji-n5-toshi": {
    kunyomi: [
      {
        kana: "とし",
        romaji: "toshi",
        examples: [
          { word: "年", reading: "とし", meaning: "Tahun / Usia" },
          { word: "年上", reading: "としうえ", meaning: "Lebih tua" },
        ],
        sentence: {
          jp: "お正月に家族みんなで集まって新しい年を迎えました。",
          reading:
            "おしょうがつにかぞくみんなであつまってあたらしいとしをむかえました。",
          meaning:
            "Saat Tahun Baru seluruh keluarga berkumpul menyambut tahun yang baru.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ネン",
        romaji: "nen",
        examples: [
          { word: "来年", reading: "らいねん", meaning: "Tahun depan" },
          { word: "去年", reading: "きょねん", meaning: "Tahun lalu" },
        ],
        sentence: {
          jp: "来年の春に東京の大学へ留学する予定です。",
          reading:
            "らいねんのはるにとうきょうのだいがくへりゅうがくするよていです。",
          meaning:
            "Musim semi tahun depan saya berencana belajar di universitas di Tokyo.",
        },
      },
    ],
  },
  "lesson-kanji-n5-toki": {
    kunyomi: [
      {
        kana: "とき",
        romaji: "toki",
        examples: [
          { word: "時", reading: "とき", meaning: "Waktu / Saat" },
          { word: "時々", reading: "ときどき", meaning: "Kadang-kadang" },
        ],
        sentence: {
          jp: "時間がある時は図書館で静かに小説を読みます。",
          reading:
            "じかんがあるときはとしょかんでしずかにしょうせつをよみます。",
          meaning:
            "Ketika ada waktu luang, saya membaca novel dengan tenang di perpustakaan.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ジ",
        romaji: "ji",
        examples: [
          { word: "時間", reading: "じかん", meaning: "Waktu / Jam" },
          { word: "三時", reading: "さんじ", meaning: "Pukul tiga" },
        ],
        sentence: {
          jp: "明日の朝は八時に駅の前で待ち合わせましょう。",
          reading: "あしたのあさははちじにえきのまえでまちあわせましょう。",
          meaning:
            "Besok pagi mari bertemu di depan stasiun pada pukul delapan.",
        },
      },
    ],
  },
  "lesson-kanji-n5-fun": {
    kunyomi: [
      {
        kana: "わ.ける",
        romaji: "wa(keru)",
        examples: [{ word: "分ける", reading: "わける", meaning: "Membagi" }],
        sentence: {
          jp: "お土産の大きなお菓子をみんなで仲良く分けました。",
          reading: "おみやげのおおきなおかしをみんなでなかよくわけました。",
          meaning:
            "Kami membagi kue besar oleh-oleh itu dengan rukun bersama-sama.",
        },
      },
      {
        kana: "わ.かる",
        romaji: "wa(karu)",
        examples: [
          { word: "分かる", reading: "わかる", meaning: "Mengerti / Paham" },
        ],
        sentence: {
          jp: "先生の丁寧な説明のおかげで意味がよく分かりました。",
          reading:
            "せんせいのていねいなせつめいのおかげでいみがよくわかりました。",
          meaning:
            "Berkat penjelasan guru yang telaten, saya jadi memahami artinya dengan baik.",
        },
      },
    ],
    onyomi: [
      {
        kana: "フン",
        romaji: "fun",
        examples: [
          { word: "五分", reading: "ごふん", meaning: "Lima menit" },
          { word: "二分", reading: "にふん", meaning: "Dua menit" },
        ],
        sentence: {
          jp: "あと五分で午後の日本語の授業が始まります。",
          reading: "あとごふんでごごのにほんごのじゅぎょうがはじまります。",
          meaning: "Lima menit lagi kelas bahasa Jepang siang akan dimulai.",
        },
      },
      {
        kana: "プン",
        romaji: "pun",
        examples: [
          { word: "十分", reading: "じゅっぷん", meaning: "Sepuluh menit" },
          { word: "一分", reading: "いっぷん", meaning: "Satu menit" },
        ],
        sentence: {
          jp: "急いで走ったので、家から一分でバス停に着きました。",
          reading:
            "いそいではしったので、いえからいっぷんでばすていにつきました。",
          meaning:
            "Karena berlari cepat, saya tiba di halte bus dalam satu menit dari rumah.",
        },
      },
      {
        kana: "ブン",
        romaji: "bun",
        examples: [
          { word: "自分", reading: "じぶん", meaning: "Diri sendiri" },
          { word: "半分", reading: "はんぶん", meaning: "Setengah bagian" },
        ],
        sentence: {
          jp: "自分の部屋の掃除は毎週日曜日に行います。",
          reading: "じぶんのへやのそうじはまいしゅうにちようびにおこないます。",
          meaning: "Saya membersihkan kamar saya sendiri setiap hari Minggu.",
        },
      },
    ],
  },
  "lesson-kanji-n5-han": {
    kunyomi: [
      {
        kana: "なか.ば",
        romaji: "naka(ba)",
        examples: [
          { word: "半ば", reading: "なかば", meaning: "Pertengahan / Separuh" },
        ],
        sentence: {
          jp: "楽しかった夏休みも八月半ばを過ぎてしまいました。",
          reading:
            "たのしかったなつやすみもはちがつなかばをすぎてしまいました。",
          meaning:
            "Liburan musim panas yang menyenangkan pun sudah melewati pertengahan Agustus.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ハン",
        romaji: "han",
        examples: [
          { word: "半分", reading: "はんぶん", meaning: "Setengah bagian" },
          {
            word: "一時半",
            reading: "いちじはん",
            meaning: "Pukul setengah dua",
          },
        ],
        sentence: {
          jp: "大きないちごを半分に切って妹と食べました。",
          reading: "おおきないちごをはんぶんにきっていもうととたべました。",
          meaning:
            "Saya memotong stroberi besar menjadi setengah dan memakannya bersama adik perempuan.",
        },
      },
    ],
  },
  "lesson-kanji-n5-mai": {
    kunyomi: [],
    onyomi: [
      {
        kana: "マイ",
        romaji: "mai",
        examples: [
          { word: "毎日", reading: "まいにち", meaning: "Setiap hari" },
          { word: "毎週", reading: "まいしゅう", meaning: "Setiap minggu" },
          { word: "毎朝", reading: "まいあさ", meaning: "Setiap pagi" },
        ],
        sentence: {
          jp: "健康のために毎朝コップ一杯の新しい水を飲みます。",
          reading:
            "けんこうのためにまいあさこっぷいっぱいのあたらしいみずをのみます。",
          meaning: "Demi kesehatan, setiap pagi saya minum segelas air segar.",
        },
      },
    ],
  },
  "lesson-kanji-n5-ima": {
    kunyomi: [
      {
        kana: "いま",
        romaji: "ima",
        examples: [
          { word: "今", reading: "いま", meaning: "Sekarang" },
          {
            word: "今ごろ",
            reading: "いまごろ",
            meaning: "Sekitar waktu sekarang",
          },
        ],
        sentence: {
          jp: "今は大学の図書館で漢字の宿題をしています。",
          reading: "いまはだいがくのとしょかんでかんじのしゅだいをしています。",
          meaning:
            "Sekarang saya sedang mengerjakan PR kanji di perpustakaan universitas.",
        },
      },
    ],
    onyomi: [
      {
        kana: "コン",
        romaji: "kon",
        examples: [
          { word: "今月", reading: "こんげつ", meaning: "Bulan ini" },
          { word: "今週", reading: "こんしゅう", meaning: "Minggu ini" },
          { word: "今度", reading: "こんど", meaning: "Kali ini / Lain kali" },
        ],
        sentence: {
          jp: "今週の土曜日に友達と駅前で買い物をする予定です。",
          reading:
            "こんしゅうのどようびにともだちとえきまえでかいものをするよていです。",
          meaning:
            "Sabtu minggu ini saya berencana berbelanja di depan stasiun bersama teman.",
        },
      },
    ],
  },
  "lesson-kanji-n5-saki": {
    kunyomi: [
      {
        kana: "さき",
        romaji: "saki",
        examples: [
          { word: "先", reading: "さき", meaning: "Depan / Duluan / Ujung" },
          { word: "先ほど", reading: "さきほど", meaning: "Baru saja / Tadi" },
        ],
        sentence: {
          jp: "道が狭いので、どうぞお先に通ってください。",
          reading: "みちがせまいので、どうぞおさきにとおってください。",
          meaning: "Karena jalannya sempit, silakan lewat terlebih dahulu.",
        },
      },
    ],
    onyomi: [
      {
        kana: "セン",
        romaji: "sen",
        examples: [
          { word: "先生", reading: "せんせい", meaning: "Guru" },
          { word: "先月", reading: "せんげつ", meaning: "Bulan lalu" },
          { word: "先週", reading: "せんしゅう", meaning: "Minggu lalu" },
        ],
        sentence: {
          jp: "先月から新しい日本語の先生に教わっています。",
          reading:
            "せんげつからあたらしいにほんごのせんせいにおそわっています。",
          meaning:
            "Sejak bulan lalu saya diajar oleh guru bahasa Jepang yang baru.",
        },
      },
    ],
  },
  "lesson-kanji-n5-go-noon": {
    kunyomi: [],
    onyomi: [
      {
        kana: "ゴ",
        romaji: "go",
        examples: [
          { word: "午前", reading: "ごぜん", meaning: "Pagi (AM)" },
          { word: "午後", reading: "ごご", meaning: "Siang / Sore (PM)" },
          { word: "正午", reading: "しょうご", meaning: "Tengah hari" },
        ],
        sentence: {
          jp: "午前中は部屋で勉強して、午後は公園で走ります。",
          reading:
            "ごぜんちゅうはへやでべんきょうして、ごごはこうえんではしります。",
          meaning:
            "Pagi hari saya belajar di kamar, dan siang harinya berlari di taman.",
        },
      },
    ],
  },
  "lesson-kanji-n5-mae": {
    kunyomi: [
      {
        kana: "まえ",
        romaji: "mae",
        examples: [
          { word: "前", reading: "まえ", meaning: "Depan / Sebelum" },
          { word: "名前", reading: "なまえ", meaning: "Nama" },
        ],
        sentence: {
          jp: "テスト用紙の上に自分の名前をはっきり書いてください。",
          reading:
            "てすとようしのうえにじぶんのなまえをはっきりかいてください。",
          meaning:
            "Tolong tulis nama Anda dengan jelas di bagian atas lembar ujian.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ゼン",
        romaji: "zen",
        examples: [
          { word: "午前", reading: "ごぜん", meaning: "Pagi (AM)" },
          { word: "前半", reading: "ぜんはん", meaning: "Paruh pertama" },
        ],
        sentence: {
          jp: "午前の部活が終わってから、みんなで食堂へ行きました。",
          reading:
            "ごぜんのぶかつがおわってから、みんなでしょくどうへいきました。",
          meaning:
            "Setelah kegiatan klub pagi selesai, kami semua pergi ke kantin.",
        },
      },
    ],
  },
  "lesson-kanji-n5-ato": {
    kunyomi: [
      {
        kana: "あと",
        romaji: "ato",
        examples: [
          { word: "後", reading: "あと", meaning: "Sesudah / Nanti" },
          { word: "後で", reading: "あとで", meaning: "Nanti" },
        ],
        sentence: {
          jp: "宿題を全部終わらせた後で好きな映画を見ます。",
          reading: "しゅくだいをぜんぶおわらせたあとですきなえいがをみます。",
          meaning:
            "Setelah menyelesaikan semua PR, saya akan menonton film kesukaan.",
        },
      },
      {
        kana: "うし.ろ",
        romaji: "ushi(ro)",
        examples: [{ word: "後ろ", reading: "うしろ", meaning: "Belakang" }],
        sentence: {
          jp: "駅のすぐ後ろに大きなスーパーマーケットがあります。",
          reading: "えきのすぐうしろにおおきなすーぱーまーけっとがあります。",
          meaning: "Tepat di belakang stasiun terdapat supermarket besar.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ゴ",
        romaji: "go",
        examples: [
          { word: "午後", reading: "ごご", meaning: "Siang / Sore (PM)" },
          { word: "最後", reading: "さいご", meaning: "Terakhir" },
        ],
        sentence: {
          jp: "天気予報によると、今日の午後から雨が降るそうです。",
          reading: "てんきよほうによると、きょうのごごからあめがふるそうです。",
          meaning:
            "Menurut prakiraan cuaca, katanya hujan akan turun mulai siang ini.",
        },
      },
      {
        kana: "コウ",
        romaji: "kou",
        examples: [
          { word: "後半", reading: "こうはん", meaning: "Paruh kedua" },
          { word: "後輩", reading: "こうはい", meaning: "Junior" },
        ],
        sentence: {
          jp: "サッカーの試合の後半でようやく一点を取りました。",
          reading: "さっかーのしあいのこうはんでようやくいってんをとりました。",
          meaning:
            "Di babak kedua pertandingan sepak bola, akhirnya kami mencetak satu gol.",
        },
      },
    ],
  },
  "lesson-kanji-n5-aida": {
    kunyomi: [
      {
        kana: "あいだ",
        romaji: "aida",
        examples: [
          { word: "間", reading: "あいだ", meaning: "Di antara / Selama" },
        ],
        sentence: {
          jp: "銀行と郵便局の間に小さなパン屋があります。",
          reading:
            "ぎんこうとゆうびんきょくのあいだにちいさなぱんやがあります。",
          meaning: "Di antara bank dan kantor pos ada toko roti kecil.",
        },
      },
      {
        kana: "ま",
        romaji: "ma",
        examples: [
          {
            word: "間に合う",
            reading: "まにあう",
            meaning: "Sempat / Tepat waktu",
          },
          { word: "居間", reading: "いま", meaning: "Ruang keluarga" },
        ],
        sentence: {
          jp: "走って駅に向かったので、始発の電車に間に合いました。",
          reading:
            "はしってえきにむかったので、しはつのでんしゃにまにあいました。",
          meaning:
            "Karena berlari menuju stasiun, saya sempat mengejar kereta pertama.",
        },
      },
    ],
    onyomi: [
      {
        kana: "カン",
        romaji: "kan",
        examples: [
          { word: "時間", reading: "じかん", meaning: "Waktu / Durasi" },
          { word: "人間", reading: "にんげん", meaning: "Manusia" },
        ],
        sentence: {
          jp: "家から会社まで電車でおよそ一時間かかります。",
          reading: "いえからかいしゃまででんしゃでおよそいちじかんかかります。",
          meaning:
            "Dari rumah ke kantor memakan waktu sekitar satu jam naik kereta.",
        },
      },
    ],
  },
  "lesson-kanji-n5-shuu": {
    kunyomi: [],
    onyomi: [
      {
        kana: "シュウ",
        romaji: "shuu",
        examples: [
          { word: "今週", reading: "こんしゅう", meaning: "Minggu ini" },
          { word: "来週", reading: "らいしゅう", meaning: "Minggu depan" },
          { word: "週末", reading: "しゅうまつ", meaning: "Akhir pekan" },
        ],
        sentence: {
          jp: "来週の週末に家族で動物園へ行く予定です。",
          reading:
            "らいしゅうのしゅうまつにかぞくでどうぶつえんへいくよていです。",
          meaning:
            "Akhir pekan minggu depan saya berencana pergi ke kebun binatang bersama keluarga.",
        },
      },
    ],
  },
  "lesson-kanji-n5-ue": {
    kunyomi: [
      {
        kana: "うえ",
        romaji: "ue",
        examples: [
          { word: "上", reading: "うえ", meaning: "Atas" },
          { word: "年上", reading: "としうえ", meaning: "Lebih tua" },
        ],
        sentence: {
          jp: "勉強机の上に辞書とノートが並べて置いてあります。",
          reading:
            "べんきょうづくえのうえにじしょとのーとがならべておいてあります。",
          meaning:
            "Kamus dan buku catatan diletakkan berjajar di atas meja belajar.",
        },
      },
      {
        kana: "あ.がる",
        romaji: "a(garu)",
        examples: [{ word: "上がる", reading: "あがる", meaning: "Naik" }],
        sentence: {
          jp: "階段を使って三階の教室までゆっくり上がりました。",
          reading:
            "かいだんをつかってさんがいのきょうしつまでゆっくりあがりました。",
          meaning:
            "Saya naik perlahan menggunakan tangga menuju ruang kelas di lantai tiga.",
        },
      },
      {
        kana: "あ.げる",
        romaji: "a(geru)",
        examples: [
          {
            word: "上げる",
            reading: "あげる",
            meaning: "Mengangkat / Menaikkan",
          },
        ],
        sentence: {
          jp: "わからない質問がある人は遠慮なく手を上げてください。",
          reading:
            "わからないしつもんがあるひとはえんりょなくてをあげてください。",
          meaning:
            "Bagi yang memiliki pertanyaan yang belum dipahami, silakan angkat tangan tanpa sungkan.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ジョウ",
        romaji: "jou",
        examples: [
          { word: "上手", reading: "じょうず", meaning: "Pandai / Mahir" },
          { word: "以上", reading: "いじょう", meaning: "Lebih dari / Sekian" },
        ],
        sentence: {
          jp: "私の妹は毎日練習しているのでピアノがとても上手です。",
          reading:
            "わたしのいもうとはまいにちれんしゅうしているのでぴあのがとてもじょうずです。",
          meaning:
            "Adik perempuan saya sangat mahir bermain piano karena berlatih setiap hari.",
        },
      },
    ],
  },
  "lesson-kanji-n5-shita": {
    kunyomi: [
      {
        kana: "した",
        romaji: "shita",
        examples: [
          { word: "下", reading: "した", meaning: "Bawah" },
          { word: "靴下", reading: "くつした", meaning: "Kaus kaki" },
        ],
        sentence: {
          jp: "白い猫がテーブルの下でぐっすり眠っています。",
          reading: "しろいねこがてーぶるのしたでぐっすりねむっています。",
          meaning: "Kucing putih sedang tidur nyenyak di bawah meja.",
        },
      },
      {
        kana: "さ.げる",
        romaji: "sa(geru)",
        examples: [
          { word: "下げる", reading: "さげる", meaning: "Menurunkan" },
        ],
        sentence: {
          jp: "夜遅いので、テレビの音量を少し下げてください。",
          reading: "よるおそいので、てれびのおんりょうをすこしさげてください。",
          meaning:
            "Karena sudah larut malam, tolong kecilkan sedikit volume televisinya.",
        },
      },
      {
        kana: "さ.がる",
        romaji: "sa(garu)",
        examples: [{ word: "下がる", reading: "さがる", meaning: "Turun" }],
        sentence: {
          jp: "夕方になって外の気温が急に下がりました。",
          reading: "ゆうがたになってそとのきおんがきゅうにさがりました。",
          meaning: "Menjelang sore, suhu udara di luar turun secara mendadak.",
        },
      },
    ],
    onyomi: [
      {
        kana: "カ",
        romaji: "ka",
        examples: [
          { word: "地下", reading: "ちか", meaning: "Bawah tanah" },
          {
            word: "地下鉄",
            reading: "ちかてつ",
            meaning: "Kereta bawah tanah",
          },
        ],
        sentence: {
          jp: "毎朝地下鉄に乗って駅前の会社へ通っています。",
          reading:
            "まいあさちかてつにのってえきまえのかいしゃへかよっています。",
          meaning:
            "Setiap pagi saya naik kereta bawah tanah menuju kantor di depan stasiun.",
        },
      },
      {
        kana: "ゲ",
        romaji: "ge",
        examples: [
          { word: "下車", reading: "げしゃ", meaning: "Turun dari kendaraan" },
          { word: "上下", reading: "じょうげ", meaning: "Atas dan bawah" },
        ],
        sentence: {
          jp: "美術館へ行く方は次の駅で下車してください。",
          reading: "びじゅつかんへいくかたはつぎのえきでげしゃしてください。",
          meaning:
            "Bagi penumpang yang hendak ke museum seni, silakan turun di stasiun berikutnya.",
        },
      },
    ],
  },
  "lesson-kanji-n5-naka": {
    kunyomi: [
      {
        kana: "なか",
        romaji: "naka",
        examples: [{ word: "中", reading: "なか", meaning: "Dalam / Tengah" }],
        sentence: {
          jp: "古い箱の中から懐かしい写真が出てきました。",
          reading: "ふるいはこのなかからなつかしいしゃしんがでてきました。",
          meaning:
            "Foto-foto lama yang penuh kenangan muncul dari dalam kotak tua.",
        },
      },
    ],
    onyomi: [
      {
        kana: "チュウ",
        romaji: "chuu",
        examples: [
          { word: "中国", reading: "ちゅうごく", meaning: "Tiongkok" },
          {
            word: "午前中",
            reading: "ごぜんちゅう",
            meaning: "Sepanjang pagi",
          },
        ],
        sentence: {
          jp: "午前中は図書館で大学のレポートをまとめました。",
          reading:
            "ごぜんちゅうはとしょかんでだいがくのれぽーとをまとめました。",
          meaning:
            "Sepanjang pagi saya menyusun laporan kuliah di perpustakaan.",
        },
      },
      {
        kana: "ジュウ",
        romaji: "juu",
        examples: [
          {
            word: "一日中",
            reading: "いちにちじゅう",
            meaning: "Sepanjang hari",
          },
          { word: "世界中", reading: "せかいじゅう", meaning: "Seluruh dunia" },
        ],
        sentence: {
          jp: "昨日は風邪をひいたので、一日中部屋で休んでいました。",
          reading:
            "きのうはかぜをひいたので、いちにちじゅうへやでやすんでいました。",
          meaning:
            "Kemarin saya masuk angin sehingga beristirahat di kamar sepanjang hari.",
        },
      },
    ],
  },
  "lesson-kanji-n5-soto": {
    kunyomi: [
      {
        kana: "そと",
        romaji: "soto",
        examples: [{ word: "外", reading: "そと", meaning: "Luar" }],
        sentence: {
          jp: "今日は天気がとてもいいので、外でお弁当を食べましょう。",
          reading:
            "きょうはてんきがとてもいいので、そとでおべんとうをたべましょう。",
          meaning: "Hari ini cuacanya sangat cerah, mari makan bekal di luar.",
        },
      },
      {
        kana: "ほか",
        romaji: "hoka",
        examples: [
          { word: "外", reading: "ほか", meaning: "Lainnya / Selain" },
        ],
        sentence: {
          jp: "この店の外にもおいしいパンを売る店があります。",
          reading: "このみせのほかにもおいしいぱんをうるみせがあります。",
          meaning:
            "Selain toko ini, ada juga toko lain yang menjual roti lezat.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ガイ",
        romaji: "gai",
        examples: [
          { word: "外国", reading: "がいこく", meaning: "Luar negeri" },
          { word: "外国人", reading: "がいこくじん", meaning: "Orang asing" },
        ],
        sentence: {
          jp: "大学を卒業したら、一度外国で働いてみたいです。",
          reading:
            "だいがくをそつぎょうしたら、いちどがいこくではたらいてみたいです。",
          meaning:
            "Setelah lulus kuliah, saya ingin mencoba bekerja di luar negeri sekali.",
        },
      },
    ],
  },
  "lesson-kanji-n5-migi": {
    kunyomi: [
      {
        kana: "みぎ",
        romaji: "migi",
        examples: [
          { word: "右", reading: "みぎ", meaning: "Kanan" },
          { word: "右手", reading: "みぎて", meaning: "Tangan kanan" },
          { word: "右側", reading: "みぎがわ", meaning: "Sisi kanan" },
        ],
        sentence: {
          jp: "次の信号を右に曲がると、すぐ前に郵便局があります。",
          reading:
            "つぎのしんごうをみぎにまがると、すぐまえにゆうびんきょくがあります。",
          meaning:
            "Jika berbelok ke kanan di lampu lalu lintas berikutnya, kantor pos ada tepat di depan.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ウ",
        romaji: "u",
        examples: [{ word: "右折", reading: "うせつ", meaning: "Belok kanan" }],
        sentence: {
          jp: "この交差点は朝の時間帯だけ右折が禁止されています。",
          reading:
            "このこうさてんはあさのじかんたいだけうせつがきんしされています。",
          meaning:
            "Persimpangan ini dilarang berbelok kanan khusus pada jam-jam pagi hari.",
        },
      },
      {
        kana: "ユウ",
        romaji: "yuu",
        examples: [
          { word: "左右", reading: "さゆう", meaning: "Kiri dan kanan" },
        ],
        sentence: {
          jp: "横断歩道を渡る前に、左右をよく確認しましょう。",
          reading:
            "おうだんほどうをわたるまえに、さゆうをよくかくにんしましょう。",
          meaning:
            "Sebelum menyeberang di zebra cross, mari periksa kanan dan kiri dengan saksama.",
        },
      },
    ],
  },
  "lesson-kanji-n5-hidari": {
    kunyomi: [
      {
        kana: "ひだり",
        romaji: "hidari",
        examples: [
          { word: "左", reading: "ひだり", meaning: "Kiri" },
          { word: "左手", reading: "ひだりて", meaning: "Tangan kiri" },
          { word: "左側", reading: "ひだりがわ", meaning: "Sisi kiri" },
        ],
        sentence: {
          jp: "駅の改札を出たら、左側に大きな本屋が見えます。",
          reading:
            "えきのかいさつをでたら、ひだりがわにおおきなほんやがみえます。",
          meaning:
            "Begitu keluar dari gerbang tiket stasiun, di sisi kiri terlihat toko buku besar.",
        },
      },
    ],
    onyomi: [
      {
        kana: "サ",
        romaji: "sa",
        examples: [
          { word: "左折", reading: "させつ", meaning: "Belok kiri" },
          { word: "左右", reading: "さゆう", meaning: "Kiri dan kanan" },
        ],
        sentence: {
          jp: "あそこの角を左折すると、静かな住宅街に入ります。",
          reading:
            "あそこのかどをさせつすると、しずかなじゅうたくがいにはいります。",
          meaning:
            "Jika berbelok ke kiri di tikungan sana, kita akan memasuki area perumahan yang tenang.",
        },
      },
    ],
  },
  "lesson-kanji-n5-higashi": {
    kunyomi: [
      {
        kana: "ひがし",
        romaji: "higashi",
        examples: [
          { word: "東", reading: "ひがし", meaning: "Timur" },
          { word: "東口", reading: "ひがしぐち", meaning: "Pintu timur" },
        ],
        sentence: {
          jp: "朝になると太陽が東の空からゆっくり昇ってきます。",
          reading:
            "あさになるとたいようがひがしのそらからゆっくりのぼってきます。",
          meaning:
            "Saat pagi tiba, matahari perlahan terbit dari langit sebelah timur.",
        },
      },
    ],
    onyomi: [
      {
        kana: "トウ",
        romaji: "tou",
        examples: [
          { word: "東京", reading: "とうきょう", meaning: "Tokyo" },
          {
            word: "東北",
            reading: "とうほく",
            meaning: "Timur laut / Wilayah Tohoku",
          },
        ],
        sentence: {
          jp: "来月の連休に新幹線に乗って東京へ遊びに行きます。",
          reading:
            "らいげつのれんきゅうにしんかんせんにのってとうきょうへあそびにいきます。",
          meaning:
            "Pada libur panjang bulan depan saya akan naik shinkansen pergi berwisata ke Tokyo.",
        },
      },
    ],
  },
  "lesson-kanji-n5-nishi": {
    kunyomi: [
      {
        kana: "にし",
        romaji: "nishi",
        examples: [
          { word: "西", reading: "にし", meaning: "Barat" },
          { word: "西口", reading: "にしぐち", meaning: "Pintu barat" },
        ],
        sentence: {
          jp: "今日は駅の西口にある時計台の前で待ち合わせをします。",
          reading:
            "きょうはえきのにしぐちにあるとけいだいのまえでまちあわせをします。",
          meaning:
            "Hari ini kami janjian bertemu di depan menara jam di pintu barat stasiun.",
        },
      },
    ],
    onyomi: [
      {
        kana: "セイ",
        romaji: "sei",
        examples: [
          { word: "西洋", reading: "せいよう", meaning: "Dunia Barat" },
          { word: "西部", reading: "せいぶ", meaning: "Bagian barat" },
        ],
        sentence: {
          jp: "週末に美術館で西洋の有名な絵画を鑑賞しました。",
          reading:
            "しゅうまつにびじゅつかんでせいようのゆうめいなかいがをかんしょうしました。",
          meaning:
            "Pada akhir pekan saya menikmati lukisan terkenal dari Barat di museum seni.",
        },
      },
      {
        kana: "サイ",
        romaji: "sai",
        examples: [
          { word: "関西", reading: "かんさい", meaning: "Wilayah Kansai" },
          { word: "東西", reading: "とうざい", meaning: "Timur dan barat" },
        ],
        sentence: {
          jp: "今年の夏は関西の古いお寺をいくつか回りたいです。",
          reading:
            "ことしのなつはかんさいのふるいおてらをいくつかまわりたいです。",
          meaning:
            "Musim panas tahun ini saya ingin mengunjungi beberapa kuil tua di wilayah Kansai.",
        },
      },
    ],
  },
  "lesson-kanji-n5-minami": {
    kunyomi: [
      {
        kana: "みなみ",
        romaji: "minami",
        examples: [
          { word: "南", reading: "みなみ", meaning: "Selatan" },
          { word: "南口", reading: "みなみぐち", meaning: "Pintu selatan" },
        ],
        sentence: {
          jp: "南向きの部屋は一日中明るくてとても暖かいです。",
          reading:
            "みなみむきのへやはいちにちじゅうあかるくてとてもあたたかいです。",
          meaning:
            "Kamar yang menghadap ke selatan terang sepanjang hari dan terasa sangat hangat.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ナン",
        romaji: "nan",
        examples: [
          {
            word: "南国",
            reading: "なんごく",
            meaning: "Negara tropis / selatan",
          },
          { word: "東南", reading: "とうなん", meaning: "Tenggara" },
        ],
        sentence: {
          jp: "寒い冬の間は暖かい南国の島へ旅行したいです。",
          reading:
            "さむいふゆのあいだはあたたかいなんごくのしまへりょこうしたいです。",
          meaning:
            "Selama musim dingin yang dingin saya ingin berwisata ke pulau tropis yang hangat.",
        },
      },
    ],
  },
  "lesson-kanji-n5-kita": {
    kunyomi: [
      {
        kana: "きた",
        romaji: "kita",
        examples: [
          { word: "北", reading: "きた", meaning: "Utara" },
          { word: "北口", reading: "きたぐち", meaning: "Pintu utara" },
          { word: "北風", reading: "きたかぜ", meaning: "Angin utara" },
        ],
        sentence: {
          jp: "今朝は冷たい北風が強く吹いていて、とても寒いです。",
          reading:
            "けさはつめたいきたかぜがつよくふいていて、とてもさむいです。",
          meaning:
            "Pagi ini angin utara yang dingin bertiup kencang dan terasa sangat dingin.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ホク",
        romaji: "hoku",
        examples: [
          { word: "北部", reading: "ほくぶ", meaning: "Bagian utara" },
          { word: "南北", reading: "なんぼく", meaning: "Selatan dan utara" },
        ],
        sentence: {
          jp: "日本の北部では冬になると雪がたくさん積もります。",
          reading: "にほんのほくぶではふゆになるとゆきがたくさんつもります。",
          meaning:
            "Di bagian utara Jepang, saat musim dingin tiba salju menumpuk sangat banyak.",
        },
      },
    ],
  },
  "lesson-kanji-n5-ko": {
    kunyomi: [
      {
        kana: "こ",
        romaji: "ko",
        examples: [
          { word: "子ども", reading: "こども", meaning: "Anak-anak" },
          { word: "女の子", reading: "おんなのこ", meaning: "Anak perempuan" },
        ],
        sentence: {
          jp: "夕方の公園で近所の子どもたちが元気に走っています。",
          reading:
            "ゆうがたのこうえんできんじょのこどもたちがげんきにはしっています。",
          meaning:
            "Di taman pada sore hari, anak-anak tetangga berlarian dengan bersemangat.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シ",
        romaji: "shi",
        examples: [
          { word: "女子", reading: "じょし", meaning: "Perempuan / Putri" },
          { word: "男子", reading: "だんし", meaning: "Laki-laki / Putra" },
        ],
        sentence: {
          jp: "妹はこの春から地元の女子高校に通っています。",
          reading:
            "いもうとはこのはるからじもとのじょしこうこうにかよっています。",
          meaning:
            "Adik perempuan saya bersekolah di SMA putri setempat sejak musim semi ini.",
        },
      },
      {
        kana: "ス",
        romaji: "su",
        examples: [
          { word: "様子", reading: "ようす", meaning: "Keadaan / Kondisi" },
          { word: "椅子", reading: "いす", meaning: "Kursi" },
        ],
        sentence: {
          jp: "空の様子を見ると、今にも強い雨が降り出しそうです。",
          reading:
            "そらのようすをみると、いまにもつよいあめがふりだしそうです。",
          meaning:
            "Melihat kondisi langit, tampaknya hujan deras akan turun sebentar lagi.",
        },
      },
    ],
  },
  "lesson-kanji-n5-onna": {
    kunyomi: [
      {
        kana: "おんな",
        romaji: "onna",
        examples: [
          { word: "女の人", reading: "おんなのひと", meaning: "Wanita" },
          { word: "女の子", reading: "おんなのこ", meaning: "Anak perempuan" },
        ],
        sentence: {
          jp: "あそこで白い帽子をかぶっている女の人は私の姉です。",
          reading:
            "あそこでしろいぼうしをかぶっているおんなのひとはわたしのあねです。",
          meaning:
            "Wanita yang memakai topi putih di sana adalah kakak perempuan saya.",
        },
      },
      {
        kana: "め",
        romaji: "me",
        examples: [{ word: "女神", reading: "めがみ", meaning: "Dewi" }],
        sentence: {
          jp: "その古い伝説には町を守る優しい女神が登場します。",
          reading:
            "そのふるいでんせつにはまちをまもるやさしいめがみがとうじょうします。",
          meaning:
            "Dalam legenda tua itu muncul seorang dewi baik hati yang melindungi kota.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ジョ",
        romaji: "jo",
        examples: [
          { word: "女性", reading: "じょせい", meaning: "Perempuan" },
          { word: "彼女", reading: "かのじょ", meaning: "Dia (perempuan)" },
        ],
        sentence: {
          jp: "彼女は毎日図書館で遅くまで日本語を勉強しています。",
          reading:
            "かのじょはまいにちとしょかんでおそくまでにほんごをべんきょうしています。",
          meaning:
            "Dia belajar bahasa Jepang di perpustakaan hingga larut setiap hari.",
        },
      },
    ],
  },
  "lesson-kanji-n5-otoko": {
    kunyomi: [
      {
        kana: "おとこ",
        romaji: "otoko",
        examples: [
          { word: "男の人", reading: "おとこのひと", meaning: "Pria" },
          { word: "男の子", reading: "おとこのこ", meaning: "Anak laki-laki" },
        ],
        sentence: {
          jp: "受付の近くで新聞を読んでいる男の人は佐藤さんです。",
          reading:
            "うけつけのちかくでしんぶんをよんでいるおとこのひとはさとうさんです。",
          meaning:
            "Pria yang sedang membaca koran di dekat meja resepsionis adalah Pak Sato.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ダン",
        romaji: "dan",
        examples: [
          { word: "男性", reading: "だんせい", meaning: "Laki-laki" },
          { word: "男子", reading: "だんし", meaning: "Putra / Laki-laki" },
        ],
        sentence: {
          jp: "高校の男子バスケットボール部が全国大会で優勝しました。",
          reading:
            "こうこうのだんしばすけっとぼーるぶがぜんこくたいかいでゆうしょうしました。",
          meaning:
            "Klub bola basket putra SMA berhasil menjuarai turnamen tingkat nasional.",
        },
      },
      {
        kana: "ナン",
        romaji: "nan",
        examples: [
          {
            word: "長男",
            reading: "ちょうなん",
            meaning: "Anak laki-laki sulung",
          },
          { word: "次男", reading: "じなん", meaning: "Anak laki-laki kedua" },
        ],
        sentence: {
          jp: "彼は三人兄弟の長男としていつも弟たちの面倒を見ています。",
          reading:
            "かれはさんにんきょうだいのちょうなんとしていつもおとうとたちのめんどうをみています。",
          meaning:
            "Sebagai anak laki-laki sulung dari tiga bersaudara, ia selalu mengurus adik-adiknya.",
        },
      },
    ],
  },
  "lesson-kanji-n5-chichi": {
    kunyomi: [
      {
        kana: "ちち",
        romaji: "chichi",
        examples: [
          { word: "父", reading: "ちち", meaning: "Ayah (sendiri)" },
          { word: "父親", reading: "ちちおや", meaning: "Ayah" },
        ],
        sentence: {
          jp: "父は毎朝六時に起きて庭の草花に水をやります。",
          reading:
            "ちちはまいあさろくじにおきてにわのくさばなにみずをやります。",
          meaning:
            "Ayah saya bangun pukul enam setiap pagi dan menyiram tanaman di halaman.",
        },
      },
    ],
    onyomi: [
      {
        kana: "フ",
        romaji: "fu",
        examples: [
          { word: "父母", reading: "ふぼ", meaning: "Ayah dan ibu" },
          { word: "祖父", reading: "そふ", meaning: "Kakek" },
        ],
        sentence: {
          jp: "夏休みに田舎の祖父の家へ遊びに行って釣りをしました。",
          reading:
            "なつやすみにいなかのそふのいえへあそびにいってつりをしました。",
          meaning:
            "Pada liburan musim panas saya berkunjung ke rumah kakek di desa dan pergi memancing.",
        },
      },
    ],
  },
};
