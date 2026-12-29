/**
 * Membangun layer background arena 2.5D (far, mid, ground) dari paket CraftPix
 * `public/backgrounds/PNG/1..4` menjadi WebP seamless horizontal 1920x540
 * di `public/backgrounds/n5..n1/` dengan color grading Dark-Mode RPG.
 *
 * Pemakaian: `bun run assets:backgrounds`
 */
import fs from "node:fs";
import path from "node:path";
import sharp, { type OverlayOptions } from "sharp";

const ROOT_DIR = process.cwd();
const PNG_ROOT = path.join(ROOT_DIR, "public", "backgrounds", "PNG");
const OUT_ROOT = path.join(ROOT_DIR, "public", "backgrounds");

const SRC_W = 3840;
const SRC_H = 2160;
const HALF_W = 960;
const OUT_H = 540;
const OUT_W = HALF_W * 2; // 1920 (normal + mirrored = edgeDiff 0.0)

interface GradeSpec {
  brightness?: number;
  saturation?: number;
  hue?: number;
  /** RGB + alpha (0..1) composited with blend: "atop" so transparency stays intact */
  tint?: { r: number; g: number; b: number; alpha: number };
}

interface PlacedLayer {
  buffer: Buffer;
  left: number;
  top: number;
}

function srcPath(folder: string, file: string): string {
  return path.join(PNG_ROOT, folder, file);
}

async function scaleAlpha(input: Buffer, factor: number): Promise<Buffer> {
  const { data, info } = await sharp(input)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  for (let i = 3; i < data.length; i += 4) {
    data[i] = Math.round((data[i] ?? 0) * factor);
  }

  return sharp(data, {
    raw: {
      width: info.width,
      height: info.height,
      channels: 4,
    },
  })
    .png()
    .toBuffer();
}

async function applyGrade(input: Buffer, grade: GradeSpec): Promise<Buffer> {
  let img = sharp(input).ensureAlpha();
  if (
    grade.brightness !== undefined ||
    grade.saturation !== undefined ||
    grade.hue !== undefined
  ) {
    img = img.modulate({
      brightness: grade.brightness ?? 1,
      saturation: grade.saturation ?? 1,
      hue: grade.hue ?? 0,
    });
  }

  const baseBuf = await img.png().toBuffer();
  if (!grade.tint) return baseBuf;

  const meta = await sharp(baseBuf).metadata();
  const w = meta.width ?? HALF_W;
  const h = meta.height ?? OUT_H;

  const overlay = await sharp({
    create: {
      width: w,
      height: h,
      channels: 4,
      background: {
        r: grade.tint.r,
        g: grade.tint.g,
        b: grade.tint.b,
        alpha: grade.tint.alpha,
      },
    },
  })
    .png()
    .toBuffer();

  return sharp(baseBuf)
    .composite([{ input: overlay, blend: "atop" }])
    .png()
    .toBuffer();
}

async function composeCanvas(
  base: { r: number; g: number; b: number; alpha: number },
  layers: PlacedLayer[],
): Promise<Buffer> {
  const composites: OverlayOptions[] = layers.map((l) => ({
    input: l.buffer,
    left: l.left,
    top: l.top,
  }));

  return sharp({
    create: {
      width: SRC_W,
      height: SRC_H,
      channels: 4,
      background: base,
    },
  })
    .composite(composites)
    .png()
    .toBuffer();
}

async function toSeamlessWebp(
  canvasBuf: Buffer,
  grade: GradeSpec,
  outFile: string,
): Promise<{ sizeKb: number; width: number; height: number }> {
  const half = await sharp(canvasBuf)
    .resize(HALF_W, OUT_H, { fit: "fill", kernel: sharp.kernel.lanczos3 })
    .ensureAlpha()
    .png()
    .toBuffer();

  const gradedHalf = await applyGrade(half, grade);
  const mirroredHalf = await sharp(gradedHalf).flop().png().toBuffer();

  const tiled = await sharp({
    create: {
      width: OUT_W,
      height: OUT_H,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      { input: gradedHalf, left: 0, top: 0 },
      { input: mirroredHalf, left: HALF_W, top: 0 },
    ])
    .webp({ quality: 84, alphaQuality: 90, effort: 5 })
    .toBuffer();

  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, tiled);

  return {
    sizeKb: Number((tiled.byteLength / 1024).toFixed(1)),
    width: OUT_W,
    height: OUT_H,
  };
}

async function loadCroppedBridge2(): Promise<Buffer> {
  // Crop 8px from right edge to eliminate 1-2px white seam artifact
  return sharp(srcPath("2", "bridge.png"))
    .extract({ left: 0, top: 0, width: 3832, height: 1522 })
    .resize(SRC_W, 1522, { fit: "fill", kernel: sharp.kernel.lanczos3 })
    .png()
    .toBuffer();
}

async function loadBuffer(folder: string, file: string): Promise<Buffer> {
  return sharp(srcPath(folder, file)).ensureAlpha().png().toBuffer();
}

interface ZoneResult {
  zone: string;
  layer: string;
  width: number;
  height: number;
  sizeKb: number;
}

async function buildZone(
  zone: string,
  far: { canvas: Buffer; grade: GradeSpec },
  mid: { canvas: Buffer; grade: GradeSpec },
  ground: { canvas: Buffer; grade: GradeSpec },
): Promise<ZoneResult[]> {
  const dir = path.join(OUT_ROOT, zone);
  const results: ZoneResult[] = [];
  for (const [layer, spec] of [
    ["far", far],
    ["mid", mid],
    ["ground", ground],
  ] as const) {
    const outFile = path.join(dir, `${layer}.webp`);
    const info = await toSeamlessWebp(spec.canvas, spec.grade, outFile);
    results.push({ zone, layer, ...info });
    console.log(
      `  OK  public/backgrounds/${zone}/${layer}.webp (${info.width}x${info.height}, ${info.sizeKb} KB)`,
    );
  }
  return results;
}

async function main() {
  console.log("Membangun layer background N5-N1 dari PNG/1..4...\n");

  const transparent = { r: 0, g: 0, b: 0, alpha: 0 };

  const cloudsTopRaw = await sharp(srcPath("3", "clouds.png"))
    .extract({ left: 0, top: 25, width: SRC_W, height: 615 })
    .ensureAlpha()
    .png()
    .toBuffer();

  const cloudsTopClean = await sharp(srcPath("3", "clouds.png"))
    .extract({ left: 0, top: 30, width: SRC_W, height: 605 })
    .ensureAlpha()
    .png()
    .toBuffer();

  const mistBandN3 = await sharp(srcPath("3", "clouds 2.png"))
    .extract({ left: 0, top: 470, width: SRC_W, height: 940 })
    .ensureAlpha()
    .png()
    .toBuffer();

  const mistBandN1 = await sharp(srcPath("3", "clouds 2.png"))
    .extract({ left: 0, top: 480, width: SRC_W, height: 910 })
    .ensureAlpha()
    .png()
    .toBuffer();

  const bridge2Clean = await loadCroppedBridge2();
  const forest2 = await loadBuffer("2", "forest.png");
  const sea1 = await loadBuffer("1", "sea.png");
  const bridge1 = await loadBuffer("1", "bridge.png");
  const bambooFarOnly = await sharp(srcPath("1", "bamboo.png"))
    .extract({ left: 0, top: 0, width: SRC_W, height: 900 })
    .ensureAlpha()
    .png()
    .toBuffer();
  const bg4 = await loadBuffer("4", "background.png");
  const tower4 = await loadBuffer("4", "tower.png");
  const bridge4 = await loadBuffer("4", "bridge.png");
  const tower3 = await loadBuffer("3", "tower.png");
  const bridge3 = await loadBuffer("3", "bridge.png");

  const all: ZoneResult[] = [];

  // N5: Desa Awal (Folder 2 forest bridge — emerald night)
  all.push(
    ...(await buildZone(
      "n5",
      {
        canvas: await composeCanvas({ r: 7, g: 18, b: 34, alpha: 1 }, [
          { buffer: forest2, left: 0, top: 0 },
        ]),
        grade: {
          brightness: 0.56,
          saturation: 0.85,
          hue: 10,
          tint: { r: 10, g: 38, b: 42, alpha: 0.28 },
        },
      },
      {
        canvas: await composeCanvas(transparent, [
          { buffer: await scaleAlpha(cloudsTopRaw, 0.24), left: 0, top: 120 },
        ]),
        grade: {
          brightness: 0.5,
          saturation: 0.7,
          tint: { r: 24, g: 92, b: 82, alpha: 0.45 },
        },
      },
      {
        canvas: await composeCanvas(transparent, [
          { buffer: bridge2Clean, left: 0, top: 638 },
        ]),
        grade: {
          brightness: 0.62,
          saturation: 0.82,
          hue: 6,
          tint: { r: 12, g: 34, b: 42, alpha: 0.24 },
        },
      },
    )),
  );

  // N4: Hutan Bambu (Folder 1 bamboo bridge — moonlit cyan-blue twilight)
  all.push(
    ...(await buildZone(
      "n4",
      {
        canvas: await composeCanvas({ r: 7, g: 19, b: 38, alpha: 1 }, [
          { buffer: sea1, left: 0, top: 0 },
        ]),
        grade: {
          brightness: 0.5,
          saturation: 0.82,
          hue: 190,
          tint: { r: 12, g: 42, b: 74, alpha: 0.36 },
        },
      },
      {
        canvas: await composeCanvas(transparent, [
          { buffer: await scaleAlpha(cloudsTopRaw, 0.25), left: 0, top: 30 },
        ]),
        grade: {
          brightness: 0.55,
          saturation: 0.7,
          tint: { r: 38, g: 120, b: 168, alpha: 0.42 },
        },
      },
      {
        canvas: await composeCanvas(transparent, [
          { buffer: bridge1, left: 0, top: 698 },
          { buffer: bambooFarOnly, left: 0, top: 358 },
        ]),
        grade: {
          brightness: 0.6,
          saturation: 0.8,
          hue: 15,
          tint: { r: 14, g: 46, b: 68, alpha: 0.3 },
        },
      },
    )),
  );

  // N3: Kuil Kabut (Folder 2 forest bridge + mist — warm amber-violet dusk)
  all.push(
    ...(await buildZone(
      "n3",
      {
        canvas: await composeCanvas({ r: 21, g: 14, b: 32, alpha: 1 }, [
          { buffer: forest2, left: 0, top: 0 },
        ]),
        grade: {
          brightness: 0.54,
          saturation: 0.88,
          hue: -38,
          tint: { r: 68, g: 30, b: 48, alpha: 0.34 },
        },
      },
      {
        canvas: await composeCanvas(transparent, [
          { buffer: await scaleAlpha(cloudsTopRaw, 0.26), left: 0, top: 40 },
          { buffer: await scaleAlpha(mistBandN3, 0.32), left: 0, top: 1183 },
        ]),
        grade: {
          brightness: 0.72,
          saturation: 0.85,
          tint: { r: 180, g: 108, b: 72, alpha: 0.35 },
        },
      },
      {
        canvas: await composeCanvas(transparent, [
          { buffer: bridge2Clean, left: 0, top: 638 },
        ]),
        grade: {
          brightness: 0.6,
          saturation: 0.85,
          hue: -18,
          tint: { r: 54, g: 26, b: 36, alpha: 0.28 },
        },
      },
    )),
  );

  // N2: Kastel Senja (Folder 4 castle bridge — dark crimson dusk)
  all.push(
    ...(await buildZone(
      "n2",
      {
        canvas: await composeCanvas({ r: 27, g: 11, b: 22, alpha: 1 }, [
          { buffer: bg4, left: 0, top: 0 },
        ]),
        grade: {
          brightness: 0.48,
          saturation: 0.9,
          hue: 145,
          tint: { r: 98, g: 20, b: 46, alpha: 0.44 },
        },
      },
      {
        canvas: await composeCanvas(transparent, [
          { buffer: tower4, left: 0, top: 0 },
        ]),
        grade: {
          brightness: 0.52,
          saturation: 0.72,
          hue: -115,
          tint: { r: 88, g: 18, b: 42, alpha: 0.42 },
        },
      },
      {
        canvas: await composeCanvas(transparent, [
          { buffer: bridge4, left: 0, top: 597 },
        ]),
        grade: {
          brightness: 0.58,
          saturation: 0.82,
          hue: -12,
          tint: { r: 68, g: 16, b: 36, alpha: 0.3 },
        },
      },
    )),
  );

  // N1: Puncak Aruji (Folder 3 sky bridge — mystic violet-magenta night)
  all.push(
    ...(await buildZone(
      "n1",
      {
        canvas: await composeCanvas({ r: 18, g: 8, b: 34, alpha: 1 }, [
          { buffer: tower3, left: 0, top: 0 },
        ]),
        grade: {
          brightness: 0.54,
          saturation: 1.05,
          hue: 30,
          tint: { r: 66, g: 22, b: 112, alpha: 0.4 },
        },
      },
      {
        canvas: await composeCanvas(transparent, [
          { buffer: await scaleAlpha(cloudsTopClean, 0.34), left: 0, top: 30 },
          { buffer: await scaleAlpha(mistBandN1, 0.35), left: 0, top: 1193 },
        ]),
        grade: {
          brightness: 0.72,
          saturation: 0.9,
          tint: { r: 148, g: 76, b: 214, alpha: 0.36 },
        },
      },
      {
        canvas: await composeCanvas(transparent, [
          { buffer: bridge3, left: 0, top: 569 },
        ]),
        grade: {
          brightness: 0.62,
          saturation: 0.9,
          hue: 25,
          tint: { r: 54, g: 22, b: 94, alpha: 0.3 },
        },
      },
    )),
  );

  const totalKb = all.reduce((sum, r) => sum + r.sizeKb, 0);
  console.log(
    `\nSelesai: ${all.length} file WebP (total ${(totalKb / 1024).toFixed(2)} MB).`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
