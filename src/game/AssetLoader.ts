"use client";

import {
  type Application,
  Assets,
  Graphics,
  Rectangle,
  Texture,
} from "pixi.js";
import type { CharacterGender, HeroId, JlptLevel } from "@/db/schema";
import { resolveAssetUrl } from "@/lib/asset-url";
import {
  type FrameRect,
  getMvBattlerMotionRects,
  isAnimatedBattlerSheet,
  JLPT_STAGE_PALETTES,
  resolveHeroId,
  type StagePalette,
} from "@/lib/assets";
import type { MonsterTier } from "@/lib/combat";
import type { AdventureAssetManifest } from "@/lib/sprite-manifest";

/**
 * Penghitung referensi per URL tekstur yang dimuat via PIXI.Assets.load()
 * agar `Assets.unload()` benar-benar membebaskan VRAM saat keluar/ganti zona
 * tanpa merusak tekstur yang sedang dipakai bersamaan (mis. saat Strict Mode).
 */
const loadedAssetRefCounts = new Map<string, number>();

async function acquireTexture(
  rawUrl: string,
  ownedUrls: Set<string>,
): Promise<Texture | null> {
  const resolved = resolveAssetUrl(rawUrl);
  if (!resolved) return null;
  try {
    const tex = (await Assets.load(resolved)) as Texture;
    if (!ownedUrls.has(resolved)) {
      ownedUrls.add(resolved);
      loadedAssetRefCounts.set(
        resolved,
        (loadedAssetRefCounts.get(resolved) ?? 0) + 1,
      );
    }
    return tex;
  } catch {
    // Tekstur eksternal opsional tidak tersedia; fallback prosedural akan dipakai
    return null;
  }
}

async function acquireTextures(
  urls: readonly string[],
  ownedUrls: Set<string>,
): Promise<Texture[]> {
  const loaded = await Promise.all(
    urls.map((url) => acquireTexture(url, ownedUrls)),
  );
  return loaded.filter((t): t is Texture => t !== null);
}

export function releaseAcquiredUrls(urls: Iterable<string>): void {
  const toUnload: string[] = [];
  for (const resolved of urls) {
    const current = loadedAssetRefCounts.get(resolved) ?? 0;
    if (current <= 1) {
      loadedAssetRefCounts.delete(resolved);
      toUnload.push(resolved);
    } else {
      loadedAssetRefCounts.set(resolved, current - 1);
    }
  }
  for (const url of toUnload) {
    void Assets.unload(url).catch(() => {
      // Abaikan bila tekstur sudah lebih dulu dibuang dari cache global PixiJS
    });
  }
}

export interface LoadedPlayerFrames {
  idle: Texture[];
  run: Texture[];
  attack: Texture[];
  hurt: Texture[];
  jump: Texture[];
  skill: Texture[];
  fx: Texture[];
  hasDedicatedSkillFrames: boolean;
}

export interface LoadedMonsterFrames {
  idle: Texture[];
  attack: Texture[];
  hurt: Texture[];
  dead: Texture[];
  isAnimated: boolean;
}

export interface LoadedGameAssets {
  playerFrames: LoadedPlayerFrames;
  monsterFrames: LoadedMonsterFrames[];
  miniBossFrames: LoadedMonsterFrames[];
  captainFrames: LoadedMonsterFrames;
  bossFrames: LoadedMonsterFrames;
  bossFramesList: LoadedMonsterFrames[];
  parallaxTextures: {
    far: Texture;
    mid: Texture;
    ground: Texture;
  };
  toriiTexture: Texture;
  shrineTexture: Texture;
  loadMonsterForTier: (
    tier: MonsterTier,
    spriteIndex: number,
  ) => Promise<LoadedMonsterFrames>;
  releaseActiveMonster: () => void;
  disposeGenerated: () => void;
}

export interface LoadGameAssetsOptions {
  /** Muat spritesheet monster/boss secara lazy per encounter untuk hemat VRAM */
  lazyMonsters?: boolean;
  /** Lewati pembuatan tekstur prosedural parallax/torii/shrine bila tidak dipakai */
  skipEnvironment?: boolean;
}

export interface LoadedPlayerBundle {
  frames: LoadedPlayerFrames;
  dispose: () => void;
}

export async function loadPlayerOnlyAssets(
  app: Application,
  heroOrGender: HeroId | CharacterGender,
  characterManifest: AdventureAssetManifest["character"],
): Promise<LoadedPlayerBundle> {
  const heroId =
    heroOrGender === "male" || heroOrGender === "female"
      ? resolveHeroId(undefined, heroOrGender)
      : heroOrGender;
  const ownedUrls = new Set<string>();
  const generatedTextures: Texture[] = [];
  const track = (t: Texture): Texture => {
    generatedTextures.push(t);
    return t;
  };

  const [idleRaw, runRaw, attackRaw, hurtRaw, jumpRaw, skillRaw, fxRaw] =
    await Promise.all([
      acquireTextures(characterManifest.idle, ownedUrls),
      acquireTextures(characterManifest.run, ownedUrls),
      acquireTextures(characterManifest.attack, ownedUrls),
      acquireTextures(characterManifest.hurt, ownedUrls),
      acquireTextures(characterManifest.jump, ownedUrls),
      acquireTextures(characterManifest.skill ?? [], ownedUrls),
      acquireTextures(characterManifest.fx ?? [], ownedUrls),
    ]);

  const fallbackHero =
    idleRaw.length === 0
      ? track(createProceduralHeroTexture(app, heroId))
      : null;
  const idle = idleRaw.length > 0 ? idleRaw : [fallbackHero as Texture];
  const run = runRaw.length > 0 ? runRaw : idle;
  const attack = attackRaw.length > 0 ? attackRaw : idle;
  const hurt = hurtRaw.length > 0 ? hurtRaw : idle;
  const jump = jumpRaw.length > 0 ? jumpRaw : run;
  const skill = skillRaw.length > 0 ? skillRaw : attack;

  let disposed = false;
  return {
    frames: {
      idle,
      run,
      attack,
      hurt,
      jump,
      skill,
      fx: fxRaw,
      hasDedicatedSkillFrames: skillRaw.length > 0,
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      for (const tex of generatedTextures) {
        if (!tex.destroyed) tex.destroy(true);
      }
      releaseAcquiredUrls(ownedUrls);
      ownedUrls.clear();
    },
  };
}

function createProceduralHeroTexture(
  app: Application,
  heroId: HeroId,
): Texture {
  const g = new Graphics();

  if (heroId === "onmyouji") {
    // Proporsi Chibi Hana (kepala besar, jubah ungu-emas, jimat ofuda melayang)
    g.ellipse(48, 128, 22, 6).fill({ color: 0x000000, alpha: 0.42 });
    g.roundRect(36, 106, 9, 20, 4).fill(0x1e1b4b);
    g.roundRect(51, 106, 9, 20, 4).fill(0x1e1b4b);
    g.roundRect(26, 68, 44, 40, 10).fill(0x581c87);
    g.rect(45, 68, 6, 40).fill(0xfbbf24);
    g.roundRect(24, 66, 48, 6, 3).fill(0xec4899);
    // Kepala Chibi
    g.circle(48, 42, 23).fill(0xfef3c7);
    // Pita / Hiasan rambut merah-emas
    g.rect(25, 28, 46, 7).fill(0xc084fc);
    g.roundRect(62, 22, 12, 10, 3).fill(0xf43f5e);
    // Jimat ofuda emas melayang
    g.roundRect(74, 48, 12, 20, 2).fill(0xfef08a);
    g.rect(78, 52, 4, 12).fill(0xe11d48);
  } else if (heroId === "fist") {
    // Ryuji Petarung Tangan Kosong (gi tanpa lengan, sabuk & sarung tinju api-amber)
    g.ellipse(48, 128, 24, 6).fill({ color: 0x000000, alpha: 0.45 });
    g.roundRect(32, 96, 12, 30, 4).fill(0x1f2937);
    g.roundRect(52, 96, 12, 30, 4).fill(0x1f2937);
    g.roundRect(26, 52, 44, 48, 8).fill(0x27272a);
    g.rect(26, 82, 44, 7).fill(0xf97316);
    g.rect(45, 52, 6, 30).fill(0xfb923c);
    // Kepala & ikat kepala oranye
    g.circle(48, 34, 17).fill(0xfde68a);
    g.rect(31, 24, 34, 6).fill(0xf97316);
    // Kepalan tinju menyala
    g.circle(72, 68, 10).fill(0xf97316);
    g.circle(72, 68, 6).fill(0xfde047);
  } else {
    const cloakColor = heroId === "kenji" ? 0x1e293b : 0x312e81;
    const accentColor = heroId === "kenji" ? 0xe11d48 : 0x818cf8;

    // Bayangan kaki
    g.ellipse(48, 128, 22, 6).fill({ color: 0x000000, alpha: 0.45 });
    // Kaki
    g.roundRect(34, 96, 10, 30, 4).fill(0x0f172a);
    g.roundRect(52, 96, 10, 30, 4).fill(0x0f172a);
    // Tubuh / Haori
    g.roundRect(28, 52, 40, 48, 8).fill(cloakColor);
    g.rect(45, 52, 6, 48).fill(accentColor);
    // Kepala
    g.circle(48, 34, 17).fill(0xfde68a);
    // Ikat kepala
    g.rect(31, 24, 34, 6).fill(accentColor);
    // Senjata
    g.rect(66, 46, heroId === "kenji" ? 36 : 26, 5).fill(0xd6d3d1);
    g.rect(60, 43, 8, 11).fill(0xfbbf24);
  }

  const texture = app.renderer.generateTexture(g);
  g.destroy();
  return texture;
}

function createProceduralMonsterTexture(
  app: Application,
  accentColor: number,
  secondaryColor: number,
  variant: number,
): Texture {
  const g = new Graphics();

  // Bayangan dasar
  g.ellipse(64, 124, 36, 8).fill({ color: 0x000000, alpha: 0.45 });

  if (variant === 0) {
    // Slime Yokai / Spirit bulat bertanduk kecil
    g.circle(64, 86, 38).fill(secondaryColor);
    g.circle(64, 82, 33).fill(accentColor);
    g.ellipse(54, 70, 12, 7).fill({ color: 0xffffff, alpha: 0.25 });
    // Tanduk kecil
    g.moveTo(42, 56).lineTo(36, 34).lineTo(54, 50).closePath().fill(0xfde68a);
    g.moveTo(86, 56).lineTo(92, 34).lineTo(74, 50).closePath().fill(0xfde68a);
  } else if (variant === 1) {
    // Oni / Tanuki kekar bertopi
    g.roundRect(28, 48, 72, 72, 18).fill(secondaryColor);
    g.roundRect(34, 54, 60, 60, 14).fill(accentColor);
    // Tanduk Oni tajam
    g.moveTo(40, 50).lineTo(32, 22).lineTo(52, 46).closePath().fill(0xfef3c7);
    g.moveTo(88, 50).lineTo(96, 22).lineTo(76, 46).closePath().fill(0xfef3c7);
    // Sabuk emas
    g.rect(32, 94, 64, 8).fill(0xfbbf24);
  } else {
    // Tengu / Spirit melayang bersayap
    g.moveTo(64, 42)
      .lineTo(8, 22)
      .lineTo(24, 82)
      .closePath()
      .fill(secondaryColor);
    g.moveTo(64, 42)
      .lineTo(120, 22)
      .lineTo(104, 82)
      .closePath()
      .fill(secondaryColor);
    g.roundRect(36, 34, 56, 78, 24).fill(accentColor);
    g.rect(36, 72, 56, 12).fill({ color: 0x0f172a, alpha: 0.6 });
  }

  // Mata menyala menghadap ke kiri (ke arah karakter pemain)
  g.ellipse(50, 74, 7, 5).fill(0x090d16);
  g.ellipse(72, 74, 7, 5).fill(0x090d16);
  g.circle(48, 74, 3).fill(0xfef08a);
  g.circle(70, 74, 3).fill(0xfef08a);

  const texture = app.renderer.generateTexture(g);
  g.destroy();
  return texture;
}

function createProceduralBossTexture(
  app: Application,
  jlptLevel: JlptLevel,
): Texture {
  const palette: Record<JlptLevel, [number, number]> = {
    N5: [0xe11d48, 0x4c0519],
    N4: [0x38bdf8, 0x1e1b4b],
    N3: [0xf59e0b, 0x581c87],
    N2: [0xf43f5e, 0x1e1b4b],
    N1: [0xd946ef, 0x3b0764],
  };
  const [accent, secondary] = palette[jlptLevel] ?? palette.N5;
  const g = new Graphics();

  // Bayangan besar
  g.ellipse(96, 186, 62, 12).fill({ color: 0x000000, alpha: 0.55 });
  // Jubah / sayap gelap
  g.moveTo(96, 62)
    .lineTo(14, 38)
    .lineTo(36, 142)
    .lineTo(96, 120)
    .closePath()
    .fill(secondary);
  g.moveTo(96, 62)
    .lineTo(178, 38)
    .lineTo(156, 142)
    .lineTo(96, 120)
    .closePath()
    .fill(secondary);
  // Tubuh kekar Boss
  g.roundRect(42, 62, 108, 114, 24).fill(secondary);
  g.roundRect(50, 70, 92, 98, 20).fill(accent);
  // Pelindung bahu emas
  g.circle(46, 86, 16).fill(0xfbbf24);
  g.circle(146, 86, 16).fill(0xfbbf24);
  // Tanduk agung / mahkota Shogun
  g.moveTo(60, 66).lineTo(42, 14).lineTo(78, 58).closePath().fill(0xfef3c7);
  g.moveTo(132, 66).lineTo(150, 14).lineTo(114, 58).closePath().fill(0xfef3c7);
  g.moveTo(96, 18).lineTo(80, 56).lineTo(112, 56).closePath().fill(0xfbbf24);
  // Sabuk / lambang emas
  g.rect(48, 132, 96, 12).fill(0xfbbf24);
  // Mata menyala crimson-emas
  g.ellipse(76, 98, 12, 8).fill(0x090d16);
  g.ellipse(116, 98, 12, 8).fill(0x090d16);
  g.circle(73, 98, 5).fill(0xfef08a);
  g.circle(113, 98, 5).fill(0xfef08a);

  const texture = app.renderer.generateTexture(g);
  g.destroy();
  return texture;
}

function createFarParallaxTexture(
  app: Application,
  palette: StagePalette,
): Texture {
  const w = 640;
  const h = 340;
  const g = new Graphics();

  // Gradasi langit malam berlapis
  const bands = 10;
  for (let i = 0; i < bands; i++) {
    const t = i / bands;
    const bandY = Math.floor(t * h);
    const bandH = Math.ceil(h / bands) + 1;
    const color = i < 5 ? palette.skyTop : palette.skyBottom;
    g.rect(0, bandY, w, bandH).fill({
      color,
      alpha: i < 5 ? 1 - t * 0.35 : 0.45 + t * 0.45,
    });
  }

  // Bintang-bintang halus
  const stars = [
    [40, 32],
    [118, 64],
    [186, 26],
    [254, 72],
    [322, 36],
    [390, 58],
    [470, 22],
    [548, 66],
    [612, 38],
    [82, 92],
    [296, 102],
    [510, 96],
  ];
  for (const [sx, sy] of stars) {
    g.circle(sx, sy, 1.6).fill({ color: 0xf8fafc, alpha: 0.72 });
  }

  // Bulan purnama bercahaya
  g.circle(488, 78, 46).fill({ color: palette.moon, alpha: 0.14 });
  g.circle(488, 78, 30).fill({ color: palette.moon, alpha: 0.92 });

  // Pegunungan jauh (loopable)
  g.moveTo(0, 280)
    .lineTo(0, 220)
    .lineTo(95, 165)
    .lineTo(180, 205)
    .lineTo(295, 140)
    .lineTo(410, 205)
    .lineTo(520, 155)
    .lineTo(640, 220)
    .lineTo(640, 280)
    .closePath()
    .fill({ color: palette.mountainFar, alpha: 0.9 });

  const texture = app.renderer.generateTexture(g);
  g.destroy();
  return texture;
}

function createMidParallaxTexture(
  app: Application,
  palette: StagePalette,
): Texture {
  const h = 220;
  const g = new Graphics();

  // Bukit menengah
  g.moveTo(0, h)
    .lineTo(0, 162)
    .lineTo(128, 128)
    .lineTo(256, 158)
    .lineTo(384, 122)
    .lineTo(512, 162)
    .lineTo(512, h)
    .closePath()
    .fill(palette.mountainNear);

  // Siluet pohon bambu / pinus Jepang berulang
  const treeXs = [36, 98, 190, 282, 348, 444];
  for (let i = 0; i < treeXs.length; i++) {
    const x = treeXs[i] ?? 0;
    const treeH = 58 + (i % 3) * 18;
    const baseY = 178;
    g.rect(x - 4, baseY - treeH * 0.45, 8, treeH * 0.45).fill(palette.tree);
    g.moveTo(x, baseY - treeH)
      .lineTo(x - 24, baseY - treeH * 0.35)
      .lineTo(x + 24, baseY - treeH * 0.35)
      .closePath()
      .fill(palette.tree);
    g.moveTo(x, baseY - treeH * 0.8)
      .lineTo(x - 30, baseY - treeH * 0.18)
      .lineTo(x + 30, baseY - treeH * 0.18)
      .closePath()
      .fill(palette.tree);
  }

  // Lentera batu kecil bercahaya
  for (const lx of [148, 396]) {
    g.rect(lx - 4, 152, 8, 28).fill(0x334155);
    g.rect(lx - 9, 146, 18, 5).fill(0x475569);
    g.circle(lx, 141, 14).fill({ color: palette.lantern, alpha: 0.2 });
    g.rect(lx - 5, 136, 10, 10).fill({ color: palette.lantern, alpha: 0.95 });
    g.moveTo(lx, 128)
      .lineTo(lx - 11, 136)
      .lineTo(lx + 11, 136)
      .closePath()
      .fill(0x475569);
  }

  const texture = app.renderer.generateTexture(g);
  g.destroy();
  return texture;
}

function createGroundParallaxTexture(
  app: Application,
  palette: StagePalette,
): Texture {
  const w = 256;
  const h = 76;
  const g = new Graphics();

  g.rect(0, 0, w, h).fill(palette.groundBase);
  g.rect(0, 0, w, 12).fill(palette.groundTop);
  g.rect(0, 12, w, 3).fill({ color: palette.lantern, alpha: 0.18 });

  // Ubin batu jalan
  for (let x = 8; x < w; x += 64) {
    g.roundRect(x, 22, 48, 12, 4).fill({ color: 0xffffff, alpha: 0.08 });
    g.roundRect((x + 32) % w, 44, 42, 10, 4).fill({
      color: 0xffffff,
      alpha: 0.05,
    });
  }

  const texture = app.renderer.generateTexture(g);
  g.destroy();
  return texture;
}

function createToriiTexture(app: Application): Texture {
  const g = new Graphics();
  g.rect(18, 28, 14, 132).fill(0xbe123c);
  g.rect(88, 28, 14, 132).fill(0xbe123c);
  g.rect(4, 14, 112, 14).fill(0xe11d48);
  g.rect(0, 10, 120, 6).fill(0x1e1b4b);
  g.rect(12, 42, 96, 10).fill(0xe11d48);
  g.rect(50, 26, 20, 18).fill(0xfbbf24);
  const texture = app.renderer.generateTexture(g);
  g.destroy();
  return texture;
}

function createShrineTexture(app: Application): Texture {
  const g = new Graphics();
  g.circle(40, 56, 36).fill({ color: 0xfbbf24, alpha: 0.2 });
  g.rect(28, 86, 24, 52).fill(0x475569);
  g.rect(20, 130, 40, 10).fill(0x334155);
  g.roundRect(24, 46, 32, 34, 4).fill(0xfef08a);
  g.rect(22, 46, 36, 6).fill(0x1e293b);
  g.rect(22, 74, 36, 6).fill(0x1e293b);
  g.moveTo(40, 20).lineTo(10, 46).lineTo(70, 46).closePath().fill(0xbe123c);
  const texture = app.renderer.generateTexture(g);
  g.destroy();
  return texture;
}

const ZONE_MONSTER_COLORS: Record<JlptLevel, Array<[number, number]>> = {
  N5: [
    [0x34d399, 0x065f46],
    [0xf59e0b, 0x78350f],
    [0x67e8f9, 0x155e75],
  ],
  N4: [
    [0x38bdf8, 0x1e3a8a],
    [0x2dd4bf, 0x134e4a],
    [0xfb7185, 0x881337],
  ],
  N3: [
    [0xf97316, 0x7c2d12],
    [0xfacc15, 0x713f12],
    [0xc084fc, 0x581c87],
  ],
  N2: [
    [0xe11d48, 0x4c0519],
    [0xf43f5e, 0x500724],
    [0x94a3b8, 0x1e293b],
  ],
  N1: [
    [0xd946ef, 0x4a044e],
    [0xfbbf24, 0x78350f],
    [0xa855f7, 0x3b0764],
  ],
};

function buildMonsterFrames(
  baseTex: Texture,
  trackSliced: (t: Texture) => Texture,
): LoadedMonsterFrames {
  if (!isAnimatedBattlerSheet(baseTex.width, baseTex.height)) {
    return {
      idle: [baseTex],
      attack: [baseTex],
      hurt: [baseTex],
      dead: [baseTex],
      isAnimated: false,
    };
  }

  const rects = getMvBattlerMotionRects(baseTex.width, baseTex.height);
  const toSubTexture = (r: FrameRect): Texture =>
    trackSliced(
      new Texture({
        source: baseTex.source,
        frame: new Rectangle(r.x, r.y, r.width, r.height),
      }),
    );

  const idleBase = rects.idle.map(toSubTexture);
  const idle =
    idleBase.length === 3 && idleBase[0] && idleBase[1] && idleBase[2]
      ? [idleBase[0], idleBase[1], idleBase[2], idleBase[1]]
      : idleBase;

  return {
    idle,
    attack: rects.attack.map(toSubTexture),
    hurt: rects.hurt.map(toSubTexture),
    dead: rects.dead.map(toSubTexture),
    isAnimated: true,
  };
}

export async function loadGameAssets(
  app: Application,
  heroOrGender: HeroId | CharacterGender,
  jlptLevel: JlptLevel,
  manifest: AdventureAssetManifest,
  options: LoadGameAssetsOptions = {},
): Promise<LoadedGameAssets> {
  const heroId =
    heroOrGender === "male" || heroOrGender === "female"
      ? resolveHeroId(undefined, heroOrGender)
      : heroOrGender;
  const { lazyMonsters = false, skipEnvironment = false } = options;
  const palette = JLPT_STAGE_PALETTES[jlptLevel];
  const ownedUrls = new Set<string>();
  const generatedTextures: Texture[] = [];
  const slicedTextures: Texture[] = [];
  const track = (t: Texture): Texture => {
    generatedTextures.push(t);
    return t;
  };
  const trackSliced = (t: Texture): Texture => {
    slicedTextures.push(t);
    return t;
  };

  const bossUrlList =
    manifest.bosses && manifest.bosses.length > 0
      ? manifest.bosses
      : manifest.boss
        ? [manifest.boss]
        : [];
  const miniBossUrlList = manifest.miniBosses ?? [];

  const [
    idleRaw,
    runRaw,
    attackRaw,
    hurtRaw,
    jumpRaw,
    skillRaw,
    fxRaw,
    monsterRaw,
    miniBossRaw,
    bossListRaw,
    captainLoaded,
  ] = await Promise.all([
    acquireTextures(manifest.character.idle, ownedUrls),
    acquireTextures(manifest.character.run, ownedUrls),
    acquireTextures(manifest.character.attack, ownedUrls),
    acquireTextures(manifest.character.hurt, ownedUrls),
    acquireTextures(manifest.character.jump, ownedUrls),
    acquireTextures(manifest.character.skill ?? [], ownedUrls),
    acquireTextures(manifest.character.fx ?? [], ownedUrls),
    lazyMonsters
      ? Promise.resolve<Texture[]>([])
      : acquireTextures(manifest.monsters, ownedUrls),
    lazyMonsters
      ? Promise.resolve<Texture[]>([])
      : acquireTextures(miniBossUrlList, ownedUrls),
    lazyMonsters
      ? Promise.resolve<Texture[]>([])
      : acquireTextures(bossUrlList, ownedUrls),
    lazyMonsters || !manifest.captain
      ? Promise.resolve<Texture | null>(null)
      : acquireTexture(manifest.captain, ownedUrls),
  ]);

  const fallbackHero =
    idleRaw.length === 0
      ? track(createProceduralHeroTexture(app, heroId))
      : null;
  const idle = idleRaw.length > 0 ? idleRaw : [fallbackHero as Texture];
  const run = runRaw.length > 0 ? runRaw : idle;
  const attack = attackRaw.length > 0 ? attackRaw : idle;
  const hurt = hurtRaw.length > 0 ? hurtRaw : idle;
  const jump = jumpRaw.length > 0 ? jumpRaw : run;
  const skill = skillRaw.length > 0 ? skillRaw : attack;

  const zoneColors = ZONE_MONSTER_COLORS[jlptLevel] ?? ZONE_MONSTER_COLORS.N5;
  const createFallbackMonsterFrames = (
    tier: MonsterTier,
    variantIdx: number,
    trackGen: (t: Texture) => Texture,
    trackSlice: (t: Texture) => Texture,
  ): LoadedMonsterFrames => {
    if (tier === "mega_boss" || tier === "mini_boss") {
      return buildMonsterFrames(
        trackGen(createProceduralBossTexture(app, jlptLevel)),
        trackSlice,
      );
    }
    const [accent, secondary] =
      zoneColors[variantIdx % zoneColors.length] ?? zoneColors[0];
    return buildMonsterFrames(
      trackGen(
        createProceduralMonsterTexture(app, accent, secondary, variantIdx % 3),
      ),
      trackSlice,
    );
  };

  let monsterFrames: LoadedMonsterFrames[];
  let bossFramesList: LoadedMonsterFrames[];
  let bossFrames: LoadedMonsterFrames;
  let miniBossFrames: LoadedMonsterFrames[];
  let captainFrames: LoadedMonsterFrames;

  if (lazyMonsters) {
    // Placeholder ringan untuk inisialisasi awal; spritesheet asli dimuat on-demand per encounter
    const placeholder = createFallbackMonsterFrames(
      "normal",
      0,
      track,
      trackSliced,
    );
    monsterFrames = [placeholder];
    bossFramesList = [placeholder];
    bossFrames = placeholder;
    miniBossFrames = [placeholder];
    captainFrames = placeholder;
  } else {
    const monsterBaseTextures =
      monsterRaw.length > 0
        ? monsterRaw
        : zoneColors.map(([accent, secondary], idx) =>
            track(
              createProceduralMonsterTexture(app, accent, secondary, idx % 3),
            ),
          );
    monsterFrames = monsterBaseTextures.map((tex) =>
      buildMonsterFrames(tex, trackSliced),
    );

    const fallbackBossTexture =
      bossListRaw.length === 0
        ? track(createProceduralBossTexture(app, jlptLevel))
        : null;
    bossFramesList =
      bossListRaw.length > 0
        ? bossListRaw.map((tex) => buildMonsterFrames(tex, trackSliced))
        : [buildMonsterFrames(fallbackBossTexture as Texture, trackSliced)];
    bossFrames = bossFramesList[0] as LoadedMonsterFrames;

    miniBossFrames =
      miniBossRaw.length > 0
        ? miniBossRaw.map((tex) => buildMonsterFrames(tex, trackSliced))
        : [bossFrames];
    captainFrames = captainLoaded
      ? buildMonsterFrames(captainLoaded, trackSliced)
      : (monsterFrames[monsterFrames.length - 1] ?? bossFrames);
  }

  let parallaxTextures: LoadedGameAssets["parallaxTextures"];
  let toriiTexture: Texture;
  let shrineTexture: Texture;

  if (skipEnvironment) {
    parallaxTextures = {
      far: Texture.EMPTY,
      mid: Texture.EMPTY,
      ground: Texture.EMPTY,
    };
    toriiTexture = Texture.EMPTY;
    shrineTexture = Texture.EMPTY;
  } else {
    const [farLoaded, midLoaded, groundLoaded] = await Promise.all([
      manifest.backgrounds.far
        ? acquireTexture(manifest.backgrounds.far, ownedUrls)
        : Promise.resolve(null),
      manifest.backgrounds.mid
        ? acquireTexture(manifest.backgrounds.mid, ownedUrls)
        : Promise.resolve(null),
      manifest.backgrounds.ground
        ? acquireTexture(manifest.backgrounds.ground, ownedUrls)
        : Promise.resolve(null),
    ]);

    parallaxTextures = {
      far: farLoaded ?? track(createFarParallaxTexture(app, palette)),
      mid: midLoaded ?? track(createMidParallaxTexture(app, palette)),
      ground: groundLoaded ?? track(createGroundParallaxTexture(app, palette)),
    };

    toriiTexture = track(createToriiTexture(app));
    shrineTexture = track(createShrineTexture(app));
  }

  // State monster lazy aktif: maksimal 1 spritesheet monster hidup di VRAM sekaligus
  let activeMonsterCacheKey: string | null = null;
  let activeMonsterFrames: LoadedMonsterFrames | null = null;
  let activeMonsterOwnedUrls = new Set<string>();
  let activeMonsterSliced: Texture[] = [];
  let activeMonsterGenerated: Texture[] = [];
  let disposed = false;

  const releaseActiveMonster = () => {
    for (const tex of activeMonsterSliced) {
      if (!tex.destroyed) tex.destroy(false);
    }
    for (const tex of activeMonsterGenerated) {
      if (!tex.destroyed) tex.destroy(true);
    }
    if (activeMonsterOwnedUrls.size > 0) {
      releaseAcquiredUrls(activeMonsterOwnedUrls);
    }
    activeMonsterCacheKey = null;
    activeMonsterFrames = null;
    activeMonsterOwnedUrls = new Set<string>();
    activeMonsterSliced = [];
    activeMonsterGenerated = [];
  };

  const resolveMonsterCandidateUrl = (
    tier: MonsterTier,
    spriteIndex: number,
  ): string | null => {
    const safeIdx = Math.max(0, Math.floor(spriteIndex));
    if (tier === "mega_boss") {
      return bossUrlList[safeIdx % Math.max(1, bossUrlList.length)] ?? null;
    }
    if (tier === "mini_boss") {
      if (miniBossUrlList.length > 0) {
        return miniBossUrlList[safeIdx % miniBossUrlList.length] ?? null;
      }
      return bossUrlList[0] ?? null;
    }
    if (tier === "captain") {
      return (
        manifest.captain ??
        manifest.monsters[manifest.monsters.length - 1] ??
        bossUrlList[0] ??
        null
      );
    }
    if (manifest.monsters.length > 0) {
      return manifest.monsters[safeIdx % manifest.monsters.length] ?? null;
    }
    return null;
  };

  const loadMonsterForTier = async (
    tier: MonsterTier,
    spriteIndex: number,
  ): Promise<LoadedMonsterFrames> => {
    const safeIdx = Math.max(0, Math.floor(spriteIndex));
    if (!lazyMonsters) {
      if (tier === "mega_boss") {
        return (
          bossFramesList[safeIdx % bossFramesList.length] ??
          bossFramesList[0] ??
          monsterFrames[0]
        );
      }
      if (tier === "mini_boss") {
        return (
          miniBossFrames[safeIdx % miniBossFrames.length] ??
          miniBossFrames[0] ??
          bossFrames
        );
      }
      if (tier === "captain") {
        return captainFrames;
      }
      return (
        monsterFrames[safeIdx % monsterFrames.length] ??
        monsterFrames[0] ??
        bossFrames
      );
    }

    const candidateUrl = resolveMonsterCandidateUrl(tier, safeIdx);
    const cacheKey = `${tier}:${candidateUrl ?? `fallback-${safeIdx % 3}`}`;
    if (activeMonsterCacheKey === cacheKey && activeMonsterFrames) {
      return activeMonsterFrames;
    }

    const nextOwned = new Set<string>();
    const nextSliced: Texture[] = [];
    const nextGenerated: Texture[] = [];
    const loadedTex = candidateUrl
      ? await acquireTexture(candidateUrl, nextOwned)
      : null;

    if (disposed) {
      releaseAcquiredUrls(nextOwned);
      return monsterFrames[0];
    }

    const nextFrames = loadedTex
      ? buildMonsterFrames(loadedTex, (t) => {
          nextSliced.push(t);
          return t;
        })
      : createFallbackMonsterFrames(
          tier,
          safeIdx,
          (t) => {
            nextGenerated.push(t);
            return t;
          },
          (t) => {
            nextSliced.push(t);
            return t;
          },
        );

    // Lepas monster sebelumnya setelah tekstur monster baru siap dipakai
    releaseActiveMonster();
    activeMonsterCacheKey = cacheKey;
    activeMonsterFrames = nextFrames;
    activeMonsterOwnedUrls = nextOwned;
    activeMonsterSliced = nextSliced;
    activeMonsterGenerated = nextGenerated;
    return nextFrames;
  };

  return {
    playerFrames: {
      idle,
      run,
      attack,
      hurt,
      jump,
      skill,
      fx: fxRaw,
      hasDedicatedSkillFrames: skillRaw.length > 0,
    },
    monsterFrames,
    miniBossFrames,
    captainFrames,
    bossFrames,
    bossFramesList,
    parallaxTextures,
    toriiTexture,
    shrineTexture,
    loadMonsterForTier,
    releaseActiveMonster,
    disposeGenerated: () => {
      if (disposed) return;
      disposed = true;
      releaseActiveMonster();
      for (const tex of slicedTextures) {
        if (!tex.destroyed) {
          tex.destroy(false);
        }
      }
      for (const tex of generatedTextures) {
        if (!tex.destroyed) {
          tex.destroy(true);
        }
      }
      releaseAcquiredUrls(ownedUrls);
      ownedUrls.clear();
    },
  };
}
