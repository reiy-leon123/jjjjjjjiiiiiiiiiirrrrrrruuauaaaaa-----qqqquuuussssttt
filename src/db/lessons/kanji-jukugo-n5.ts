export interface KanjiJukugoExample {
  word: string;
  reading: string;
  meaning: string;
}

export const KANJI_JUKUGO_N5_AND_ADV: Record<
  string,
  readonly KanjiJukugoExample[]
> = {
  // --- 103 Kanji N5 ---
  "lesson-kanji-hi": [
    { word: "日本", reading: "にほん", meaning: "Jepang" },
    { word: "日曜日", reading: "にちようび", meaning: "Hari Minggu" },
  ],
  "lesson-kanji-tsuki": [
    { word: "月曜日", reading: "げつようび", meaning: "Hari Senin" },
    { word: "今月", reading: "こんげつ", meaning: "Bulan ini" },
  ],
  "lesson-kanji-ka": [
    { word: "火曜日", reading: "かようび", meaning: "Hari Selasa" },
    { word: "火山", reading: "かざん", meaning: "Gunung berapi" },
  ],
  "lesson-kanji-mizu": [
    { word: "水曜日", reading: "すいようび", meaning: "Hari Rabu" },
    { word: "飲み水", reading: "のみみず", meaning: "Air minum" },
  ],
  "lesson-kanji-ki": [
    { word: "木曜日", reading: "もくようび", meaning: "Hari Kamis" },
    { word: "木陰", reading: "こかげ", meaning: "Bayangan pohon" },
  ],
  "lesson-kanji-kane": [
    { word: "金曜日", reading: "きんようび", meaning: "Hari Jumat" },
    { word: "お金", reading: "おかね", meaning: "Uang" },
  ],
  "lesson-kanji-tsuchi": [
    { word: "土曜日", reading: "どようび", meaning: "Hari Sabtu" },
    { word: "土地", reading: "とち", meaning: "Tanah / Lahan" },
  ],
  "lesson-kanji-yama": [
    { word: "富士山", reading: "ふじさん", meaning: "Gunung Fuji" },
    { word: "火山", reading: "かざん", meaning: "Gunung berapi" },
  ],
  "lesson-kanji-kawa": [
    { word: "川岸", reading: "かわぎし", meaning: "Tepi sungai" },
    { word: "小川", reading: "おがわ", meaning: "Sungai kecil" },
  ],
  "lesson-kanji-hito": [
    { word: "日本人", reading: "にほんじん", meaning: "Orang Jepang" },
    { word: "人々", reading: "ひとびと", meaning: "Orang-orang" },
  ],
  "lesson-kanji-n5-ichi": [
    { word: "一つ", reading: "ひとつ", meaning: "Satu buah" },
    { word: "一日", reading: "いちにち", meaning: "Satu hari" },
  ],
  "lesson-kanji-n5-ni": [
    { word: "二つ", reading: "ふたつ", meaning: "Dua buah" },
    { word: "二月", reading: "にがつ", meaning: "Bulan Februari" },
  ],
  "lesson-kanji-n5-san": [
    { word: "三つ", reading: "みっつ", meaning: "Tiga buah" },
    { word: "三時", reading: "さんじ", meaning: "Pukul tiga" },
  ],
  "lesson-kanji-n5-yon": [
    { word: "四つ", reading: "よっつ", meaning: "Empat buah" },
    { word: "四月", reading: "しがつ", meaning: "Bulan April" },
  ],
  "lesson-kanji-n5-go": [
    { word: "五つ", reading: "いつつ", meaning: "Lima buah" },
    { word: "五分", reading: "ごふん", meaning: "Lima menit" },
  ],
  "lesson-kanji-n5-roku": [
    { word: "六つ", reading: "むっつ", meaning: "Enam buah" },
    { word: "六月", reading: "ろくがつ", meaning: "Bulan Juni" },
  ],
  "lesson-kanji-n5-nana": [
    { word: "七つ", reading: "ななつ", meaning: "Tujuh buah" },
    { word: "七月", reading: "しちがつ", meaning: "Bulan Juli" },
  ],
  "lesson-kanji-n5-hachi": [
    { word: "八つ", reading: "やっつ", meaning: "Delapan buah" },
    { word: "八月", reading: "はちがつ", meaning: "Bulan Agustus" },
  ],
  "lesson-kanji-n5-kyuu": [
    { word: "九つ", reading: "ここのつ", meaning: "Sembilan buah" },
    { word: "九月", reading: "くがつ", meaning: "Bulan September" },
  ],
  "lesson-kanji-n5-juu": [
    { word: "十分", reading: "じゅっぷん", meaning: "Sepuluh menit" },
    { word: "十月", reading: "じゅうがつ", meaning: "Bulan Oktober" },
  ],
  "lesson-kanji-n5-hyaku": [
    { word: "百円", reading: "ひゃくえん", meaning: "Seratus yen" },
    { word: "三百", reading: "さんびゃく", meaning: "Tiga ratus" },
  ],
  "lesson-kanji-n5-sen": [
    { word: "千円", reading: "せんえん", meaning: "Seribu yen" },
    { word: "三千", reading: "さんぜん", meaning: "Tiga ribu" },
  ],
  "lesson-kanji-n5-man": [
    { word: "一万円", reading: "いちまんえん", meaning: "Sepuluh ribu yen" },
    { word: "百万", reading: "ひゃくまん", meaning: "Satu juta" },
  ],
  "lesson-kanji-n5-en": [
    { word: "百円", reading: "ひゃくえん", meaning: "Seratus yen" },
    { word: "円い", reading: "まるい", meaning: "Bulat / Lingkaran" },
  ],
  "lesson-kanji-n5-toshi": [
    { word: "今年", reading: "ことし", meaning: "Tahun ini" },
    { word: "来年", reading: "らいねん", meaning: "Tahun depan" },
  ],
  "lesson-kanji-n5-toki": [
    { word: "時間", reading: "じかん", meaning: "Waktu / Jam" },
    { word: "時計", reading: "とけい", meaning: "Jam tangan / dinding" },
  ],
  "lesson-kanji-n5-fun": [
    { word: "五分", reading: "ごふん", meaning: "Lima menit" },
    { word: "自分", reading: "じぶん", meaning: "Diri sendiri" },
  ],
  "lesson-kanji-n5-han": [
    { word: "半分", reading: "はんぶん", meaning: "Setengah bagian" },
    { word: "一時半", reading: "いちじはん", meaning: "Pukul setengah dua" },
  ],
  "lesson-kanji-n5-mai": [
    { word: "毎日", reading: "まいにち", meaning: "Setiap hari" },
    { word: "毎週", reading: "まいしゅう", meaning: "Setiap minggu" },
  ],
  "lesson-kanji-n5-ima": [
    { word: "今日", reading: "きょう", meaning: "Hari ini" },
    { word: "今月", reading: "こんげつ", meaning: "Bulan ini" },
  ],
  "lesson-kanji-n5-saki": [
    { word: "先生", reading: "せんせい", meaning: "Guru" },
    { word: "先月", reading: "せんげつ", meaning: "Bulan lalu" },
  ],
  "lesson-kanji-n5-go-noon": [
    { word: "午前", reading: "ごぜん", meaning: "Pagi (AM)" },
    { word: "午後", reading: "ごご", meaning: "Siang/Sore (PM)" },
  ],
  "lesson-kanji-n5-mae": [
    { word: "名前", reading: "なまえ", meaning: "Nama" },
    { word: "午前", reading: "ごぜん", meaning: "Pagi (AM)" },
  ],
  "lesson-kanji-n5-ato": [
    { word: "後ろ", reading: "うしろ", meaning: "Belakang" },
    { word: "午後", reading: "ごご", meaning: "Siang/Sore (PM)" },
  ],
  "lesson-kanji-n5-aida": [
    { word: "時間", reading: "じかん", meaning: "Waktu / Durasi" },
    { word: "人間", reading: "にんげん", meaning: "Manusia" },
  ],
  "lesson-kanji-n5-shuu": [
    { word: "今週", reading: "こんしゅう", meaning: "Minggu ini" },
    { word: "来週", reading: "らいしゅう", meaning: "Minggu depan" },
  ],
  "lesson-kanji-n5-ue": [
    { word: "上手", reading: "じょうず", meaning: "Pandai / Mahir" },
    { word: "上がる", reading: "あがる", meaning: "Naik" },
  ],
  "lesson-kanji-n5-shita": [
    { word: "下手", reading: "へた", meaning: "Kurang mahir" },
    { word: "地下", reading: "ちか", meaning: "Bawah tanah" },
  ],
  "lesson-kanji-n5-naka": [
    { word: "中国", reading: "ちゅうごく", meaning: "Tiongkok" },
    { word: "一日中", reading: "いちにちじゅう", meaning: "Sepanjang hari" },
  ],
  "lesson-kanji-n5-soto": [
    { word: "外国", reading: "がいこく", meaning: "Luar negeri" },
    { word: "外国人", reading: "がいこくじん", meaning: "Orang asing" },
  ],
  "lesson-kanji-n5-migi": [
    { word: "右手", reading: "みぎて", meaning: "Tangan kanan" },
    { word: "右側", reading: "みぎがわ", meaning: "Sisi kanan" },
  ],
  "lesson-kanji-n5-hidari": [
    { word: "左手", reading: "ひだりて", meaning: "Tangan kiri" },
    { word: "左側", reading: "ひだりがわ", meaning: "Sisi kiri" },
  ],
  "lesson-kanji-n5-higashi": [
    { word: "東京", reading: "とうきょう", meaning: "Tokyo" },
    { word: "東口", reading: "ひがしぐち", meaning: "Pintu timur" },
  ],
  "lesson-kanji-n5-nishi": [
    { word: "西口", reading: "にしぐち", meaning: "Pintu barat" },
    { word: "関西", reading: "かんさい", meaning: "Wilayah Kansai" },
  ],
  "lesson-kanji-n5-minami": [
    { word: "南口", reading: "みなみぐち", meaning: "Pintu selatan" },
    { word: "南国", reading: "なんごく", meaning: "Negara tropis / selatan" },
  ],
  "lesson-kanji-n5-kita": [
    { word: "北口", reading: "きたぐち", meaning: "Pintu utara" },
    { word: "北海道", reading: "ほっかいどう", meaning: "Hokkaido" },
  ],
  "lesson-kanji-n5-ko": [
    { word: "子ども", reading: "こども", meaning: "Anak-anak" },
    { word: "女の子", reading: "おんなのこ", meaning: "Anak perempuan" },
  ],
  "lesson-kanji-n5-onna": [
    { word: "女の人", reading: "おんなのひと", meaning: "Wanita" },
    { word: "女性", reading: "じょせい", meaning: "Perempuan" },
  ],
  "lesson-kanji-n5-otoko": [
    { word: "男の人", reading: "おとこのひと", meaning: "Pria" },
    { word: "男性", reading: "だんせい", meaning: "Laki-laki" },
  ],
  "lesson-kanji-n5-chichi": [
    { word: "お父さん", reading: "おとうさん", meaning: "Ayah" },
    { word: "父母", reading: "ふぼ", meaning: "Ayah dan ibu" },
  ],
  "lesson-kanji-n5-haha": [
    { word: "お母さん", reading: "おかあさん", meaning: "Ibu" },
    { word: "母国", reading: "ぼこく", meaning: "Negara asal" },
  ],
  "lesson-kanji-n5-tomo": [
    { word: "友達", reading: "ともだち", meaning: "Teman" },
    { word: "友人", reading: "ゆうじん", meaning: "Sahabat (formal)" },
  ],
  "lesson-kanji-n5-kuchi": [
    { word: "入口", reading: "いりぐち", meaning: "Pintu masuk" },
    { word: "出口", reading: "でぐち", meaning: "Pintu keluar" },
  ],
  "lesson-kanji-n5-me": [
    { word: "目薬", reading: "めぐすり", meaning: "Obat tetes mata" },
    { word: "目的", reading: "もくてき", meaning: "Tujuan" },
  ],
  "lesson-kanji-n5-mimi": [
    { word: "耳鼻科", reading: "じびか", meaning: "Klinik THT" },
    { word: "右耳", reading: "みぎみみ", meaning: "Telinga kanan" },
  ],
  "lesson-kanji-n5-te": [
    { word: "手紙", reading: "てがみ", meaning: "Surat" },
    { word: "切手", reading: "きって", meaning: "Prangko" },
  ],
  "lesson-kanji-n5-ashi": [
    { word: "足音", reading: "あしおと", meaning: "Suara langkah kaki" },
    { word: "遠足", reading: "えんそく", meaning: "Piknik / Kunjungan" },
  ],
  "lesson-kanji-n5-ki-spirit": [
    { word: "元気", reading: "げんき", meaning: "Sehat / Bersemangat" },
    { word: "天気", reading: "てんき", meaning: "Cuaca" },
  ],
  "lesson-kanji-n5-ten": [
    { word: "天気", reading: "てんき", meaning: "Cuaca" },
    { word: "天国", reading: "てんごく", meaning: "Surga" },
  ],
  "lesson-kanji-n5-ame": [
    { word: "大雨", reading: "おおあめ", meaning: "Hujan deras" },
    { word: "雨季", reading: "うき", meaning: "Musim hujan" },
  ],
  "lesson-kanji-n5-den": [
    { word: "電車", reading: "でんしゃ", meaning: "Kereta listrik" },
    { word: "電話", reading: "でんわ", meaning: "Telepon" },
  ],
  "lesson-kanji-n5-hana": [
    { word: "花火", reading: "はなび", meaning: "Kembang api" },
    { word: "花見", reading: "はなみ", meaning: "Menikmati bunga sakura" },
  ],
  "lesson-kanji-n5-sora": [
    { word: "青空", reading: "あおぞら", meaning: "Langit biru" },
    { word: "空港", reading: "くうこう", meaning: "Bandara" },
  ],
  "lesson-kanji-n5-sakana": [
    { word: "魚屋", reading: "さかなや", meaning: "Toko ikan" },
    { word: "金魚", reading: "きんぎょ", meaning: "Ikan mas koki" },
  ],
  "lesson-kanji-n5-kuni": [
    { word: "外国", reading: "がいこく", meaning: "Luar negeri" },
    { word: "国語", reading: "こくご", meaning: "Bahasa nasional" },
  ],
  "lesson-kanji-n5-hon": [
    { word: "日本", reading: "にほん", meaning: "Jepang" },
    { word: "本屋", reading: "ほんや", meaning: "Toko buku" },
  ],
  "lesson-kanji-n5-na": [
    { word: "名前", reading: "なまえ", meaning: "Nama" },
    { word: "有名", reading: "ゆうめい", meaning: "Terkenal" },
  ],
  "lesson-kanji-n5-go-lang": [
    { word: "日本語", reading: "にほんご", meaning: "Bahasa Jepang" },
    { word: "英語", reading: "えいご", meaning: "Bahasa Inggris" },
  ],
  "lesson-kanji-n5-gaku": [
    { word: "学校", reading: "がっこう", meaning: "Sekolah" },
    { word: "学生", reading: "がくせい", meaning: "Pelajar / Mahasiswa" },
  ],
  "lesson-kanji-n5-kou": [
    { word: "学校", reading: "がっこう", meaning: "Sekolah" },
    { word: "高校", reading: "こうこう", meaning: "SMA" },
  ],
  "lesson-kanji-n5-sei": [
    { word: "先生", reading: "せんせい", meaning: "Guru" },
    { word: "生活", reading: "せいかつ", meaning: "Kehidupan sehari-hari" },
  ],
  "lesson-kanji-n5-kuruma": [
    { word: "電車", reading: "でんしゃ", meaning: "Kereta listrik" },
    { word: "自転車", reading: "じてんしゃ", meaning: "Sepeda" },
  ],
  "lesson-kanji-n5-eki": [
    { word: "駅前", reading: "えきまえ", meaning: "Depan stasiun" },
    { word: "東京駅", reading: "とうきょうえき", meaning: "Stasiun Tokyo" },
  ],
  "lesson-kanji-n5-mise": [
    { word: "店員", reading: "てんいん", meaning: "Pegawai toko" },
    { word: "喫茶店", reading: "きっさてん", meaning: "Kedai kopi" },
  ],
  "lesson-kanji-n5-sha": [
    { word: "会社", reading: "かいしゃ", meaning: "Perusahaan" },
    { word: "神社", reading: "じんじゃ", meaning: "Kuil Shinto" },
  ],
  "lesson-kanji-n5-michi": [
    { word: "道路", reading: "どうろ", meaning: "Jalan raya" },
    { word: "近道", reading: "ちかみち", meaning: "Jalan pintas" },
  ],
  "lesson-kanji-n5-oo": [
    { word: "大きい", reading: "おおきい", meaning: "Besar" },
    { word: "大学", reading: "だいがく", meaning: "Universitas" },
  ],
  "lesson-kanji-n5-chii": [
    { word: "小さい", reading: "ちいさい", meaning: "Kecil" },
    { word: "小学校", reading: "しょうがっこう", meaning: "Sekolah dasar" },
  ],
  "lesson-kanji-n5-taka": [
    { word: "高い", reading: "たかい", meaning: "Tinggi / Mahal" },
    { word: "高校", reading: "こうこう", meaning: "SMA" },
  ],
  "lesson-kanji-n5-yasu": [
    { word: "安い", reading: "やすい", meaning: "Murah" },
    { word: "安心", reading: "あんしん", meaning: "Lega / Tenang" },
  ],
  "lesson-kanji-n5-atara": [
    { word: "新しい", reading: "あたらしい", meaning: "Baru" },
    { word: "新聞", reading: "しんぶん", meaning: "Surat kabar / Koran" },
  ],
  "lesson-kanji-n5-furu": [
    { word: "古い", reading: "ふるい", meaning: "Tua / Lama" },
    { word: "古本", reading: "ふるほん", meaning: "Buku bekas" },
  ],
  "lesson-kanji-n5-naga": [
    { word: "長い", reading: "ながい", meaning: "Panjang" },
    { word: "校長", reading: "こうちょう", meaning: "Kepala sekolah" },
  ],
  "lesson-kanji-n5-ooi": [
    { word: "多い", reading: "おおい", meaning: "Banyak" },
    { word: "多少", reading: "たしょう", meaning: "Sedikit banyak" },
  ],
  "lesson-kanji-n5-suku": [
    { word: "少ない", reading: "すくない", meaning: "Sedikit" },
    { word: "少し", reading: "すこし", meaning: "Sedikit / Sebentar" },
  ],
  "lesson-kanji-n5-shiro": [
    { word: "白い", reading: "しろい", meaning: "Putih" },
    { word: "白黒", reading: "しろくろ", meaning: "Hitam putih" },
  ],
  "lesson-kanji-n5-nani": [
    { word: "何時", reading: "なんじ", meaning: "Jam berapa" },
    { word: "何人", reading: "なんにん", meaning: "Berapa orang" },
  ],
  "lesson-kanji-n5-iku": [
    { word: "銀行", reading: "ぎんこう", meaning: "Bank" },
    { word: "旅行", reading: "りょこう", meaning: "Wisata / Perjalanan" },
  ],
  "lesson-kanji-n5-kuru": [
    { word: "来年", reading: "らいねん", meaning: "Tahun depan" },
    { word: "来週", reading: "らいしゅう", meaning: "Minggu depan" },
  ],
  "lesson-kanji-n5-deru": [
    { word: "出口", reading: "でぐち", meaning: "Pintu keluar" },
    { word: "出発", reading: "しゅっぱつ", meaning: "Keberangkatan" },
  ],
  "lesson-kanji-n5-hairu": [
    { word: "入口", reading: "いりぐち", meaning: "Pintu masuk" },
    { word: "入学", reading: "にゅうがく", meaning: "Masuk sekolah" },
  ],
  "lesson-kanji-n5-miru": [
    { word: "見る", reading: "みる", meaning: "Melihat" },
    { word: "意見", reading: "いけん", meaning: "Pendapat" },
  ],
  "lesson-kanji-n5-kiku": [
    { word: "聞く", reading: "きく", meaning: "Mendengar / Bertanya" },
    { word: "新聞", reading: "しんぶん", meaning: "Koran / Surat kabar" },
  ],
  "lesson-kanji-n5-yomu": [
    { word: "読む", reading: "よむ", meaning: "Membaca" },
    { word: "読書", reading: "どくしょ", meaning: "Membaca buku" },
  ],
  "lesson-kanji-n5-kaku": [
    { word: "書く", reading: "かく", meaning: "Menulis" },
    { word: "図書館", reading: "としょかん", meaning: "Perpustakaan" },
  ],
  "lesson-kanji-n5-hanasu": [
    { word: "電話", reading: "でんわ", meaning: "Telepon" },
    { word: "会話", reading: "かいわ", meaning: "Percakapan" },
  ],
  "lesson-kanji-n5-iu": [
    { word: "言う", reading: "いう", meaning: "Berkata" },
    { word: "言葉", reading: "ことば", meaning: "Kata / Bahasa" },
  ],
  "lesson-kanji-n5-taberu": [
    { word: "食べる", reading: "たべる", meaning: "Makan" },
    { word: "食堂", reading: "しょくどう", meaning: "Kantin / Ruang makan" },
  ],
  "lesson-kanji-n5-nomu": [
    { word: "飲む", reading: "のむ", meaning: "Minum" },
    { word: "飲み物", reading: "のみもの", meaning: "Minuman" },
  ],
  "lesson-kanji-n5-kau": [
    { word: "買う", reading: "かう", meaning: "Membeli" },
    { word: "買い物", reading: "かいもの", meaning: "Berbelanja" },
  ],
  "lesson-kanji-n5-yasumu": [
    { word: "休み", reading: "やすみ", meaning: "Libur / Istirahat" },
    { word: "夏休み", reading: "なつやすみ", meaning: "Liburan musim panas" },
  ],
  "lesson-kanji-n5-tatsu": [
    { word: "立つ", reading: "たつ", meaning: "Berdiri" },
    { word: "国立", reading: "こくりつ", meaning: "Negeri / Nasional" },
  ],
  "lesson-kanji-n5-au": [
    { word: "会う", reading: "あう", meaning: "Bertemu" },
    { word: "会社", reading: "かいしゃ", meaning: "Perusahaan" },
  ],

  // --- 6 Kanji Starter N3–N1 ---
  "lesson-kanji-n3-kaku": [
    { word: "確認", reading: "かくにん", meaning: "Konfirmasi" },
    { word: "確かめる", reading: "たしかめる", meaning: "Memastikan kembali" },
  ],
  "lesson-kanji-n3-kai": [
    { word: "解決", reading: "かいけつ", meaning: "Penyelesaian / Solusi" },
    { word: "理解", reading: "りかい", meaning: "Pemahaman" },
  ],
  "lesson-kanji-n2-ha": [
    { word: "把握", reading: "はあく", meaning: "Memahami secara menyeluruh" },
    { word: "把握する", reading: "はあくする", meaning: "Menguasai situasi" },
  ],
  "lesson-kanji-n2-i": [
    { word: "維持", reading: "いじ", meaning: "Pemeliharaan / Menjaga" },
    { word: "維持費", reading: "いじひ", meaning: "Biaya pemeliharaan" },
  ],
  "lesson-kanji-n1-mou": [
    { word: "網羅", reading: "もうら", meaning: "Mencakup seluruhnya" },
    { word: "網羅的", reading: "もうらてき", meaning: "Komprehensif" },
  ],
  "lesson-kanji-n1-sui": [
    { word: "遂行", reading: "すいこう", meaning: "Pelaksanaan tuntas" },
    { word: "完遂", reading: "かんすい", meaning: "Menyelesaikan sempurna" },
  ],
};
