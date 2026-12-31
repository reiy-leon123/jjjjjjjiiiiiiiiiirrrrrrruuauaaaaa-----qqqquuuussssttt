/**
 * Filter kanonik aset produksi di `public/`.
 *
 * Dipakai bersama oleh:
 * - `scripts/generate-asset-manifest.ts`
 * - `scripts/r2-sync.ts`
 * - `scripts/build-paket.ts`
 *
 * Memastikan 2+ GB pack mentah (Aekashics, Pipoya, PSD, raw audio) tidak pernah
 * terunggah ke Cloudflare R2 atau ikut masuk ke paket rilis standalone.
 */

import fs from "node:fs";
import path from "node:path";

export const RAW_PUBLIC_PREFIXES = [
  "3D/raw/",
  "audio/raw/",
  "monsters/aekashics/",
  "monsters/aekashics-animated/",
  "monsters/pipoya/",
  "backgrounds/__MACOSX/",
  "backgrounds/PNG/",
  "backgrounds/PSD/",
  "backgrounds/1/",
  "backgrounds/2/",
  "backgrounds/3/",
  "backgrounds/4/",
  "backgrounds/5/",
  "backgrounds/6/",
  "backgrounds/7/",
  "backgrounds/8/",
  "items/book/",
  "items/currency/",
  "items/fantasy/",
  "items/katana/",
  "items/potions/",
  "items/weapon/",
  "items/weapon-armor-dark-fantasy/",
  "items/generated/",
] as const;

const RAW_PUBLIC_FILES = new Set([
  "backgrounds/COUPON.png",
  "backgrounds/license.txt",
  "backgrounds/readme.txt",
]);

const RAW_EXTENSIONS = new Set([".zip", ".crdownload", ".psd", ".pdf", ".url"]);

const CONTENT_TYPES: Record<string, string> = {
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".woff2": "font/woff2",
  ".json": "application/json",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
};

export interface ProductionAssetFile {
  /** Jalur relatif bergaris miring di dalam `public/`, mis. `monsters/n5/boss-minotaur.webp`. */
  relPath: string;
  /** Jalur publik diawali `/`, mis. `/monsters/n5/boss-minotaur.webp`. */
  publicPath: string;
  /** Jalur absolut pada disk lokal. */
  absPath: string;
  sizeBytes: number;
  contentType: string;
}

export function isExcludedRawPublicPath(relSlashPath: string): boolean {
  const normalized = relSlashPath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (RAW_PUBLIC_FILES.has(normalized)) return true;

  for (const prefix of RAW_PUBLIC_PREFIXES) {
    if (normalized.startsWith(prefix)) return true;
  }

  const ext = path.extname(normalized).toLowerCase();
  if (RAW_EXTENSIONS.has(ext)) return true;

  return false;
}

export function getAssetContentType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  return CONTENT_TYPES[ext] ?? "application/octet-stream";
}

export function collectProductionAssets(
  publicDir: string,
): ProductionAssetFile[] {
  if (!fs.existsSync(publicDir)) return [];
  const results: ProductionAssetFile[] = [];

  const walk = (currentDir: string, relPrefix: string) => {
    for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
      const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (isExcludedRawPublicPath(`${rel}/`)) continue;
        walk(path.join(currentDir, entry.name), rel);
        continue;
      }
      if (!entry.isFile()) continue;
      if (isExcludedRawPublicPath(rel)) continue;

      const absPath = path.join(currentDir, entry.name);
      const stat = fs.statSync(absPath);
      results.push({
        relPath: rel,
        publicPath: `/${rel}`,
        absPath,
        sizeBytes: stat.size,
        contentType: getAssetContentType(entry.name),
      });
    }
  };

  walk(publicDir, "");
  return results.sort((a, b) =>
    a.relPath.localeCompare(b.relPath, undefined, {
      numeric: true,
      sensitivity: "base",
    }),
  );
}
