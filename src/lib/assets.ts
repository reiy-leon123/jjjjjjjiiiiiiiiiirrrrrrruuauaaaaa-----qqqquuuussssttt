import {
  type CharacterGender,
  HERO_IDS,
  type HeroId,
  type JlptLevel,
} from "@/db/schema";
import { resolveAssetUrl } from "./asset-url";
import heroSpritesGenerated from "./hero-sprites.generated.json";
import type { CharacterSpriteManifest } from "./sprite-manifest";

export interface CharacterAssetProfile {
  gender: CharacterGender;
  codeName: string;
  title: string;
  genderLabel: string;
  portrait: string | null;
  targetPortraitPath: string;
  description: string;
}

export interface HeroAssetProfile {
  id: HeroId;
  gender: CharacterGender;
  codeName: string;
  title: string;
  genderLabel: string;
  isChibi: boolean;
  emblemKanji: string;
  accentHex: string;
  borderClass: string;
  gradientClass: string;
  badgeClass: string;
  portrait: string | null;
  targetPortraitPath: string;
  description: string;
  skillName: string;
  skillJp: string;
  skillSummary: string;
}

export function getHeroGender(heroId: HeroId): CharacterGender {
  return heroId === "yuki" || heroId === "onmyouji" ? "female" : "male";
}

/**
 * Menormalkan heroId dari database / JWT / rekaman lama.
 * Melindungi akun lama Yuki (`gender = "female"`, default DB `hero_id = "kenji"`)
 * agar tidak berubah menjadi Kenji.
 */
export function resolveHeroId(
  heroId?: string | null,
  gender?: CharacterGender | null,
): HeroId {
  if (heroId && (HERO_IDS as readonly string[]).includes(heroId)) {
    const valid = heroId as HeroId;
    if (valid === "kenji" && gender === "female") {
      return "yuki";
    }
    return valid;
  }
  return gender === "female" ? "yuki" : "kenji";
}

const EMPTY_HERO_SPRITE_MANIFEST: CharacterSpriteManifest = {
  portrait: null,
  idle: [],
  run: [],
  attack: [],
  hurt: [],
  jump: [],
  skill: [],
  fx: [],
};

export function getHeroSpriteManifest(heroId: HeroId): CharacterSpriteManifest {
  const raw = (
    heroSpritesGenerated as Partial<Record<HeroId, CharacterSpriteManifest>>
  )[heroId];
  if (!raw) return EMPTY_HERO_SPRITE_MANIFEST;
  const mapUrl = (p: string) => resolveAssetUrl(p);
  return {
    portrait: raw.portrait ? mapUrl(raw.portrait) : null,
    idle: (raw.idle ?? []).map(mapUrl),
    run: (raw.run ?? []).map(mapUrl),
    attack: (raw.attack ?? []).map(mapUrl),
    hurt: (raw.hurt ?? []).map(mapUrl),
    jump: (raw.jump ?? []).map(mapUrl),
    skill: (raw.skill ?? []).map(mapUrl),
    fx: (raw.fx ?? []).map(mapUrl),
  };
}

function resolveHeroPortrait(heroId: HeroId): string | null {
  const raw = (
    heroSpritesGenerated as Partial<Record<HeroId, CharacterSpriteManifest>>
  )[heroId];
  return raw?.portrait ? resolveAssetUrl(raw.portrait) : null;
}

export const HERO_PROFILES: Record<HeroId, HeroAssetProfile> = {
  kenji: {
    id: "kenji",
    gender: "male",
    codeName: "Kenji",
    title: "Pendekar Pedang",
    genderLabel: "Laki-laki",
    isChibi: false,
    emblemKanji: "剣",
    accentHex: "#e11d48",
    borderClass: "border-crimson-500/40",
    gradientClass: "from-crimson-500/15 via-night-850 to-night-950",
    badgeClass: "border-rose-400/40 bg-rose-500/15 text-rose-200",
    portrait: resolveHeroPortrait("kenji"),
    targetPortraitPath: resolveAssetUrl("/character/male/male.webp"),
    description:
      "Gesit, penuh semangat, dan siap menaklukkan jalur Nihongo dengan tebasan katana cepat.",
    skillName: "Iaijutsu: Tebasan Kilat",
    skillJp: "居合斬り",
    skillSummary: "Damage burst 2.2× ATK menembus pertahanan",
  },
  yuki: {
    id: "yuki",
    gender: "female",
    codeName: "Yuki",
    title: "Penjelajah / Kunoichi",
    genderLabel: "Perempuan",
    isChibi: false,
    emblemKanji: "雪",
    accentHex: "#818cf8",
    borderClass: "border-indigo-400/40",
    gradientClass: "from-indigo-500/20 via-night-850 to-night-950",
    badgeClass: "border-indigo-400/40 bg-indigo-500/15 text-indigo-200",
    portrait: resolveHeroPortrait("yuki"),
    targetPortraitPath: resolveAssetUrl("/character/female/female.webp"),
    description:
      "Tenang, cermat membaca pola huruf, dan tajam mengeksekusi serangan bayangan secepat kilat.",
    skillName: "Shunpo: Badai Bayangan",
    skillJp: "瞬歩・影嵐",
    skillSummary: "Damage 1.8× ATK + bonus +4 detik giliran berikut",
  },
  fist: {
    id: "fist",
    gender: "male",
    codeName: "Ryuji",
    title: "Petarung Tangan Kosong",
    genderLabel: "Laki-laki",
    isChibi: false,
    emblemKanji: "拳",
    accentHex: "#f97316",
    borderClass: "border-orange-400/45",
    gradientClass: "from-orange-500/20 via-night-850 to-night-950",
    badgeClass: "border-orange-400/40 bg-orange-500/15 text-orange-200",
    portrait: resolveHeroPortrait("fist"),
    targetPortraitPath: resolveAssetUrl("/character/fist/fist.webp"),
    description:
      "Petarung bersemangat baja yang mengandalkan tinju naga untuk menembus pertahanan dan menahan serangan.",
    skillName: "Ryuuken: Tinju Naga",
    skillJp: "龍拳",
    skillSummary: "Damage 1.9× ATK + Guard Break (-50% damage musuh)",
  },
  onmyouji: {
    id: "onmyouji",
    gender: "female",
    codeName: "Hana",
    title: "Ahli Jimat Yin-Yang",
    genderLabel: "Perempuan · Chibi",
    isChibi: true,
    emblemKanji: "符",
    accentHex: "#a855f7",
    borderClass: "border-purple-400/45",
    gradientClass: "from-purple-500/20 via-night-850 to-night-950",
    badgeClass: "border-purple-400/40 bg-purple-500/15 text-purple-200",
    portrait: resolveHeroPortrait("onmyouji"),
    targetPortraitPath: resolveAssetUrl("/character/onmyouji/onmyouji.webp"),
    description:
      "Onmyouji ceria bergaya chibi yang memanggil segel roh ofuda untuk menyerang sekaligus memulihkan diri.",
    skillName: "Ofuda: Segel Roh Yin-Yang",
    skillJp: "陰陽霊符",
    skillSummary: "Damage 1.75× ATK + pulihkan +20% Max HP",
  },
};

export const HERO_LIST: readonly HeroAssetProfile[] = HERO_IDS.map(
  (id) => HERO_PROFILES[id],
);

export function getHeroProfile(
  heroId?: string | null,
  gender?: CharacterGender | null,
): HeroAssetProfile {
  return HERO_PROFILES[resolveHeroId(heroId, gender)];
}

export const CHARACTER_ASSETS: Record<CharacterGender, CharacterAssetProfile> =
  {
    male: {
      gender: "male",
      codeName: HERO_PROFILES.kenji.codeName,
      title: HERO_PROFILES.kenji.title,
      genderLabel: HERO_PROFILES.kenji.genderLabel,
      portrait: HERO_PROFILES.kenji.portrait,
      targetPortraitPath: HERO_PROFILES.kenji.targetPortraitPath,
      description: HERO_PROFILES.kenji.description,
    },
    female: {
      gender: "female",
      codeName: HERO_PROFILES.yuki.codeName,
      title: HERO_PROFILES.yuki.title,
      genderLabel: HERO_PROFILES.yuki.genderLabel,
      portrait: HERO_PROFILES.yuki.portrait,
      targetPortraitPath: HERO_PROFILES.yuki.targetPortraitPath,
      description: HERO_PROFILES.yuki.description,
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

export type PlayerSpriteState =
  "idle" | "run" | "attack" | "hurt" | "jump" | "skill";

export interface SpriteStateFraming {
  /** Faktor skala agar tinggi visual karakter konsisten antar-state */
  scaleFactor: number;
  /** Rasio celah transparan di bawah kaki terhadap tinggi kanvas frame */
  bottomGapRatio: number;
}

/**
 * Normalisasi skala & posisi kaki berdasarkan bounding box aktual sprite di public/character/.
 * Mencegah karakter tiba-tiba membesar/mengecil atau melayang saat transisi idle <-> run <-> hurt <-> skill.
 */
export const HERO_ANIM_FRAMING: Record<
  HeroId,
  Record<PlayerSpriteState, SpriteStateFraming>
> = {
  kenji: {
    idle: { scaleFactor: 1.0, bottomGapRatio: 44 / 640 },
    run: { scaleFactor: 1.0, bottomGapRatio: 44 / 640 },
    attack: { scaleFactor: 1.04, bottomGapRatio: 44 / 640 },
    hurt: { scaleFactor: 1.02, bottomGapRatio: 44 / 640 },
    jump: { scaleFactor: 1.02, bottomGapRatio: 54 / 640 },
    skill: { scaleFactor: 1.06, bottomGapRatio: 44 / 640 },
  },
  yuki: {
    idle: { scaleFactor: 0.88, bottomGapRatio: 24 / 640 },
    run: { scaleFactor: 1.0, bottomGapRatio: 56 / 640 },
    attack: { scaleFactor: 1.04, bottomGapRatio: 56 / 640 },
    hurt: { scaleFactor: 1.22, bottomGapRatio: 90 / 640 },
    jump: { scaleFactor: 1.04, bottomGapRatio: 76 / 640 },
    skill: { scaleFactor: 1.06, bottomGapRatio: 56 / 640 },
  },
  fist: {
    idle: { scaleFactor: 1.0, bottomGapRatio: 44 / 640 },
    run: { scaleFactor: 1.0, bottomGapRatio: 44 / 640 },
    attack: { scaleFactor: 1.05, bottomGapRatio: 44 / 640 },
    hurt: { scaleFactor: 1.02, bottomGapRatio: 44 / 640 },
    jump: { scaleFactor: 1.02, bottomGapRatio: 54 / 640 },
    skill: { scaleFactor: 1.06, bottomGapRatio: 44 / 640 },
  },
  onmyouji: {
    idle: { scaleFactor: 0.86, bottomGapRatio: 44 / 640 },
    run: { scaleFactor: 0.86, bottomGapRatio: 44 / 640 },
    attack: { scaleFactor: 0.88, bottomGapRatio: 44 / 640 },
    hurt: { scaleFactor: 0.86, bottomGapRatio: 44 / 640 },
    jump: { scaleFactor: 0.88, bottomGapRatio: 52 / 640 },
    skill: { scaleFactor: 0.9, bottomGapRatio: 44 / 640 },
  },
};

export const PLAYER_ANIM_FRAMING: Record<
  CharacterGender,
  Record<PlayerSpriteState, SpriteStateFraming>
> = {
  male: HERO_ANIM_FRAMING.kenji,
  female: HERO_ANIM_FRAMING.yuki,
};

export const MV_BATTLER_COLS = 9;
export const MV_BATTLER_ROWS = 6;
export const COMPACT_BATTLER_COLS = 3;
export const COMPACT_BATTLER_ROWS = 4;

export interface FrameRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MvBattlerMotionRects {
  idle: FrameRect[];
  attack: FrameRect[];
  hurt: FrameRect[];
  dead: FrameRect[];
}

/** Deteksi sprite sheet ringkas 3x4 (12 frame aktif: idle, attack, hurt, dead) */
export function isCompactBattlerSheet(width: number, height: number): boolean {
  if (width < 384 || height < 512) return false;
  if (
    width % COMPACT_BATTLER_COLS !== 0 ||
    height % COMPACT_BATTLER_ROWS !== 0
  ) {
    return false;
  }
  const cellW = width / COMPACT_BATTLER_COLS;
  const cellH = height / COMPACT_BATTLER_ROWS;
  return Math.abs(cellW - cellH) <= 1;
}

/** Deteksi sprite sheet RPG Maker MV 9x6 (rasio 3:2, sel persegi, lebar minimal 576px) */
export function isMvBattlerSheet(width: number, height: number): boolean {
  if (width < 576 || height < 384) return false;
  if (width % MV_BATTLER_COLS !== 0 || height % MV_BATTLER_ROWS !== 0) {
    return false;
  }
  const cellW = width / MV_BATTLER_COLS;
  const cellH = height / MV_BATTLER_ROWS;
  return Math.abs(cellW - cellH) <= 1;
}

/** True jika tekstur adalah sheet monster animasi (3x4 ringkas atau 9x6 penuh RPG Maker MV) */
export function isAnimatedBattlerSheet(width: number, height: number): boolean {
  return (
    isCompactBattlerSheet(width, height) || isMvBattlerSheet(width, height)
  );
}

/**
 * Mengembalikan koordinat frame idle, attack, hurt, dead:
 * - Sheet ringkas 3x4: baris 0=idle, 1=attack, 2=hurt, 3=dead (kolom 0..2)
 * - Sheet penuh 9x6  : idle(r0 c0..2), attack(r0 c3..5), hurt(r4 c0..2), dead(r5 c6..8)
 */
export function getMvBattlerMotionRects(
  width: number,
  height: number,
): MvBattlerMotionRects {
  if (isCompactBattlerSheet(width, height)) {
    const cellW = Math.floor(width / COMPACT_BATTLER_COLS);
    const cellH = Math.floor(height / COMPACT_BATTLER_ROWS);
    const sliceCompactRow = (row: number): FrameRect[] =>
      Array.from({ length: 3 }, (_, idx) => ({
        x: idx * cellW,
        y: row * cellH,
        width: cellW,
        height: cellH,
      }));
    return {
      idle: sliceCompactRow(0),
      attack: sliceCompactRow(1),
      hurt: sliceCompactRow(2),
      dead: sliceCompactRow(3),
    };
  }

  const cellW = Math.floor(width / MV_BATTLER_COLS);
  const cellH = Math.floor(height / MV_BATTLER_ROWS);

  const sliceRow = (
    row: number,
    startCol: number,
    count: number,
  ): FrameRect[] =>
    Array.from({ length: count }, (_, idx) => ({
      x: (startCol + idx) * cellW,
      y: row * cellH,
      width: cellW,
      height: cellH,
    }));

  return {
    idle: sliceRow(0, 0, 3),
    attack: sliceRow(0, 3, 3),
    hurt: sliceRow(4, 0, 3),
    dead: sliceRow(5, 6, 3),
  };
}

export const JLPT_ZONE_META: Record<
  JlptLevel,
  {
    label: string;
    subtitle: string;
    rankTag: string;
    cefrTag: string;
    accentClass: string;
  }
> = {
  N5: {
    label: "Desa Awal",
    subtitle: "Hiragana, Katakana, Kanji & kosakata dasar",
    rankTag: "Pemula",
    cefrTag: "CEFR A1",
    accentClass: "from-emerald-500/20 to-teal-500/5 border-emerald-500/35",
  },
  N4: {
    label: "Hutan Bambu",
    subtitle: "Kosakata harian & pola kalimat dasar",
    rankTag: "Dasar Lanjut",
    cefrTag: "CEFR A2",
    accentClass: "from-sky-500/20 to-cyan-500/5 border-sky-500/35",
  },
  N3: {
    label: "Kuil Kabut",
    subtitle: "Kanji menengah & nuansa percakapan",
    rankTag: "Menengah",
    cefrTag: "CEFR A2–B1",
    accentClass: "from-amber-500/20 to-orange-500/5 border-amber-500/35",
  },
  N2: {
    label: "Kastel Senja",
    subtitle: "Tata bahasa formal & bacaan kompleks",
    rankTag: "Mahir",
    cefrTag: "CEFR B1–B2",
    accentClass: "from-rose-500/20 to-crimson-500/5 border-rose-500/35",
  },
  N1: {
    label: "Puncak Aruji",
    subtitle: "Kanji tingkat tinggi & ekspresi halus",
    rankTag: "Master",
    cefrTag: "CEFR B2–C1",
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

/** Path ikon aset item Toko & koin yang telah dioptimasi ke public/items/*.webp */
export const ITEM_ICON_ASSETS: Record<string, string> = {
  "item-weapon-bokken": "/items/item-weapon-bokken.webp",
  "item-weapon-wakizashi": "/items/item-weapon-wakizashi.webp",
  "item-weapon-katana": "/items/item-weapon-katana.webp",
  "item-weapon-masamune": "/items/item-weapon-masamune.webp",
  "item-armor-haori": "/items/item-armor-haori.webp",
  "item-armor-do": "/items/item-armor-do.webp",
  "item-armor-yoroi": "/items/item-armor-yoroi.webp",
  "item-armor-shogun": "/items/item-armor-shogun.webp",
  "item-consumable-onigiri": "/items/item-consumable-onigiri.webp",
  "item-consumable-time-scroll": "/items/item-consumable-time-scroll.webp",
  "item-consumable-furigana-glasses":
    "/items/item-consumable-furigana-glasses.webp",
};

export const COIN_ICON_ASSET = resolveAssetUrl("/items/coin.webp");

export function getShopItemIcon(itemId: string): string | null {
  const iconPath = ITEM_ICON_ASSETS[itemId];
  return iconPath ? resolveAssetUrl(iconPath) : null;
}
