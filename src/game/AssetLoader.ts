"use client";

import {
  type Application,
  Assets,
  Graphics,
  Rectangle,
  Texture,
} from "pixi.js";
import type { CharacterGender, JlptLevel } from "@/db/schema";
import { resolveAssetUrl } from "@/lib/asset-url";
import {
  type FrameRect,
  getMvBattlerMotionRects,
  isAnimatedBattlerSheet,
  JLPT_STAGE_PALETTES,
  type StagePalette,
} from "@/lib/assets";
import type { AdventureAssetManifest } from "@/lib/sprite-manifest";

export interface LoadedPlayerFrames {
  idle: Texture[];
  run: Texture[];
  attack: Texture[];
  hurt: Texture[];
  jump: Texture[];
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
  disposeGenerated: () => void;
}

async function safeLoadTexture(url: string): Promise<Texture | null> {
  try {
    return (await Assets.load(resolveAssetUrl(url))) as Texture;
  } catch {
    return null;
  }
}

async function safeLoadTextures(urls: string[]): Promise<Texture[]> {
  const loaded = await Promise.all(urls.map(safeLoadTexture));
  return loaded.filter((t): t is Texture => t !== null);
}

function createProceduralHeroTexture(
  app: Application,
  gender: CharacterGender,
): Texture {
  const g = new Graphics();
  const cloakColor = gender === "male" ? 0x1e293b : 0x312e81;
  const accentColor = gender === "male" ? 0xe11d48 : 0x818cf8;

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
  // Pedang kayu / bokken
  g.rect(66, 46, 36, 5).fill(0xd6d3d1);
  g.rect(60, 43, 8, 11).fill(0xfbbf24);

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
  gender: CharacterGender,
  jlptLevel: JlptLevel,
  manifest: AdventureAssetManifest,
): Promise<LoadedGameAssets> {
  const palette = JLPT_STAGE_PALETTES[jlptLevel];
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

  const [
    idleRaw,
    runRaw,
    attackRaw,
    hurtRaw,
    jumpRaw,
    monsterRaw,
    miniBossRaw,
    bossListRaw,
    captainLoaded,
  ] = await Promise.all([
    safeLoadTextures(manifest.character.idle),
    safeLoadTextures(manifest.character.run),
    safeLoadTextures(manifest.character.attack),
    safeLoadTextures(manifest.character.hurt),
    safeLoadTextures(manifest.character.jump),
    safeLoadTextures(manifest.monsters),
    safeLoadTextures(manifest.miniBosses ?? []),
    safeLoadTextures(
      manifest.bosses && manifest.bosses.length > 0
        ? manifest.bosses
        : manifest.boss
          ? [manifest.boss]
          : [],
    ),
    manifest.captain
      ? safeLoadTexture(manifest.captain)
      : Promise.resolve(null),
  ]);

  const fallbackHero = track(createProceduralHeroTexture(app, gender));
  const idle = idleRaw.length > 0 ? idleRaw : [fallbackHero];
  const run = runRaw.length > 0 ? runRaw : idle;
  const attack = attackRaw.length > 0 ? attackRaw : idle;
  const hurt = hurtRaw.length > 0 ? hurtRaw : idle;
  const jump = jumpRaw.length > 0 ? jumpRaw : run;

  const monsterBaseTextures =
    monsterRaw.length > 0
      ? monsterRaw
      : (ZONE_MONSTER_COLORS[jlptLevel] ?? ZONE_MONSTER_COLORS.N5).map(
          ([accent, secondary], idx) =>
            track(
              createProceduralMonsterTexture(app, accent, secondary, idx % 3),
            ),
        );
  const monsterFrames = monsterBaseTextures.map((tex) =>
    buildMonsterFrames(tex, trackSliced),
  );

  const fallbackBossTexture =
    bossListRaw.length === 0
      ? track(createProceduralBossTexture(app, jlptLevel))
      : null;
  const bossFramesList =
    bossListRaw.length > 0
      ? bossListRaw.map((tex) => buildMonsterFrames(tex, trackSliced))
      : [buildMonsterFrames(fallbackBossTexture as Texture, trackSliced)];
  const bossFrames = bossFramesList[0] as LoadedMonsterFrames;

  const miniBossFrames =
    miniBossRaw.length > 0
      ? miniBossRaw.map((tex) => buildMonsterFrames(tex, trackSliced))
      : [bossFrames];
  const captainFrames = captainLoaded
    ? buildMonsterFrames(captainLoaded, trackSliced)
    : (monsterFrames[monsterFrames.length - 1] ?? bossFrames);

  const [farLoaded, midLoaded, groundLoaded] = await Promise.all([
    manifest.backgrounds.far
      ? safeLoadTexture(manifest.backgrounds.far)
      : Promise.resolve(null),
    manifest.backgrounds.mid
      ? safeLoadTexture(manifest.backgrounds.mid)
      : Promise.resolve(null),
    manifest.backgrounds.ground
      ? safeLoadTexture(manifest.backgrounds.ground)
      : Promise.resolve(null),
  ]);

  const parallaxTextures = {
    far: farLoaded ?? track(createFarParallaxTexture(app, palette)),
    mid: midLoaded ?? track(createMidParallaxTexture(app, palette)),
    ground: groundLoaded ?? track(createGroundParallaxTexture(app, palette)),
  };

  const toriiTexture = track(createToriiTexture(app));
  const shrineTexture = track(createShrineTexture(app));

  return {
    playerFrames: { idle, run, attack, hurt, jump },
    monsterFrames,
    miniBossFrames,
    captainFrames,
    bossFrames,
    bossFramesList,
    parallaxTextures,
    toriiTexture,
    shrineTexture,
    disposeGenerated: () => {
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
    },
  };
}
