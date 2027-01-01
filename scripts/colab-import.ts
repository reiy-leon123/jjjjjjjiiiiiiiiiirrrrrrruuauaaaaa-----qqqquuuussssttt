/**
 * bun run colab:import <path-zip-atau-dir> [--dry-run] [--sync] [--bucket aruji-quest] [--allow-non-commercial] [--purge-out <file>] [--cdn-origin <url>]
 *
 * Mengimpor bundle hasil Colab Pro GPU (`bundle-manifest.json` + aset) secara atomik:
 * 1. Membuka ZIP (aman dari Zip Slip) atau direktori lokal
 * 2. Memvalidasi schema Zod `.strict()`, lisensi komersial (fail-closed), path allowlist, byte length, SHA-256, dan header MP3
 * 3. Mendeteksi overwrite aset yang berubah lalu menyiapkan daftar URL Purge Cache Cloudflare R2
 * 4. Menulis ke `public/`, memperbarui `src/lib/asset-manifest.generated.json`, dan opsional menyinkronkan ke R2
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { writeStaticAssetManifest } from "./generate-asset-manifest";
import {
  type BundleManifest,
  buildCloudflarePurgeUrls,
  COLAB_ASSET_CDN_ORIGIN,
  detectOverwrites,
  normalizeRelPath,
  type OverwriteReport,
  parseBundleManifest,
  readZipArchiveEntries,
  validateLoadedBundle,
} from "./lib/colab-bundle";

const ROOT_DIR = path.resolve(import.meta.dir, "..");
const DEFAULT_PUBLIC_DIR = path.join(ROOT_DIR, "public");
const DEFAULT_STAGING_DIR = path.join(ROOT_DIR, "colab", ".staging");

export interface RunColabImportOptions {
  inputPath: string;
  dryRun?: boolean;
  sync?: boolean;
  bucket?: string;
  allowNonCommercial?: boolean;
  purgeOut?: string;
  cdnOrigin?: string;
  publicDir?: string;
  stagingDir?: string;
  skipManifest?: boolean;
  skipR2?: boolean;
  quiet?: boolean;
}

export interface RunColabImportResult {
  manifest: BundleManifest;
  fileCount: number;
  totalBytes: number;
  overwrites: OverwriteReport;
  purgeUrls: string[];
  purgeFilePath: string | null;
  applied: boolean;
}

function loadBundleSource(inputPath: string): {
  manifestRaw: unknown;
  getFileBuffer: (relPath: string) => Buffer | null;
} {
  const absInput = path.resolve(inputPath);
  if (!fs.existsSync(absInput)) {
    throw new Error(`Sumber bundle tidak ditemukan: ${absInput}`);
  }

  const stat = fs.statSync(absInput);
  if (stat.isFile()) {
    if (!absInput.toLowerCase().endsWith(".zip")) {
      throw new Error(
        `Berkas input harus berekstensi .zip atau berupa direktori: ${absInput}`,
      );
    }
    const entries = readZipArchiveEntries(fs.readFileSync(absInput));
    const manifestBuf = entries.get("bundle-manifest.json");
    if (!manifestBuf) {
      throw new Error(
        "Berkas bundle-manifest.json tidak ditemukan di root arsip ZIP.",
      );
    }
    return {
      manifestRaw: JSON.parse(manifestBuf.toString("utf8")),
      getFileBuffer: (relPath: string) => entries.get(relPath) ?? null,
    };
  }

  if (stat.isDirectory()) {
    const manifestPath = path.join(absInput, "bundle-manifest.json");
    if (!fs.existsSync(manifestPath)) {
      throw new Error(
        "Berkas bundle-manifest.json tidak ditemukan di root direktori bundle.",
      );
    }
    const manifestRaw = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    return {
      manifestRaw,
      getFileBuffer: (relPath: string) => {
        const normalized = normalizeRelPath(relPath);
        const resolved = path.resolve(absInput, normalized);
        const relCheck = path.relative(absInput, resolved);
        if (relCheck.startsWith("..") || path.isAbsolute(relCheck)) {
          throw new Error(
            `Akses path di luar direktori bundle ditolak: "${relPath}".`,
          );
        }
        if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
          return null;
        }
        return fs.readFileSync(resolved);
      },
    };
  }

  throw new Error(`Tipe input tidak didukung: ${absInput}`);
}

export function runColabImport(
  options: RunColabImportOptions,
): RunColabImportResult {
  const dryRun = options.dryRun ?? false;
  const sync = options.sync ?? false;
  const bucket = options.bucket ?? process.env.R2_BUCKET_NAME ?? "aruji-quest";
  const cdnOrigin = options.cdnOrigin ?? COLAB_ASSET_CDN_ORIGIN;
  const publicDir = options.publicDir ?? DEFAULT_PUBLIC_DIR;
  const stagingDir = options.stagingDir ?? DEFAULT_STAGING_DIR;
  const log = (msg: string) => {
    if (!options.quiet) console.log(msg);
  };

  const { manifestRaw, getFileBuffer } = loadBundleSource(options.inputPath);
  const manifest = parseBundleManifest(manifestRaw);

  const validation = validateLoadedBundle({
    manifest,
    getFileBuffer,
    allowNonCommercial: options.allowNonCommercial,
    syncRequested: sync,
  });

  if (!validation.ok) {
    throw new Error(
      `Validasi bundle gagal (${validation.errors.length} galat):\n${validation.errors
        .map((err, idx) => `  ${idx + 1}. ${err}`)
        .join("\n")}`,
    );
  }

  const { validatedFiles } = validation;
  const totalBytes = validatedFiles.reduce((sum, f) => sum + f.bytes, 0);
  const overwrites = detectOverwrites(publicDir, validatedFiles);
  const purgeUrls = buildCloudflarePurgeUrls(
    overwrites.overwrittenChanged,
    cdnOrigin,
  );

  log(`[colab:import] Kind: ${manifest.kind} | Engine: ${manifest.engine}`);
  log(
    `[colab:import] Lisensi: ${manifest.license.speakerOrModel} | commercialAllowed=${manifest.license.commercialAllowed}`,
  );
  log(
    `[colab:import] Atribusi: ${manifest.license.attributionText ?? "(tidak diwajibkan / null)"}`,
  );
  if (manifest.license.attributionText !== null) {
    log(
      "[colab:import] Catatan: Pastikan atribusi dicatat di src/lib/credits-data.ts sebelum rilis publik.",
    );
  }
  log(
    `[colab:import] Total berkas valid: ${validatedFiles.length} (${(totalBytes / 1_048_576).toFixed(2)} MB) | baru: ${overwrites.newFiles.length}, timpa-berubah: ${overwrites.overwrittenChanged.length}, identik: ${overwrites.overwrittenIdentical.length}`,
  );

  const writePurgeFile = (targetPath: string): string => {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, `${purgeUrls.join("\n")}\n`, "utf8");
    return targetPath;
  };

  if (dryRun) {
    let purgeFilePath: string | null = null;
    if (purgeUrls.length > 0) {
      log(
        `[colab:import] Daftar URL Purge Cache Cloudflare R2 (${purgeUrls.length}):`,
      );
      for (const url of purgeUrls) {
        log(`  ${url}`);
      }
      if (options.purgeOut) {
        purgeFilePath = writePurgeFile(path.resolve(options.purgeOut));
        log(`[colab:import] Daftar Purge URL disimpan ke ${purgeFilePath}`);
      }
    }
    log("[colab:import] Mode --dry-run selesai (0 berkas ditulis).");
    return {
      manifest,
      fileCount: validatedFiles.length,
      totalBytes,
      overwrites,
      purgeUrls,
      purgeFilePath,
      applied: false,
    };
  }

  for (const file of validatedFiles) {
    const dest = path.join(publicDir, file.targetRel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, file.buffer);
  }
  log(`[colab:import] ${validatedFiles.length} berkas ditulis ke public/.`);

  if (!options.skipManifest) {
    const generated = writeStaticAssetManifest();
    log(
      `[colab:import] Manifest aset diperbarui (${generated.productionSummary.fileCount} berkas produksi, ${generated.audioTracks.length} track audio game).`,
    );
  }

  if (!options.skipR2) {
    const r2Args = sync
      ? ["scripts/r2-sync.ts", "--bucket", bucket]
      : ["scripts/r2-sync.ts", "--dry-run", "--bucket", bucket];
    log(
      `[colab:import] Menjalankan ${sync ? "sinkronisasi R2" : "pratinjau R2 (--dry-run)"}: bun ${r2Args.join(" ")}`,
    );
    const proc = spawnSync(process.execPath, r2Args, {
      cwd: ROOT_DIR,
      stdio: "inherit",
    });
    if (proc.status !== 0) {
      throw new Error(
        `Perintah r2-sync.ts gagal dengan exit code ${proc.status ?? 1}.`,
      );
    }
  }

  let purgeFilePath: string | null = null;
  if (purgeUrls.length > 0) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const targetPath = options.purgeOut
      ? path.resolve(options.purgeOut)
      : path.join(stagingDir, `purge-urls-${timestamp}.txt`);
    purgeFilePath = writePurgeFile(targetPath);

    log(
      `[colab:import] PERINGATAN CACHE: ${purgeUrls.length} berkas lama ditimpa dengan isi baru.`,
    );
    log(
      "[colab:import] Lakukan Purge Cache di Cloudflare Dashboard (Caching -> Configuration -> Custom Purge) untuk URL berikut:",
    );
    for (const url of purgeUrls) {
      log(`  ${url}`);
    }
    log(`[colab:import] Daftar Purge URL disimpan ke: ${purgeFilePath}`);
  }

  return {
    manifest,
    fileCount: validatedFiles.length,
    totalBytes,
    overwrites,
    purgeUrls,
    purgeFilePath,
    applied: true,
  };
}

function main(): void {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      "dry-run": { type: "boolean", default: false },
      sync: { type: "boolean", default: false },
      bucket: { type: "string" },
      "allow-non-commercial": { type: "boolean", default: false },
      "purge-out": { type: "string" },
      "cdn-origin": { type: "string" },
    },
    strict: true,
  });

  const inputPath = positionals[0];
  if (!inputPath) {
    throw new Error(
      "Gunakan: bun run colab:import <path-zip-atau-dir> [--dry-run] [--sync] [--bucket aruji-quest] [--allow-non-commercial] [--purge-out <file>]",
    );
  }

  runColabImport({
    inputPath,
    dryRun: Boolean(values["dry-run"]),
    sync: Boolean(values.sync),
    bucket: values.bucket,
    allowNonCommercial: Boolean(values["allow-non-commercial"]),
    purgeOut: values["purge-out"],
    cdnOrigin: values["cdn-origin"],
  });
}

if (import.meta.main) {
  try {
    main();
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
