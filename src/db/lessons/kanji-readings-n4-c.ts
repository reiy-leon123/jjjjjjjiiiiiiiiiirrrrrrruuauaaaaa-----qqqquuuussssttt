import type { KanjiReadingGuide } from "./kanji-readings-types";

export const KANJI_READING_GUIDES_N4_C: Record<string, KanjiReadingGuide> = {
  "lesson-kanji-n4-kurai": {
    kunyomi: [
      {
        kana: "くら.い",
        romaji: "kura.i",
        examples: [
          { word: "暗い", reading: "くらい", meaning: "gelap" },
          { word: "薄暗い", reading: "うすぐらい", meaning: "remang-remang" },
        ],
        sentence: {
          jp: "この部屋は少し暗いので、電気をつけましょう。",
          reading: "このへやはすこしくらいので、でんきをつけましょう。",
          meaning: "Kamar ini agak gelap, jadi mari nyalakan lampunya.",
        },
      },
    ],
    onyomi: [
      {
        kana: "アン",
        romaji: "an",
        examples: [
          { word: "暗記", reading: "あんき", meaning: "menghafal" },
          {
            word: "暗証番号",
            reading: "あんしょうばんごう",
            meaning: "nomor PIN",
          },
        ],
        sentence: {
          jp: "テストの前に新しい単語を全部暗記しました。",
          reading: "てすとのまえにあたらしいたんごをぜんぶあんきしました。",
          meaning: "Sebelum ujian, saya menghafal semua kosakata baru.",
        },
      },
    ],
  },
  "lesson-kanji-n4-hayai": {
    kunyomi: [
      {
        kana: "はや.い",
        romaji: "haya.i",
        examples: [
          {
            word: "早い",
            reading: "はやい",
            meaning: "awal / pagi / cepat (waktu)",
          },
          { word: "早起き", reading: "はやおき", meaning: "bangun pagi" },
        ],
        sentence: {
          jp: "明日は会議があるので、いつもより早い時間に家を出ます。",
          reading:
            "あしたはかいぎがあるので、いつもよりはやいじかんにいえをでます。",
          meaning:
            "Besok ada rapat, jadi saya berangkat dari rumah lebih awal dari biasanya.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ソウ",
        romaji: "sou",
        examples: [
          { word: "早朝", reading: "そうちょう", meaning: "pagi buta" },
          { word: "早速", reading: "さっそく", meaning: "segera / langsung" },
        ],
        sentence: {
          jp: "早朝の公園は静かで空気が気持ちいいです。",
          reading: "そうちょうのこうえんはしずかでくうきがきもちいいです。",
          meaning: "Taman pada pagi buta terasa tenang dan udaranya sejuk.",
        },
      },
    ],
  },
  "lesson-kanji-n4-hiroi": {
    kunyomi: [
      {
        kana: "ひろ.い",
        romaji: "hiro.i",
        examples: [
          { word: "広い", reading: "ひろい", meaning: "luas / lebar" },
          { word: "広場", reading: "ひろば", meaning: "alun-alun / plaza" },
        ],
        sentence: {
          jp: "新しいマンションは台所がとても広いです。",
          reading: "あたらしいまんしょんはだいどころがとてもひろいです。",
          meaning: "Apartemen barunya memiliki dapur yang sangat luas.",
        },
      },
      {
        kana: "ひろ.がる",
        romaji: "hiro.garu",
        examples: [
          {
            word: "広がる",
            reading: "ひろがる",
            meaning: "meluas / terbentang",
          },
          {
            word: "広げる",
            reading: "ひろげる",
            meaning: "membentangkan / memperluas",
          },
        ],
        sentence: {
          jp: "窓を開けると、青い海が目の前に広がります。",
          reading: "まどをあけると、あおいうみがめのまえにひろがります。",
          meaning: "Saat jendela dibuka, laut biru terbentang di depan mata.",
        },
      },
    ],
    onyomi: [
      {
        kana: "コウ",
        romaji: "kou",
        examples: [
          { word: "広告", reading: "こうこく", meaning: "iklan" },
          { word: "広大", reading: "こうだい", meaning: "sangat luas" },
        ],
        sentence: {
          jp: "駅のホームに新しい映画の広告が貼ってありました。",
          reading:
            "えきのほーむにあたらしいえいがのこうこくがはってありました。",
          meaning: "Di peron stasiun terpasang iklan film baru.",
        },
      },
    ],
  },
  "lesson-kanji-n4-chikai": {
    kunyomi: [
      {
        kana: "ちか.い",
        romaji: "chika.i",
        examples: [
          { word: "近い", reading: "ちかい", meaning: "dekat" },
          { word: "近く", reading: "ちかく", meaning: "di sekitar / dekat" },
        ],
        sentence: {
          jp: "私の家は駅から近いので、とても便利です。",
          reading: "わたしのいえはえきからちかいので、とてもべんりです。",
          meaning: "Rumah saya dekat dari stasiun, jadi sangat praktis.",
        },
      },
    ],
    onyomi: [
      {
        kana: "キン",
        romaji: "kin",
        examples: [
          { word: "最近", reading: "さいきん", meaning: "akhir-akhir ini" },
          {
            word: "近所",
            reading: "きんじょ",
            meaning: "lingkungan sekitar / tetangga",
          },
        ],
        sentence: {
          jp: "最近、毎日寝る前に本を読むようにしています。",
          reading: "さいきん、まいにちねるまえにほんをよむようにしています。",
          meaning:
            "Akhir-akhir ini saya membiasakan diri membaca buku setiap sebelum tidur.",
        },
      },
    ],
  },
  "lesson-kanji-n4-tooi": {
    kunyomi: [
      {
        kana: "とお.い",
        romaji: "too.i",
        examples: [
          { word: "遠い", reading: "とおい", meaning: "jauh" },
          {
            word: "遠く",
            reading: "とおく",
            meaning: "kejauhan / tempat jauh",
          },
        ],
        sentence: {
          jp: "ここから空港までは電車で一時間以上かかり、少し遠いです。",
          reading:
            "ここからくうこうまではでんしゃでいちじかんいじょうかかり、すこしとおいです。",
          meaning:
            "Dari sini ke bandara butuh lebih dari satu jam naik kereta, agak jauh.",
        },
      },
    ],
    onyomi: [
      {
        kana: "エン",
        romaji: "en",
        examples: [
          {
            word: "遠足",
            reading: "えんそく",
            meaning: "karya wisata / piknik sekolah",
          },
          {
            word: "遠慮",
            reading: "えんりょ",
            meaning: "sungkan / menahan diri",
          },
        ],
        sentence: {
          jp: "子どもたちは来週の遠足をとても楽しみにしています。",
          reading:
            "こどもたちはらいしゅうのえんそくをとてもたのしみにしています。",
          meaning: "Anak-anak sangat menantikan karya wisata minggu depan.",
        },
      },
    ],
  },
  "lesson-kanji-n4-omoi": {
    kunyomi: [
      {
        kana: "おも.い",
        romaji: "omo.i",
        examples: [
          { word: "重い", reading: "おもい", meaning: "berat" },
          { word: "重さ", reading: "おもさ", meaning: "berat / bobot" },
        ],
        sentence: {
          jp: "この荷物は重いので、二人で一緒に運びましょう。",
          reading: "このにもつはおもいので、ふたりでいっしょにはこびましょう。",
          meaning: "Barang ini berat, jadi mari kita angkut berdua.",
        },
      },
      {
        kana: "かさ.ねる",
        romaji: "kasa.neru",
        examples: [
          { word: "重ねる", reading: "かさねる", meaning: "menumpuk" },
          {
            word: "重なる",
            reading: "かさなる",
            meaning: "bertumpuk / bertepatan",
          },
        ],
        sentence: {
          jp: "洗い終わったお皿を棚にきれいに重ねました。",
          reading: "あらいおわったおさらをたなにきれいにかさねました。",
          meaning: "Saya menumpuk piring yang sudah dicuci dengan rapi di rak.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ジュウ",
        romaji: "juu",
        examples: [
          { word: "重要", reading: "じゅうよう", meaning: "sangat penting" },
          { word: "体重", reading: "たいじゅう", meaning: "berat badan" },
        ],
        sentence: {
          jp: "毎日の復習は日本語の勉強でとても重要です。",
          reading:
            "まいにちのふくしゅうはにほんごのべんきょうでとてもじゅうようです。",
          meaning:
            "Mengulang pelajaran setiap hari sangat penting dalam belajar bahasa Jepang.",
        },
      },
    ],
  },
  "lesson-kanji-n4-karui": {
    kunyomi: [
      {
        kana: "かる.い",
        romaji: "karu.i",
        examples: [
          { word: "軽い", reading: "かるい", meaning: "ringan" },
          {
            word: "身軽",
            reading: "みがる",
            meaning: "lincah / bawaan ringan",
          },
        ],
        sentence: {
          jp: "このかばんはとても軽いので、旅行にぴったりです。",
          reading: "このかばんはとてもかるいので、りょこうにぴったりです。",
          meaning: "Tas ini sangat ringan, jadi cocok sekali untuk bepergian.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ケイ",
        romaji: "kei",
        examples: [
          { word: "軽食", reading: "けいしょく", meaning: "makanan ringan" },
          { word: "手軽", reading: "てがる", meaning: "praktis / mudah" },
        ],
        sentence: {
          jp: "昼休みがあまりないので、喫茶店で軽食を食べました。",
          reading:
            "ひるやすみがあまりないので、きっさてんでけいしょくをたべました。",
          meaning:
            "Karena waktu istirahat siang tidak banyak, saya makan makanan ringan di kedai kopi.",
        },
      },
    ],
  },
  "lesson-kanji-n4-hikui": {
    kunyomi: [
      {
        kana: "ひく.い",
        romaji: "hiku.i",
        examples: [
          { word: "低い", reading: "ひくい", meaning: "rendah" },
          { word: "低め", reading: "ひくめ", meaning: "agak rendah" },
        ],
        sentence: {
          jp: "冬は気温が低いので、暖かいコートを着てください。",
          reading: "ふゆはきおんがひくいので、あたたかいこーとをきてください。",
          meaning:
            "Pada musim dingin suhu udara rendah, jadi pakailah mantel yang hangat.",
        },
      },
    ],
    onyomi: [
      {
        kana: "テイ",
        romaji: "tei",
        examples: [
          {
            word: "最低",
            reading: "さいてい",
            meaning: "paling rendah / minimal",
          },
          { word: "低下", reading: "ていか", meaning: "penurunan" },
        ],
        sentence: {
          jp: "この試験に合格するには最低六十点が必要です。",
          reading:
            "このしけんにごうかくするにはさいていろくじゅってんがひつようです。",
          meaning: "Untuk lulus ujian ini diperlukan minimal enam puluh poin.",
        },
      },
    ],
  },
  "lesson-kanji-n4-mijikai": {
    kunyomi: [
      {
        kana: "みじか.い",
        romaji: "mijika.i",
        examples: [
          { word: "短い", reading: "みじかい", meaning: "pendek" },
          { word: "短め", reading: "みじかめ", meaning: "agak pendek" },
        ],
        sentence: {
          jp: "夏になったので、髪を少し短く切りました。",
          reading: "なつになったので、かみをすこしみじかくきりました。",
          meaning:
            "Karena sudah musim panas, saya memotong rambut agak pendek.",
        },
      },
    ],
    onyomi: [
      {
        kana: "タン",
        romaji: "tan",
        examples: [
          { word: "短所", reading: "たんしょ", meaning: "kekurangan" },
          { word: "短時間", reading: "たんじかん", meaning: "waktu singkat" },
        ],
        sentence: {
          jp: "面接で自分の長所と短所について話しました。",
          reading:
            "めんせつでじぶんのちょうしょとたんしょについてはなしました。",
          meaning:
            "Saat wawancara saya menceritakan kelebihan dan kekurangan diri sendiri.",
        },
      },
    ],
  },
  "lesson-kanji-n4-yowai": {
    kunyomi: [
      {
        kana: "よわ.い",
        romaji: "yowa.i",
        examples: [
          { word: "弱い", reading: "よわい", meaning: "lemah" },
          { word: "弱る", reading: "よわる", meaning: "melemah / kewalahan" },
        ],
        sentence: {
          jp: "私は辛い料理に少し弱いです。",
          reading: "わたしはからいりょうりにすこしよわいです。",
          meaning: "Saya kurang kuat terhadap masakan pedas.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ジャク",
        romaji: "jaku",
        examples: [
          { word: "弱点", reading: "じゃくてん", meaning: "kelemahan" },
          { word: "強弱", reading: "きょうじゃく", meaning: "kuat dan lemah" },
        ],
        sentence: {
          jp: "練習を続けるうちに、自分の弱点がわかってきました。",
          reading:
            "れんしゅうをつづけるうちに、じぶんのじゃくてんがわかってきました。",
          meaning:
            "Seiring terus berlatih, saya mulai memahami kelemahan diri sendiri.",
        },
      },
    ],
  },
  "lesson-kanji-n4-warui": {
    kunyomi: [
      {
        kana: "わる.い",
        romaji: "waru.i",
        examples: [
          {
            word: "悪い",
            reading: "わるい",
            meaning: "buruk / jahat / tidak enak",
          },
          {
            word: "悪口",
            reading: "わるぐち",
            meaning: "ejekan / omongan buruk",
          },
        ],
        sentence: {
          jp: "今日は天気が悪いので、家でゆっくり過ごします。",
          reading: "きょうはてんきがわるいので、いえでゆっくりすごします。",
          meaning: "Hari ini cuacanya buruk, jadi saya bersantai di rumah.",
        },
      },
    ],
    onyomi: [
      {
        kana: "アク",
        romaji: "aku",
        examples: [
          { word: "最悪", reading: "さいあく", meaning: "paling buruk" },
          { word: "悪天候", reading: "あくてんこう", meaning: "cuaca buruk" },
        ],
        sentence: {
          jp: "電車もバスも遅れて、今朝は最悪でした。",
          reading: "でんしゃもばすもおくれて、けさはさいあくでした。",
          meaning: "Kereta maupun bus terlambat, pagi ini benar-benar buruk.",
        },
      },
    ],
  },
  "lesson-kanji-n4-tadashii": {
    kunyomi: [
      {
        kana: "ただ.しい",
        romaji: "tada.shii",
        examples: [
          { word: "正しい", reading: "ただしい", meaning: "benar / tepat" },
          {
            word: "正す",
            reading: "ただす",
            meaning: "memperbaiki / meluruskan",
          },
        ],
        sentence: {
          jp: "質問をよく読んで、正しい答えを選んでください。",
          reading: "しつもんをよくよんで、ただしいこたえをえらんでください。",
          meaning:
            "Baca pertanyaannya baik-baik, lalu pilih jawaban yang benar.",
        },
      },
    ],
    onyomi: [
      {
        kana: "セイ",
        romaji: "sei",
        examples: [
          { word: "正解", reading: "せいかい", meaning: "jawaban benar" },
          { word: "正確", reading: "せいかく", meaning: "akurat / tepat" },
        ],
        sentence: {
          jp: "クイズで全部の問題に正解して嬉しかったです。",
          reading: "くいずでぜんぶのもんだいにせいかいしてうれしかったです。",
          meaning: "Saya senang bisa menjawab benar semua soal kuis.",
        },
      },
      {
        kana: "ショウ",
        romaji: "shou",
        examples: [
          {
            word: "お正月",
            reading: "おしょうがつ",
            meaning: "tahun baru Jepang",
          },
          { word: "正直", reading: "しょうじき", meaning: "jujur" },
        ],
        sentence: {
          jp: "お正月には家族みんなで実家に集まります。",
          reading: "おしょうがつにはかぞくみんなでじっかにあつまります。",
          meaning:
            "Saat tahun baru, seluruh keluarga berkumpul di rumah orang tua.",
        },
      },
    ],
  },
  "lesson-kanji-n4-onaji": {
    kunyomi: [
      {
        kana: "おな.じ",
        romaji: "ona.ji",
        examples: [
          { word: "同じ", reading: "おなじ", meaning: "sama" },
          {
            word: "同じくらい",
            reading: "おなじくらい",
            meaning: "kira-kira sama",
          },
        ],
        sentence: {
          jp: "私と兄は同じ大学に通っています。",
          reading: "わたしとあにはおなじだいがくにかよっています。",
          meaning:
            "Saya dan kakak laki-laki saya kuliah di universitas yang sama.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ドウ",
        romaji: "dou",
        examples: [
          { word: "同時", reading: "どうじ", meaning: "bersamaan" },
          { word: "同僚", reading: "どうりょう", meaning: "rekan kerja" },
        ],
        sentence: {
          jp: "二人の選手がほとんど同時にゴールしました。",
          reading: "ふたりのせんしゅがほとんどどうじにごーるしました。",
          meaning: "Kedua atlet itu mencapai garis finis hampir bersamaan.",
        },
      },
    ],
  },
  "lesson-kanji-n4-betsu": {
    kunyomi: [
      {
        kana: "わか.れる",
        romaji: "waka.reru",
        examples: [
          { word: "別れる", reading: "わかれる", meaning: "berpisah" },
          { word: "別れ", reading: "わかれ", meaning: "perpisahan" },
        ],
        sentence: {
          jp: "駅の改札口で友だちと別れて帰りました。",
          reading: "えきのかいさつぐちでともだちとわかれてかえりました。",
          meaning:
            "Saya berpisah dengan teman di gerbang tiket stasiun lalu pulang.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ベツ",
        romaji: "betsu",
        examples: [
          { word: "特別", reading: "とくべつ", meaning: "istimewa / khusus" },
          {
            word: "別々",
            reading: "べつべつ",
            meaning: "terpisah / sendiri-sendiri",
          },
        ],
        sentence: {
          jp: "誕生日に母が特別なケーキを作ってくれました。",
          reading: "たんじょうびにははがとくべつなけーきをつくってくれました。",
          meaning:
            "Di hari ulang tahun saya, ibu membuatkan kue yang istimewa.",
        },
      },
    ],
  },
  "lesson-kanji-n4-toku": {
    kunyomi: [],
    onyomi: [
      {
        kana: "トク",
        romaji: "toku",
        examples: [
          { word: "特別", reading: "とくべつ", meaning: "istimewa / khusus" },
          { word: "特に", reading: "とくに", meaning: "terutama / khususnya" },
          {
            word: "特急",
            reading: "とっきゅう",
            meaning: "kereta ekspres terbatas",
          },
        ],
        sentence: {
          jp: "日本の料理の中で、特にお寿司が好きです。",
          reading: "にほんのりょうりのなかで、とくにおすしがすきです。",
          meaning: "Di antara masakan Jepang, saya terutama suka sushi.",
        },
      },
    ],
  },
  "lesson-kanji-n4-ben-convenient": {
    kunyomi: [
      {
        kana: "たよ.り",
        romaji: "tayo.ri",
        examples: [
          { word: "便り", reading: "たより", meaning: "kabar / surat" },
        ],
        sentence: {
          jp: "遠くに住む祖母から久しぶりの便りが届きました。",
          reading: "とおくにすむそぼからひさしぶりのたよりがとどきました。",
          meaning:
            "Kabar yang sudah lama dinanti dari nenek yang tinggal jauh telah tiba.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ベン",
        romaji: "ben",
        examples: [
          { word: "便利", reading: "べんり", meaning: "praktis / nyaman" },
          { word: "不便", reading: "ふべん", meaning: "tidak praktis" },
        ],
        sentence: {
          jp: "このアプリは毎日の予定を管理するのにとても便利です。",
          reading:
            "このあぷりはまいにちのよていをかんりするのにとてもべんりです。",
          meaning: "Aplikasi ini sangat praktis untuk mengatur jadwal harian.",
        },
      },
      {
        kana: "ビン",
        romaji: "bin",
        examples: [
          { word: "郵便局", reading: "ゆうびんきょく", meaning: "kantor pos" },
          { word: "航空便", reading: "こうくうびん", meaning: "pos udara" },
        ],
        sentence: {
          jp: "手紙を出しに近くの郵便局まで行きます。",
          reading: "てがみをだしにちかくのゆうびんきょくまでいきます。",
          meaning: "Saya pergi ke kantor pos terdekat untuk mengirim surat.",
        },
      },
    ],
  },
  "lesson-kanji-n4-tsukau-serve": {
    kunyomi: [
      {
        kana: "つか.える",
        romaji: "tsuka.eru",
        examples: [
          {
            word: "仕える",
            reading: "つかえる",
            meaning: "melayani / mengabdi",
          },
        ],
        sentence: {
          jp: "昔の人々は忠実に主人に仕えていました。",
          reading: "むかしのひとびとはちゅうじつにしゅじんにつかえていました。",
          meaning:
            "Orang-orang zaman dahulu mengabdi dengan setia kepada tuannya.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シ",
        romaji: "shi",
        examples: [
          { word: "仕事", reading: "しごと", meaning: "pekerjaan" },
          { word: "仕方", reading: "しかた", meaning: "cara melakukan" },
        ],
        sentence: {
          jp: "今週は仕事が少し忙しいので、週末はゆっくり休みます。",
          reading:
            "こんしゅうはしごとがすこしいそがしいので、しゅうまつはゆっくりやすみます。",
          meaning:
            "Minggu ini pekerjaan agak sibuk, jadi akhir pekan saya istirahat santai.",
        },
      },
    ],
  },
  "lesson-kanji-n4-hataraku": {
    kunyomi: [
      {
        kana: "はたら.く",
        romaji: "hatara.ku",
        examples: [
          { word: "働く", reading: "はたらく", meaning: "bekerja" },
          { word: "働き者", reading: "はたらきもの", meaning: "pekerja keras" },
        ],
        sentence: {
          jp: "兄は東京の病院で看護師として働いています。",
          reading:
            "あにはとうきょうのびょういんでかんごしとしてはたらいています。",
          meaning:
            "Kakak laki-laki saya bekerja sebagai perawat di rumah sakit di Tokyo.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ドウ",
        romaji: "dou",
        examples: [
          { word: "労働", reading: "ろうどう", meaning: "tenaga kerja" },
          { word: "労働時間", reading: "ろうどうじかん", meaning: "jam kerja" },
        ],
        sentence: {
          jp: "最近は労働時間を短くする会社が増えています。",
          reading:
            "さいきんはろうどうじかんをみじかくするかいしゃがふえています。",
          meaning:
            "Akhir-akhir ini semakin banyak perusahaan yang memperpendek jam kerja.",
        },
      },
    ],
  },
  "lesson-kanji-n4-tsukuru": {
    kunyomi: [
      {
        kana: "つく.る",
        romaji: "tsuku.ru",
        examples: [
          { word: "作る", reading: "つくる", meaning: "membuat" },
          { word: "手作り", reading: "てづくり", meaning: "buatan tangan" },
        ],
        sentence: {
          jp: "今夜は家族のためにカレーを作ろうと思います。",
          reading: "こんやはかぞくのためにかれーをつくろうとおもいます。",
          meaning: "Malam ini saya berencana membuat kari untuk keluarga.",
        },
      },
    ],
    onyomi: [
      {
        kana: "サク",
        romaji: "saku",
        examples: [
          { word: "作文", reading: "さくぶん", meaning: "karangan / esai" },
          { word: "作品", reading: "さくひん", meaning: "karya" },
        ],
        sentence: {
          jp: "夏休みの思い出について短い作文を書きました。",
          reading: "なつやすみのおもいでについてみじかいさくぶんをかきました。",
          meaning:
            "Saya menulis karangan pendek tentang kenangan liburan musim panas.",
        },
      },
    ],
  },
  "lesson-kanji-n4-tsukau": {
    kunyomi: [
      {
        kana: "つか.う",
        romaji: "tsuka.u",
        examples: [
          { word: "使う", reading: "つかう", meaning: "menggunakan" },
          { word: "使い方", reading: "つかいかた", meaning: "cara penggunaan" },
        ],
        sentence: {
          jp: "この新しい機械の使い方を教えてください。",
          reading: "このあたらしいきかいのつかいかたをおしえてください。",
          meaning: "Tolong ajari saya cara menggunakan mesin baru ini.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シ",
        romaji: "shi",
        examples: [
          {
            word: "使用",
            reading: "しよう",
            meaning: "penggunaan / pemakaian",
          },
          { word: "大使館", reading: "たいしかん", meaning: "kedutaan besar" },
        ],
        sentence: {
          jp: "図書館の中では携帯電話の使用をご遠慮ください。",
          reading:
            "としょかんのなかではけいたいでんわのしようをごえんりょください。",
          meaning: "Harap hindari penggunaan ponsel di dalam perpustakaan.",
        },
      },
    ],
  },
  "lesson-kanji-n4-you-use": {
    kunyomi: [
      {
        kana: "もち.いる",
        romaji: "mochi.iru",
        examples: [
          {
            word: "用いる",
            reading: "もちいる",
            meaning: "menggunakan / memakai",
          },
        ],
        sentence: {
          jp: "この料理では新鮮な野菜だけを用いています。",
          reading: "このりょうりではしんせんなやさいだけをもちいています。",
          meaning: "Masakan ini hanya menggunakan sayuran segar.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ヨウ",
        romaji: "you",
        examples: [
          { word: "用意", reading: "ようい", meaning: "persiapan" },
          {
            word: "利用",
            reading: "りよう",
            meaning: "pemanfaatan / penggunaan",
          },
          { word: "用事", reading: "ようじ", meaning: "urusan / keperluan" },
        ],
        sentence: {
          jp: "明日の旅行の用意はもう全部終わりました。",
          reading: "あしたのりょこうのよういはもうぜんぶおわりました。",
          meaning: "Persiapan untuk perjalanan besok sudah selesai semua.",
        },
      },
    ],
  },
  "lesson-kanji-n4-motsu": {
    kunyomi: [
      {
        kana: "も.つ",
        romaji: "mo.tsu",
        examples: [
          {
            word: "持つ",
            reading: "もつ",
            meaning: "memegang / membawa / memiliki",
          },
          { word: "気持ち", reading: "きもち", meaning: "perasaan" },
          { word: "持ち物", reading: "もちもの", meaning: "barang bawaan" },
        ],
        sentence: {
          jp: "雨が降りそうなので、傘を持って出かけます。",
          reading: "あめがふりそうなので、かさをもってでかけます。",
          meaning:
            "Sepertinya akan turun hujan, jadi saya pergi sambil membawa payung.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ジ",
        romaji: "ji",
        examples: [
          { word: "持参", reading: "じさん", meaning: "membawa sendiri" },
          { word: "維持", reading: "いじ", meaning: "mempertahankan" },
        ],
        sentence: {
          jp: "飲み物は各自でご持参ください。",
          reading: "のみものはかくじでごじさんください。",
          meaning: "Harap masing-masing membawa minumannya sendiri.",
        },
      },
    ],
  },
  "lesson-kanji-n4-matsu": {
    kunyomi: [
      {
        kana: "ま.つ",
        romaji: "ma.tsu",
        examples: [
          { word: "待つ", reading: "まつ", meaning: "menunggu" },
          {
            word: "待ち合わせ",
            reading: "まちあわせ",
            meaning: "janji bertemu",
          },
        ],
        sentence: {
          jp: "駅の改札の前で十分くらい待ちました。",
          reading: "えきのかいさつのまえでじゅっぷんくらいまちました。",
          meaning:
            "Saya menunggu sekitar sepuluh menit di depan gerbang stasiun.",
        },
      },
    ],
    onyomi: [
      {
        kana: "タイ",
        romaji: "tai",
        examples: [
          { word: "期待", reading: "きたい", meaning: "harapan" },
          { word: "招待", reading: "しょうたい", meaning: "undangan" },
        ],
        sentence: {
          jp: "新しいチームでの活躍をとても期待しています。",
          reading: "あたらしいちーむでのかつやくをとてもきたいしています。",
          meaning: "Saya sangat menantikan kiprah di tim yang baru.",
        },
      },
    ],
  },
  "lesson-kanji-n4-kariru": {
    kunyomi: [
      {
        kana: "か.りる",
        romaji: "ka.riru",
        examples: [{ word: "借りる", reading: "かりる", meaning: "meminjam" }],
        sentence: {
          jp: "昨日、図書館で日本の歴史の本を三冊借りました。",
          reading:
            "きのう、としょかんでにほんのれきしのほんをさんさつかりました。",
          meaning:
            "Kemarin saya meminjam tiga buku sejarah Jepang di perpustakaan.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シャク",
        romaji: "shaku",
        examples: [
          { word: "借金", reading: "しゃっきん", meaning: "hutang" },
          { word: "借家", reading: "しゃくや", meaning: "rumah sewaan" },
        ],
        sentence: {
          jp: "無駄遣いをしないで、借金をしないように気をつけています。",
          reading:
            "むだづかいをしないで、しゃっきんをしないようにきをつけています。",
          meaning: "Saya berhati-hati agar tidak boros dan tidak berhutang.",
        },
      },
    ],
  },
  "lesson-kanji-n4-kasu": {
    kunyomi: [
      {
        kana: "か.す",
        romaji: "ka.su",
        examples: [
          { word: "貸す", reading: "かす", meaning: "meminjamkan" },
          { word: "貸出", reading: "かしだし", meaning: "peminjaman" },
        ],
        sentence: {
          jp: "すみません、ボールペンを少し貸していただけますか。",
          reading: "すみません、ぼーるぺんをすこしかしていただけますか。",
          meaning: "Maaf, bolehkah saya meminjam pulpen sebentar?",
        },
      },
    ],
    onyomi: [
      {
        kana: "タイ",
        romaji: "tai",
        examples: [
          {
            word: "賃貸",
            reading: "ちんたい",
            meaning: "sewa-menyewa (properti)",
          },
        ],
        sentence: {
          jp: "今住んでいるアパートは駅の近くの賃貸物件です。",
          reading:
            "いますんでいるあぱーとはえきのちかくのちんたいぶっけんです。",
          meaning:
            "Apartemen yang saya tempati sekarang adalah properti sewaan dekat stasiun.",
        },
      },
    ],
  },
  "lesson-kanji-n4-uru": {
    kunyomi: [
      {
        kana: "う.る",
        romaji: "u.ru",
        examples: [
          { word: "売る", reading: "うる", meaning: "menjual" },
          { word: "売り場", reading: "うりば", meaning: "konter penjualan" },
          { word: "売り切れ", reading: "うりきれ", meaning: "habis terjual" },
        ],
        sentence: {
          jp: "あのお店では美味しいパンを毎日安く売っています。",
          reading: "あのおみせではおいしいぱんをまいにちやすくうっています。",
          meaning:
            "Toko itu menjual roti yang enak dengan harga murah setiap hari.",
        },
      },
    ],
    onyomi: [
      {
        kana: "バイ",
        romaji: "bai",
        examples: [
          { word: "販売", reading: "はんばい", meaning: "penjualan" },
          {
            word: "発売",
            reading: "はつばい",
            meaning: "rilis / mulai dijual",
          },
        ],
        sentence: {
          jp: "新しいゲームは来月の十日に発売されます。",
          reading: "あたらしいげーむはらいげつのとおかにはつばいされます。",
          meaning:
            "Game barunya akan mulai dijual tanggal sepuluh bulan depan.",
        },
      },
    ],
  },
  "lesson-kanji-n4-okuru": {
    kunyomi: [
      {
        kana: "おく.る",
        romaji: "oku.ru",
        examples: [
          { word: "送る", reading: "おくる", meaning: "mengirim / mengantar" },
          {
            word: "見送る",
            reading: "みおくる",
            meaning: "mengantar keberangkatan",
          },
        ],
        sentence: {
          jp: "会議の資料は後ほどメールでお送りします。",
          reading: "かいぎのしりょうはのちほどめーるでおおくりします。",
          meaning: "Materi rapatnya akan saya kirimkan nanti melalui email.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ソウ",
        romaji: "sou",
        examples: [
          { word: "送料", reading: "そうりょう", meaning: "ongkos kirim" },
          { word: "発送", reading: "はっそう", meaning: "pengiriman paket" },
        ],
        sentence: {
          jp: "三千円以上買うと、送料が無料になります。",
          reading:
            "さんぜんえんいじょうかうと、そうりょうがむりょうになります。",
          meaning:
            "Jika membeli lebih dari tiga ribu yen, ongkos kirimnya gratis.",
        },
      },
    ],
  },
  "lesson-kanji-n4-kiru": {
    kunyomi: [
      {
        kana: "き.る",
        romaji: "ki.ru",
        examples: [
          { word: "切る", reading: "きる", meaning: "memotong" },
          { word: "切符", reading: "きっぷ", meaning: "tiket / karcis" },
          { word: "切手", reading: "きって", meaning: "prangko" },
        ],
        sentence: {
          jp: "料理をする前に野菜を小さく切りました。",
          reading: "りょうりをするまえにやさいをちいさくきりました。",
          meaning:
            "Sebelum memasak, saya memotong sayuran menjadi kecil-kecil.",
        },
      },
    ],
    onyomi: [
      {
        kana: "セツ",
        romaji: "setsu",
        examples: [
          { word: "大切", reading: "たいせつ", meaning: "berharga / penting" },
          { word: "親切", reading: "しんせつ", meaning: "ramah / baik hati" },
        ],
        sentence: {
          jp: "健康は一番大切なので、よく寝るようにしています。",
          reading:
            "けんこうはいちばんたいせつなので、よくねるようにしています。",
          meaning:
            "Kesehatan adalah yang paling penting, jadi saya berusaha tidur cukup.",
        },
      },
    ],
  },
  "lesson-kanji-n4-arau": {
    kunyomi: [
      {
        kana: "あら.う",
        romaji: "ara.u",
        examples: [{ word: "洗う", reading: "あらう", meaning: "mencuci" }],
        sentence: {
          jp: "外から帰ったら、まず石けんで手を洗いましょう。",
          reading: "そとからかえったら、まずせっけんでてをあらいましょう。",
          meaning:
            "Sepulang dari luar, mari cuci tangan dengan sabun terlebih dahulu.",
        },
      },
    ],
    onyomi: [
      {
        kana: "セン",
        romaji: "sen",
        examples: [
          { word: "洗濯", reading: "せんたく", meaning: "mencuci pakaian" },
          { word: "洗顔", reading: "せんがん", meaning: "mencuci muka" },
        ],
        sentence: {
          jp: "今日はよく晴れているので、朝から洗濯をしました。",
          reading: "きょうはよくはれているので、あさからせんたくをしました。",
          meaning:
            "Hari ini cerah sekali, jadi saya mencuci pakaian sejak pagi.",
        },
      },
    ],
  },
  "lesson-kanji-n4-akeru": {
    kunyomi: [
      {
        kana: "あ.ける",
        romaji: "a.keru",
        examples: [
          { word: "開ける", reading: "あける", meaning: "membuka" },
          { word: "開く", reading: "あく", meaning: "terbuka" },
        ],
        sentence: {
          jp: "暑いので、少し窓を開けてもいいですか。",
          reading: "あついので、すこしまどをあけてもいいですか。",
          meaning: "Karena panas, bolehkah saya membuka jendela sedikit?",
        },
      },
      {
        kana: "ひら.く",
        romaji: "hira.ku",
        examples: [
          { word: "開く", reading: "ひらく", meaning: "membuka / mengadakan" },
          { word: "開き", reading: "ひらき", meaning: "bukaan" },
        ],
        sentence: {
          jp: "教科書の二十ページを開いてください。",
          reading: "きょうかしょのにじゅっぺーじをひらいてください。",
          meaning: "Tolong buka buku pelajaran halaman dua puluh.",
        },
      },
    ],
    onyomi: [
      {
        kana: "カイ",
        romaji: "kai",
        examples: [
          { word: "開始", reading: "かいし", meaning: "mulai / awal" },
          { word: "開店", reading: "かいてん", meaning: "toko buka" },
        ],
        sentence: {
          jp: "試合は午後二時に開始する予定です。",
          reading: "しあいはごごにじにかいしするよていです。",
          meaning: "Pertandingannya dijadwalkan mulai pukul dua siang.",
        },
      },
    ],
  },
  "lesson-kanji-n4-shimeru": {
    kunyomi: [
      {
        kana: "し.める",
        romaji: "shi.meru",
        examples: [
          { word: "閉める", reading: "しめる", meaning: "menutup" },
          { word: "閉まる", reading: "しまる", meaning: "tertutup" },
        ],
        sentence: {
          jp: "寒い風が入るので、ドアを閉めてください。",
          reading: "さむいかぜがはいるので、どあをしめてください。",
          meaning: "Karena angin dingin masuk, tolong tutup pintunya.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ヘイ",
        romaji: "hei",
        examples: [
          { word: "閉店", reading: "へいてん", meaning: "toko tutup" },
          { word: "閉会", reading: "へいかい", meaning: "penutupan acara" },
        ],
        sentence: {
          jp: "このスーパーは夜の十時に閉店します。",
          reading: "このすーぱーはよるのじゅうじにへいてんします。",
          meaning: "Supermarket ini tutup pukul sepuluh malam.",
        },
      },
    ],
  },
  "lesson-kanji-n4-hajimeru": {
    kunyomi: [
      {
        kana: "はじ.める",
        romaji: "haji.meru",
        examples: [
          { word: "始める", reading: "はじめる", meaning: "memulai" },
          { word: "始まる", reading: "はじまる", meaning: "dimulai" },
        ],
        sentence: {
          jp: "今年から日本語の勉強を始めました。",
          reading: "ことしからにほんごのべんきょうをはじめました。",
          meaning: "Saya mulai belajar bahasa Jepang sejak tahun ini.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シ",
        romaji: "shi",
        examples: [
          { word: "開始", reading: "かいし", meaning: "permulaan" },
          { word: "始発", reading: "しはつ", meaning: "kereta pertama" },
        ],
        sentence: {
          jp: "空港へ行くために朝の始発電車に乗りました。",
          reading: "くうこうへいくためにあさのしはつでんしゃにのりました。",
          meaning: "Saya naik kereta pertama pagi hari untuk pergi ke bandara.",
        },
      },
    ],
  },
  "lesson-kanji-n4-owaru": {
    kunyomi: [
      {
        kana: "お.わる",
        romaji: "o.waru",
        examples: [
          { word: "終わる", reading: "おわる", meaning: "selesai / berakhir" },
          { word: "終える", reading: "おえる", meaning: "menyelesaikan" },
        ],
        sentence: {
          jp: "今日の授業は四時ごろに終わります。",
          reading: "きょうのじゅぎょうはよじごろにおわります。",
          meaning: "Kelas hari ini selesai sekitar pukul empat.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シュウ",
        romaji: "shuu",
        examples: [
          { word: "最終", reading: "さいしゅう", meaning: "terakhir / final" },
          {
            word: "終了",
            reading: "しゅうりょう",
            meaning: "selesai / berakhir",
          },
        ],
        sentence: {
          jp: "この駅が今日の最終の電車です。",
          reading: "このえきがきょうのさいしゅうのでんしゃです。",
          meaning: "Ini adalah kereta terakhir hari ini di stasiun ini.",
        },
      },
    ],
  },
  "lesson-kanji-n4-okiru": {
    kunyomi: [
      {
        kana: "お.きる",
        romaji: "o.kiru",
        examples: [
          { word: "起きる", reading: "おきる", meaning: "bangun tidur" },
          { word: "早起き", reading: "はやおき", meaning: "bangun pagi" },
        ],
        sentence: {
          jp: "平日はいつも六時半に起きています。",
          reading: "へいじつはいつもろくじはんにおきています。",
          meaning: "Pada hari kerja saya selalu bangun pukul setengah tujuh.",
        },
      },
      {
        kana: "お.こる",
        romaji: "o.koru",
        examples: [
          { word: "起こる", reading: "おこる", meaning: "terjadi" },
          {
            word: "起こす",
            reading: "おこす",
            meaning: "membangunkan / menimbulkan",
          },
        ],
        sentence: {
          jp: "昨夜、この町で小さな地震が起こりました。",
          reading: "さくや、このまちでちいさなじしんがおこりました。",
          meaning: "Tadi malam terjadi gempa kecil di kota ini.",
        },
      },
    ],
    onyomi: [
      {
        kana: "キ",
        romaji: "ki",
        examples: [
          { word: "起床", reading: "きしょう", meaning: "bangun tidur" },
          { word: "起立", reading: "きりつ", meaning: "berdiri" },
        ],
        sentence: {
          jp: "合宿の朝は毎日七時に起床します。",
          reading: "がっしゅくのあさはまいにちしちじにきしょうします。",
          meaning:
            "Selama perkemahan latihan, kami bangun setiap pagi pukul tujuh.",
        },
      },
    ],
  },
  "lesson-kanji-n4-neru": {
    kunyomi: [
      {
        kana: "ね.る",
        romaji: "ne.ru",
        examples: [
          { word: "寝る", reading: "ねる", meaning: "tidur / berbaring" },
          { word: "昼寝", reading: "ひるね", meaning: "tidur siang" },
        ],
        sentence: {
          jp: "疲れたので、今日は早く寝ようと思います。",
          reading: "つかれたので、きょうははやくねようとおもいます。",
          meaning: "Karena lelah, hari ini saya berencana tidur lebih awal.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シン",
        romaji: "shin",
        examples: [
          { word: "寝室", reading: "しんしつ", meaning: "kamar tidur" },
          { word: "就寝", reading: "しゅうしん", meaning: "pergi tidur" },
        ],
        sentence: {
          jp: "寝室のカーテンを閉めて部屋を暗くしました。",
          reading: "しんしつのかーてんをしめてへやをくらくしました。",
          meaning: "Saya menutup tirai kamar tidur agar ruangan menjadi gelap.",
        },
      },
    ],
  },
  "lesson-kanji-n4-shinu": {
    kunyomi: [
      {
        kana: "し.ぬ",
        romaji: "shi.nu",
        examples: [
          { word: "死ぬ", reading: "しぬ", meaning: "meninggal / mati" },
        ],
        sentence: {
          jp: "水をあげなかったせいで、鉢植えの花が死んでしまいました。",
          reading:
            "みずをあげなかったせいで、はちうえのはながしんでしまいました。",
          meaning: "Gara-gara lupa disiram, bunga di pot itu akhirnya mati.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シ",
        romaji: "shi",
        examples: [
          {
            word: "必死",
            reading: "ひっし",
            meaning: "mati-matian / sungguh-sungguh",
          },
          { word: "死亡", reading: "しぼう", meaning: "kematian" },
        ],
        sentence: {
          jp: "締め切りに間に合うように必死でレポートを書きました。",
          reading: "しめきりにまにあうようにひっしでれぽーとをかきました。",
          meaning:
            "Saya menulis laporan mati-matian agar sempat sebelum tenggat waktu.",
        },
      },
    ],
  },
  "lesson-kanji-n4-aruku": {
    kunyomi: [
      {
        kana: "ある.く",
        romaji: "aru.ku",
        examples: [
          { word: "歩く", reading: "あるく", meaning: "berjalan kaki" },
        ],
        sentence: {
          jp: "健康のために、毎日駅から家まで歩いて帰ります。",
          reading:
            "けんこうのために、まいにちえきからいえまであるいてかえります。",
          meaning:
            "Demi kesehatan, setiap hari saya pulang jalan kaki dari stasiun ke rumah.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ホ",
        romaji: "ho",
        examples: [
          { word: "歩道", reading: "ほどう", meaning: "trotoar" },
          { word: "徒歩", reading: "とほ", meaning: "dengan berjalan kaki" },
        ],
        sentence: {
          jp: "アパートから駅までは徒歩で五分です。",
          reading: "あぱーとからえきまではとほでごふんです。",
          meaning: "Dari apartemen ke stasiun butuh lima menit jalan kaki.",
        },
      },
      {
        kana: "ブ",
        romaji: "bu",
        examples: [
          { word: "散歩", reading: "さんぽ", meaning: "jalan-jalan santai" },
        ],
        sentence: {
          jp: "休みの朝は犬と一緒に公園を散歩します。",
          reading: "やすみのあさはいぬといっしょにこうえんをさんぽします。",
          meaning:
            "Pada pagi hari libur saya jalan-jalan santai di taman bersama anjing.",
        },
      },
    ],
  },
  "lesson-kanji-n4-hashiru": {
    kunyomi: [
      {
        kana: "はし.る",
        romaji: "hashi.ru",
        examples: [{ word: "走る", reading: "はしる", meaning: "berlari" }],
        sentence: {
          jp: "電車に乗り遅れそうだったので、駅まで走りました。",
          reading: "でんしゃにのりおくれそうだったので、えきまではしりました。",
          meaning: "Karena hampir ketinggalan kereta, saya berlari ke stasiun.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ソウ",
        romaji: "sou",
        examples: [
          {
            word: "走行",
            reading: "そうこう",
            meaning: "berjalan / melaju (kendaraan)",
          },
          {
            word: "完走",
            reading: "かんそう",
            meaning: "berlari sampai finis",
          },
        ],
        sentence: {
          jp: "去年のマラソン大会では最後まで完走できました。",
          reading:
            "きょねんのまらそんたいかいではさいごまでかんそうできました。",
          meaning:
            "Pada lomba maraton tahun lalu saya berhasil berlari sampai finis.",
        },
      },
    ],
  },
  "lesson-kanji-n4-tomaru": {
    kunyomi: [
      {
        kana: "と.まる",
        romaji: "to.maru",
        examples: [
          { word: "止まる", reading: "とまる", meaning: "berhenti" },
          { word: "止める", reading: "とめる", meaning: "menghentikan" },
        ],
        sentence: {
          jp: "信号が赤になったので、自転車が止まりました。",
          reading: "しんごうがあかになったので、じてんしゃがとまりました。",
          meaning:
            "Karena lampu lalu lintas berubah merah, sepeda itu berhenti.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シ",
        romaji: "shi",
        examples: [
          { word: "中止", reading: "ちゅうし", meaning: "pembatalan" },
          { word: "禁止", reading: "きんし", meaning: "larangan" },
        ],
        sentence: {
          jp: "台風の影響で、明日のイベントは中止になりました。",
          reading:
            "たいふうのえいきょうで、あしたのいべんとはちゅうしになりました。",
          meaning: "Karena pengaruh topan, acara besok dibatalkan.",
        },
      },
    ],
  },
  "lesson-kanji-n4-ugoku": {
    kunyomi: [
      {
        kana: "うご.く",
        romaji: "ugo.ku",
        examples: [
          { word: "動く", reading: "うごく", meaning: "bergerak" },
          { word: "動かす", reading: "うごかす", meaning: "menggerakkan" },
        ],
        sentence: {
          jp: "電池を新しく入れたら、時計がまた動き始めました。",
          reading:
            "でんちをあたらしくいれたら、とけいがまたうごきはじめました。",
          meaning: "Setelah baterai baru dipasang, jamnya mulai bergerak lagi.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ドウ",
        romaji: "dou",
        examples: [
          { word: "運動", reading: "うんどう", meaning: "olahraga" },
          { word: "自動車", reading: "じどうしゃ", meaning: "mobil" },
        ],
        sentence: {
          jp: "健康のために、週に三回くらい運動するようにしています。",
          reading:
            "けんこうのために、しゅうにさんかいくらいうんどうするようにしています。",
          meaning:
            "Demi kesehatan, saya berusaha berolahraga sekitar tiga kali seminggu.",
        },
      },
    ],
  },
  "lesson-kanji-n4-hakobu": {
    kunyomi: [
      {
        kana: "はこ.ぶ",
        romaji: "hako.bu",
        examples: [
          { word: "運ぶ", reading: "はこぶ", meaning: "mengangkut / membawa" },
        ],
        sentence: {
          jp: "引っ越しの日、友だちが大きな箱を一緒に運んでくれました。",
          reading:
            "ひっこしのひ、ともだちがおおきなはこをいっしょにはこんでくれました。",
          meaning:
            "Di hari pindahan, teman membantu saya mengangkut kotak besar.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ウン",
        romaji: "un",
        examples: [
          {
            word: "運転",
            reading: "うんてん",
            meaning: "menyetir / mengemudi",
          },
          { word: "運動", reading: "うんどう", meaning: "olahraga" },
          { word: "運がいい", reading: "うんがいい", meaning: "beruntung" },
        ],
        sentence: {
          jp: "去年、車の運転免許を取りました。",
          reading: "きょねん、くるまのうんてんめんきょをとりました。",
          meaning: "Tahun lalu saya mendapatkan SIM mobil.",
        },
      },
    ],
  },
  "lesson-kanji-n4-ten": {
    kunyomi: [
      {
        kana: "ころ.ぶ",
        romaji: "koro.bu",
        examples: [
          { word: "転ぶ", reading: "ころぶ", meaning: "terjatuh" },
          { word: "転がる", reading: "ころがる", meaning: "menggelinding" },
        ],
        sentence: {
          jp: "道が滑りやすくなっているので、転ばないように気をつけてください。",
          reading:
            "みちがすべりやすくなっているので、ころばないようにきをつけてください。",
          meaning: "Jalannya licin, jadi hati-hati jangan sampai terjatuh.",
        },
      },
    ],
    onyomi: [
      {
        kana: "テン",
        romaji: "ten",
        examples: [
          {
            word: "運転",
            reading: "うんてん",
            meaning: "menyetir / mengemudi",
          },
          { word: "自転車", reading: "じてんしゃ", meaning: "sepeda" },
        ],
        sentence: {
          jp: "私は毎日自転車で学校に通っています。",
          reading: "わたしはまいにちじてんしゃでがっこうにかよっています。",
          meaning: "Saya pergi ke sekolah naik sepeda setiap hari.",
        },
      },
    ],
  },
  "lesson-kanji-n4-noru": {
    kunyomi: [
      {
        kana: "の.る",
        romaji: "no.ru",
        examples: [
          { word: "乗る", reading: "のる", meaning: "naik (kendaraan)" },
          { word: "乗り場", reading: "のりば", meaning: "peron / tempat naik" },
          {
            word: "乗り換え",
            reading: "のりかえ",
            meaning: "transit / ganti kereta",
          },
        ],
        sentence: {
          jp: "毎朝、八時の電車に乗って会社へ行きます。",
          reading: "まいあさ、はちじのでんしゃにのってかいしゃへいきます。",
          meaning:
            "Setiap pagi saya naik kereta pukul delapan untuk pergi ke kantor.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ジョウ",
        romaji: "jou",
        examples: [
          {
            word: "乗車",
            reading: "じょうしゃ",
            meaning: "naik kereta / kendaraan",
          },
          { word: "乗客", reading: "じょうきゃく", meaning: "penumpang" },
        ],
        sentence: {
          jp: "改札を通る前に乗車券を用意してください。",
          reading: "かいさつをとおるまえにじょうしゃけんをよういしてください。",
          meaning: "Harap siapkan tiket sebelum melewati gerbang pemeriksaan.",
        },
      },
    ],
  },
  "lesson-kanji-n4-kaeru": {
    kunyomi: [
      {
        kana: "かえ.る",
        romaji: "kae.ru",
        examples: [
          { word: "帰る", reading: "かえる", meaning: "pulang / kembali" },
          { word: "帰り道", reading: "かえりみち", meaning: "jalan pulang" },
        ],
        sentence: {
          jp: "仕事が終わったら、すぐ家に帰ります。",
          reading: "しごとがおわったら、すぐいえにかえります。",
          meaning: "Setelah pekerjaan selesai, saya langsung pulang ke rumah.",
        },
      },
    ],
    onyomi: [
      {
        kana: "キ",
        romaji: "ki",
        examples: [
          { word: "帰国", reading: "きこく", meaning: "pulang ke negara asal" },
          { word: "帰宅", reading: "きたく", meaning: "pulang ke rumah" },
        ],
        sentence: {
          jp: "留学が終わったので、来月帰国します。",
          reading: "りゅうがくがおわったので、らいげつきこくします。",
          meaning:
            "Karena masa studi di luar negeri sudah selesai, bulan depan saya pulang ke negara asal.",
        },
      },
    ],
  },
  "lesson-kanji-n4-tsuku": {
    kunyomi: [
      {
        kana: "つ.く",
        romaji: "tsu.ku",
        examples: [{ word: "着く", reading: "つく", meaning: "tiba / sampai" }],
        sentence: {
          jp: "あと十分くらいで京都駅に着きます。",
          reading: "あとじゅっぷんくらいできょうとえきにつきます。",
          meaning: "Sekitar sepuluh menit lagi kita tiba di Stasiun Kyoto.",
        },
      },
      {
        kana: "き.る",
        romaji: "ki.ru",
        examples: [
          { word: "着る", reading: "きる", meaning: "memakai (baju)" },
          { word: "着物", reading: "きもの", meaning: "kimono" },
        ],
        sentence: {
          jp: "お祭りの日に友だちと一緒に着物を着ました。",
          reading: "おまつりのひにともだちといっしょにきものをきました。",
          meaning: "Pada hari festival saya memakai kimono bersama teman.",
        },
      },
    ],
    onyomi: [
      {
        kana: "チャク",
        romaji: "chaku",
        examples: [
          { word: "到着", reading: "とうちゃく", meaning: "kedatangan" },
          { word: "上着", reading: "うわぎ", meaning: "jaket / baju luar" },
        ],
        sentence: {
          jp: "飛行機の到着が少し遅れるそうです。",
          reading: "ひこうきのとうちゃくがすこしおくれるそうです。",
          meaning: "Katanya kedatangan pesawatnya akan sedikit terlambat.",
        },
      },
    ],
  },
  "lesson-kanji-n4-hatsu": {
    kunyomi: [],
    onyomi: [
      {
        kana: "ハツ",
        romaji: "hatsu",
        examples: [
          { word: "出発", reading: "しゅっぱつ", meaning: "keberangkatan" },
          { word: "発音", reading: "はつおん", meaning: "pelafalan" },
          { word: "発見", reading: "はっけん", meaning: "penemuan" },
        ],
        sentence: {
          jp: "バスは予定どおり九時に出発しました。",
          reading: "ばすはよていどおりくじにしゅっぱつしました。",
          meaning: "Busnya berangkat pukul sembilan sesuai jadwal.",
        },
      },
    ],
  },
  "lesson-kanji-n4-tooru": {
    kunyomi: [
      {
        kana: "とお.る",
        romaji: "too.ru",
        examples: [
          { word: "通る", reading: "とおる", meaning: "melewati" },
          { word: "通り", reading: "とおり", meaning: "jalan raya" },
        ],
        sentence: {
          jp: "この道はいつも朝になると車がたくさん通ります。",
          reading: "このみちはいつもあさになるとくるまがたくさんとおります。",
          meaning: "Jalan ini selalu ramai dilewati mobil setiap pagi.",
        },
      },
      {
        kana: "かよ.う",
        romaji: "kayo.u",
        examples: [
          {
            word: "通う",
            reading: "かよう",
            meaning: "bolak-balik (sekolah/kantor)",
          },
        ],
        sentence: {
          jp: "毎週土曜日に日本語教室に通っています。",
          reading: "まいしゅうどようびににほんごきょうしつにかよっています。",
          meaning: "Setiap hari Sabtu saya rutin pergi ke kelas bahasa Jepang.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ツウ",
        romaji: "tsuu",
        examples: [
          {
            word: "交通",
            reading: "こうつう",
            meaning: "lalu lintas / transportasi",
          },
          { word: "普通", reading: "ふつう", meaning: "biasa" },
        ],
        sentence: {
          jp: "都内は交通が便利なので、車がなくても生活できます。",
          reading:
            "とないはこうつうがべんりなので、くるまがなくてもせいかつできます。",
          meaning:
            "Transportasi di dalam kota praktis, jadi kita bisa hidup tanpa mobil.",
        },
      },
    ],
  },
  "lesson-kanji-n4-susumu": {
    kunyomi: [
      {
        kana: "すす.む",
        romaji: "susu.mu",
        examples: [
          { word: "進む", reading: "すすむ", meaning: "maju / berkembang" },
          {
            word: "進める",
            reading: "すすめる",
            meaning: "melanjutkan / memajukan",
          },
        ],
        sentence: {
          jp: "雨のおかげで道が空いていて、予定より早く進みました。",
          reading:
            "あめのおかげでみちがすいていて、よていよりはやくすすみました。",
          meaning:
            "Berkat hujan jalanan jadi lengang, sehingga kami maju lebih cepat dari jadwal.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シン",
        romaji: "shin",
        examples: [
          {
            word: "進学",
            reading: "しんがく",
            meaning: "melanjutkan pendidikan",
          },
          { word: "進歩", reading: "しんぽ", meaning: "kemajuan" },
        ],
        sentence: {
          jp: "高校を卒業したら、日本の大学に進学したいです。",
          reading:
            "こうこうをそつぎょうしたら、にほんのだいがくにしんがくしたいです。",
          meaning:
            "Setelah lulus SMA, saya ingin melanjutkan kuliah ke universitas di Jepang.",
        },
      },
    ],
  },
  "lesson-kanji-n4-atsumeru": {
    kunyomi: [
      {
        kana: "あつ.める",
        romaji: "atsu.meru",
        examples: [
          { word: "集める", reading: "あつめる", meaning: "mengumpulkan" },
        ],
        sentence: {
          jp: "趣味でいろいろな国の切手を集めています。",
          reading: "しゅみでいろいろなくにのきってをあつめています。",
          meaning:
            "Sebagai hobi, saya mengumpulkan prangko dari berbagai negara.",
        },
      },
      {
        kana: "あつ.まる",
        romaji: "atsu.maru",
        examples: [
          { word: "集まる", reading: "あつまる", meaning: "berkumpul" },
        ],
        sentence: {
          jp: "土曜日の夜に友だちが家に集まりました。",
          reading: "どようびのよるにともだちがいえにあつまりました。",
          meaning: "Pada Sabtu malam teman-teman berkumpul di rumah saya.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シュウ",
        romaji: "shuu",
        examples: [
          {
            word: "集合",
            reading: "しゅうごう",
            meaning: "berkumpul / titik kumpul",
          },
          {
            word: "募集",
            reading: "ぼしゅう",
            meaning: "rekrutmen / pendaftaran",
          },
        ],
        sentence: {
          jp: "集合場所は駅の東口で、時間は八時半です。",
          reading:
            "しゅうごうばしょはえきのひがしぐちで、じかんははちじはんです。",
          meaning:
            "Titik kumpulnya di pintu timur stasiun pukul setengah sembilan.",
        },
      },
    ],
  },
  "lesson-kanji-n4-sumu": {
    kunyomi: [
      {
        kana: "す.む",
        romaji: "su.mu",
        examples: [
          { word: "住む", reading: "すむ", meaning: "tinggal / menetap" },
        ],
        sentence: {
          jp: "私は去年の春から大阪に住んでいます。",
          reading: "わたしはきょねんのはるからおおさかにすんでいます。",
          meaning: "Saya tinggal di Osaka sejak musim semi tahun lalu.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ジュウ",
        romaji: "juu",
        examples: [
          { word: "住所", reading: "じゅうしょ", meaning: "alamat" },
          { word: "住民", reading: "じゅうみん", meaning: "penduduk / warga" },
        ],
        sentence: {
          jp: "この紙にお名前と住所を書いてください。",
          reading: "このかみにおなまえとじゅうしょをかいてください。",
          meaning: "Tolong tulis nama dan alamat Anda di kertas ini.",
        },
      },
    ],
  },
  "lesson-kanji-n4-saru": {
    kunyomi: [
      {
        kana: "さ.る",
        romaji: "sa.ru",
        examples: [
          { word: "去る", reading: "さる", meaning: "pergi / meninggalkan" },
        ],
        sentence: {
          jp: "夏が去り、少しずつ涼しい季節になってきました。",
          reading: "なつがさり、すこしずつすずしいきせつになってきました。",
          meaning:
            "Musim panas telah berlalu, dan perlahan berganti menjadi musim yang sejuk.",
        },
      },
    ],
    onyomi: [
      {
        kana: "キョ",
        romaji: "kyo",
        examples: [
          { word: "去年", reading: "きょねん", meaning: "tahun lalu" },
        ],
        sentence: {
          jp: "去年の夏休みに家族で北海道へ行きました。",
          reading: "きょねんのなつやすみにかぞくでほっかいどうへいきました。",
          meaning:
            "Pada liburan musim panas tahun lalu saya pergi ke Hokkaido bersama keluarga.",
        },
      },
      {
        kana: "コ",
        romaji: "ko",
        examples: [{ word: "過去", reading: "かこ", meaning: "masa lalu" }],
        sentence: {
          jp: "過去の失敗から大切なことを学びました。",
          reading: "かこのしっぱいからたいせつなことをまなびました。",
          meaning: "Saya belajar hal penting dari kegagalan di masa lalu.",
        },
      },
    ],
  },
  "lesson-kanji-n4-isogu": {
    kunyomi: [
      {
        kana: "いそ.ぐ",
        romaji: "iso.gu",
        examples: [
          {
            word: "急ぐ",
            reading: "いそぐ",
            meaning: "tergesa-gesa / bergegas",
          },
          { word: "急ぎ", reading: "いそぎ", meaning: "mendesak" },
        ],
        sentence: {
          jp: "もう時間がないので、少し急いで行きましょう。",
          reading: "もうじかんがないので、すこしいそいでいきましょう。",
          meaning:
            "Karena waktunya sudah hampir habis, mari kita sedikit bergegas.",
        },
      },
    ],
    onyomi: [
      {
        kana: "キュウ",
        romaji: "kyuu",
        examples: [
          { word: "急行", reading: "きゅうこう", meaning: "kereta ekspres" },
          { word: "急に", reading: "きゅうに", meaning: "tiba-tiba" },
        ],
        sentence: {
          jp: "急に雨が降ってきたので、コンビニで傘を買いました。",
          reading: "きゅうにあめがふってきたので、こんびにでかさをかいました。",
          meaning:
            "Karena tiba-tiba turun hujan, saya membeli payung di minimarket.",
        },
      },
    ],
  },
  "lesson-kanji-n4-do": {
    kunyomi: [
      {
        kana: "たび",
        romaji: "tabi",
        examples: [
          {
            word: "この度",
            reading: "このたび",
            meaning: "pada kesempatan ini",
          },
        ],
        sentence: {
          jp: "この度、新しい町へ引っ越すことになりました。",
          reading: "このたび、あたらしいまちへひっこすことになりました。",
          meaning:
            "Pada kesempatan ini, saya memutuskan pindah ke kota yang baru.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ド",
        romaji: "do",
        examples: [
          { word: "今度", reading: "こんど", meaning: "kali ini / lain kali" },
          { word: "一度", reading: "いちど", meaning: "sekali" },
          { word: "温度", reading: "おんど", meaning: "suhu" },
        ],
        sentence: {
          jp: "今度の週末、よかったら一緒に映画を見に行きませんか。",
          reading:
            "こんどのしゅうまつ、よかったらいっしょにえいがをみにいきませんか。",
          meaning:
            "Akhir pekan nanti, kalau sempat mau pergi menonton film bersama?",
        },
      },
    ],
  },
  "lesson-kanji-n4-hakarukei": {
    kunyomi: [
      {
        kana: "はか.る",
        romaji: "haka.ru",
        examples: [
          { word: "計る", reading: "はかる", meaning: "mengukur / menghitung" },
        ],
        sentence: {
          jp: "少し熱がありそうなので、体温を計りました。",
          reading: "すこしねつがありそうなので、たいおんをはかりました。",
          meaning: "Karena terasa agak demam, saya mengukur suhu tubuh saya.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ケイ",
        romaji: "kei",
        examples: [
          { word: "時計", reading: "とけい", meaning: "jam" },
          { word: "計画", reading: "けいかく", meaning: "rencana" },
          { word: "合計", reading: "ごうけい", meaning: "jumlah total" },
        ],
        sentence: {
          jp: "次の連休の旅行計画を今たてています。",
          reading: "つぎのれんきゅうのりょこうけいかくをいまたてています。",
          meaning:
            "Saya sedang menyusun rencana liburan untuk libur panjang berikutnya.",
        },
      },
    ],
  },
  "lesson-kanji-n4-chikara": {
    kunyomi: [
      {
        kana: "ちから",
        romaji: "chikara",
        examples: [
          { word: "力", reading: "ちから", meaning: "kekuatan / tenaga" },
          { word: "力持ち", reading: "ちからもち", meaning: "orang kuat" },
        ],
        sentence: {
          jp: "ふたが固くて開かなかったので、力を入れて回しました。",
          reading:
            "ふたがかたくてあかなかったので、ちからをいれてまわしました。",
          meaning:
            "Karena tutupnya keras dan tidak bisa dibuka, saya memutarnya dengan tenaga.",
        },
      },
    ],
    onyomi: [
      {
        kana: "リョク",
        romaji: "ryoku",
        examples: [
          {
            word: "体力",
            reading: "たいりょく",
            meaning: "stamina / daya tahan tubuh",
          },
          { word: "努力", reading: "どりょく", meaning: "usaha keras" },
        ],
        sentence: {
          jp: "毎日少しずつ努力すれば、必ず上手になります。",
          reading:
            "まいにちすこしずつどりょくすれば、かならずじょうずになります。",
          meaning:
            "Kalau berusaha sedikit demi sedikit setiap hari, pasti akan menjadi mahir.",
        },
      },
    ],
  },
  "lesson-kanji-n4-moto": {
    kunyomi: [
      {
        kana: "もと",
        romaji: "moto",
        examples: [
          { word: "足元", reading: "あしもと", meaning: "sekitar kaki" },
          {
            word: "元々",
            reading: "もともと",
            meaning: "asalnya / sejak awal",
          },
        ],
        sentence: {
          jp: "階段が暗いので、足元に気をつけて降りてください。",
          reading: "かいだんがくらいので、あしもとにきをつけておりてください。",
          meaning:
            "Tangganya gelap, jadi hati-hati melihat sekitar kaki saat turun.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ゲン",
        romaji: "gen",
        examples: [
          { word: "元気", reading: "げんき", meaning: "sehat / bersemangat" },
          { word: "地元", reading: "じもと", meaning: "daerah asal / lokal" },
        ],
        sentence: {
          jp: "お久しぶりです。最近お元気ですか。",
          reading: "おひさしぶりです。さいきんおげんきですか。",
          meaning: "Sudah lama tidak berjumpa. Apa kabar akhir-akhir ini?",
        },
      },
    ],
  },
};
