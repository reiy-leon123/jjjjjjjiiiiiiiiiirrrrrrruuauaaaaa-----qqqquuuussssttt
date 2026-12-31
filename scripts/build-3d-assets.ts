/**
 * bun run assets:3d [-- --only <substring>]
 *
 * Memindai `public/3D/raw/<category>/`, menggabungkan & mengompres seluruh
 * karakter/properti 3D menjadi satu file GLB produksi per entitas di
 * `public/3D/<category>/<entity>.glb`.
 */

import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";
import {
  type ClipSourceConfig,
  type EntityClipsConfig,
  mergeAndOptimizeGlb,
  parseGlb,
} from "./lib/glb-optimizer";

const ROOT_DIR = path.resolve(import.meta.dir, "..");
const RAW_3D_DIR = path.join(ROOT_DIR, "public", "3D", "raw");
const OUT_3D_DIR = path.join(ROOT_DIR, "public", "3D");

const TextureConfigSchema = z
  .object({
    baseColorMaxSize: z.number().int().positive().max(4096).optional(),
    normalMaxSize: z.number().int().positive().max(4096).optional(),
    metallicRoughnessMaxSize: z.number().int().positive().max(4096).optional(),
    defaultMaxSize: z.number().int().positive().max(4096).optional(),
    quality: z.number().int().min(1).max(100).optional(),
    normalQuality: z.number().int().min(1).max(100).optional(),
  })
  .strict();

const ClipConfigSchema = z
  .object({
    name: z.string().trim().min(1),
    file: z.string().trim().min(1),
    startFrame: z.number().int().min(0).optional(),
    endFrame: z.number().int().min(0).optional(),
    startSec: z.number().min(0).optional(),
    endSec: z.number().min(0).optional(),
    speed: z.number().positive().max(10).optional(),
    centerHipsXZ: z.boolean().optional(),
    sourceClipIndex: z.number().int().min(0).optional(),
  })
  .strict();

const EntityClipsConfigSchema = z
  .object({
    baseFile: z.string().trim().min(1).optional(),
    textures: TextureConfigSchema.optional(),
    clips: z.array(ClipConfigSchema).optional(),
    ignoreFiles: z.array(z.string().trim().min(1)).optional(),
  })
  .strict();

function formatMb(bytes: number): string {
  return `${(bytes / 1_048_576).toFixed(2)} MB`;
}

function formatKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function deriveClipName(entityName: string, fileName: string): string {
  const base = path.basename(fileName, path.extname(fileName));
  const prefix = `${entityName.toLowerCase()}_`;
  const stripped = base.toLowerCase().startsWith(prefix)
    ? base.slice(prefix.length)
    : base;
  return stripped.toLowerCase();
}

function loadEntityConfig(dirAbs: string): EntityClipsConfig {
  const cfgPath = path.join(dirAbs, "clips.json");
  if (!fs.existsSync(cfgPath)) return {};
  const raw = JSON.parse(fs.readFileSync(cfgPath, "utf8")) as unknown;
  return EntityClipsConfigSchema.parse(raw);
}

async function processEntityFolder(
  category: string,
  entityName: string,
  entityDirAbs: string,
): Promise<{ rawBytes: number; outBytes: number }> {
  const cfg = loadEntityConfig(entityDirAbs);
  const ignored = new Set(
    (cfg.ignoreFiles ?? []).map((name) => name.toLowerCase()),
  );
  const glbFiles = fs
    .readdirSync(entityDirAbs, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isFile() &&
        entry.name.toLowerCase().endsWith(".glb") &&
        !ignored.has(entry.name.toLowerCase()),
    )
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  if (glbFiles.length === 0) {
    console.log(`  [SKIP] ${category}/${entityName} (tidak ada berkas .glb)`);
    return { rawBytes: 0, outBytes: 0 };
  }

  const firstGlb = glbFiles[0];
  const baseFile = cfg.baseFile ?? firstGlb;
  if (!baseFile) {
    console.log(`  [SKIP] ${category}/${entityName} (tidak ada berkas .glb)`);
    return { rawBytes: 0, outBytes: 0 };
  }
  const baseAbs = path.join(entityDirAbs, baseFile);
  if (!fs.existsSync(baseAbs)) {
    throw new Error(
      `baseFile "${baseFile}" tidak ditemukan di ${entityDirAbs}.`,
    );
  }

  const clipConfigs: ClipSourceConfig[] =
    cfg.clips && cfg.clips.length > 0
      ? cfg.clips
      : glbFiles.map((file) => ({
          name: deriveClipName(entityName, file),
          file,
        }));

  const uniqueFiles = new Set<string>([
    baseFile,
    ...clipConfigs.map((c) => c.file),
  ]);
  const bufferCache = new Map<string, Buffer>();
  let rawBytes = 0;

  for (const file of uniqueFiles) {
    const abs = path.join(entityDirAbs, file);
    if (!fs.existsSync(abs)) {
      throw new Error(
        `Berkas klip "${file}" tidak ditemukan di ${entityDirAbs}.`,
      );
    }
    const buf = fs.readFileSync(abs);
    bufferCache.set(file, buf);
    rawBytes += buf.length;
  }

  const baseBuffer = bufferCache.get(baseFile);
  if (!baseBuffer) {
    throw new Error(`Buffer baseFile "${baseFile}" gagal dimuat.`);
  }
  const result = await mergeAndOptimizeGlb({
    baseBuffer,
    clips: clipConfigs.map((config) => {
      const buffer = bufferCache.get(config.file);
      if (!buffer) {
        throw new Error(`Buffer klip "${config.file}" gagal dimuat.`);
      }
      return { config, buffer };
    }),
    textures: cfg.textures,
  });

  const outDir = path.join(OUT_3D_DIR, category);
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, `${entityName}.glb`);
  fs.writeFileSync(outPath, result.buffer);

  const outBytes = result.buffer.length;
  const savedPct =
    rawBytes > 0 ? (((rawBytes - outBytes) / rawBytes) * 100).toFixed(2) : "0";

  console.log(
    `\nOK  public/3D/${category}/${entityName}.glb : ${formatMb(rawBytes)} -> ${formatMb(outBytes)} (hemat ${savedPct}%)`,
  );
  console.log("  Tekstur:");
  for (const t of result.textures) {
    console.log(
      `    #${t.index} ${t.role.padEnd(18)} ${t.name.padEnd(10)} ${formatMb(t.beforeBytes)} -> ${formatKb(t.afterBytes)} (max ${t.maxSize}px, q=${t.quality})`,
    );
  }
  console.log(`  Animasi (${result.clips.length} klip):`);
  for (const c of result.clips) {
    console.log(
      `    - ${c.name.padEnd(14)} ${c.durationSec.toFixed(2).padStart(5)}s | ch=${c.channels} (collapsed=${c.collapsedChannels}) | keys=${c.totalKeyframes} | ${c.sourceFile}`,
    );
  }

  return { rawBytes, outBytes };
}

async function processStandaloneGlb(
  category: string,
  fileName: string,
  fileAbs: string,
): Promise<{ rawBytes: number; outBytes: number }> {
  const buf = fs.readFileSync(fileAbs);
  const parsed = parseGlb(buf);
  const animCount = parsed.json.animations?.length ?? 0;
  const clips: ClipSourceConfig[] = [];
  for (let i = 0; i < animCount; i++) {
    clips.push({
      name: parsed.json.animations?.[i]?.name || `clip_${i}`,
      file: fileName,
      sourceClipIndex: i,
    });
  }

  const result = await mergeAndOptimizeGlb({
    baseBuffer: buf,
    clips: clips.map((config) => ({ config, buffer: buf })),
  });

  const outDir = path.join(OUT_3D_DIR, category);
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, fileName);
  fs.writeFileSync(outPath, result.buffer);

  const savedPct =
    buf.length > 0
      ? (((buf.length - result.buffer.length) / buf.length) * 100).toFixed(2)
      : "0";
  console.log(
    `\nOK  public/3D/${category}/${fileName} : ${formatMb(buf.length)} -> ${formatMb(result.buffer.length)} (hemat ${savedPct}%)`,
  );
  return { rawBytes: buf.length, outBytes: result.buffer.length };
}

async function main() {
  const { values } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      only: { type: "string" },
    },
  });

  const filter = values.only?.trim().toLowerCase() ?? "";
  if (!fs.existsSync(RAW_3D_DIR)) {
    console.log("Tidak ada folder public/3D/raw/ untuk diproses.");
    return;
  }

  const categories = fs
    .readdirSync(RAW_3D_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  let totalRaw = 0;
  let totalOut = 0;
  let processed = 0;

  for (const category of categories) {
    const catAbs = path.join(RAW_3D_DIR, category);
    const entries = fs
      .readdirSync(catAbs, { withFileTypes: true })
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true }),
      );

    for (const entry of entries) {
      const targetKey = `${category}/${entry.name}`.toLowerCase();
      if (filter && !targetKey.includes(filter)) continue;

      if (entry.isDirectory()) {
        const res = await processEntityFolder(
          category,
          entry.name,
          path.join(catAbs, entry.name),
        );
        totalRaw += res.rawBytes;
        totalOut += res.outBytes;
        processed += 1;
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".glb")) {
        const res = await processStandaloneGlb(
          category,
          entry.name,
          path.join(catAbs, entry.name),
        );
        totalRaw += res.rawBytes;
        totalOut += res.outBytes;
        processed += 1;
      }
    }
  }

  if (processed === 0) {
    console.log(
      filter
        ? `Tidak ada aset 3D yang cocok dengan --only "${values.only}".`
        : "Tidak ada aset 3D mentah di public/3D/raw/.",
    );
    return;
  }

  const totalSaved =
    totalRaw > 0 ? (((totalRaw - totalOut) / totalRaw) * 100).toFixed(2) : "0";
  console.log(
    `\nSelesai (${processed} entitas): ${formatMb(totalRaw)} -> ${formatMb(totalOut)} (total hemat ${totalSaved}%).`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
