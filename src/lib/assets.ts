import type { CharacterGender, JlptLevel } from "@/db/schema";

export interface CharacterAssetProfile {
  gender: CharacterGender;
  codeName: string;
  title: string;
  genderLabel: string;
  portrait: string | null;
  targetPortraitPath: string;
  description: string;
}

export const CHARACTER_ASSETS: Record<CharacterGender, CharacterAssetProfile> =
  {
    male: {
      gender: "male",
      codeName: "Kenji",
      title: "Pendekar Muda",
      genderLabel: "Laki-laki",
      portrait: "/character/male/male.webp",
      targetPortraitPath: "/character/male/male.webp",
      description:
        "Gesit, penuh semangat, dan siap menaklukkan jalur Nihongo dengan bokken andalannya.",
    },
    female: {
      gender: "female",
      codeName: "Yuki",
      title: "Penjelajah Senja",
      genderLabel: "Perempuan",
      portrait: "/character/female/female.webp",
      targetPortraitPath: "/character/female/female.webp",
      description:
        "Tenang, cermat membaca pola huruf, dan tajam mengeksekusi serangan jawaban cepat.",
    },
  };

/** Path frame animasi Kenji & Yuki yang tersedia di public/character/ untuk Fase 2 PixiJS */
export const KENJI_SPRITE_FRAMES = {
  idle: [
    "/character/male/male_idle1.webp",
    "/character/male/male_idle2.webp",
    "/character/male/male_idle3.webp",
    "/character/male/male_idle4.webp",
  ],
  run: [
    "/character/male/male_run1.webp",
    "/character/male/male_run2.webp",
    "/character/male/male_run3.webp",
    "/character/male/male_run4.webp",
  ],
  attack: [
    "/character/male/male_att1.webp",
    "/character/male/male_att2.webp",
    "/character/male/male_att3.webp",
    "/character/male/male_att4.webp",
  ],
  hurt: ["/character/male/male_hurt1.webp", "/character/male/male_hurt2.webp"],
  jump: ["/character/male/male_jump.webp"],
} as const;

export const YUKI_SPRITE_FRAMES = {
  idle: [
    "/character/female/female_idle1.webp",
    "/character/female/female_idle2.webp",
    "/character/female/female_idle3.webp",
    "/character/female/female_idle4.webp",
  ],
  run: [
    "/character/female/female_run1.webp",
    "/character/female/female_run2.webp",
    "/character/female/female_run3.webp",
    "/character/female/female_run4.webp",
    "/character/female/female_run5.webp",
    "/character/female/female_run6.webp",
  ],
  attack: [
    "/character/female/female_att1.webp",
    "/character/female/female_att2.webp",
    "/character/female/female_att3.webp",
    "/character/female/female_att4.webp",
  ],
  hurt: [
    "/character/female/female_hurt1.webp",
    "/character/female/female_hurt2.webp",
  ],
  jump: [
    "/character/female/female_jump1.webp",
    "/character/female/female_jump2.webp",
  ],
} as const;

export const JLPT_ZONE_META: Record<
  JlptLevel,
  {
    label: string;
    subtitle: string;
    rankTag: string;
    accentClass: string;
  }
> = {
  N5: {
    label: "Desa Awal",
    subtitle: "Hiragana, Katakana, Kanji & kosakata dasar",
    rankTag: "Pemula",
    accentClass: "from-emerald-500/20 to-teal-500/5 border-emerald-500/35",
  },
  N4: {
    label: "Hutan Bambu",
    subtitle: "Kosakata harian & pola kalimat dasar",
    rankTag: "Dasar Lanjut",
    accentClass: "from-sky-500/20 to-cyan-500/5 border-sky-500/35",
  },
  N3: {
    label: "Kuil Kabut",
    subtitle: "Kanji menengah & nuansa percakapan",
    rankTag: "Menengah",
    accentClass: "from-amber-500/20 to-orange-500/5 border-amber-500/35",
  },
  N2: {
    label: "Kastel Senja",
    subtitle: "Tata bahasa formal & bacaan kompleks",
    rankTag: "Mahir",
    accentClass: "from-rose-500/20 to-crimson-500/5 border-rose-500/35",
  },
  N1: {
    label: "Puncak Aruji",
    subtitle: "Kanji tingkat tinggi & ekspresi halus",
    rankTag: "Master",
    accentClass: "from-purple-500/20 to-fuchsia-500/5 border-purple-500/35",
  },
};

export interface StagePalette {
  skyTop: number;
  skyBottom: number;
  moon: number;
  mountainFar: number;
  mountainNear: number;
  tree: number;
  groundTop: number;
  groundBase: number;
  lantern: number;
  accentHex: string;
}

export const JLPT_STAGE_PALETTES: Record<JlptLevel, StagePalette> = {
  N5: {
    skyTop: 0x071222,
    skyBottom: 0x132b3d,
    moon: 0xfef3c7,
    mountainFar: 0x112536,
    mountainNear: 0x0d1f2e,
    tree: 0x0b2a26,
    groundTop: 0x1e463a,
    groundBase: 0x0a161a,
    lantern: 0xfbbf24,
    accentHex: "#34d399",
  },
  N4: {
    skyTop: 0x071326,
    skyBottom: 0x142b47,
    moon: 0xe0f2fe,
    mountainFar: 0x11243c,
    mountainNear: 0x0f1f34,
    tree: 0x0f2e3a,
    groundTop: 0x1d404f,
    groundBase: 0x09131f,
    lantern: 0x38bdf8,
    accentHex: "#38bdf8",
  },
  N3: {
    skyTop: 0x150e20,
    skyBottom: 0x2d1d2d,
    moon: 0xfde68a,
    mountainFar: 0x251728,
    mountainNear: 0x1c1220,
    tree: 0x2a1a1f,
    groundTop: 0x452d26,
    groundBase: 0x130d15,
    lantern: 0xfb923c,
    accentHex: "#fb923c",
  },
  N2: {
    skyTop: 0x170918,
    skyBottom: 0x341127,
    moon: 0xfecdd3,
    mountainFar: 0x291023,
    mountainNear: 0x1e0c1b,
    tree: 0x260d18,
    groundTop: 0x421a27,
    groundBase: 0x140812,
    lantern: 0xf43f5e,
    accentHex: "#f43f5e",
  },
  N1: {
    skyTop: 0x0f071f,
    skyBottom: 0x291246,
    moon: 0xf5d0fe,
    mountainFar: 0x1f0d36,
    mountainNear: 0x160928,
    tree: 0x1d0e33,
    groundTop: 0x351a54,
    groundBase: 0x0c0519,
    lantern: 0xe879f9,
    accentHex: "#c084fc",
  },
};
