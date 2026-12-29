import { existsSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

type ChromaKey = "green" | "magenta";

interface CuratedItemSpec {
  kind: "curated";
  output: string;
  source: string;
  modulate?: { brightness?: number; saturation?: number; hue?: number };
}

interface GeneratedItemSpec {
  kind: "generated";
  output: string;
  source: string;
  chroma: ChromaKey;
}

type ItemSpec = CuratedItemSpec | GeneratedItemSpec;

const ITEMS_DIR = join(process.cwd(), "public", "items");
const CANVAS_SIZE = 256;
const INNER_MAX_SIZE = 216;

const ITEM_SPECS: ItemSpec[] = [
  // 4 curated transparent PNGs from downloaded CraftPix packs
  {
    kind: "curated",
    output: "item-weapon-wakizashi.webp",
    source: "public/items/weapon/PNG/without background/45.png",
  },
  {
    kind: "curated",
    output: "item-weapon-katana.webp",
    source: "public/items/weapon/PNG/without background/25.png",
    modulate: { brightness: 1.05, saturation: 0.9 },
  },
  {
    kind: "curated",
    output: "item-consumable-time-scroll.webp",
    source: "public/items/currency/PNG/without background/44.png",
  },
  {
    kind: "curated",
    output: "coin.webp",
    source: "public/items/currency/PNG/without background/4.png",
  },

  // 8 generated Japanese hand-painted RPG icons (chroma-keyed to transparent WebP)
  {
    kind: "generated",
    output: "item-weapon-bokken.webp",
    source: "public/items/generated/item-weapon-bokken.png",
    chroma: "green",
  },
  {
    kind: "generated",
    output: "item-weapon-masamune.webp",
    source: "public/items/generated/item-weapon-masamune.png",
    chroma: "green",
  },
  {
    kind: "generated",
    output: "item-armor-haori.webp",
    source: "public/items/generated/item-armor-haori.png",
    chroma: "green",
  },
  {
    kind: "generated",
    output: "item-armor-do.webp",
    source: "public/items/generated/item-armor-do.png",
    chroma: "magenta",
  },
  {
    kind: "generated",
    output: "item-armor-yoroi.webp",
    source: "public/items/generated/item-armor-yoroi.png",
    chroma: "green",
  },
  {
    kind: "generated",
    output: "item-armor-shogun.webp",
    source: "public/items/generated/item-armor-shogun.png",
    chroma: "green",
  },
  {
    kind: "generated",
    output: "item-consumable-onigiri.webp",
    source: "public/items/generated/item-consumable-onigiri.png",
    chroma: "green",
  },
  {
    kind: "generated",
    output: "item-consumable-furigana-glasses.webp",
    source: "public/items/generated/item-consumable-furigana-glasses.png",
    chroma: "green",
  },
];

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function sampleCornerBg(
  data: Buffer,
  width: number,
  height: number,
  channels: number,
): [number, number, number] {
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  const patch = 8;
  const corners = [
    [0, 0],
    [Math.max(0, width - patch), 0],
    [0, Math.max(0, height - patch)],
    [Math.max(0, width - patch), Math.max(0, height - patch)],
  ];

  for (const [cx, cy] of corners) {
    for (let y = cy; y < Math.min(height, cy + patch); y++) {
      for (let x = cx; x < Math.min(width, cx + patch); x++) {
        const idx = (y * width + x) * channels;
        rs.push(data[idx] ?? 0);
        gs.push(data[idx + 1] ?? 0);
        bs.push(data[idx + 2] ?? 0);
      }
    }
  }
  return [median(rs), median(gs), median(bs)];
}

function colorDist(
  r: number,
  g: number,
  b: number,
  bgR: number,
  bgG: number,
  bgB: number,
): number {
  const dr = r - bgR;
  const dg = g - bgG;
  const db = b - bgB;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function chromaDominance(
  r: number,
  g: number,
  b: number,
  chroma: ChromaKey,
): number {
  if (chroma === "green") {
    return g - Math.max(r, b);
  }
  return Math.min(r, b) - g;
}

function isChromaBackground(
  r: number,
  g: number,
  b: number,
  bg: [number, number, number],
  chroma: ChromaKey,
): boolean {
  const dist = colorDist(r, g, b, bg[0], bg[1], bg[2]);
  if (dist < 78) return true;
  const dom = chromaDominance(r, g, b, chroma);
  if (chroma === "green") {
    return dom > 48 && g > 110;
  }
  return dom > 48 && r > 110 && b > 110;
}

async function removeChromaBackground(
  sourcePath: string,
  chroma: ChromaKey,
): Promise<Buffer> {
  const { data, info } = await sharp(sourcePath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = info;
  const totalPixels = width * height;
  const bg = sampleCornerBg(data, width, height, channels);
  const cleared = new Uint8Array(totalPixels);

  // BFS flood-fill from all 4 border edges
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const trySeed = (x: number, y: number) => {
    const p = y * width + x;
    if (cleared[p]) return;
    const idx = p * channels;
    if (
      isChromaBackground(
        data[idx] ?? 0,
        data[idx + 1] ?? 0,
        data[idx + 2] ?? 0,
        bg,
        chroma,
      )
    ) {
      cleared[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < width; x++) {
    trySeed(x, 0);
    trySeed(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    trySeed(0, y);
    trySeed(width - 1, y);
  }

  while (head < tail) {
    const p = queue[head++] ?? 0;
    const x = p % width;
    const y = (p - x) / width;

    const neighbors = [
      x > 0 ? p - 1 : -1,
      x + 1 < width ? p + 1 : -1,
      y > 0 ? p - width : -1,
      y + 1 < height ? p + width : -1,
    ];
    for (const np of neighbors) {
      if (np < 0 || cleared[np]) continue;
      const idx = np * channels;
      if (
        isChromaBackground(
          data[idx] ?? 0,
          data[idx + 1] ?? 0,
          data[idx + 2] ?? 0,
          bg,
          chroma,
        )
      ) {
        cleared[np] = 1;
        queue[tail++] = np;
      }
    }
  }

  // Clear enclosed interior pure-chroma holes (e.g., eyeglass arms/frames)
  for (let p = 0; p < totalPixels; p++) {
    if (cleared[p]) continue;
    const idx = p * channels;
    const r = data[idx] ?? 0;
    const g = data[idx + 1] ?? 0;
    const b = data[idx + 2] ?? 0;
    const dom = chromaDominance(r, g, b, chroma);
    const dist = colorDist(r, g, b, bg[0], bg[1], bg[2]);
    if (dom > 75 && dist < 115) {
      cleared[p] = 1;
    }
  }

  // Apply cleared alpha mask
  for (let p = 0; p < totalPixels; p++) {
    if (cleared[p]) {
      data[p * channels + 3] = 0;
    }
  }

  // 2-pass edge anti-aliasing & chroma de-spill
  for (let pass = 0; pass < 2; pass++) {
    const isNearTransparent = new Uint8Array(totalPixels);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        if ((data[p * channels + 3] ?? 0) === 0) continue;
        const left = x > 0 && (data[(p - 1) * channels + 3] ?? 0) < 128;
        const right =
          x + 1 < width && (data[(p + 1) * channels + 3] ?? 0) < 128;
        const up = y > 0 && (data[(p - width) * channels + 3] ?? 0) < 128;
        const down =
          y + 1 < height && (data[(p + width) * channels + 3] ?? 0) < 128;
        if (left || right || up || down) {
          isNearTransparent[p] = 1;
        }
      }
    }

    for (let p = 0; p < totalPixels; p++) {
      if (!isNearTransparent[p]) continue;
      const idx = p * channels;
      let r = data[idx] ?? 0;
      let g = data[idx + 1] ?? 0;
      let b = data[idx + 2] ?? 0;
      let a = data[idx + 3] ?? 255;

      const dom = chromaDominance(r, g, b, chroma);
      if (dom > 12) {
        // Fade soft fringe proportional to chroma spill
        const factor = Math.max(0, 1 - (dom - 12) / 68);
        a = Math.round(a * (pass === 0 ? factor : Math.min(1, factor + 0.15)));
        if (chroma === "green") {
          g = Math.min(g, Math.max(r, b));
        } else {
          const cap = Math.max(g, Math.round((r + b) * 0.5 - dom * 0.7));
          r = Math.min(r, cap + 8);
          b = Math.min(b, cap + 8);
        }
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = a;
      }
    }
  }

  return sharp(data, {
    raw: { width, height, channels },
  })
    .png()
    .toBuffer();
}

async function normalizeToIconWebp(
  input: string | Buffer,
  outputPath: string,
  modulate?: { brightness?: number; saturation?: number; hue?: number },
): Promise<void> {
  let pipeline = sharp(input).ensureAlpha();
  if (modulate) {
    pipeline = pipeline.modulate(modulate);
  }
  const trimmed = await pipeline.trim({ threshold: 12 }).png().toBuffer();

  const fitted = await sharp(trimmed)
    .resize(INNER_MAX_SIZE, INNER_MAX_SIZE, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();

  await sharp({
    create: {
      width: CANVAS_SIZE,
      height: CANVAS_SIZE,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: fitted, gravity: "centre" }])
    .webp({ quality: 90, alphaQuality: 95, effort: 5 })
    .toFile(outputPath);
}

async function main() {
  mkdirSync(ITEMS_DIR, { recursive: true });

  let totalBytes = 0;
  console.log("Building 12 Aruji Quest item icons (256x256 WebP)...\n");

  for (const spec of ITEM_SPECS) {
    const srcAbs = join(process.cwd(), spec.source);
    if (!existsSync(srcAbs)) {
      throw new Error(`Missing source asset: ${spec.source}`);
    }
    const outAbs = join(ITEMS_DIR, spec.output);

    if (spec.kind === "generated") {
      const keyedPng = await removeChromaBackground(srcAbs, spec.chroma);
      await normalizeToIconWebp(keyedPng, outAbs);
    } else {
      await normalizeToIconWebp(srcAbs, outAbs, spec.modulate);
    }

    const meta = await sharp(outAbs).metadata();
    const sizeBytes = statSync(outAbs).size;
    totalBytes += sizeBytes;
    const kb = (sizeBytes / 1024).toFixed(1);
    console.log(
      `  [${spec.kind.padEnd(9)}] ${spec.output.padEnd(36)} ${meta.width}x${meta.height}  ${kb.padStart(5)} KB`,
    );
  }

  console.log(
    `\nDone: ${ITEM_SPECS.length} WebP icons (${(totalBytes / 1024).toFixed(1)} KB total).`,
  );
}

main().catch((err: unknown) => {
  console.error("Failed to build item icons:", err);
  process.exit(1);
});
