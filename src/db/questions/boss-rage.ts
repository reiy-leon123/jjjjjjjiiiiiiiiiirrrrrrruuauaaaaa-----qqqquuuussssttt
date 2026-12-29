import type { SeedQuestion } from "../seed-data";

/**
 * 40 soal Boss Rage Mode (暴走モード): 8 per level JLPT (N5–N1).
 * Setiap level terdiri atas 4 soal bacaan panjang (mcq) dan 4 soal susun kalimat (sentence_builder).
 * Pada format `sentence_builder`, array `options` disimpan dalam urutan tata bahasa yang BENAR (4–6 chip).
 */
export const BOSS_RAGE_QUESTIONS: SeedQuestion[] = [
  // ======================== N5 (8 Soal) ========================
  {
    id: "q-n5-rage-01",
    jlptLevel: "N5",
    category: "vocab",
    difficulty: "boss_rage",
    questionFormat: "mcq",
    prompt: "BOSS RAGE N5: Kapan Tanaka-san pergi ke perpustakaan?",
    subPrompt:
      "たなかさんは まいにち 朝 7時に おきて、朝ごはんを 食べます。8時に 電車で 学校へ 行きます。授業が おわってから、午後 4時に としょかんへ 行って 2時間 勉強します。",
    options: [
      "Pukul 4 sore setelah pelajaran selesai",
      "Pukul 7 pagi sebelum sarapan",
      "Pukul 8 pagi naik kereta",
      "Pukul 6 sore sebelum makan malam",
    ],
    correctIndex: 0,
    explanation:
      "Kalimat terakhir menyebutkan '授業が おわってから、午後 4時に としょかんへ 行って...' yang berarti pergi ke perpustakaan pukul 4 sore setelah kelas selesai.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n5-rage-02",
    jlptLevel: "N5",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "mcq",
    prompt: "BOSS RAGE N5: Berapa harga total yang dibayar di toko roti?",
    subPrompt:
      "わたしは きのう 駅の まえの パンやへ 行きました。りんごの パンは 150円で、ぎゅうにゅうは 120円でした。わたしは りんごの パンを 1つと ぎゅうにゅうを 1つ 買いました。",
    options: ["250 yen", "270 yen", "300 yen", "170 yen"],
    correctIndex: 1,
    explanation: "150円 (roti apel) + 120円 (susu) = 270円 (270 yen).",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n5-rage-03",
    jlptLevel: "N5",
    category: "vocab",
    difficulty: "boss_rage",
    questionFormat: "mcq",
    prompt: "BOSS RAGE N5: Bagaimana cuaca hari Minggu menurut catatan ini?",
    subPrompt:
      "土曜日は 朝から 雨が ふりましたから、うちに いました。でも、日曜日は とても いい 天気でした。それで、ともだちと 公園で しゃしんを とりました。",
    options: [
      "Turun hujan sejak pagi",
      "Sangat dingin dan berangin",
      "Cuacanya sangat cerah / bagus",
      "Mendung seharian",
    ],
    correctIndex: 2,
    explanation:
      "Sabtu turun hujan, tetapi Minggu ('日曜日は とても いい 天気でした') cuacanya sangat bagus sehingga pergi ke taman.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n5-rage-04",
    jlptLevel: "N5",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "mcq",
    prompt: "BOSS RAGE N5: Dengan siapa penulis makan malam di restoran?",
    subPrompt:
      "きのうは 母の たんじょうびでした。わたしは おとうとと デパートで 花を 買いました。よる、かぞく みんなで レストランで おいしい すしを 食べました。",
    options: [
      "Sendirian saja",
      "Hanya bersama teman sekolah",
      "Hanya bersama adik laki-laki",
      "Bersama seluruh keluarga",
    ],
    correctIndex: 3,
    explanation: "Frasa 'かぞく みんなで' artinya bersama seluruh keluarga.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n5-rage-05",
    jlptLevel: "N5",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "sentence_builder",
    prompt:
      "BOSS RAGE N5: Susun potongan frasa agar menjadi kalimat yang tepat!",
    subPrompt:
      'Arti target: "Saya belajar bahasa Jepang setiap hari di perpustakaan."',
    options: ["わたしは", "毎日", "としょかんで", "日本語を", "勉強します。"],
    correctIndex: 0,
    explanation:
      "Urutan alami N5: わたしは 毎日 としょかんで 日本語を 勉強します。 (Subjek + Waktu + Tempat[で] + Objek[を] + Kata kerja).",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n5-rage-06",
    jlptLevel: "N5",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "sentence_builder",
    prompt:
      "BOSS RAGE N5: Susun potongan frasa agar menjadi kalimat yang tepat!",
    subPrompt:
      'Arti target: "Kemarin saya pergi ke Kyoto dengan kereta bersama teman."',
    options: ["きのう", "ともだちと", "電車で", "京都へ", "行きました。"],
    correctIndex: 0,
    explanation:
      "きのう ともだちと 電車で 京都へ 行きました。 (Partikel と = bersama, で = transportasi, へ = arah tujuan).",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n5-rage-07",
    jlptLevel: "N5",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "sentence_builder",
    prompt:
      "BOSS RAGE N5: Susun potongan frasa agar menjadi kalimat yang tepat!",
    subPrompt: 'Arti target: "Di atas meja ada sebuah buku bahasa Jepang."',
    options: ["つくえの", "うえに", "日本語の", "本が", "あります。"],
    correctIndex: 0,
    explanation:
      "つくえの うえに 日本語の 本が あります。 (Pola keberadaan benda mati: Tempat + に + Benda + が + あります).",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n5-rage-08",
    jlptLevel: "N5",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "sentence_builder",
    prompt:
      "BOSS RAGE N5: Susun potongan frasa agar menjadi kalimat yang tepat!",
    subPrompt: 'Arti target: "Karena besok libur, ayo menonton film."',
    options: [
      "あしたは",
      "休みですから、",
      "いっしょに",
      "映画を",
      "見ましょう。",
    ],
    correctIndex: 0,
    explanation:
      "あしたは 休みですから、いっしょに 映画を 見ましょう。 (〜ですから menyatakan alasan, 〜ましょう mengajak).",
    lessonId: null,
    audioUrl: null,
  },

  // ======================== N4 (8 Soal) ========================
  {
    id: "q-n4-rage-01",
    jlptLevel: "N4",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "mcq",
    prompt:
      "BOSS RAGE N4: Mengapa jadwal latihan karate dipindahkan ke hari Kamis?",
    subPrompt:
      "来週の 水曜日は たいいくかんを つかう ことが できません。学校の 大切な しけんが あるからです。それで、今週だけ れんしゅうは 木曜日の 夕方 5時からに かえます。",
    options: [
      "Karena ada ujian penting sekolah di hari Rabu",
      "Karena pelatih sedang sakit minggu ini",
      "Karena gedung olahraga sedang dicat",
      "Karena hari Kamis adalah hari libur nasional",
    ],
    correctIndex: 0,
    explanation:
      "Kalimat kedua menyatakan '学校の 大切な しけんが あるからです' (karena ada ujian penting sekolah).",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n4-rage-02",
    jlptLevel: "N4",
    category: "vocab",
    difficulty: "boss_rage",
    questionFormat: "mcq",
    prompt: "BOSS RAGE N4: Apa pesan utama email dari Sato-san?",
    subPrompt:
      "アリさん、こんにちは。あしたの 会議の じりょうを 今 メールで おくりました。まだ まちがいが あるかも しれませんから、読む 前に ちょっと チェックして ください。よろしく おねがいします。",
    options: [
      "Meminta Ari membatalkan rapat besok",
      "Meminta Ari memeriksa materi rapat yang dikirim lewat email",
      "Mengundang Ari makan siang setelah rapat",
      "Memberitahu Ari bahwa rapat pindah jam",
    ],
    correctIndex: 1,
    explanation:
      "Frasa 'チェックして ください' berarti meminta Ari untuk mengecek materi rapat sebelum dibaca/dipakai.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n4-rage-03",
    jlptLevel: "N4",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "mcq",
    prompt:
      "BOSS RAGE N4: Apa yang dilakukan penulis agar tidak terlambat lagi?",
    subPrompt:
      "まえは よく おくれて しまいましたが、さいきんは かならず 10分 はやく 家を 出る ように しています。その おかげで、朝も ゆっくり 駅の パンを 買う ことが できます。",
    options: [
      "Berpindah rumah dekat stasiun",
      "Berhenti naik kereta setiap pagi",
      "Berusaha keluar rumah 10 menit lebih awal",
      "Tidur lebih larut setiap malam",
    ],
    correctIndex: 2,
    explanation:
      "Pola '〜ように しています' artinya membiasakan/berusaha selalu melakukan sesuatu — di sini keluar rumah 10 menit lebih awal.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n4-rage-04",
    jlptLevel: "N4",
    category: "vocab",
    difficulty: "boss_rage",
    questionFormat: "mcq",
    prompt: "BOSS RAGE N4: Barang apa yang harus dibawa saat ikut tur museum?",
    subPrompt:
      "びじゅつかんの なかでは カメラで しゃしんを とらないで ください。また、大きい かばんは いりぐちの ロッカーに いれて ください。学生の 方は 学生しょうを わすれずに もって 来て ください。",
    options: [
      "Kamera digital",
      "Koper berukuran besar",
      "Payung panjang",
      "Kartu pelajar (bagi pelajar)",
    ],
    correctIndex: 3,
    explanation:
      "'学生しょうを わすれずに もって 来て ください' artinya jangan lupa membawa kartu pelajar.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n4-rage-05",
    jlptLevel: "N4",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "sentence_builder",
    prompt: "BOSS RAGE N4: Susun potongan frasa menjadi kalimat yang benar!",
    subPrompt:
      'Arti target: "Sebelum pergi ke Jepang, saya sudah memesan hotel."',
    options: [
      "日本へ",
      "行く前に、",
      "インターネットで",
      "ホテルを",
      "予約して おきました。",
    ],
    correctIndex: 0,
    explanation:
      "日本へ 行く前に、インターネットで ホテルを 予約して おきました。 (〜ておきます = melakukan persiapan sebelumnya).",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n4-rage-06",
    jlptLevel: "N4",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "sentence_builder",
    prompt: "BOSS RAGE N4: Susun potongan frasa menjadi kalimat yang benar!",
    subPrompt:
      'Arti target: "Karena saya rajin berlatih setiap hari, akhirnya bisa membaca Kanji."',
    options: [
      "毎日",
      "練習したので、",
      "ようやく",
      "漢字が",
      "読めるように",
      "なりました。",
    ],
    correctIndex: 0,
    explanation:
      "毎日 練習したので、ようやく 漢字が 読めるように なりました。 (〜ようになる = perubahan menjadi mampu).",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n4-rage-07",
    jlptLevel: "N4",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "sentence_builder",
    prompt: "BOSS RAGE N4: Susun potongan frasa menjadi kalimat yang benar!",
    subPrompt:
      'Arti target: "Meskipun sedikit mahal, restoran ini rasanya sangat enak."',
    options: [
      "この レストランは",
      "少し 高いですが、",
      "とても",
      "おいしいので",
      "人気が あります。",
    ],
    correctIndex: 0,
    explanation:
      "この レストランは 少し 高いですが、とても おいしいので 人気が あります。",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n4-rage-08",
    jlptLevel: "N4",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "sentence_builder",
    prompt: "BOSS RAGE N4: Susun potongan frasa menjadi kalimat yang benar!",
    subPrompt:
      'Arti target: "Saya meminta guru mengoreksi kalimat bahasa Jepang saya."',
    options: [
      "わたしは",
      "先生に",
      "日本語の",
      "ぶんしょうを",
      "なおして",
      "もらいました。",
    ],
    correctIndex: 0,
    explanation:
      "わたしは 先生に 日本語の ぶんしょうを なおして もらいました。 (〜てもらう = menerima kebaikan/bantuan dari orang lain).",
    lessonId: null,
    audioUrl: null,
  },

  // ======================== N3 (8 Soal) ========================
  {
    id: "q-n3-rage-01",
    jlptLevel: "N3",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "mcq",
    prompt: "BOSS RAGE N3: Apa kesimpulan penulis tentang bekerja jarak jauh?",
    subPrompt:
      "在宅勤務は 通勤時間が なくなる ため、家族と すごす 時間を 増やせるという 利点が あります。しかし、同僚と じかに 話す 機会が 減り、相談が しにくくなるという 課題も あります。そのため、週に 2日だけ 出社する 会社が 増えて います。",
    options: [
      "Banyak perusahaan menerapkan masuk kantor 2 hari seminggu untuk menyeimbangkan manfaat dan kendala",
      "Semua perusahaan wajib menghentikan kerja jarak jauh",
      "Waktu perjalanan menjadi jauh lebih lama daripada sebelumnya",
      "Komunikasi dengan rekan kerja justru menjadi lebih mudah tanpa bertemu",
    ],
    correctIndex: 0,
    explanation:
      "Kalimat terakhir menegaskan solusi kompromi: '週に 2日だけ 出社する 会社が 増えて います'.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n3-rage-02",
    jlptLevel: "N3",
    category: "vocab",
    difficulty: "boss_rage",
    questionFormat: "mcq",
    prompt: "BOSS RAGE N3: Mengapa rencana pendakian diubah?",
    subPrompt:
      "当初は 朝 6時に 出発して 山頂で 昼ごはんを 食べる 予定だった。ところが、天気よほうに よると 午後から 強い 雷雨が 来る らしい。安全を 優先して、ふもとの 公園で 散歩する ことに した。",
    options: [
      "Karena ada teman yang sakit mendadak",
      "Karena diperkirakan turun hujan petir lebat mulai sore",
      "Karena tiket kereta sudah habis terjual",
      "Karena peralatan makan tertinggal di rumah",
    ],
    correctIndex: 1,
    explanation:
      "'午後から 強い 雷雨が 来る らしい' menyatakan prakiraan badai petir kuat di sore hari sehingga keselamatan diprioritaskan.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n3-rage-03",
    jlptLevel: "N3",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "mcq",
    prompt:
      "BOSS RAGE N3: Apa sikap penulis terhadap penggunaan AI dalam belajar bahasa?",
    subPrompt:
      "AIは すぐに 答えを 教えて くれる ので とても 便利だ。ただ、自分で 考える 前に すぐ 頼ってしまうと、記憶に 残りにくい。だから、まず 自分で 文を 作ってから、チェックする 道具として 使うべきだと 思う。",
    options: [
      "Melarang total semua alat bantu AI",
      "Membiarkan AI menulis semua jawaban sejak awal",
      "Menggunakannya untuk memeriksa kalimat buatan sendiri terlebih dahulu",
      "Menyarankan hanya menghafal tanpa membuat kalimat",
    ],
    correctIndex: 2,
    explanation:
      "'まず 自分で 文を 作ってから、チェックする 道具として 使うべきだ' menegaskan AI dipakai sebagai alat pengecekan setelah berusaha sendiri.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n3-rage-04",
    jlptLevel: "N3",
    category: "vocab",
    difficulty: "boss_rage",
    questionFormat: "mcq",
    prompt: "BOSS RAGE N3: Apa syarat mendapatkan diskon di pameran buku ini?",
    subPrompt:
      "この 本屋では 会員登録を した 方を 対象に、新刊を 10％割引で 販売して います。ただし、割引は 1回につき 3冊までに 限らせて いただきます。なお、雑誌は 対象外です。",
    options: [
      "Membeli minimal 5 buku sekaligus",
      "Hanya berlaku untuk majalah mingguan",
      "Datang sebelum pukul 9 pagi",
      "Sudah mendaftar keanggotaan dan maksimal 3 buku terbitan baru per transaksi",
    ],
    correctIndex: 3,
    explanation:
      "Tiga poin utama: anggota terdaftar ('会員登録'), maksimal 3 buku per transaksi ('3冊まで'), dan majalah tidak termasuk ('対象外').",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n3-rage-05",
    jlptLevel: "N3",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "sentence_builder",
    prompt:
      "BOSS RAGE N3: Susun frasa berikut menjadi kalimat N3 yang natural!",
    subPrompt:
      'Arti target: "Semakin banyak berlatih berbicara, semakin lancar percakapan bahasa Jepang."',
    options: [
      "話す 練習を",
      "すれば",
      "するほど、",
      "日本語の",
      "会話が",
      "自然になる。",
    ],
    correctIndex: 0,
    explanation:
      "Pola '〜ば〜ほど': 話す 練習を すれば するほど、日本語の 会話が 自然になる。",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n3-rage-06",
    jlptLevel: "N3",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "sentence_builder",
    prompt:
      "BOSS RAGE N3: Susun frasa berikut menjadi kalimat N3 yang natural!",
    subPrompt:
      'Arti target: "Berkat bantuan teman, proyek akhirnya selesai tepat waktu."',
    options: [
      "友だちの",
      "おかげで、",
      "プロジェクトは",
      "予定通りに",
      "なんとか",
      "終わった。",
    ],
    correctIndex: 0,
    explanation:
      "友だちの おかげで、プロジェクトは 予定通りに なんとか 終わった。 (〜おかげで = berkat; なんとか = akhirnya berhasil meski sulit).",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n3-rage-07",
    jlptLevel: "N3",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "sentence_builder",
    prompt:
      "BOSS RAGE N3: Susun frasa berikut menjadi kalimat N3 yang natural!",
    subPrompt:
      'Arti target: "Saya hampir saja lupa mengunci pintu sebelum berangkat kerja."',
    options: [
      "出かける",
      "前に、",
      "かぎを",
      "しめるのを",
      "忘れる",
      "ところだった。",
    ],
    correctIndex: 0,
    explanation:
      "出かける 前に、かぎを しめるのを 忘れる ところだった。 (〜ところだった = nyaris/hampir saja terjadi).",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n3-rage-08",
    jlptLevel: "N3",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "sentence_builder",
    prompt:
      "BOSS RAGE N3: Susun frasa berikut menjadi kalimat N3 yang natural!",
    subPrompt:
      'Arti target: "Tidak peduli seberapa sibuk pun, ia selalu menyempatkan membaca berita."',
    options: [
      "どれほど",
      "忙しくても、",
      "彼は 毎日",
      "ニュースに",
      "目を通す",
      "ようにしている。",
    ],
    correctIndex: 0,
    explanation:
      "どれほど 忙しくても、彼は 毎日 ニュースに 目を通す ようにしている。 (目を通す = membaca sekilas/meninjau).",
    lessonId: null,
    audioUrl: null,
  },

  // ======================== N2 (8 Soal) ========================
  {
    id: "q-n2-rage-01",
    jlptLevel: "N2",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "mcq",
    prompt:
      "BOSS RAGE N2: Apa kritik tersirat penulis terhadap rapat yang terlalu sering?",
    subPrompt:
      "問題が 起きるたびに すぐ 会議を 開く 組織は 一見 丁寧だが、実際には 個人が 現場で 判断する 力を 奪いかねない。会議は 情報を 共有する ために 不可欠な 一方で、結論の 出ない 議論が 長引けば 業務全体の 効率を 下げてしまう。",
    options: [
      "Terlalu sering rapat dapat mengikis kemampuan mengambil keputusan mandiri di lapangan dan menurunkan efisiensi",
      "Rapat sama sekali tidak diperlukan untuk berbagi informasi",
      "Diskusi panjang selalu menghasilkan solusi terbaik",
      "Semua masalah sebaiknya disembunyikan dari tim",
    ],
    correctIndex: 0,
    explanation:
      "Pola '〜かねない' berarti 'berisiko/dikhawatirkan dapat terjadi' — rapat berlebihan dikhawatirkan merampas daya putus individu di lapangan.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n2-rage-02",
    jlptLevel: "N2",
    category: "vocab",
    difficulty: "boss_rage",
    questionFormat: "mcq",
    prompt: "BOSS RAGE N2: Apa yang ditekankan pengumuman kota ini?",
    subPrompt:
      "当市では 高齢者の 孤立を 防ぐ ため、地域の 交流センターを 活用した 見守り活動を 強化して います。これに伴い、週末に 協力して いただける ボランティアを 広く 募集しております。",
    options: [
      "Penutupan pusat komunitas di akhir pekan",
      "Rekrutmen relawan untuk memperkuat kegiatan pendampingan lansia",
      "Kenaikan pajak layanan kesehatan lansia",
      "Pembangunan gedung perkantoran baru",
    ],
    correctIndex: 1,
    explanation:
      "'これに伴い' (seiring dengan hal ini) diikuti ajakan merekrut relawan ('ボランティアを 広く 募集') untuk mencegah isolasi lansia.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n2-rage-03",
    jlptLevel: "N2",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "mcq",
    prompt:
      "BOSS RAGE N2: Apa makna frasa '改善せざるを得ない' pada konteks ini?",
    subPrompt:
      "ここ数年、原材料費の 高騰が 続いており、従来の 販売価格を 維持することが 極めて 困難になった。顧客の 信頼を 損なわない範囲で、製造工程そのものを 抜本的に 改善せざるを得ない。",
    options: [
      "Sebaiknya tidak mengubah proses produksi",
      "Dilarang memperbaiki biaya produksi",
      "Mau tidak mau harus memperbaiki proses produksi secara mendasar",
      "Dapat menunda perbaikan sampai tahun depan",
    ],
    correctIndex: 2,
    explanation:
      "〜ざるを得ない menyatakan keterpaksaan akibat situasi: 'terpaksa harus memperbaiki'.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n2-rage-04",
    jlptLevel: "N2",
    category: "vocab",
    difficulty: "boss_rage",
    questionFormat: "mcq",
    prompt:
      "BOSS RAGE N2: Mengapa proyek seni daerah tersebut berhasil menarik perhatian?",
    subPrompt:
      "当初は 予算不足の ため 実現が 危ぶまれて いたが、地元の 若手と 老舗の 職人が 連携した ことで、伝統技術と 現代デザインが 見事に 融合した 展示会が 完成し、国内外から 高い 評価を 得た。",
    options: [
      "Karena didanai sepenuhnya oleh pemerintah pusat",
      "Karena hanya menampilkan karya dari luar negeri",
      "Karena tiketnya gratis tanpa batas waktu",
      "Karena kolaborasi pemuda dan pengrajin lokal memadukan teknik tradisional dan desain modern",
    ],
    correctIndex: 3,
    explanation:
      "'地元の 若手と 老舗の 職人が 連携した ことで...' menjelaskan kunci keberhasilan kolaborasi generasi.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n2-rage-05",
    jlptLevel: "N2",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "sentence_builder",
    prompt: "BOSS RAGE N2: Susun frasa berikut menjadi kalimat N2 yang tepat!",
    subPrompt:
      'Arti target: "Terlepas dari berpengalaman atau tidak, semua peserta diwajibkan mengikuti pelatihan."',
    options: [
      "経験の",
      "有無に",
      "かかわらず、",
      "参加者は",
      "全員 研修を",
      "受ける必要がある。",
    ],
    correctIndex: 0,
    explanation:
      "経験の 有無に かかわらず、参加者は 全員 研修を 受ける必要がある。 (〜にかかわらず = tanpa memandang / terlepas dari).",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n2-rage-06",
    jlptLevel: "N2",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "sentence_builder",
    prompt: "BOSS RAGE N2: Susun frasa berikut menjadi kalimat N2 yang tepat!",
    subPrompt:
      'Arti target: "Begitu pengumuman hasil keluar, seluruh aula langsung bergemuruh."',
    options: [
      "審査結果が",
      "発表される",
      "や否や、",
      "会場全体が",
      "大きな 拍手に",
      "包まれた。",
    ],
    correctIndex: 0,
    explanation:
      "審査結果が 発表される や否や、会場全体が 大きな 拍手に 包まれた。 (〜や否や = begitu/segera setelah).",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n2-rage-07",
    jlptLevel: "N2",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "sentence_builder",
    prompt: "BOSS RAGE N2: Susun frasa berikut menjadi kalimat N2 yang tepat!",
    subPrompt:
      'Arti target: "Justru karena sering gagal, kita tidak boleh takut mencoba hal baru."',
    options: [
      "失敗が",
      "多いからこそ、",
      "新しい ことに",
      "挑戦することを",
      "恐れるべきでは",
      "ない。",
    ],
    correctIndex: 0,
    explanation:
      "失敗が 多いからこそ、新しい ことに 挑戦することを 恐れるべきではない。 (〜からこそ = justru karena).",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n2-rage-08",
    jlptLevel: "N2",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "sentence_builder",
    prompt: "BOSS RAGE N2: Susun frasa berikut menjadi kalimat N2 yang tepat!",
    subPrompt:
      'Arti target: "Bukan hanya menguasai kosakata, memahami konteks budaya juga tak kalah penting."',
    options: [
      "語彙を",
      "覚えるだけでなく、",
      "文化的背景を",
      "理解することも",
      "同様に",
      "欠かせない。",
    ],
    correctIndex: 0,
    explanation:
      "語彙を 覚えるだけでなく、文化的背景を 理解することも 同様に 欠かせない。",
    lessonId: null,
    audioUrl: null,
  },

  // ======================== N1 (8 Soal) ========================
  {
    id: "q-n1-rage-01",
    jlptLevel: "N1",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "mcq",
    prompt:
      "BOSS RAGE N1: Apa gagasan utama paragraf tentang ingatan dan keahlian ini?",
    subPrompt:
      "熟達とは 単に 知識を 網羅的に 蓄積することにとどまらず、予期せぬ 状況に 直面した際、瞬時に 本質を 見抜く 柔軟性を 備えることに ほかならない。したがって、反復練習と 並行して、あえて 未知の 課題に 挑む 姿勢が 不可欠である。",
    options: [
      "Keahlian sejati menuntut fleksibilitas membaca situasi tak terduga selain akumulasi pengetahuan",
      "Menghafal secara mekanis sudah cukup untuk menjadi ahli",
      "Tantangan baru sebaiknya dihindari agar tidak merusak kepercayaan diri",
      "Latihan berulang bertentangan dengan penguasaan konsep",
    ],
    correctIndex: 0,
    explanation:
      "Pola '〜にとどまらず〜にほかならない' menegaskan bahwa kemahiran tidak berhenti pada hafalan melainkan keluwesan menangkap esensi situasi.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-rage-02",
    jlptLevel: "N1",
    category: "vocab",
    difficulty: "boss_rage",
    questionFormat: "mcq",
    prompt: "BOSS RAGE N1: Apa arti '一過性の現象ではない' dalam wacana ini?",
    subPrompt:
      "都市部から 地方への 若年層の 移住は、かつては 一時的な 流行と みなされていたが、近年の 調査を 踏まえれば、それは 決して 一過性の 現象ではない。働き方と 価値観の 構造的な 転換を 反映した 動きである。",
    options: [
      "Fenomena yang hanya terjadi di luar negeri",
      "Bukan fenomena sesaat yang cepat berlalu",
      "Tren palsu tanpa dukungan survei",
      "Peristiwa yang pasti berakhir tahun depan",
    ],
    correctIndex: 1,
    explanation:
      "一過性 (ikkasei) berarti sementara/sesaat. Jadi '決して 一過性の 現象ではない' artinya sama sekali bukan fenomena sementara.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-rage-03",
    jlptLevel: "N1",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "mcq",
    prompt: "BOSS RAGE N1: Apa implikasi dari pola '〜を余儀なくされる'?",
    subPrompt:
      "急激な 気象変動と 国際情勢の 不安定化を 背景に、多くの 企業が 供給網の 根本的な 見直しを 余儀なくされている。短期的な コスト削減のみに 固執していては、持続可能性を 担保できない。",
    options: [
      "Perusahaan bebas memilih tanpa tekanan",
      "Perusahaan membatalkan seluruh produksi",
      "Perusahaan terpaksa tidak punya pilihan selain meninjau ulang rantai pasok",
      "Perusahaan berhasil menurunkan biaya secara instan",
    ],
    correctIndex: 2,
    explanation:
      "〜を余儀なくされる berarti terpaksa melakukan sesuatu akibat keadaan eksternal yang tak terelakkan.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-rage-04",
    jlptLevel: "N1",
    category: "vocab",
    difficulty: "boss_rage",
    questionFormat: "mcq",
    prompt: "BOSS RAGE N1: Apa pesan penutup penulis mengenai etika teknologi?",
    subPrompt:
      "技術の 進歩そのものを 否定する 意図は 毛頭ないが、利便性ばかりを 追求するあまり、人間の 尊厳や 責任の 所在を 曖昧にしてはならない。技術と 社会の 調和を 図る 議論こそ、いま 求められている。",
    options: [
      "Menolak seluruh inovasi teknologi modern",
      "Menyerahkan seluruh tanggung jawab moral kepada mesin",
      "Mengabaikan dampak sosial demi kecepatan rilis",
      "Mencari harmoni antara kemajuan teknologi dan martabat serta tanggung jawab manusia",
    ],
    correctIndex: 3,
    explanation:
      "'毛頭ない' = sama sekali tidak berniat; kalimat akhir menekankan diskusi untuk menyelaraskan teknologi dengan nilai kemanusiaan.",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-rage-05",
    jlptLevel: "N1",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "sentence_builder",
    prompt: "BOSS RAGE N1: Susun frasa berikut menjadi kalimat N1 yang utuh!",
    subPrompt:
      'Arti target: "Sebagai perwakilan, ia tetap menjalankan tugas dengan tenang meski berada di bawah tekanan berat."',
    options: [
      "多大な",
      "重圧の 中に",
      "ありながらも、",
      "彼は 動じることなく",
      "任務を",
      "遂行した。",
    ],
    correctIndex: 0,
    explanation:
      "多大な 重圧の 中に ありながらも、彼は 動じることなく 任務を 遂行した。 (〜ながらも = meskipun; 動じることなく = tanpa goyah).",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-rage-06",
    jlptLevel: "N1",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "sentence_builder",
    prompt: "BOSS RAGE N1: Susun frasa berikut menjadi kalimat N1 yang utuh!",
    subPrompt:
      'Arti target: "Tidak bisa dibiarkan begitu saja bahwa keputusan penting diambil tanpa mendengarkan warga."',
    options: [
      "住民の 声に",
      "耳を 傾けずに",
      "重要決定を",
      "下すなど、",
      "断じて",
      "看過できない。",
    ],
    correctIndex: 0,
    explanation:
      "住民の 声に 耳を 傾けずに 重要決定を 下すなど、断じて 看過できない。 (看過できない = tak dapat dibiarkan/diabaikan begitu saja).",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-rage-07",
    jlptLevel: "N1",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "sentence_builder",
    prompt: "BOSS RAGE N1: Susun frasa berikut menjadi kalimat N1 yang utuh!",
    subPrompt:
      'Arti target: "Terlepas dari rumitnya teori, keahlian praktisnya patut mendapat pujian tinggi."',
    options: [
      "理論の",
      "煩雑さは",
      "さておき、",
      "彼女の",
      "実践力は",
      "称賛に値する。",
    ],
    correctIndex: 0,
    explanation:
      "理論の 煩雑さは さておき、彼女の 実践力は 称賛に値する。 (〜はさておき = mengesampingkan sementara; 称賛に値する = patut dipuji).",
    lessonId: null,
    audioUrl: null,
  },
  {
    id: "q-n1-rage-08",
    jlptLevel: "N1",
    category: "grammar",
    difficulty: "boss_rage",
    questionFormat: "sentence_builder",
    prompt: "BOSS RAGE N1: Susun frasa berikut menjadi kalimat N1 yang utuh!",
    subPrompt:
      'Arti target: "Seiring dengan kemajuan riset, kesimpulan lama mau tidak mau harus direvisi."',
    options: [
      "研究の",
      "進展に 伴い、",
      "従来の",
      "仮説は",
      "見直しを",
      "余儀なくされた。",
    ],
    correctIndex: 0,
    explanation: "研究の 進展に 伴い、従来の 仮説は 見直しを 余儀なくされた。",
    lessonId: null,
    audioUrl: null,
  },
];
