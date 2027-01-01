/**
 * Pustaka murni validasi bundle Colab Pro, pembaca/penulis ZIP aman (anti Zip Slip),
 * pemeriksaan lisensi komersial (fail-closed), dan generator daftar URL Purge Cache R2.
 *
 * Tanpa dependensi npm baru — hanya memakai modul bawaan Node/Bun dan `zod`.
 */

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { z } from "zod";
import { isExcludedRawPublicPath } from "./production-assets";

export const COLAB_ASSET_CDN_ORIGIN = "https://assets.aruji-quest.web.id";
export const MIN_VALID_AUDIO_BYTES = 500;
export const MAX_ZIP_FILES = 25_000;
export const MAX_ZIP_TOTAL_UNCOMPRESSED_BYTES = 512 * 1024 * 1024;

export const BUNDLE_KINDS = [
  "audio-dojo",
  "audio-voice",
  "sprite-2d",
  "raw-3d",
] as const;

export type BundleKind = (typeof BUNDLE_KINDS)[number];

export const BUNDLE_ENGINES = [
  "aivisspeech",
  "voicevox",
  "style-bert-vits2",
  "rembg",
  "blender-headless",
] as const;

export type BundleEngine = (typeof BUNDLE_ENGINES)[number];

export const bundleFileEntrySchema = z
  .object({
    targetRel: z.string().min(1),
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
    bytes: z.number().int().positive(),
    sourceRel: z.string().min(1).optional(),
  })
  .strict();

export type BundleFileEntry = z.infer<typeof bundleFileEntrySchema>;

export const bundleLicenseSchema = z
  .object({
    speakerOrModel: z.string().min(1),
    commercialAllowed: z.boolean(),
    attributionText: z.string().min(1).nullable(),
  })
  .strict();

export type BundleLicense = z.infer<typeof bundleLicenseSchema>;

export const bundleManifestSchema = z
  .object({
    schemaVersion: z.literal(1),
    kind: z.enum(BUNDLE_KINDS),
    generatedAt: z.string().min(1),
    engine: z.enum(BUNDLE_ENGINES),
    license: bundleLicenseSchema,
    files: z.array(bundleFileEntrySchema).min(1),
  })
  .strict();

export type BundleManifest = z.infer<typeof bundleManifestSchema>;

export function parseBundleManifest(rawJson: unknown): BundleManifest {
  return bundleManifestSchema.parse(rawJson);
}

const WINDOWS_DRIVE_RE = /^[a-zA-Z]:/;

const TARGET_REL_PATTERNS: Record<BundleKind, RegExp> = {
  "audio-voice": /^assets\/audio\/[a-z0-9-]+\.mp3$/,
  "audio-dojo":
    /^assets\/audio\/ja\/(?:female|male|chibi)\/(?:rg\/)?[a-z0-9-]+\.mp3$/,
  "sprite-2d":
    /^(?:character|monsters|backgrounds|items)\/[a-zA-Z0-9/_-]+\.(?:webp|png)$/,
  "raw-3d": /^3D\/raw\/[a-zA-Z0-9/_-]+\.(?:glb|json)$/,
};

export function normalizeRelPath(raw: string): string {
  if (!raw || raw.trim().length === 0) {
    throw new Error("Path relatif tidak boleh kosong.");
  }
  if (raw.includes("\0")) {
    throw new Error(`Path mengandung null byte ilegal: "${raw}".`);
  }

  const unified = raw.replaceAll("\\", "/");

  if (unified.startsWith("/")) {
    throw new Error(`Path absolut tidak diizinkan: "${raw}".`);
  }
  if (WINDOWS_DRIVE_RE.test(unified)) {
    throw new Error(`Path drive Windows tidak diizinkan: "${raw}".`);
  }

  const segments = unified.split("/");
  for (const seg of segments) {
    if (seg.length === 0) {
      throw new Error(`Path mengandung segmen kosong ilegal: "${raw}".`);
    }
    if (seg === "." || seg === "..") {
      throw new Error(`Path traversal terdeteksi dan ditolak: "${raw}".`);
    }
  }

  return segments.join("/");
}

export function validateBundleTargetRel(
  kind: BundleKind,
  targetRel: string,
): string {
  const normalized = normalizeRelPath(targetRel);

  if (kind !== "raw-3d" && isExcludedRawPublicPath(normalized)) {
    throw new Error(
      `Target "${normalized}" berada pada daftar pengecualian aset mentah (RAW) untuk kind "${kind}".`,
    );
  }

  const pattern = TARGET_REL_PATTERNS[kind];
  if (!pattern.test(normalized)) {
    throw new Error(
      `Target "${normalized}" tidak sesuai pola allowlist untuk kind "${kind}".`,
    );
  }

  return normalized;
}

export function isLikelyValidMp3Buffer(buf: Buffer): boolean {
  if (buf.length < MIN_VALID_AUDIO_BYTES) return false;

  // Header tag ID3v2
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) {
    return true;
  }

  // Cari frame sync MPEG audio yang valid dalam 256 byte pertama
  const scanLimit = Math.min(buf.length - 2, 256);
  for (let i = 0; i < scanLimit; i += 1) {
    const b0 = buf[i] ?? 0;
    const b1 = buf[i + 1] ?? 0;
    const b2 = buf[i + 2] ?? 0;
    if (
      b0 === 0xff &&
      (b1 & 0xe0) === 0xe0 &&
      (b1 & 0x18) !== 0x08 &&
      (b1 & 0x06) !== 0x00 &&
      (b2 & 0xf0) !== 0xf0
    ) {
      return true;
    }
  }

  return false;
}

export function sha256Buffer(buf: Buffer): string {
  return createHash("sha256").update(buf).digest("hex");
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let j = 0; j < 8; j += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32Buffer(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    const idx = (crc ^ (buf[i] ?? 0)) & 0xff;
    crc = ((CRC32_TABLE[idx] ?? 0) ^ (crc >>> 8)) >>> 0;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_DIR_SIGNATURE = 0x02014b50;
const LOCAL_HEADER_SIGNATURE = 0x04034b50;
const MAX_EOCD_SEARCH = 65_557; // 22 bytes min EOCD + 65535 max comment

export function readZipArchiveEntries(zipBuffer: Buffer): Map<string, Buffer> {
  if (zipBuffer.length < 22) {
    throw new Error("Arsip ZIP terlalu kecil atau rusak.");
  }

  const searchStart = Math.max(0, zipBuffer.length - MAX_EOCD_SEARCH);
  let eocdOffset = -1;
  for (let pos = zipBuffer.length - 22; pos >= searchStart; pos -= 1) {
    if (zipBuffer.readUInt32LE(pos) === EOCD_SIGNATURE) {
      eocdOffset = pos;
      break;
    }
  }

  if (eocdOffset < 0) {
    throw new Error(
      "Signature End of Central Directory (EOCD) ZIP tidak ditemukan.",
    );
  }

  const diskNumber = zipBuffer.readUInt16LE(eocdOffset + 4);
  const cdDiskNumber = zipBuffer.readUInt16LE(eocdOffset + 6);
  if (diskNumber !== 0 || cdDiskNumber !== 0) {
    throw new Error("Arsip ZIP multi-disk tidak didukung.");
  }

  const entryCount = zipBuffer.readUInt16LE(eocdOffset + 10);
  const cdSize = zipBuffer.readUInt32LE(eocdOffset + 12);
  const cdOffset = zipBuffer.readUInt32LE(eocdOffset + 16);

  if (entryCount > MAX_ZIP_FILES) {
    throw new Error(
      `Arsip ZIP melebihi batas maksimum ${MAX_ZIP_FILES} berkas (${entryCount}).`,
    );
  }
  if (cdOffset + cdSize > zipBuffer.length) {
    throw new Error("Offset Central Directory ZIP melewati ukuran berkas.");
  }

  const entries = new Map<string, Buffer>();
  let totalUncompressed = 0;
  let cursor = cdOffset;

  for (let i = 0; i < entryCount; i += 1) {
    if (cursor + 46 > zipBuffer.length) {
      throw new Error(
        `Header Central Directory terpotong pada entri ke-${i + 1}.`,
      );
    }
    if (zipBuffer.readUInt32LE(cursor) !== CENTRAL_DIR_SIGNATURE) {
      throw new Error(
        `Signature Central Directory tidak valid pada entri ke-${i + 1}.`,
      );
    }

    const flags = zipBuffer.readUInt16LE(cursor + 8);
    const method = zipBuffer.readUInt16LE(cursor + 10);
    const expectedCrc = zipBuffer.readUInt32LE(cursor + 16);
    const compressedSize = zipBuffer.readUInt32LE(cursor + 20);
    const uncompressedSize = zipBuffer.readUInt32LE(cursor + 24);
    const fileNameLen = zipBuffer.readUInt16LE(cursor + 28);
    const extraLen = zipBuffer.readUInt16LE(cursor + 30);
    const commentLen = zipBuffer.readUInt16LE(cursor + 32);
    const localHeaderOffset = zipBuffer.readUInt32LE(cursor + 42);

    if (cursor + 46 + fileNameLen + extraLen + commentLen > zipBuffer.length) {
      throw new Error(
        `Data metadata Central Directory terpotong pada entri ke-${i + 1}.`,
      );
    }

    const rawName = zipBuffer
      .subarray(cursor + 46, cursor + 46 + fileNameLen)
      .toString("utf8");
    cursor += 46 + fileNameLen + extraLen + commentLen;

    // Lewati entri direktori
    if (rawName.endsWith("/") && uncompressedSize === 0) {
      continue;
    }

    if ((flags & 0x01) !== 0) {
      throw new Error(`Entri ZIP terenkripsi tidak didukung: "${rawName}".`);
    }

    const normalizedName = normalizeRelPath(rawName);
    if (entries.has(normalizedName)) {
      throw new Error(`Entri ZIP duplikat terdeteksi: "${normalizedName}".`);
    }

    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_ZIP_TOTAL_UNCOMPRESSED_BYTES) {
      throw new Error(
        `Ukuran total hasil dekompresi ZIP melebihi batas ${MAX_ZIP_TOTAL_UNCOMPRESSED_BYTES} byte.`,
      );
    }

    if (localHeaderOffset + 30 > zipBuffer.length) {
      throw new Error(`Local File Header terpotong untuk "${normalizedName}".`);
    }
    if (zipBuffer.readUInt32LE(localHeaderOffset) !== LOCAL_HEADER_SIGNATURE) {
      throw new Error(
        `Signature Local File Header tidak valid untuk "${normalizedName}".`,
      );
    }

    const localNameLen = zipBuffer.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = zipBuffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;

    if (dataEnd > zipBuffer.length) {
      throw new Error(`Payload data ZIP terpotong untuk "${normalizedName}".`);
    }

    const compressedData = zipBuffer.subarray(dataStart, dataEnd);
    let data: Buffer;

    if (method === 0) {
      data = Buffer.from(compressedData);
    } else if (method === 8) {
      data = inflateRawSync(compressedData, {
        maxOutputLength: Math.max(uncompressedSize, 1),
      });
    } else {
      throw new Error(
        `Metode kompresi ZIP ${method} tidak didukung untuk "${normalizedName}".`,
      );
    }

    if (data.length !== uncompressedSize) {
      throw new Error(
        `Ukuran hasil dekompresi tidak cocok untuk "${normalizedName}" (diharapkan ${uncompressedSize}, dapat ${data.length}).`,
      );
    }

    const actualCrc = crc32Buffer(data);
    if (actualCrc !== expectedCrc) {
      throw new Error(
        `Checksum CRC-32 tidak cocok untuk "${normalizedName}" (diharapkan ${expectedCrc.toString(16)}, dapat ${actualCrc.toString(16)}).`,
      );
    }

    entries.set(normalizedName, data);
  }

  return entries;
}

export function createZipArchiveBuffer(
  entries: Record<string, Buffer | string>,
  options: { compress?: boolean } = {},
): Buffer {
  const shouldCompress = options.compress ?? true;
  const localParts: Buffer[] = [];
  const cdParts: Buffer[] = [];
  let offset = 0;
  let fileCount = 0;

  for (const [rawName, rawValue] of Object.entries(entries)) {
    const nameBuf = Buffer.from(rawName.replaceAll("\\", "/"), "utf8");
    const uncompressed = Buffer.isBuffer(rawValue)
      ? rawValue
      : Buffer.from(rawValue, "utf8");
    const crc = crc32Buffer(uncompressed);

    let method = 0;
    let payload: Buffer = uncompressed;
    if (shouldCompress && uncompressed.length > 0) {
      const deflated = deflateRawSync(uncompressed);
      if (deflated.length < uncompressed.length) {
        method = 8;
        payload = deflated;
      }
    }

    const localHeader = Buffer.alloc(30 + nameBuf.length);
    localHeader.writeUInt32LE(LOCAL_HEADER_SIGNATURE, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 flag
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0, 12); // mod date
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra length
    nameBuf.copy(localHeader, 30);

    const cdHeader = Buffer.alloc(46 + nameBuf.length);
    cdHeader.writeUInt32LE(CENTRAL_DIR_SIGNATURE, 0);
    cdHeader.writeUInt16LE(20, 4); // version made by
    cdHeader.writeUInt16LE(20, 6); // version needed
    cdHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    cdHeader.writeUInt16LE(method, 10);
    cdHeader.writeUInt16LE(0, 12); // mod time
    cdHeader.writeUInt16LE(0, 14); // mod date
    cdHeader.writeUInt32LE(crc, 16);
    cdHeader.writeUInt32LE(payload.length, 20);
    cdHeader.writeUInt32LE(uncompressed.length, 24);
    cdHeader.writeUInt16LE(nameBuf.length, 28);
    cdHeader.writeUInt16LE(0, 30); // extra length
    cdHeader.writeUInt16LE(0, 32); // comment length
    cdHeader.writeUInt16LE(0, 34); // disk number start
    cdHeader.writeUInt16LE(0, 36); // internal file attrs
    cdHeader.writeUInt32LE(0, 38); // external file attrs
    cdHeader.writeUInt32LE(offset, 42);
    nameBuf.copy(cdHeader, 46);

    localParts.push(localHeader, payload);
    cdParts.push(cdHeader);
    offset += localHeader.length + payload.length;
    fileCount += 1;
  }

  const cdBuf = Buffer.concat(cdParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(EOCD_SIGNATURE, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(fileCount, 8);
  eocd.writeUInt16LE(fileCount, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, cdBuf, eocd]);
}

export interface ValidatedBundleFile {
  targetRel: string;
  sourceRel: string;
  sha256: string;
  bytes: number;
  buffer: Buffer;
}

export type BundleValidationResult =
  | { ok: true; validatedFiles: ValidatedBundleFile[] }
  | { ok: false; errors: string[] };

const MAX_COLLECTED_ERRORS = 20;

export function validateLoadedBundle(params: {
  manifest: BundleManifest;
  getFileBuffer: (relPath: string) => Buffer | null;
  allowNonCommercial?: boolean;
  syncRequested?: boolean;
}): BundleValidationResult {
  const { manifest, getFileBuffer, allowNonCommercial, syncRequested } = params;
  const errors: string[] = [];
  const pushError = (msg: string) => {
    if (errors.length < MAX_COLLECTED_ERRORS) {
      errors.push(msg);
    }
  };

  if (manifest.license.commercialAllowed !== true) {
    if (syncRequested) {
      pushError(
        `Lisensi "${manifest.license.speakerOrModel}" tidak mengizinkan penggunaan komersial (commercialAllowed: false). Sinkronisasi ke R2 produksi diblokir secara permanen.`,
      );
    } else if (!allowNonCommercial) {
      pushError(
        `Lisensi "${manifest.license.speakerOrModel}" memiliki commercialAllowed: false. Verifikasi lisensi terlebih dulu, atau gunakan --allow-non-commercial hanya untuk pengujian lokal.`,
      );
    }
  }

  const seenTargets = new Set<string>();
  const validatedFiles: ValidatedBundleFile[] = [];
  const isAudioKind =
    manifest.kind === "audio-voice" || manifest.kind === "audio-dojo";

  for (const entry of manifest.files) {
    if (errors.length >= MAX_COLLECTED_ERRORS) break;

    let normalizedTarget: string;
    try {
      normalizedTarget = validateBundleTargetRel(
        manifest.kind,
        entry.targetRel,
      );
    } catch (err) {
      pushError(err instanceof Error ? err.message : String(err));
      continue;
    }

    if (seenTargets.has(normalizedTarget)) {
      pushError(`Duplikasi targetRel dalam manifest: "${normalizedTarget}".`);
      continue;
    }
    seenTargets.add(normalizedTarget);

    let normalizedSource: string;
    try {
      normalizedSource = entry.sourceRel
        ? normalizeRelPath(entry.sourceRel)
        : normalizedTarget;
    } catch (err) {
      pushError(err instanceof Error ? err.message : String(err));
      continue;
    }

    const buf = getFileBuffer(normalizedSource);
    if (!buf) {
      pushError(
        `Berkas tidak ditemukan di dalam bundle: "${normalizedSource}" (target: "${normalizedTarget}").`,
      );
      continue;
    }

    if (buf.length !== entry.bytes) {
      pushError(
        `Ukuran berkas "${normalizedTarget}" tidak cocok (manifest ${entry.bytes} byte, aktual ${buf.length} byte).`,
      );
      continue;
    }

    const actualSha = sha256Buffer(buf);
    if (actualSha !== entry.sha256) {
      pushError(
        `Checksum SHA-256 "${normalizedTarget}" tidak cocok (manifest ${entry.sha256.slice(0, 12)}..., aktual ${actualSha.slice(0, 12)}...).`,
      );
      continue;
    }

    if (isAudioKind && !isLikelyValidMp3Buffer(buf)) {
      pushError(
        `Berkas audio "${normalizedTarget}" gagal validasi MP3 (minimal ${MIN_VALID_AUDIO_BYTES} byte dengan header ID3/MPEG valid).`,
      );
      continue;
    }

    validatedFiles.push({
      targetRel: normalizedTarget,
      sourceRel: normalizedSource,
      sha256: actualSha,
      bytes: buf.length,
      buffer: buf,
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, validatedFiles };
}

export interface OverwriteReport {
  newFiles: string[];
  overwrittenChanged: string[];
  overwrittenIdentical: string[];
}

export function detectOverwrites(
  publicDir: string,
  entries: ReadonlyArray<{ targetRel: string; sha256: string; bytes: number }>,
): OverwriteReport {
  const newFiles: string[] = [];
  const overwrittenChanged: string[] = [];
  const overwrittenIdentical: string[] = [];

  for (const entry of entries) {
    const dest = path.join(publicDir, entry.targetRel);
    if (!fs.existsSync(dest)) {
      newFiles.push(entry.targetRel);
      continue;
    }
    const existingBuf = fs.readFileSync(dest);
    if (
      existingBuf.length === entry.bytes &&
      sha256Buffer(existingBuf) === entry.sha256
    ) {
      overwrittenIdentical.push(entry.targetRel);
    } else {
      overwrittenChanged.push(entry.targetRel);
    }
  }

  return { newFiles, overwrittenChanged, overwrittenIdentical };
}

export function buildCloudflarePurgeUrls(
  targetRels: readonly string[],
  cdnOrigin = COLAB_ASSET_CDN_ORIGIN,
): string[] {
  const cleanOrigin = cdnOrigin.replace(/\/+$/, "");
  const unique = new Set<string>();
  for (const rel of targetRels) {
    const cleanRel = rel.replaceAll("\\", "/").replace(/^\/+/, "");
    if (!cleanRel) continue;
    unique.add(`${cleanOrigin}/${cleanRel}`);
  }
  return [...unique].sort((a, b) => a.localeCompare(b));
}
