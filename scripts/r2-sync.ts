/**
 * bun run r2:dry-run
 * bun run r2:sync -- --bucket <nama-bucket> [--concurrency 6] [--force] [--apply-cors]
 *
 * Mengunggah HANYA aset produksi di `public/` (~20,7 MB, tanpa 2+ GB aset mentah)
 * ke Cloudflare R2 memakai `wrangler r2 object put --remote` secara inkremental
 * berbasis hash SHA-256 (`.r2-sync-cache.json`).
 */

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { S3Client } from "bun";
import { writeStaticAssetManifest } from "./generate-asset-manifest";
import {
  collectProductionAssets,
  type ProductionAssetFile,
} from "./lib/production-assets";

const ROOT_DIR = path.resolve(import.meta.dir, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const CACHE_PATH = path.join(ROOT_DIR, ".r2-sync-cache.json");
const CORS_PATH = path.join(ROOT_DIR, "deploy", "r2", "cors.json");
const CACHE_CONTROL = "public, max-age=31536000, immutable";

interface SyncCacheFile {
  bucket: string;
  hashes: Record<string, string>;
}

function sha256File(absPath: string): string {
  return createHash("sha256").update(fs.readFileSync(absPath)).digest("hex");
}

function loadSyncCache(bucket: string): Record<string, string> {
  if (!fs.existsSync(CACHE_PATH)) return {};
  try {
    const parsed = JSON.parse(
      fs.readFileSync(CACHE_PATH, "utf8"),
    ) as Partial<SyncCacheFile>;
    if (parsed.bucket !== bucket || !parsed.hashes) return {};
    return parsed.hashes;
  } catch {
    return {};
  }
}

function saveSyncCache(bucket: string, hashes: Record<string, string>): void {
  const payload: SyncCacheFile = { bucket, hashes };
  fs.writeFileSync(CACHE_PATH, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}

function resolveWranglerCommand(): { bin: string; prefixArgs: string[] } {
  const candidates =
    process.platform === "win32"
      ? [
          path.join(
            ROOT_DIR,
            "mp-server",
            "node_modules",
            ".bin",
            "wrangler.exe",
          ),
          path.join(
            ROOT_DIR,
            "mp-server",
            "node_modules",
            ".bin",
            "wrangler.cmd",
          ),
          path.join(ROOT_DIR, "node_modules", ".bin", "wrangler.exe"),
          path.join(ROOT_DIR, "node_modules", ".bin", "wrangler.cmd"),
        ]
      : [
          path.join(ROOT_DIR, "mp-server", "node_modules", ".bin", "wrangler"),
          path.join(ROOT_DIR, "node_modules", ".bin", "wrangler"),
        ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return { bin: candidate, prefixArgs: [] };
    }
  }
  return {
    bin: process.platform === "win32" ? "bunx.exe" : "bunx",
    prefixArgs: ["wrangler"],
  };
}

function runWrangler(args: string[]): { ok: boolean; stderr: string } {
  const { bin, prefixArgs } = resolveWranglerCommand();
  const proc = spawnSync(bin, [...prefixArgs, ...args], {
    cwd: ROOT_DIR,
    encoding: "utf8",
    shell: false,
  });
  if (proc.error) {
    return { ok: false, stderr: proc.error.message };
  }
  return {
    ok: proc.status === 0,
    stderr: (proc.stderr || proc.stdout || "").trim(),
  };
}

async function runWranglerAsync(
  args: string[],
): Promise<{ ok: boolean; stderr: string }> {
  const { bin, prefixArgs } = resolveWranglerCommand();
  try {
    const proc = Bun.spawn([bin, ...prefixArgs, ...args], {
      cwd: ROOT_DIR,
      stdout: "pipe",
      stderr: "pipe",
    });
    const [exitCode, stdoutText, stderrText] = await Promise.all([
      proc.exited,
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
    ]);
    return {
      ok: exitCode === 0,
      stderr: (stderrText || stdoutText).trim(),
    };
  } catch (err) {
    return {
      ok: false,
      stderr: err instanceof Error ? err.message : String(err),
    };
  }
}

interface S3Config {
  accessKeyId: string;
  secretAccessKey: string;
  endpoint: string;
}

function resolveS3Config(bucket: string): S3Config | null {
  const accessKeyId = (
    process.env.R2_ACCESS_KEY_ID ??
    process.env.S3_ACCESS_KEY_ID ??
    ""
  ).trim();
  const secretAccessKey = (
    process.env.R2_SECRET_ACCESS_KEY ??
    process.env.S3_SECRET_ACCESS_KEY ??
    ""
  ).trim();
  const rawEndpoint = (
    process.env.R2_ENDPOINT ??
    process.env.S3_ENDPOINT ??
    (process.env.R2_ACCOUNT_ID
      ? `https://${process.env.R2_ACCOUNT_ID.trim()}.r2.cloudflarestorage.com`
      : "")
  ).trim();

  if (!accessKeyId || !secretAccessKey || !rawEndpoint) return null;

  // Cloudflare dashboard menampilkan S3 API URL dengan akhiran `/<bucket>`.
  // Pangkas akhiran tersebut agar path objek tidak menjadi `/<bucket>/<bucket>/...`.
  const normalized = rawEndpoint
    .replace(/\/+$/, "")
    .replace(new RegExp(`/${bucket}$`), "");

  return { accessKeyId, secretAccessKey, endpoint: normalized };
}

async function uploadPoolS3(
  bucket: string,
  s3Cfg: S3Config,
  items: Array<{ asset: ProductionAssetFile; hash: string }>,
  concurrency: number,
  hashes: Record<string, string>,
): Promise<{ uploaded: number; failed: string[] }> {
  const client = new S3Client({
    accessKeyId: s3Cfg.accessKeyId,
    secretAccessKey: s3Cfg.secretAccessKey,
    bucket,
    endpoint: s3Cfg.endpoint,
    region: "auto",
  });

  let cursor = 0;
  let uploaded = 0;
  const failed: string[] = [];

  const worker = async () => {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      const entry = items[idx];
      if (!entry) break;
      const { asset, hash } = entry;
      try {
        await client.write(asset.relPath, Bun.file(asset.absPath), {
          type: asset.contentType,
          retry: 3,
        });
        uploaded += 1;
        hashes[asset.relPath] = hash;
        if (uploaded % 50 === 0 || uploaded === items.length) {
          console.log(`  [${uploaded}/${items.length}] ${asset.relPath}`);
          saveSyncCache(bucket, hashes);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        failed.push(`${asset.relPath}: ${msg}`);
        console.error(`  [GAGAL] ${asset.relPath} -> ${msg}`);
      }
    }
  };

  await Promise.all(
    Array.from(
      { length: Math.min(concurrency, Math.max(1, items.length)) },
      () => worker(),
    ),
  );
  return { uploaded, failed };
}

async function uploadPool(
  bucket: string,
  items: Array<{ asset: ProductionAssetFile; hash: string }>,
  concurrency: number,
  hashes: Record<string, string>,
): Promise<{ uploaded: number; failed: string[] }> {
  let cursor = 0;
  let uploaded = 0;
  const failed: string[] = [];

  const worker = async () => {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      const entry = items[idx];
      if (!entry) break;
      const { asset, hash } = entry;
      const res = await runWranglerAsync([
        "r2",
        "object",
        "put",
        `${bucket}/${asset.relPath}`,
        "--file",
        asset.absPath,
        "--content-type",
        asset.contentType,
        "--cache-control",
        CACHE_CONTROL,
        "--remote",
      ]);
      if (res.ok) {
        uploaded += 1;
        hashes[asset.relPath] = hash;
        if (uploaded % 25 === 0 || uploaded === items.length) {
          console.log(`  [${uploaded}/${items.length}] ${asset.relPath}`);
          saveSyncCache(bucket, hashes);
        }
      } else {
        failed.push(`${asset.relPath}: ${res.stderr}`);
        console.error(`  [GAGAL] ${asset.relPath} -> ${res.stderr}`);
      }
    }
  };

  await Promise.all(
    Array.from(
      { length: Math.min(concurrency, Math.max(1, items.length)) },
      () => worker(),
    ),
  );
  return { uploaded, failed };
}

async function main() {
  const { values } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      bucket: { type: "string" },
      "dry-run": { type: "boolean", default: false },
      force: { type: "boolean", default: false },
      "apply-cors": { type: "boolean", default: false },
      concurrency: { type: "string" },
    },
  });

  const bucket = (
    values.bucket ??
    process.env.R2_BUCKET_NAME ??
    "aruji-quest-assets"
  ).trim();
  const s3Cfg = resolveS3Config(bucket);
  const dryRun = Boolean(values["dry-run"]);
  const force = Boolean(values.force);
  const defaultConcurrency = s3Cfg ? 20 : 6;
  const concurrency = Math.max(
    1,
    Math.min(32, Number(values.concurrency) || defaultConcurrency),
  );

  // Selalu sinkronkan manifest statis sebelum unggah ke R2
  writeStaticAssetManifest();

  const assets = collectProductionAssets(PUBLIC_DIR);
  const totalBytes = assets.reduce((sum, a) => sum + a.sizeBytes, 0);
  const totalMb = (totalBytes / 1_048_576).toFixed(2);
  const cachedHashes = force ? {} : loadSyncCache(bucket);

  const pending: Array<{ asset: ProductionAssetFile; hash: string }> = [];
  for (const asset of assets) {
    const hash = sha256File(asset.absPath);
    if (cachedHashes[asset.relPath] !== hash) {
      pending.push({ asset, hash });
    }
  }

  console.log("Sinkronisasi Aset Produksi Aruji Quest -> Cloudflare R2");
  console.log(`  Bucket tujuan : ${bucket}`);
  console.log(
    `  Mode unggah   : ${s3Cfg ? `Bun S3Client paralel (${concurrency}x)` : `Wrangler CLI (${concurrency}x — isi R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_ENDPOINT agar ~20x lebih cepat)`}`,
  );
  console.log(`  Total aset    : ${assets.length} berkas (${totalMb} MB)`);
  console.log(`  Perlu unggah  : ${pending.length} berkas`);
  console.log(`  Cache-Control : ${CACHE_CONTROL}`);

  if (dryRun) {
    console.log("\nMode --dry-run aktif. Tidak ada berkas yang diunggah.");
    for (const sample of pending.slice(0, 10)) {
      console.log(
        `  contoh: ${sample.asset.relPath} (${sample.asset.contentType}, ${(sample.asset.sizeBytes / 1024).toFixed(1)} KB)`,
      );
    }
    if (pending.length > 10) {
      console.log(`  ... dan ${pending.length - 10} berkas lainnya.`);
    }
    console.log(
      `\nLangkah berikutnya:\n  1. .\\mp-server\\node_modules\\.bin\\wrangler.exe login\n  2. .\\mp-server\\node_modules\\.bin\\wrangler.exe r2 bucket create ${bucket}\n  3. bun run r2:sync -- --bucket ${bucket} --apply-cors`,
    );
    return;
  }

  if (values["apply-cors"]) {
    console.log(`\nMenerapkan CORS dari ${CORS_PATH}...`);
    const corsRes = runWrangler([
      "r2",
      "bucket",
      "cors",
      "set",
      bucket,
      "--file",
      CORS_PATH,
      "-y",
    ]);
    if (!corsRes.ok) {
      console.error(`Gagal menerapkan CORS: ${corsRes.stderr}`);
      process.exit(1);
    }
    console.log("CORS berhasil diterapkan.");
  }

  if (pending.length === 0) {
    console.log("\nSemua aset sudah sinkron dengan R2 (0 perubahan).");
    return;
  }

  const nextHashes = { ...cachedHashes };
  process.once("SIGINT", () => {
    saveSyncCache(bucket, nextHashes);
    console.log(
      "\nDihentikan. Progres yang sudah terunggah tersimpan di .r2-sync-cache.json.",
    );
    process.exit(130);
  });

  const { uploaded, failed } = s3Cfg
    ? await uploadPoolS3(bucket, s3Cfg, pending, concurrency, nextHashes)
    : await uploadPool(bucket, pending, concurrency, nextHashes);
  saveSyncCache(bucket, nextHashes);

  console.log(
    `\nSelesai: ${uploaded}/${pending.length} berkas berhasil diunggah ke bucket "${bucket}".`,
  );
  if (failed.length > 0) {
    console.error(`Gagal (${failed.length} berkas):`);
    for (const msg of failed.slice(0, 15)) console.error(`  - ${msg}`);
    process.exit(1);
  }
}

if (import.meta.main) {
  await main();
}
