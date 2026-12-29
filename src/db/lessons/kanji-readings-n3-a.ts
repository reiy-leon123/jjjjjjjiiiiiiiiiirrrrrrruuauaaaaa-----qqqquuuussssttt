import type { KanjiReadingGuide } from "./kanji-readings-types";

export const KANJI_READING_GUIDES_N3_A: Record<string, KanjiReadingGuide> = {
  "lesson-kanji-n3-kaku": {
    kunyomi: [
      {
        kana: "たし.か",
        romaji: "tashika",
        examples: [
          { word: "確か", reading: "たしか", meaning: "Pasti / Tentu" },
        ],
        sentence: {
          jp: "彼の話は確かな情報に基づいている。",
          reading: "かれのはなしはたしかなじょうほうにもとづいている。",
          meaning: "Ceritanya didasarkan pada informasi yang pasti.",
        },
      },
      {
        kana: "たし.かめる",
        romaji: "tashikameru",
        examples: [
          {
            word: "確かめる",
            reading: "たしかめる",
            meaning: "Memastikan kembali",
          },
        ],
        sentence: {
          jp: "出かける前に鍵を閉めたか確かめる。",
          reading: "でかけるまえにかぎをしめたかたしかめる。",
          meaning: "Memastikan apakah pintu sudah dikunci sebelum pergi.",
        },
      },
    ],
    onyomi: [
      {
        kana: "カク",
        romaji: "kaku",
        examples: [
          { word: "確認", reading: "かくにん", meaning: "Konfirmasi" },
          { word: "正確", reading: "せいかく", meaning: "Akurat / Tepat" },
        ],
        sentence: {
          jp: "メールの内容を確認してから返信した。",
          reading: "めーるのないようをかくにんしてからへんしんした。",
          meaning: "Saya membalas email setelah mengonfirmasi isinya.",
        },
      },
    ],
  },
  "lesson-kanji-n3-kai": {
    kunyomi: [
      {
        kana: "と.く",
        romaji: "toku",
        examples: [
          { word: "解く", reading: "とく", meaning: "Memecahkan / Mengurai" },
        ],
        sentence: {
          jp: "難しい数学の問題を一人で解く。",
          reading: "むずかしいすうがくのもんだいをひとりでとく。",
          meaning: "Memecahkan soal matematika sulit sendirian.",
        },
      },
      {
        kana: "と.ける",
        romaji: "tokeru",
        examples: [
          { word: "解ける", reading: "とける", meaning: "Terurai / Terlepas" },
        ],
        sentence: {
          jp: "走っているうちに靴ひもが解けた。",
          reading: "はしっているうちにくつひもがとけた。",
          meaning: "Tali sepatu terlepas saat sedang berlari.",
        },
      },
    ],
    onyomi: [
      {
        kana: "カイ",
        romaji: "kai",
        examples: [
          {
            word: "解決",
            reading: "かいけつ",
            meaning: "Penyelesaian / Solusi",
          },
          { word: "理解", reading: "りかい", meaning: "Pemahaman" },
        ],
        sentence: {
          jp: "みんなで話し合って問題を解決した。",
          reading: "みんなではなしあってもんだいをかいけつした。",
          meaning: "Kami berdiskusi bersama dan menyelesaikan masalah.",
        },
      },
    ],
  },
  "lesson-kanji-n3-nin": {
    kunyomi: [
      {
        kana: "みと.める",
        romaji: "mitomeru",
        examples: [
          {
            word: "認める",
            reading: "みとめる",
            meaning: "Mengakui / Menyetujui",
          },
        ],
        sentence: {
          jp: "彼は自分の失敗を素直に認めた。",
          reading: "かれはじぶんのしっぱいをすなおにみとめた。",
          meaning: "Dia dengan jujur mengakui kesalahannya.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ニン",
        romaji: "nin",
        examples: [
          { word: "確認", reading: "かくにん", meaning: "Konfirmasi" },
          {
            word: "認識",
            reading: "にんしき",
            meaning: "Pemahaman / Persepsi",
          },
        ],
        sentence: {
          jp: "予約の日時を電話で確認してください。",
          reading: "よやくのにちじをでんわでかくにんしてください。",
          meaning:
            "Silakan konfirmasi tanggal dan waktu reservasi lewat telepon.",
        },
      },
    ],
  },
  "lesson-kanji-n3-ki-record": {
    kunyomi: [
      {
        kana: "しる.す",
        romaji: "shirusu",
        examples: [
          { word: "記す", reading: "しるす", meaning: "Mencatat / Menuliskan" },
        ],
        sentence: {
          jp: "大切なメモを小さな手帳に記した。",
          reading: "たいせつなめもをちいさなてちょうにしるした。",
          meaning: "Saya mencatat memo penting di buku catatan kecil.",
        },
      },
    ],
    onyomi: [
      {
        kana: "キ",
        romaji: "ki",
        examples: [
          { word: "日記", reading: "にっき", meaning: "Buku harian" },
          { word: "記録", reading: "きろく", meaning: "Catatan / Rekor" },
        ],
        sentence: {
          jp: "毎晩寝る前に日本語で日記を書く。",
          reading: "まいばんねるまえににほんごでにっきをかく。",
          meaning:
            "Setiap malam sebelum tidur saya menulis buku harian dalam bahasa Jepang.",
        },
      },
    ],
  },
  "lesson-kanji-n3-ron": {
    kunyomi: [],
    onyomi: [
      {
        kana: "ロン",
        romaji: "ron",
        examples: [
          { word: "議論", reading: "ぎろん", meaning: "Diskusi / Debat" },
          { word: "結論", reading: "けつろん", meaning: "Kesimpulan" },
        ],
        sentence: {
          jp: "会議で新しい企画について議論した。",
          reading: "かいぎであたらしいきかくについてぎろんした。",
          meaning: "Kami berdiskusi tentang rencana proyek baru dalam rapat.",
        },
      },
    ],
  },
  "lesson-kanji-n3-dan": {
    kunyomi: [],
    onyomi: [
      {
        kana: "ダン",
        romaji: "dan",
        examples: [
          {
            word: "相談",
            reading: "そうだん",
            meaning: "Konsultasi / Berdiskusi",
          },
          { word: "冗談", reading: "じょうだん", meaning: "Lelucon / Candaan" },
        ],
        sentence: {
          jp: "困ったことがあればいつでも相談してね。",
          reading: "こまったことがあればいつでもそうだんしてね。",
          meaning: "Kalau ada kesulitan, silakan berkonsultasi kapan saja.",
        },
      },
    ],
  },
  "lesson-kanji-n3-shiki": {
    kunyomi: [],
    onyomi: [
      {
        kana: "シキ",
        romaji: "shiki",
        examples: [
          { word: "知識", reading: "ちしき", meaning: "Pengetahuan" },
          { word: "意識", reading: "いしき", meaning: "Kesadaran" },
        ],
        sentence: {
          jp: "本をたくさん読んで知識を増やしたい。",
          reading: "ほんをたくさんよんでちしきをふやしたい。",
          meaning: "Saya ingin membaca banyak buku untuk menambah pengetahuan.",
        },
      },
    ],
  },
  "lesson-kanji-n3-ji-dict": {
    kunyomi: [
      {
        kana: "や.める",
        romaji: "yameru",
        examples: [
          { word: "辞める", reading: "やめる", meaning: "Mengundurkan diri" },
        ],
        sentence: {
          jp: "来月で今の会社を辞めることにした。",
          reading: "らいげつでいまのかいしゃをやめることにした。",
          meaning:
            "Saya memutuskan mengundurkan diri dari perusahaan sekarang bulan depan.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ジ",
        romaji: "ji",
        examples: [
          { word: "辞書", reading: "じしょ", meaning: "Kamus" },
          { word: "辞典", reading: "じてん", meaning: "Ensiklopedia / Kamus" },
        ],
        sentence: {
          jp: "分からない単語は辞書で調べてみよう。",
          reading: "わからないたんごはじしょでしらべてみよう。",
          meaning: "Mari kita cari kata yang tidak dimengerti di kamus.",
        },
      },
    ],
  },
  "lesson-kanji-n3-ka-science": {
    kunyomi: [],
    onyomi: [
      {
        kana: "カ",
        romaji: "ka",
        examples: [
          {
            word: "科学",
            reading: "かがく",
            meaning: "Ilmu pengetahuan / Sains",
          },
          {
            word: "教科書",
            reading: "きょうかしょ",
            meaning: "Buku pelajaran",
          },
        ],
        sentence: {
          jp: "机の上に日本語の教科書を忘れてきた。",
          reading: "つくえのうえににほんごのきょうかしょをわすれてきた。",
          meaning:
            "Saya meninggalkan buku pelajaran bahasa Jepang di atas meja.",
        },
      },
    ],
  },
  "lesson-kanji-n3-jutsu": {
    kunyomi: [],
    onyomi: [
      {
        kana: "ジュツ",
        romaji: "jutsu",
        examples: [
          { word: "技術", reading: "ぎじゅつ", meaning: "Teknologi / Teknik" },
          { word: "美術", reading: "びじゅつ", meaning: "Seni rupa" },
        ],
        sentence: {
          jp: "日本の技術は世界中で高く評価されている。",
          reading: "にほんのぎじゅつはせかいじゅうでたかくひょうかされている。",
          meaning: "Teknologi Jepang dinilai tinggi di seluruh dunia.",
        },
      },
    ],
  },
  "lesson-kanji-n3-hou-law": {
    kunyomi: [],
    onyomi: [
      {
        kana: "ホウ",
        romaji: "hou",
        examples: [
          { word: "方法", reading: "ほうほう", meaning: "Cara / Metode" },
          {
            word: "法律",
            reading: "ほうりつ",
            meaning: "Hukum / Undang-undang",
          },
        ],
        sentence: {
          jp: "効率よく漢字を覚える方法を探している。",
          reading: "こうりつよくかんじをおぼえるほうほうをさがしている。",
          meaning: "Saya sedang mencari cara efisien untuk menghafal kanji.",
        },
      },
    ],
  },
  "lesson-kanji-n3-ki-rule": {
    kunyomi: [],
    onyomi: [
      {
        kana: "キ",
        romaji: "ki",
        examples: [
          { word: "規則", reading: "きそく", meaning: "Peraturan" },
          {
            word: "新規",
            reading: "しんき",
            meaning: "Baru / Registrasi baru",
          },
        ],
        sentence: {
          jp: "寮の規則はみんなできちんと守ろう。",
          reading: "りょうのきそくはみんなできちんとまもろう。",
          meaning: "Mari kita semua mematuhi peraturan asrama dengan baik.",
        },
      },
    ],
  },
  "lesson-kanji-n3-soku-rule": {
    kunyomi: [
      {
        kana: "のっと.る",
        romaji: "nottoru",
        examples: [
          {
            word: "則る",
            reading: "のっとる",
            meaning: "Sesuai dengan / Mengikuti aturan",
          },
        ],
        sentence: {
          jp: "伝統的な手順に則って儀式を行う。",
          reading: "でんとうてきなてじゅんにのっとってぎしきをおこなう。",
          meaning: "Melaksanakan upacara sesuai dengan prosedur tradisional.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ソク",
        romaji: "soku",
        examples: [
          { word: "規則", reading: "きそく", meaning: "Peraturan" },
          { word: "原則", reading: "げんそく", meaning: "Prinsip dasar" },
        ],
        sentence: {
          jp: "原則として申込後のキャンセルはできません。",
          reading: "げんそくとしてもうしこみごのきゃんせるはできません。",
          meaning:
            "Pada prinsipnya, pembatalan setelah pendaftaran tidak diperbolehkan.",
        },
      },
    ],
  },
  "lesson-kanji-n3-rei-example": {
    kunyomi: [
      {
        kana: "たと.える",
        romaji: "tatoeru",
        examples: [
          {
            word: "例える",
            reading: "たとえる",
            meaning: "Mengibaratkan / Mencontohkan",
          },
          {
            word: "例えば",
            reading: "たとえば",
            meaning: "Misalnya / Contohnya",
          },
        ],
        sentence: {
          jp: "例えば、朝に少し運動すると気分がいい。",
          reading: "たとえば、あさにすこしうんどうするときぶんがいい。",
          meaning:
            "Misalnya, berolahraga sedikit di pagi hari membuat suasana hati baik.",
        },
      },
    ],
    onyomi: [
      {
        kana: "レイ",
        romaji: "rei",
        examples: [
          { word: "実例", reading: "じつれい", meaning: "Contoh nyata" },
          { word: "例文", reading: "れいぶん", meaning: "Kalimat contoh" },
        ],
        sentence: {
          jp: "文法を覚えるときは例文も一緒に読む。",
          reading: "ぶんぽうをおぼえるときはれいぶんもいっしょによむ。",
          meaning: "Saat menghafal tata bahasa, baca juga kalimat contohnya.",
        },
      },
    ],
  },
  "lesson-kanji-n3-shou-proof": {
    kunyomi: [
      {
        kana: "あかし",
        romaji: "akashi",
        examples: [{ word: "証", reading: "あかし", meaning: "Bukti / Tanda" }],
        sentence: {
          jp: "この写真は二人の友情の証だ。",
          reading: "このしゃしんはふたりのゆうじょうのあかしだ。",
          meaning: "Foto ini adalah bukti persahabatan kami berdua.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ショウ",
        romaji: "shou",
        examples: [
          {
            word: "証明",
            reading: "しょうめい",
            meaning: "Bukti / Pembuktian",
          },
          { word: "証拠", reading: "しょうこ", meaning: "Barang bukti" },
        ],
        sentence: {
          jp: "身分を証明する書類を提出してください。",
          reading: "みぶんをしょうめいするしょるいをていしゅつしてください。",
          meaning: "Silakan serahkan dokumen yang membuktikan identitas Anda.",
        },
      },
    ],
  },
  "lesson-kanji-n3-sa-inspect": {
    kunyomi: [],
    onyomi: [
      {
        kana: "サ",
        romaji: "sa",
        examples: [
          {
            word: "調査",
            reading: "ちょうさ",
            meaning: "Investigasi / Survei",
          },
          { word: "検査", reading: "けんさ", meaning: "Pemeriksaan / Tes" },
        ],
        sentence: {
          jp: "駅前の利用状況について調査を行った。",
          reading: "えきまえのりようじょうきょうについてちょうさをおこなった。",
          meaning:
            "Kami melakukan survei mengenai kondisi penggunaan area depan stasiun.",
        },
      },
    ],
  },
  "lesson-kanji-n3-hou-report": {
    kunyomi: [
      {
        kana: "むく.いる",
        romaji: "mukuiru",
        examples: [
          { word: "報いる", reading: "むくいる", meaning: "Membalas budi" },
        ],
        sentence: {
          jp: "応援してくれた人の期待に報いたい。",
          reading: "おうえんしてくれたひとのきたいにむくいたい。",
          meaning:
            "Saya ingin membalas harapan orang-orang yang telah mendukung saya.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ホウ",
        romaji: "hou",
        examples: [
          { word: "情報", reading: "じょうほう", meaning: "Informasi" },
          { word: "報告", reading: "ほうこく", meaning: "Laporan" },
        ],
        sentence: {
          jp: "最新の情報をウェブサイトで確認する。",
          reading: "さいしんのじょうほうをうぇぶさいとでかくにんする。",
          meaning: "Saya mengecek informasi terbaru di situs web.",
        },
      },
    ],
  },
  "lesson-kanji-n3-koku-tell": {
    kunyomi: [
      {
        kana: "つ.げる",
        romaji: "tsugeru",
        examples: [
          {
            word: "告げる",
            reading: "つげる",
            meaning: "Memberitahukan / Menyatakan",
          },
        ],
        sentence: {
          jp: "別れを告げて新しい町へ旅立った。",
          reading: "わかれをつげてあたらしいまちへたびだった。",
          meaning: "Saya mengucapkan perpisahan dan berangkat ke kota baru.",
        },
      },
    ],
    onyomi: [
      {
        kana: "コク",
        romaji: "koku",
        examples: [
          { word: "報告", reading: "ほうこく", meaning: "Laporan" },
          { word: "広告", reading: "こうこく", meaning: "Iklan" },
        ],
        sentence: {
          jp: "仕事が終わったら上司に結果を報告する。",
          reading: "しごとがおわったらじょうしにけっかをほうこくする。",
          meaning:
            "Setelah pekerjaan selesai, saya melaporkan hasilnya kepada atasan.",
        },
      },
    ],
  },
  "lesson-kanji-n3-den-convey": {
    kunyomi: [
      {
        kana: "つた.える",
        romaji: "tsutaeru",
        examples: [
          {
            word: "伝える",
            reading: "つたえる",
            meaning: "Menyampaikan pesan",
          },
        ],
        sentence: {
          jp: "田中さんに明日電話すると伝えてください。",
          reading: "たなかさんにあしたでんわするとつたえてください。",
          meaning:
            "Tolong sampaikan kepada Tanaka bahwa saya akan menelepon besok.",
        },
      },
      {
        kana: "つた.わる",
        romaji: "tsutawaru",
        examples: [
          { word: "伝わる", reading: "つたわる", meaning: "Tersampaikan" },
        ],
        sentence: {
          jp: "あなたの優しい気持ちがしっかり伝わった。",
          reading: "あなたのやさしいきもちがしっかりつたわった。",
          meaning: "Perasaan baikmu tersampaikan dengan jelas.",
        },
      },
    ],
    onyomi: [
      {
        kana: "デン",
        romaji: "den",
        examples: [
          { word: "伝統", reading: "でんとう", meaning: "Tradisi" },
          { word: "伝説", reading: "でんせつ", meaning: "Legenda" },
        ],
        sentence: {
          jp: "京都では日本の伝統文化を身近に感じる。",
          reading: "きょうとではにほんのでんとうぶんかをみぢかにかんじる。",
          meaning: "Di Kyoto, budaya tradisional Jepang terasa dekat.",
        },
      },
    ],
  },
  "lesson-kanji-n3-hyou-surface": {
    kunyomi: [
      {
        kana: "おもて",
        romaji: "omote",
        examples: [
          {
            word: "表",
            reading: "おもて",
            meaning: "Bagian depan / Permukaan",
          },
        ],
        sentence: {
          jp: "この紙の表に名前と住所を書いてください。",
          reading: "このかみのおもてになまえとじゅうしょをかいてください。",
          meaning: "Silakan tulis nama dan alamat di bagian depan kertas ini.",
        },
      },
      {
        kana: "あらわ.す",
        romaji: "arawasu",
        examples: [
          {
            word: "表す",
            reading: "あらわす",
            meaning: "Menyatakan / Mengungkapkan",
          },
        ],
        sentence: {
          jp: "感謝の気持ちを言葉で表すのは難しい。",
          reading: "かんしゃのきもちをことばであらわすのはむずかしい。",
          meaning: "Sulit mengungkapkan rasa terima kasih dengan kata-kata.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ヒョウ",
        romaji: "hyou",
        examples: [
          {
            word: "発表",
            reading: "はっぴょう",
            meaning: "Pengumuman / Presentasi",
          },
          {
            word: "表現",
            reading: "ひょうげん",
            meaning: "Ungkapan / Ekspresi",
          },
        ],
        sentence: {
          jp: "来週の授業で研究の成果を発表する。",
          reading:
            "らいしゅうのじゅぎょうでけんきゅうのせいかをはっぴょうする。",
          meaning:
            "Saya akan mempresentasikan hasil penelitian di kelas minggu depan.",
        },
      },
    ],
  },
  "lesson-kanji-n3-gen-appear": {
    kunyomi: [
      {
        kana: "あらわ.れる",
        romaji: "arawareru",
        examples: [
          { word: "現れる", reading: "あらわれる", meaning: "Muncul / Tampak" },
        ],
        sentence: {
          jp: "雲の間からきれいな虹が現れた。",
          reading: "くものあいだからきれいなにじがあらわれた。",
          meaning: "Pelangi yang indah muncul di antara awan.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ゲン",
        romaji: "gen",
        examples: [
          {
            word: "現在",
            reading: "げんざい",
            meaning: "Saat ini / Masa kini",
          },
          { word: "表現", reading: "ひょうげん", meaning: "Ekspresi" },
        ],
        sentence: {
          jp: "現在の時刻は午後三時二十分です。",
          reading: "げんざいのじこくはごごさんじにじゅっぷんです。",
          meaning: "Waktu saat ini adalah pukul 15.20.",
        },
      },
    ],
  },
  "lesson-kanji-n3-shi-show": {
    kunyomi: [
      {
        kana: "しめ.す",
        romaji: "shimesu",
        examples: [{ word: "示す", reading: "しめす", meaning: "Menunjukkan" }],
        sentence: {
          jp: "グラフは売上の変化をはっきり示している。",
          reading: "ぐらふはうりあげのへんかをはっきりしめしている。",
          meaning: "Grafik menunjukkan perubahan penjualan dengan jelas.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シ",
        romaji: "shi",
        examples: [
          { word: "指示", reading: "しじ", meaning: "Instruksi / Petunjuk" },
          { word: "表示", reading: "ひょうじ", meaning: "Tampilan / Penunjuk" },
        ],
        sentence: {
          jp: "先生の指示に従って実験を進めてください。",
          reading: "せんせいのしじにしたがってじっけんをすすめてください。",
          meaning: "Silakan lanjutkan eksperimen sesuai instruksi guru.",
        },
      },
    ],
  },
  "lesson-kanji-n3-en-perform": {
    kunyomi: [],
    onyomi: [
      {
        kana: "エン",
        romaji: "en",
        examples: [
          {
            word: "講演",
            reading: "こうえん",
            meaning: "Ceramah / Pidato umum",
          },
          { word: "演奏", reading: "えんそう", meaning: "Pertunjukan musik" },
        ],
        sentence: {
          jp: "週末に有名なピアニストの演奏を聴いた。",
          reading: "しゅうまつにゆうめいなぴあにすとのえんそうをきいた。",
          meaning:
            "Di akhir pekan saya mendengarkan pertunjukan pianis terkenal.",
        },
      },
    ],
  },
  "lesson-kanji-n3-kou-lecture": {
    kunyomi: [],
    onyomi: [
      {
        kana: "コウ",
        romaji: "kou",
        examples: [
          { word: "講義", reading: "こうぎ", meaning: "Kuliah" },
          { word: "講座", reading: "こうざ", meaning: "Kursus / Lokakarya" },
        ],
        sentence: {
          jp: "大学の経済学の講義がとても面白かった。",
          reading: "だいがくのけいざいがくのこうぎがとてもおもしろかった。",
          meaning: "Kuliah ekonomi di universitas sangat menarik.",
        },
      },
    ],
  },
  "lesson-kanji-n3-hyou-eval": {
    kunyomi: [],
    onyomi: [
      {
        kana: "ヒョウ",
        romaji: "hyou",
        examples: [
          {
            word: "評価",
            reading: "ひょうか",
            meaning: "Evaluasi / Penilaian",
          },
          { word: "評判", reading: "ひょうばん", meaning: "Reputasi / Ulasan" },
        ],
        sentence: {
          jp: "駅前にできた新しいパン屋は評判がいい。",
          reading: "えきまえにできたあたらしいぱんやはひょうばんがいい。",
          meaning: "Toko roti baru di depan stasiun punya ulasan yang bagus.",
        },
      },
    ],
  },
  "lesson-kanji-n3-han-judge": {
    kunyomi: [],
    onyomi: [
      {
        kana: "ハン",
        romaji: "han",
        examples: [
          {
            word: "判断",
            reading: "はんだん",
            meaning: "Pertimbangan / Keputusan",
          },
          { word: "判定", reading: "はんてい", meaning: "Penetapan hasil" },
        ],
        sentence: {
          jp: "状況を落ち着いて見てから判断しよう。",
          reading: "じょうきょうをおちついてみてからはんだんしよう。",
          meaning: "Mari kita putuskan setelah melihat situasi dengan tenang.",
        },
      },
    ],
  },
  "lesson-kanji-n3-dan-cut": {
    kunyomi: [
      {
        kana: "ことわ.る",
        romaji: "kotowaru",
        examples: [{ word: "断る", reading: "ことわる", meaning: "Menolak" }],
        sentence: {
          jp: "急な用事ができたので誘いを断った。",
          reading: "きゅうなようじができたのでさそいをことわった。",
          meaning: "Saya menolak ajakan karena ada urusan mendadak.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ダン",
        romaji: "dan",
        examples: [
          { word: "判断", reading: "はんだん", meaning: "Keputusan" },
          { word: "無断", reading: "むだん", meaning: "Tanpa izin" },
        ],
        sentence: {
          jp: "無断で人の写真を使うのはやめましょう。",
          reading: "むだんでひとのしゃしんをつかうのはやめましょう。",
          meaning: "Jangan menggunakan foto orang lain tanpa izin.",
        },
      },
    ],
  },
  "lesson-kanji-n3-sen-choose": {
    kunyomi: [
      {
        kana: "えら.ぶ",
        romaji: "erabu",
        examples: [{ word: "選ぶ", reading: "えらぶ", meaning: "Memilih" }],
        sentence: {
          jp: "友達の誕生日に合うプレゼントを選ぶ。",
          reading: "ともだちのたんじょうびにあうぷれぜんとをえらぶ。",
          meaning: "Saya memilih hadiah yang cocok untuk ulang tahun teman.",
        },
      },
    ],
    onyomi: [
      {
        kana: "セン",
        romaji: "sen",
        examples: [
          { word: "選択", reading: "せんたく", meaning: "Pilihan / Seleksi" },
          { word: "選手", reading: "せんしゅ", meaning: "Atlet / Pemain" },
        ],
        sentence: {
          jp: "メニューから好きな飲み物を選択できる。",
          reading: "めにゅーからすきなのみものをせんたくできる。",
          meaning: "Anda dapat memilih minuman favorit dari menu.",
        },
      },
    ],
  },
  "lesson-kanji-n3-taku-select": {
    kunyomi: [],
    onyomi: [
      {
        kana: "タク",
        romaji: "taku",
        examples: [
          { word: "選択", reading: "せんたく", meaning: "Pilihan / Seleksi" },
          { word: "択一", reading: "たくいつ", meaning: "Memilih satu opsi" },
        ],
        sentence: {
          jp: "テストは四つの選択肢から答えを選ぶ形式だ。",
          reading: "てすとはよっつのせんたくしからこたえをえらぶけいしきだ。",
          meaning: "Tesnya berformat memilih jawaban dari empat pilihan.",
        },
      },
    ],
  },
  "lesson-kanji-n3-gi-discuss": {
    kunyomi: [],
    onyomi: [
      {
        kana: "ギ",
        romaji: "gi",
        examples: [
          { word: "会議", reading: "かいぎ", meaning: "Rapat" },
          { word: "議題", reading: "ぎだい", meaning: "Topik rapat" },
        ],
        sentence: {
          jp: "明日の午前十時から大切な会議がある。",
          reading: "あしたのごぜんじゅうじからたいせつなかいぎがある。",
          meaning: "Besok pukul sepuluh pagi ada rapat penting.",
        },
      },
    ],
  },
  "lesson-kanji-n3-an-plan": {
    kunyomi: [],
    onyomi: [
      {
        kana: "アン",
        romaji: "an",
        examples: [
          {
            word: "案内",
            reading: "あんない",
            meaning: "Panduan / Petunjuk jalan",
          },
          { word: "提案", reading: "ていあん", meaning: "Usulan / Proposal" },
        ],
        sentence: {
          jp: "駅まで来る友達を街へ案内する予定だ。",
          reading: "えきまでくるともだちをまちへあんないするよていだ。",
          meaning:
            "Saya berencana memandu teman yang datang ke stasiun berkeliling kota.",
        },
      },
    ],
  },
  "lesson-kanji-n3-ki-plan": {
    kunyomi: [
      {
        kana: "くわだ.てる",
        romaji: "kuwadateru",
        examples: [
          {
            word: "企てる",
            reading: "くわだてる",
            meaning: "Merencanakan / Merancang",
          },
        ],
        sentence: {
          jp: "夏休みに長い自転車旅行を企てている。",
          reading: "なつやすみにながいじてんしゃりょこうをくわだてている。",
          meaning:
            "Saya merencanakan perjalanan sepeda panjang saat liburan musim panas.",
        },
      },
    ],
    onyomi: [
      {
        kana: "キ",
        romaji: "ki",
        examples: [
          {
            word: "企業",
            reading: "きぎょう",
            meaning: "Perusahaan / Korporasi",
          },
          { word: "企画", reading: "きかく", meaning: "Perencanaan proyek" },
        ],
        sentence: {
          jp: "このイベントは学生が企画して準備した。",
          reading: "このいべんとはがくせいがきかくしてじゅんびした。",
          meaning:
            "Acara ini direncanakan dan dipersiapkan oleh para mahasiswa.",
        },
      },
    ],
  },
  "lesson-kanji-n3-sen-special": {
    kunyomi: [
      {
        kana: "もっぱ.ら",
        romaji: "moppara",
        examples: [
          { word: "専ら", reading: "もっぱら", meaning: "Terutama / Melulu" },
        ],
        sentence: {
          jp: "最近は専ら家で料理を作るようにしている。",
          reading: "さいきんはもっぱらいえでりょうりをつくるようにしている。",
          meaning: "Belakangan ini saya lebih banyak memasak sendiri di rumah.",
        },
      },
    ],
    onyomi: [
      {
        kana: "セン",
        romaji: "sen",
        examples: [
          {
            word: "専門",
            reading: "せんもん",
            meaning: "Bidang keahlian / Jurusan",
          },
          { word: "専用", reading: "せんよう", meaning: "Khusus pemakaian" },
        ],
        sentence: {
          jp: "兄は大学で建築を専門に勉強している。",
          reading: "あにはだいがくでけんちくをせんもんにべんきょうしている。",
          meaning: "Kakak laki-laki saya kuliah mengambil jurusan arsitektur.",
        },
      },
    ],
  },
  "lesson-kanji-n3-shuu-master": {
    kunyomi: [
      {
        kana: "おさ.める",
        romaji: "osameru",
        examples: [
          {
            word: "修める",
            reading: "おさめる",
            meaning: "Menyelesaikan / Mendalami",
          },
        ],
        sentence: {
          jp: "四年間で必要な単位をすべて修めた。",
          reading: "よねんかんでひつようなたんいをすべておさめた。",
          meaning:
            "Saya menyelesaikan semua mata kuliah yang diperlukan dalam empat tahun.",
        },
      },
    ],
    onyomi: [
      {
        kana: "シュウ",
        romaji: "shuu",
        examples: [
          { word: "修理", reading: "しゅうり", meaning: "Perbaikan / Servis" },
          { word: "研修", reading: "けんしゅう", meaning: "Pelatihan kerja" },
        ],
        sentence: {
          jp: "壊れた自転車を近所の店で修理してもらった。",
          reading: "こわれたじてんしゃをきんじょのみせでしゅうりしてもらった。",
          meaning: "Saya memperbaiki sepeda yang rusak di bengkel dekat rumah.",
        },
      },
    ],
  },
  "lesson-kanji-n3-sotsu-grad": {
    kunyomi: [],
    onyomi: [
      {
        kana: "ソツ",
        romaji: "sotsu",
        examples: [
          { word: "卒業", reading: "そつぎょう", meaning: "Kelulusan" },
          { word: "大卒", reading: "だいそつ", meaning: "Lulusan universitas" },
        ],
        sentence: {
          jp: "来年の春に大学を卒業する予定だ。",
          reading: "らいねんのはるにだいがくをそつぎょうするよていだ。",
          meaning:
            "Saya berencana lulus dari universitas musim semi tahun depan.",
        },
      },
    ],
  },
  "lesson-kanji-n3-iku-raise": {
    kunyomi: [
      {
        kana: "そだ.てる",
        romaji: "sodateru",
        examples: [
          {
            word: "育てる",
            reading: "そだてる",
            meaning: "Membesarkan / Mendidik",
          },
        ],
        sentence: {
          jp: "ベランダで小さなトマトを育てている。",
          reading: "べらんだでちいさなとまとをそだてている。",
          meaning: "Saya menanam dan merawat tomat kecil di balkon.",
        },
      },
      {
        kana: "そだ.つ",
        romaji: "sodatsu",
        examples: [
          { word: "育つ", reading: "そだつ", meaning: "Tumbuh besar" },
        ],
        sentence: {
          jp: "私は自然豊かな田舎の町で育った。",
          reading: "わたしはしぜんゆたかないなかのまちでそだった。",
          meaning:
            "Saya tumbuh besar di kota kecil pedesaan yang kaya akan alam.",
        },
      },
    ],
    onyomi: [
      {
        kana: "イク",
        romaji: "iku",
        examples: [
          { word: "教育", reading: "きょういく", meaning: "Pendidikan" },
          { word: "育児", reading: "いくじ", meaning: "Pengasuhan anak" },
        ],
        sentence: {
          jp: "子どもの教育について家族で話し合った。",
          reading: "こどものきょういくについてかぞくではなしあった。",
          meaning: "Kami berdiskusi dengan keluarga tentang pendidikan anak.",
        },
      },
    ],
  },
  "lesson-kanji-n3-dou-guide": {
    kunyomi: [
      {
        kana: "みちび.く",
        romaji: "michibiku",
        examples: [
          {
            word: "導く",
            reading: "みちびく",
            meaning: "Membimbing / Mengarahkan",
          },
        ],
        sentence: {
          jp: "先生はいつも正しい方向へ導いてくれる。",
          reading: "せんせいはいつもただしいほうこうへみちびいてくれる。",
          meaning: "Guru selalu membimbing saya ke arah yang benar.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ドウ",
        romaji: "dou",
        examples: [
          { word: "指導", reading: "しどう", meaning: "Bimbingan / Arahan" },
          {
            word: "導入",
            reading: "どうにゅう",
            meaning: "Penerapan / Pengenalan",
          },
        ],
        sentence: {
          jp: "新しいシステムを来月から会社に導入する。",
          reading: "あたらしいしすてむをらいげつからかいしゃにどうにゅうする。",
          meaning:
            "Sistem baru akan diterapkan di perusahaan mulai bulan depan.",
        },
      },
    ],
  },
  "lesson-kanji-n3-kun-instruct": {
    kunyomi: [],
    onyomi: [
      {
        kana: "クン",
        romaji: "kun",
        examples: [
          { word: "訓練", reading: "くんれん", meaning: "Pelatihan / Latihan" },
          { word: "教訓", reading: "きょうくん", meaning: "Pelajaran hidup" },
        ],
        sentence: {
          jp: "学校では年に一度、避難訓練が行われる。",
          reading: "がっこうではねんにいちど、ひなんくんれんがおこなわれる。",
          meaning: "Di sekolah diadakan latihan evakuasi setahun sekali.",
        },
      },
    ],
  },
  "lesson-kanji-n3-ren-practice": {
    kunyomi: [
      {
        kana: "ね.る",
        romaji: "neru",
        examples: [
          {
            word: "練る",
            reading: "ねる",
            meaning: "Menyempurnakan rencana / Menguleni",
          },
        ],
        sentence: {
          jp: "発表の前にもう一度構成を練り直した。",
          reading: "はっぴょうのまえにもういちどこうせいをねりなおした。",
          meaning:
            "Saya menyempurnakan kembali susunan presentasi sebelum tampil.",
        },
      },
    ],
    onyomi: [
      {
        kana: "レン",
        romaji: "ren",
        examples: [
          { word: "練習", reading: "れんしゅう", meaning: "Latihan" },
          { word: "訓練", reading: "くんれん", meaning: "Pelatihan intensif" },
        ],
        sentence: {
          jp: "毎日少しずつ日本語の発音を練習している。",
          reading: "まいにちすこしずつにほんごのはつおんをれんしゅうしている。",
          meaning:
            "Saya berlatih pelafalan bahasa Jepang sedikit demi sedikit setiap hari.",
        },
      },
    ],
  },
  "lesson-kanji-n3-fuku-review": {
    kunyomi: [],
    onyomi: [
      {
        kana: "フク",
        romaji: "fuku",
        examples: [
          {
            word: "復習",
            reading: "ふくしゅう",
            meaning: "Mengulang pelajaran",
          },
          { word: "回復", reading: "かいふく", meaning: "Pemulihan" },
        ],
        sentence: {
          jp: "今日習った文法を夜にしっかり復習する。",
          reading: "きょうならったぶんぽうをよるにしっかりふくしゅうする。",
          meaning:
            "Malam ini saya akan mengulang dengan baik tata bahasa yang dipelajari hari ini.",
        },
      },
    ],
  },
  "lesson-kanji-n3-go-mistake": {
    kunyomi: [
      {
        kana: "あやま.る",
        romaji: "ayamaru",
        examples: [
          {
            word: "誤る",
            reading: "あやまる",
            meaning: "Melakukan kesalahan / Keliru",
          },
        ],
        sentence: {
          jp: "急いでいたので道の選択を誤った。",
          reading: "いそいでいたのでみちのせんたくをあやまった。",
          meaning: "Karena terburu-buru, saya salah memilih jalan.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ゴ",
        romaji: "go",
        examples: [
          { word: "誤解", reading: "ごかい", meaning: "Salah paham" },
          { word: "誤字", reading: "ごじ", meaning: "Salah ketik huruf" },
        ],
        sentence: {
          jp: "誤解がないようにはっきり説明しよう。",
          reading: "ごかいがないようにはっきりせつめいしよう。",
          meaning:
            "Mari kita jelaskan dengan jelas agar tidak terjadi salah paham.",
        },
      },
    ],
  },
  "lesson-kanji-n3-gi-doubt": {
    kunyomi: [
      {
        kana: "うたが.う",
        romaji: "utagau",
        examples: [
          {
            word: "疑う",
            reading: "うたがう",
            meaning: "Meragukan / Mencurigai",
          },
        ],
        sentence: {
          jp: "理由もなく友達を疑うのはよくない。",
          reading: "りゆうもなくともだちをうたがうのはよくない。",
          meaning: "Tidak baik mencurigai teman tanpa alasan.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ギ",
        romaji: "gi",
        examples: [
          { word: "疑問", reading: "ぎもん", meaning: "Pertanyaan / Keraguan" },
          { word: "容疑", reading: "ようぎ", meaning: "Dugaan / Tuduhan" },
        ],
        sentence: {
          jp: "授業で出た疑問はすぐ先生に質問する。",
          reading: "じゅぎょうででたぎもんはすぐせんせいにしつもんする。",
          meaning:
            "Pertanyaan yang muncul di kelas langsung saya tanyakan kepada guru.",
        },
      },
    ],
  },
  "lesson-kanji-n3-shin-trust": {
    kunyomi: [],
    onyomi: [
      {
        kana: "シン",
        romaji: "shin",
        examples: [
          { word: "自信", reading: "じしん", meaning: "Percaya diri" },
          { word: "信頼", reading: "しんらい", meaning: "Kepercayaan" },
        ],
        sentence: {
          jp: "たくさん練習したから試験に自信がある。",
          reading: "たくさんれんしゅうしたからしけんにじしんがある。",
          meaning:
            "Karena sudah banyak berlatih, saya percaya diri menghadapi ujian.",
        },
      },
    ],
  },
  "lesson-kanji-n3-nen-thought": {
    kunyomi: [],
    onyomi: [
      {
        kana: "ネン",
        romaji: "nen",
        examples: [
          {
            word: "残念",
            reading: "ざんねん",
            meaning: "Sayang sekali / Menyesal",
          },
          { word: "記念", reading: "きねん", meaning: "Peringatan / Kenangan" },
        ],
        sentence: {
          jp: "旅行の記念にみんなで写真を撮った。",
          reading: "りょこうのきねんにみんなでしゃしんをとった。",
          meaning: "Kami berfoto bersama sebagai kenang-kenangan perjalanan.",
        },
      },
    ],
  },
  "lesson-kanji-n3-sou-idea": {
    kunyomi: [],
    onyomi: [
      {
        kana: "ソウ",
        romaji: "sou",
        examples: [
          { word: "感想", reading: "かんそう", meaning: "Kesan / Tanggapan" },
          { word: "想像", reading: "そうぞう", meaning: "Imajinasi" },
        ],
        sentence: {
          jp: "映画を見終わったあとで感想を語り合った。",
          reading: "えいがをみおわったあとでかんそうをかたりあった。",
          meaning:
            "Setelah selesai menonton film, kami saling bercerita tentang kesan kami.",
        },
      },
    ],
  },
  "lesson-kanji-n3-otto": {
    kunyomi: [
      {
        kana: "おっと",
        romaji: "otto",
        examples: [{ word: "夫", reading: "おっと", meaning: "Suami" }],
        sentence: {
          jp: "週末は夫と一緒にスーパーへ買い物に行く。",
          reading: "しゅうまつはおっとといっしょにすーぱーへかいものにいく。",
          meaning:
            "Di akhir pekan saya pergi berbelanja ke supermarket bersama suami.",
        },
      },
    ],
    onyomi: [
      {
        kana: "フ",
        romaji: "fu",
        examples: [
          { word: "夫妻", reading: "ふさい", meaning: "Suami istri" },
          {
            word: "工夫",
            reading: "くふう",
            meaning: "Siasat / Upaya kreatif",
          },
        ],
        sentence: {
          jp: "狭い部屋を広く使うための工夫をした。",
          reading: "せまいへやをひろくつかうためのくふうをした。",
          meaning:
            "Saya melakukan siasat kreatif agar kamar sempit terasa luas.",
        },
      },
      {
        kana: "フウ",
        romaji: "fuu",
        examples: [
          { word: "夫婦", reading: "ふうふ", meaning: "Pasangan suami istri" },
        ],
        sentence: {
          jp: "隣の夫婦はいつも仲良く散歩している。",
          reading: "となりのふうふはいつもなかよくさんぽしている。",
          meaning:
            "Pasangan suami istri di sebelah selalu berjalan santai dengan akrab.",
        },
      },
    ],
  },
  "lesson-kanji-n3-tsuma": {
    kunyomi: [
      {
        kana: "つま",
        romaji: "tsuma",
        examples: [{ word: "妻", reading: "つま", meaning: "Istri" }],
        sentence: {
          jp: "妻の誕生日にお花とケーキを買って帰った。",
          reading: "つまのたんじょうびにおはなとけーきをかってかえった。",
          meaning: "Saya pulang membawa bunga dan kue untuk ulang tahun istri.",
        },
      },
    ],
    onyomi: [
      {
        kana: "サイ",
        romaji: "sai",
        examples: [{ word: "夫妻", reading: "ふさい", meaning: "Suami istri" }],
        sentence: {
          jp: "社長夫妻がパーティーに招待してくれた。",
          reading: "しゃちょうふさいがぱーてぃーにしょうたいしてくれた。",
          meaning: "Pasangan direktur mengundang saya ke pesta.",
        },
      },
    ],
  },
  "lesson-kanji-n3-yome": {
    kunyomi: [
      {
        kana: "よめ",
        romaji: "yome",
        examples: [
          { word: "花嫁", reading: "はなよめ", meaning: "Pengantin perempuan" },
          { word: "嫁", reading: "よめ", meaning: "Menantu perempuan" },
        ],
        sentence: {
          jp: "白いドレスを着た花嫁がとてもきれいだった。",
          reading: "しろいどれすをきたはなよめがとてもきれいだった。",
          meaning:
            "Pengantin perempuan yang memakai gaun putih itu sangat cantik.",
        },
      },
    ],
    onyomi: [],
  },
  "lesson-kanji-n3-kon": {
    kunyomi: [],
    onyomi: [
      {
        kana: "コン",
        romaji: "kon",
        examples: [
          { word: "結婚", reading: "けっこん", meaning: "Pernikahan" },
          { word: "婚約", reading: "こんやく", meaning: "Pertunangan" },
        ],
        sentence: {
          jp: "高校の同級生が来月結婚するらしい。",
          reading: "こうこうのどうきゅうせいがらいげつけっこんするらしい。",
          meaning: "Katanya teman sekelas SMA saya akan menikah bulan depan.",
        },
      },
    ],
  },
  "lesson-kanji-n3-koi": {
    kunyomi: [
      {
        kana: "こい",
        romaji: "koi",
        examples: [
          { word: "恋", reading: "こい", meaning: "Cinta / Asmara" },
          { word: "恋人", reading: "こいびと", meaning: "Kekasih / Pacar" },
        ],
        sentence: {
          jp: "駅前のカフェで恋人と待ち合わせをした。",
          reading: "えきまえのかふぇでこいびととまちあわせをした。",
          meaning: "Saya janjian bertemu dengan kekasih di kafe depan stasiun.",
        },
      },
      {
        kana: "こい.しい",
        romaji: "koishii",
        examples: [
          { word: "恋しい", reading: "こいしい", meaning: "Rindu / Kangen" },
        ],
        sentence: {
          jp: "寒くなると故郷の母の料理が恋しい。",
          reading: "さむくなるとふるさとのははのりょうりがこいしい。",
          meaning:
            "Saat udara mulai dingin, saya rindu masakan ibu di kampung halaman.",
        },
      },
    ],
    onyomi: [
      {
        kana: "レン",
        romaji: "ren",
        examples: [
          {
            word: "恋愛",
            reading: "れんあい",
            meaning: "Romansa / Percintaan",
          },
        ],
        sentence: {
          jp: "友達と最近の恋愛ドラマについて話した。",
          reading: "ともだちとさいきんのれんあいどらまについてはなした。",
          meaning:
            "Saya mengobrol dengan teman tentang drama percintaan terbaru.",
        },
      },
    ],
  },
  "lesson-kanji-n3-ai": {
    kunyomi: [],
    onyomi: [
      {
        kana: "アイ",
        romaji: "ai",
        examples: [
          { word: "愛情", reading: "あいじょう", meaning: "Kasih sayang" },
          { word: "愛用", reading: "あいよう", meaning: "Barang kesayangan" },
        ],
        sentence: {
          jp: "この万年筆は十年以上愛用している。",
          reading: "このまんねんひつはじゅうねんいじょうあいようしている。",
          meaning:
            "Pulpen ini sudah menjadi barang kesayangan saya lebih dari sepuluh tahun.",
        },
      },
    ],
  },
  "lesson-kanji-n3-mago": {
    kunyomi: [
      {
        kana: "まご",
        romaji: "mago",
        examples: [{ word: "孫", reading: "まご", meaning: "Cucu" }],
        sentence: {
          jp: "祖父は夏休みに来る孫を毎年楽しみにしている。",
          reading: "そふはなつやすみにくるまごをまいとしたのしみにしている。",
          meaning:
            "Kakek setiap tahun menantikan kedatangan cucunya saat liburan musim panas.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ソン",
        romaji: "son",
        examples: [{ word: "子孫", reading: "しそん", meaning: "Keturunan" }],
        sentence: {
          jp: "美しい自然を将来の世代や子孫に残したい。",
          reading: "うつくしいしぜんをしょうらいのせだいやしそんにのこしたい。",
          meaning:
            "Saya ingin mewariskan alam yang indah bagi generasi dan keturunan mendatang.",
        },
      },
    ],
  },
  "lesson-kanji-n3-so-ancestor": {
    kunyomi: [],
    onyomi: [
      {
        kana: "ソ",
        romaji: "so",
        examples: [
          { word: "祖父", reading: "そふ", meaning: "Kakek" },
          { word: "祖母", reading: "そぼ", meaning: "Nenek" },
        ],
        sentence: {
          jp: "お正月はいつも祖父と祖母の家へ遊びに行く。",
          reading: "おしょうがつはいつもそふとそぼのいえへあそびにいく。",
          meaning:
            "Saat Tahun Baru saya selalu berkunjung ke rumah kakek dan nenek.",
        },
      },
    ],
  },
  "lesson-kanji-n3-kyaku": {
    kunyomi: [],
    onyomi: [
      {
        kana: "キャク",
        romaji: "kyaku",
        examples: [
          {
            word: "お客様",
            reading: "おきゃくさま",
            meaning: "Pelanggan / Tamu terhormat",
          },
          { word: "乗客", reading: "じょうきゃく", meaning: "Penumpang" },
        ],
        sentence: {
          jp: "朝の通勤電車は乗客がとても多い。",
          reading: "あさのつうきんでんしゃはじょうきゃくがとてもおおい。",
          meaning: "Kereta komuter pagi hari sangat penuh penumpang.",
        },
      },
    ],
  },
  "lesson-kanji-n3-kare": {
    kunyomi: [
      {
        kana: "かれ",
        romaji: "kare",
        examples: [
          { word: "彼", reading: "かれ", meaning: "Dia (laki-laki)" },
          { word: "彼氏", reading: "かれし", meaning: "Pacar laki-laki" },
        ],
        sentence: {
          jp: "彼はいつも約束の時間より早く到着する。",
          reading: "かれはいつもやくそくのじかんよりはやくとうちゃくする。",
          meaning: "Dia selalu tiba lebih awal dari waktu yang dijanjikan.",
        },
      },
      {
        kana: "かの",
        romaji: "kano",
        examples: [
          {
            word: "彼女",
            reading: "かのじょ",
            meaning: "Dia perempuan / Pacar",
          },
        ],
        sentence: {
          jp: "彼女は英語も日本語も上手に話せる。",
          reading: "かのじょはえいごもにほんごもじょうずにはなせる。",
          meaning:
            "Dia bisa berbicara bahasa Inggris maupun bahasa Jepang dengan lancar.",
        },
      },
    ],
    onyomi: [],
  },
  "lesson-kanji-n3-dare": {
    kunyomi: [
      {
        kana: "だれ",
        romaji: "dare",
        examples: [
          { word: "誰", reading: "だれ", meaning: "Siapa" },
          { word: "誰か", reading: "だれか", meaning: "Seseorang" },
        ],
        sentence: {
          jp: "テーブルの上にある傘は誰のものですか。",
          reading: "てーぶるのうえにあるかさはだれのものですか。",
          meaning: "Payung yang ada di atas meja itu milik siapa?",
        },
      },
    ],
    onyomi: [],
  },
  "lesson-kanji-n3-min": {
    kunyomi: [
      {
        kana: "たみ",
        romaji: "tami",
        examples: [{ word: "民", reading: "たみ", meaning: "Rakyat" }],
        sentence: {
          jp: "国の民が安心して暮らせる社会を目指す。",
          reading: "くにのたみがあんしんしてくらせるしゃかいをめざす。",
          meaning:
            "Membangun masyarakat tempat rakyat dapat hidup dengan tenang.",
        },
      },
    ],
    onyomi: [
      {
        kana: "ミン",
        romaji: "min",
        examples: [
          { word: "市民", reading: "しみん", meaning: "Warga kota" },
          {
            word: "国民",
            reading: "こくみん",
            meaning: "Rakyat / Warga negara",
          },
        ],
        sentence: {
          jp: "この図書館は市民なら誰でも無料で使える。",
          reading: "このとしょかんはしみんならだれでもむりょうでつかえる。",
          meaning:
            "Perpustakaan ini dapat digunakan secara gratis oleh semua warga kota.",
        },
      },
    ],
  },
  "lesson-kanji-n3-shuu-crowd": {
    kunyomi: [],
    onyomi: [
      {
        kana: "シュウ",
        romaji: "shuu",
        examples: [
          { word: "公衆", reading: "こうしゅう", meaning: "Umum / Publik" },
          { word: "観衆", reading: "かんしゅう", meaning: "Penonton" },
        ],
        sentence: {
          jp: "試合が始まると観衆から大きな拍手が起きた。",
          reading: "しあいがはじまるとかんしゅうからおおきなはくしゅがおきた。",
          meaning:
            "Saat pertandingan dimulai, terdengar tepuk tangan meriah dari penonton.",
        },
      },
    ],
  },
  "lesson-kanji-n3-kan-official": {
    kunyomi: [],
    onyomi: [
      {
        kana: "カン",
        romaji: "kan",
        examples: [
          {
            word: "警察官",
            reading: "けいさつかん",
            meaning: "Petugas polisi",
          },
          {
            word: "官庁",
            reading: "かんちょう",
            meaning: "Instansi pemerintah",
          },
        ],
        sentence: {
          jp: "道に迷ったので警察官に道を聞いた。",
          reading: "みちにまよったのでけいさつかんにみちをきいた。",
          meaning:
            "Karena tersesat, saya bertanya arah jalan kepada petugas polisi.",
        },
      },
    ],
  },
  "lesson-kanji-n3-shi-master": {
    kunyomi: [],
    onyomi: [
      {
        kana: "シ",
        romaji: "shi",
        examples: [
          { word: "教師", reading: "きょうし", meaning: "Guru / Pengajar" },
          { word: "医師", reading: "いし", meaning: "Dokter" },
        ],
        sentence: {
          jp: "将来は子どもたちに教える教師になりたい。",
          reading: "しょうらいはこどもたちにおしえるきょうしになりたい。",
          meaning:
            "Di masa depan saya ingin menjadi guru yang mengajar anak-anak.",
        },
      },
    ],
  },
};
