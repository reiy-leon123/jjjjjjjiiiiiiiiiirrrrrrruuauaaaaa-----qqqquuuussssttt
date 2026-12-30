export type CreatorCreditCategory = "visual" | "audio" | "data";

export interface CreditLink {
  label: string;
  url: string;
}

export interface CreatorCredit {
  id: string;
  category: CreatorCreditCategory;
  name: string;
  nativeName?: string;
  role: string;
  assetsUsed: string;
  creatorUrl: string;
  extraLinks?: readonly CreditLink[];
  licenseLabel: string;
  licenseUrl: string;
  officialAttribution?: string;
}

export interface OpenSourceLibrary {
  name: string;
  role: string;
  license: string;
  url: string;
}

export const CREDIT_CATEGORY_META: Record<
  CreatorCreditCategory,
  { title: string; shortTitle: string; description: string }
> = {
  visual: {
    title: "Visual & Ilustrasi",
    shortTitle: "Visual & Ilustrasi",
    description:
      "Sprite monster & boss, background parallax 5 zona, ikon RPG, serta ilustrasi karakter utama.",
  },
  audio: {
    title: "Musik, SFX & Suara Pelafalan",
    shortTitle: "Musik, SFX & Suara",
    description:
      "Musik latar (BGM), efek suara pertarungan & UI, ambience zona, jingle, suara karakter, dan pelafalan Dojo.",
  },
  data: {
    title: "Data Urutan Guratan Kanji",
    shortTitle: "Data Guratan",
    description:
      "Kurva vektor SVG presisi untuk panduan urutan guratan Hiragana, Katakana, dan Kanji di Dojo.",
  },
};

/**
 * Daftar kreator & sumber aset yang AKTIF dipakai di build produksi Aruji Quest.
 * Catatan: Paket mentah di `public/` yang belum dipakai produksi (mis. Park Eusung / Redfinkl
 * di `public/items/weapon-armor-dark-fantasy/` dan Pipoya di `public/monsters/pipoya/`)
 * sengaja tidak dicantumkan dulu — wajib ditambahkan ke array ini apabila suatu saat dipromosikan
 * ke produksi.
 */
export const CREATOR_CREDITS: readonly CreatorCredit[] = [
  {
    id: "aekashics",
    category: "visual",
    name: "Ækashics",
    nativeName: "Ækashics Librarium",
    role: "Sprite Monster & Boss (N5–N1)",
    assetsUsed:
      "Sprite monster dan boss statis maupun animasi yang tampil di arena petualangan JLPT N5 hingga N1.",
    creatorUrl: "https://www.akashics.moe/",
    extraLinks: [
      { label: "itch.io", url: "https://aekashics.itch.io/" },
      { label: "Patreon", url: "https://www.patreon.com/aekashics" },
    ],
    licenseLabel: "Ækashics Terms of Use",
    licenseUrl: "https://www.akashics.moe/terms-of-use/",
  },
  {
    id: "craftpix",
    category: "visual",
    name: "CraftPix",
    role: "Background Parallax 5 Zona & Ikon RPG",
    assetsUsed:
      "Latar arena parallax 2.5D (Desa Awal s.d. Puncak Aruji) serta ikon Wakizashi, Katana, Gulungan Waktu, dan Koin (paket Freebies & aset grafis).",
    creatorUrl: "https://craftpix.net/",
    extraLinks: [
      { label: "Freebies", url: "https://craftpix.net/freebies/" },
      { label: "itch.io", url: "https://craftpix.itch.io/" },
    ],
    licenseLabel: "CraftPix File Licenses",
    licenseUrl: "https://craftpix.net/file-licenses/",
  },
  {
    id: "gemini-visual",
    category: "visual",
    name: "Ilustrasi Kustom (Google Gemini)",
    role: "Karakter Utama & Ikon Item Jepang",
    assetsUsed:
      "Sprite & portrait Kenji dan Yuki, serta 8 ikon item Jepang (Bokken, Masamune, Haori, Do, Yoroi, Shogun, Onigiri, Kacamata Furigana) berbantuan AI Google Gemini yang diolah ulang ke WebP transparan.",
    creatorUrl: "https://gemini.google.com/",
    licenseLabel: "Aset Kustom Berbantuan AI",
    licenseUrl: "https://policies.google.com/terms/generative-ai",
  },
  {
    id: "fluent-emoji",
    category: "visual",
    name: "Microsoft Fluent UI Emoji",
    role: "Ikon Emoji 3D Chat & Emote Multiplayer",
    assetsUsed:
      "48 ikon emoji 3D pilihan (ekspresi, aksi tim, RPG, dan budaya Jepang) yang diolah ke format WebP ringan untuk Global Chat, Room Chat, dan Emote Multiplayer.",
    creatorUrl: "https://github.com/microsoft/fluentui-emoji",
    licenseLabel: "MIT License",
    licenseUrl: "https://github.com/microsoft/fluentui-emoji/blob/main/LICENSE",
    officialAttribution:
      "Fluent UI Emoji © Microsoft Corporation (MIT License)",
  },
  {
    id: "peritune",
    category: "audio",
    name: "PeriTune",
    role: "Musik Latar (BGM)",
    assetsUsed:
      "BGM Hub (Sakuya), Dojo (Shizima), Eksplorasi (Michikusa 2), Pertarungan (Raid Ethnic), dan Boss Battle (Epic Battle).",
    creatorUrl: "https://peritune.com/",
    licenseLabel: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    officialAttribution: "Music: PeriTune (CC BY 4.0)",
  },
  {
    id: "soundeffect-lab",
    category: "audio",
    name: "Sound Effect Lab",
    nativeName: "効果音ラボ",
    role: "Efek Suara, Ambience & Suara Karakter/Announcer",
    assetsUsed:
      "SFX pedang, serangan, tameng, UI, koin, ambience 5 zona JLPT, suara tempur Kenji & Yuki, serta suara announcer kuis & simpan data.",
    creatorUrl: "https://soundeffect-lab.info/",
    licenseLabel: "Gratis Komersial (Terms of Use)",
    licenseUrl: "https://soundeffect-lab.info/agreement/",
  },
  {
    id: "maoudamashii",
    category: "audio",
    name: "MaouDamashii",
    nativeName: "魔王魂",
    role: "Jingle Kemenangan & Level Up",
    assetsUsed:
      "Jingle Victory, Stage Clear (Boss Defeated), Defeat, dan Level Up.",
    creatorUrl: "https://maou.audio/",
    licenseLabel: "Gratis Komersial (Terms of Use)",
    licenseUrl: "https://maou.audio/rule/",
    officialAttribution: "音楽：魔王魂",
  },
  {
    id: "microsoft-azure-speech",
    category: "audio",
    name: "Microsoft Azure AI Speech",
    nativeName: "NanamiNeural, DaichiNeural & AoiNeural",
    role: "Audio Pelafalan Dewasa (Wanita & Pria) & Contoh Chibi",
    assetsUsed:
      "Pelafalan statis 2 × 1.071 berkas materi utama serta contoh kata & kalimat Dojo (4.613 bacaan unik) untuk paket Wanita Dewasa (ja-JP-NanamiNeural, default) dan Pria Dewasa (ja-JP-DaichiNeural), serta contoh kata & kalimat paket Chibi Anime (ja-JP-AoiNeural).",
    creatorUrl:
      "https://azure.microsoft.com/products/ai-services/text-to-speech",
    licenseLabel: "Microsoft Online Services Terms",
    licenseUrl:
      "https://www.microsoft.com/licensing/terms/product/ForOnlineServices/all",
  },
  {
    id: "aivisspeech",
    category: "audio",
    name: "AivisSpeech · Model まお (ex-Anneli)",
    nativeName: "Aivis Project",
    role: "Audio Pelafalan Chibi Anime Dojo",
    assetsUsed:
      "Pelafalan statis 1.071 berkas Hiragana, Katakana, dan Kanji JLPT N5–N1 untuk paket suara Chibi Anime (model まお / ex-Anneli — Normal, MP3 mono 24 kHz).",
    creatorUrl: "https://aivis-project.com/",
    extraLinks: [
      {
        label: "Model まお / Anneli (AivisHub)",
        url: "https://hub.aivis-project.com/aivm-models/a59cb814-0083-4369-8542-f51a29e72af7",
      },
    ],
    licenseLabel: "ACML 1.0 (Bebas Komersial)",
    licenseUrl: "https://github.com/Aivis-Project/ACML/blob/master/ACML-1.0.md",
    officialAttribution:
      "AivisSpeech · Model Suara まお / ex-Anneli (ACML 1.0)",
  },
  {
    id: "kanjivg",
    category: "data",
    name: "KanjiVG",
    nativeName: "Ulrich Apel",
    role: "Data Vektor SVG Urutan Guratan",
    assetsUsed:
      "Kurva Bézier SVG urutan guratan seluruh materi Hiragana, Katakana, dan Kanji di Kanvas Menulis Dojo.",
    creatorUrl: "https://kanjivg.tagaini.net/",
    extraLinks: [
      {
        label: "GitHub KanjiVG",
        url: "https://github.com/KanjiVG/kanjivg",
      },
    ],
    licenseLabel: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    officialAttribution: "KanjiVG oleh Ulrich Apel (CC BY-SA 3.0)",
  },
];

export const OPEN_SOURCE_LIBRARIES: readonly OpenSourceLibrary[] = [
  {
    name: "Next.js",
    role: "Framework Web App",
    license: "MIT",
    url: "https://nextjs.org/",
  },
  {
    name: "PixiJS v8",
    role: "Engine Game 2D WebGL/WebGPU",
    license: "MIT",
    url: "https://pixijs.com/",
  },
  {
    name: "Howler.js",
    role: "Pemutar Audio Web",
    license: "MIT",
    url: "https://howlerjs.com/",
  },
  {
    name: "Drizzle ORM",
    role: "ORM Database TypeScript",
    license: "Apache 2.0",
    url: "https://orm.drizzle.team/",
  },
  {
    name: "Better Auth",
    role: "Sistem Autentikasi",
    license: "MIT",
    url: "https://www.better-auth.com/",
  },
  {
    name: "ts-fsrs",
    role: "Algoritma Spaced Repetition",
    license: "MIT",
    url: "https://github.com/open-spaced-repetition/ts-fsrs",
  },
  {
    name: "Lucide Icons",
    role: "Ikon Antarmuka",
    license: "ISC",
    url: "https://lucide.dev/",
  },
];

export const LEGAL_DISCLAIMERS: readonly string[] = [
  "JLPT (Japanese-Language Proficiency Test) adalah merek dagang terdaftar milik The Japan Foundation dan Japan Educational Exchanges and Services (JEES). Aruji Quest adalah aplikasi latihan bahasa Jepang independen dan tidak berafiliasi dengan, disponsori oleh, atau disahkan oleh penyelenggara resmi JLPT.",
  "Hak cipta seluruh gambar, musik, efek suara, model suara, dan data guratan tetap berada pada masing-masing kreator. Berkas aset mentah dan bobot model suara (seperti .aivm/.aivmx) tidak didistribusikan ulang dari aplikasi ini. Audio pelafalan AivisSpeech · Model まお / ex-Anneli (ACML 1.0) digunakan semata untuk edukasi bahasa Jepang dan bukan merupakan pernyataan resmi pengisi suara maupun pembuat model.",
];
