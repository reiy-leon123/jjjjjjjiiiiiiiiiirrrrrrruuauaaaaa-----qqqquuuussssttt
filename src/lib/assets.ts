import type { CharacterGender, JlptLevel } from "@/db/schema";
import { resolveAssetUrl } from "./asset-url";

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
      portrait: resolveAssetUrl("/character/male/male.webp"),
      targetPortraitPath: resolveAssetUrl("/character/male/male.webp"),
      description:
        "Gesit, penuh semangat, dan siap menaklukkan jalur Nihongo dengan bokken andalannya.",
    },
    female: {
      gender: "female",
      codeName: "Yuki",
      title: "Penjelajah Senja",
      genderLabel: "Perempuan",
      portrait: resolveAssetUrl("/character/female/female.webp"),
      targetPortraitPath: resolveAssetUrl("/character/female/female.webp"),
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

export type PlayerSpriteState = "idle" | "run" | "attack" | "hurt" | "jump";

export interface SpriteStateFraming {
  /** Faktor skala agar tinggi visual karakter konsisten antar-state */
  scaleFactor: number;
  /** Rasio celah transparan di bawah kaki terhadap tinggi kanvas frame */
  bottomGapRatio: number;
}

/**
 * Normalisasi skala & posisi kaki berdasarkan bounding box aktual sprite di public/character/.
 * Mencegah karakter tiba-tiba membesar/mengecil atau melayang saat transisi idle <-> run <-> hurt.
 */
export const PLAYER_ANIM_FRAMING: Record<
  CharacterGender,
  Record<PlayerSpriteState, SpriteStateFraming>
> = {
  male: {
    idle: { scaleFactor: 1.0, bottomGapRatio: 44 / 640 },
    run: { scaleFactor: 1.0, bottomGapRatio: 44 / 640 },
    attack: { scaleFactor: 1.04, bottomGapRatio: 44 / 640 },
    hurt: { scaleFactor: 1.02, bottomGapRatio: 44 / 640 },
    jump: { scaleFactor: 1.02, bottomGapRatio: 54 / 640 },
  },
  female: {
    idle: { scaleFactor: 0.88, bottomGapRatio: 24 / 640 },
    run: { scaleFactor: 1.0, bottomGapRatio: 56 / 640 },
    attack: { scaleFactor: 1.04, bottomGapRatio: 56 / 640 },
    hurt: { scaleFactor: 1.22, bottomGapRatio: 90 / 640 },
    jump: { scaleFactor: 1.04, bottomGapRatio: 76 / 640 },
  },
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
