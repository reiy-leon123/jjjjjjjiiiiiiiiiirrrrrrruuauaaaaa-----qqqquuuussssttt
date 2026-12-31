import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const GLB_MAGIC = 0x46546c67; // "glTF"
const GLB_VERSION = 2;
const CHUNK_TYPE_JSON = 0x4e4f534a; // "JSON"
const CHUNK_TYPE_BIN = 0x004e4942; // "BIN\0"
const CONSTANT_EPSILON = 1e-4;

export interface TextureOptimizeConfig {
  baseColorMaxSize?: number;
  normalMaxSize?: number;
  metallicRoughnessMaxSize?: number;
  defaultMaxSize?: number;
  quality?: number;
  normalQuality?: number;
}

export interface ClipSourceConfig {
  name: string;
  file: string;
  startFrame?: number;
  endFrame?: number;
  startSec?: number;
  endSec?: number;
  speed?: number;
  centerHipsXZ?: boolean;
  sourceClipIndex?: number;
}

export interface EntityClipsConfig {
  baseFile?: string;
  textures?: TextureOptimizeConfig;
  clips?: ClipSourceConfig[];
  ignoreFiles?: string[];
}

export interface GlbBuffer {
  byteLength: number;
  uri?: string;
}

export interface GlbBufferView {
  buffer: number;
  byteOffset?: number;
  byteLength: number;
  byteStride?: number;
  target?: number;
  name?: string;
  extensions?: Record<string, unknown>;
  extras?: unknown;
}

export interface GlbAccessor {
  bufferView?: number;
  byteOffset?: number;
  componentType: number;
  normalized?: boolean;
  count: number;
  type: "SCALAR" | "VEC2" | "VEC3" | "VEC4" | "MAT2" | "MAT3" | "MAT4";
  max?: number[];
  min?: number[];
  sparse?: Record<string, unknown>;
  name?: string;
  extensions?: Record<string, unknown>;
  extras?: unknown;
}

export interface GlbImage {
  uri?: string;
  mimeType?: string;
  bufferView?: number;
  name?: string;
  extensions?: Record<string, unknown>;
  extras?: unknown;
}

export interface GlbTexture {
  sampler?: number;
  source?: number;
  name?: string;
  extensions?: Record<string, unknown>;
  extras?: unknown;
}

export interface GlbTextureInfo {
  index: number;
  texCoord?: number;
  extensions?: Record<string, unknown>;
  extras?: unknown;
}

export interface GlbMaterial {
  name?: string;
  pbrMetallicRoughness?: {
    baseColorTexture?: GlbTextureInfo;
    metallicRoughnessTexture?: GlbTextureInfo;
    [key: string]: unknown;
  };
  normalTexture?: GlbTextureInfo;
  occlusionTexture?: GlbTextureInfo;
  emissiveTexture?: GlbTextureInfo;
  [key: string]: unknown;
}

export interface GlbMeshPrimitive {
  attributes: Record<string, number>;
  indices?: number;
  material?: number;
  mode?: number;
  targets?: Array<Record<string, number>>;
  extensions?: Record<string, unknown>;
  extras?: unknown;
}

export interface GlbMesh {
  primitives: GlbMeshPrimitive[];
  weights?: number[];
  name?: string;
  extensions?: Record<string, unknown>;
  extras?: unknown;
}

export interface GlbNode {
  name?: string;
  children?: number[];
  mesh?: number;
  skin?: number;
  translation?: number[];
  rotation?: number[];
  scale?: number[];
  matrix?: number[];
  [key: string]: unknown;
}

export interface GlbSkin {
  inverseBindMatrices?: number;
  skeleton?: number;
  joints: number[];
  name?: string;
  [key: string]: unknown;
}

export interface GlbAnimationSampler {
  input: number;
  interpolation?: "LINEAR" | "STEP" | "CUBICSPLINE";
  output: number;
  extensions?: Record<string, unknown>;
  extras?: unknown;
}

export interface GlbAnimationChannel {
  sampler: number;
  target: {
    node?: number;
    path: "translation" | "rotation" | "scale" | "weights";
    extensions?: Record<string, unknown>;
    extras?: unknown;
  };
  extensions?: Record<string, unknown>;
  extras?: unknown;
}

export interface GlbAnimation {
  name?: string;
  channels: GlbAnimationChannel[];
  samplers: GlbAnimationSampler[];
  extensions?: Record<string, unknown>;
  extras?: unknown;
}

export interface GlbDocument {
  asset: {
    version: string;
    generator?: string;
    minVersion?: string;
    copyright?: string;
    extensions?: Record<string, unknown>;
    extras?: unknown;
  };
  extensionsUsed?: string[];
  extensionsRequired?: string[];
  buffers?: GlbBuffer[];
  bufferViews?: GlbBufferView[];
  accessors?: GlbAccessor[];
  images?: GlbImage[];
  textures?: GlbTexture[];
  materials?: GlbMaterial[];
  meshes?: GlbMesh[];
  nodes?: GlbNode[];
  skins?: GlbSkin[];
  animations?: GlbAnimation[];
  [key: string]: unknown;
}

export interface ParsedGlb {
  json: GlbDocument;
  bin: Buffer;
}

export interface TextureOptimizeReport {
  index: number;
  name: string;
  role: "baseColor" | "normal" | "metallicRoughness" | "other";
  beforeBytes: number;
  afterBytes: number;
  maxSize: number;
  quality: number;
}

export interface ClipOptimizeReport {
  name: string;
  sourceFile: string;
  durationSec: number;
  channels: number;
  collapsedChannels: number;
  totalKeyframes: number;
}

export interface MergeOptimizeResult {
  buffer: Buffer;
  textures: TextureOptimizeReport[];
  clips: ClipOptimizeReport[];
  validation: GlbValidationSummary;
}

export interface GlbValidationSummary {
  totalBytes: number;
  bufferViews: number;
  accessors: number;
  images: number;
  animations: number;
  clipNames: string[];
}

export type ImageCompressor = (
  imgBytes: Buffer,
  mimeType: string,
  maxSize: number,
  quality: number,
) => Promise<Buffer>;

export interface MergeClipInput {
  config: ClipSourceConfig;
  buffer: Buffer;
}

export interface MergeOptimizeOptions {
  baseBuffer: Buffer;
  clips: MergeClipInput[];
  textures?: TextureOptimizeConfig;
  imageCompressor?: ImageCompressor;
}

const TYPE_COMPONENT_COUNTS: Record<GlbAccessor["type"], number> = {
  SCALAR: 1,
  VEC2: 2,
  VEC3: 3,
  VEC4: 4,
  MAT2: 4,
  MAT3: 9,
  MAT4: 16,
};

const COMPONENT_BYTE_SIZES: Record<number, number> = {
  5120: 1, // BYTE
  5121: 1, // UNSIGNED_BYTE
  5122: 2, // SHORT
  5123: 2, // UNSIGNED_SHORT
  5125: 4, // UNSIGNED_INT
  5126: 4, // FLOAT
};

class BinBuilder {
  private chunks: Buffer[] = [];
  private length = 0;

  align4(): void {
    const rem = this.length % 4;
    if (rem !== 0) {
      const pad = Buffer.alloc(4 - rem);
      this.chunks.push(pad);
      this.length += pad.length;
    }
  }

  append(data: Buffer): { byteOffset: number; byteLength: number } {
    this.align4();
    const byteOffset = this.length;
    const copy = Buffer.from(data);
    this.chunks.push(copy);
    this.length += copy.length;
    return { byteOffset, byteLength: copy.length };
  }

  build(): Buffer {
    this.align4();
    return Buffer.concat(this.chunks, this.length);
  }
}

export function parseGlb(buf: Buffer): ParsedGlb {
  if (buf.length < 20) {
    throw new Error(`GLB terlalu pendek (${buf.length} byte).`);
  }
  const magic = buf.readUInt32LE(0);
  if (magic !== GLB_MAGIC) {
    throw new Error(`Magic header GLB tidak valid: 0x${magic.toString(16)}.`);
  }
  const version = buf.readUInt32LE(4);
  if (version !== GLB_VERSION) {
    throw new Error(`Versi GLB tidak didukung: ${version} (harus 2).`);
  }
  const totalLen = buf.readUInt32LE(8);
  if (totalLen > buf.length) {
    throw new Error(
      `Ukuran GLB di header (${totalLen}) melebihi panjang buffer (${buf.length}).`,
    );
  }

  let offset = 12;
  let json: GlbDocument | null = null;
  let bin: Buffer = Buffer.alloc(0);

  while (offset < totalLen) {
    if (offset + 8 > totalLen) {
      throw new Error(`Header chunk GLB terpotong di offset ${offset}.`);
    }
    const chunkLen = buf.readUInt32LE(offset);
    const chunkType = buf.readUInt32LE(offset + 4);
    offset += 8;
    if (offset + chunkLen > totalLen) {
      throw new Error(`Isi chunk GLB terpotong di offset ${offset}.`);
    }
    const chunkData = buf.subarray(offset, offset + chunkLen);
    if (chunkType === CHUNK_TYPE_JSON) {
      const text = chunkData.toString("utf8").trimEnd();
      json = JSON.parse(text) as GlbDocument;
    } else if (chunkType === CHUNK_TYPE_BIN) {
      bin = Buffer.from(chunkData);
    }
    offset += chunkLen;
  }

  if (!json) {
    throw new Error("Chunk JSON tidak ditemukan di dalam GLB.");
  }
  return { json, bin };
}

export function encodeGlb(json: GlbDocument, bin: Buffer): Buffer {
  const binPad = (4 - (bin.length % 4)) % 4;
  const paddedBin =
    binPad === 0 ? bin : Buffer.concat([bin, Buffer.alloc(binPad, 0x00)]);

  const nextJson: GlbDocument = {
    ...json,
    buffers: [{ byteLength: paddedBin.length }],
  };
  const jsonRaw = Buffer.from(JSON.stringify(nextJson), "utf8");
  const jsonPad = (4 - (jsonRaw.length % 4)) % 4;
  const paddedJson =
    jsonPad === 0
      ? jsonRaw
      : Buffer.concat([jsonRaw, Buffer.alloc(jsonPad, 0x20)]);

  const hasBin = paddedBin.length > 0;
  const totalLen =
    12 + 8 + paddedJson.length + (hasBin ? 8 + paddedBin.length : 0);
  const out = Buffer.allocUnsafe(totalLen);

  out.writeUInt32LE(GLB_MAGIC, 0);
  out.writeUInt32LE(GLB_VERSION, 4);
  out.writeUInt32LE(totalLen, 8);

  let off = 12;
  out.writeUInt32LE(paddedJson.length, off);
  out.writeUInt32LE(CHUNK_TYPE_JSON, off + 4);
  paddedJson.copy(out, off + 8);
  off += 8 + paddedJson.length;

  if (hasBin) {
    out.writeUInt32LE(paddedBin.length, off);
    out.writeUInt32LE(CHUNK_TYPE_BIN, off + 4);
    paddedBin.copy(out, off + 8);
  }

  return out;
}

function pngHasAlpha(buf: Buffer): boolean {
  if (buf.length < 26) return false;
  if (
    buf[0] !== 0x89 ||
    buf[1] !== 0x50 ||
    buf[2] !== 0x4e ||
    buf[3] !== 0x47
  ) {
    return false;
  }
  const colorType = buf[25];
  return colorType === 4 || colorType === 6;
}

function extFromMimeType(mimeType: string): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes("png")) return ".png";
  if (lower.includes("jpeg") || lower.includes("jpg")) return ".jpg";
  if (lower.includes("webp")) return ".webp";
  return ".png";
}

export async function compressImageToWebp(
  imgBytes: Buffer,
  mimeType: string,
  maxSize: number,
  quality: number,
): Promise<Buffer> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "aruji-glb-"));
  const inPath = path.join(tmpDir, `input${extFromMimeType(mimeType)}`);
  const outPath = path.join(tmpDir, "output.webp");

  try {
    fs.writeFileSync(inPath, imgBytes);
    const pixFmt =
      mimeType.toLowerCase().includes("png") && pngHasAlpha(imgBytes)
        ? "yuva420p"
        : "yuv420p";
    const scaleFilter = `scale='min(iw,${maxSize})':'min(ih,${maxSize})':force_original_aspect_ratio=decrease:flags=lanczos`;

    const proc = Bun.spawn(
      [
        "ffmpeg",
        "-y",
        "-loglevel",
        "error",
        "-i",
        inPath,
        "-vf",
        scaleFilter,
        "-pix_fmt",
        pixFmt,
        "-c:v",
        "libwebp",
        "-quality",
        String(quality),
        "-compression_level",
        "6",
        outPath,
      ],
      { stdout: "pipe", stderr: "pipe" },
    );

    const exitCode = await proc.exited;
    if (exitCode !== 0) {
      const errText = await new Response(proc.stderr).text();
      throw new Error(`ffmpeg gagal mengompres tekstur GLB: ${errText}`);
    }

    if (!fs.existsSync(outPath)) {
      throw new Error("ffmpeg tidak menghasilkan berkas WebP.");
    }
    const outBuf = fs.readFileSync(outPath);
    if (outBuf.length === 0) {
      throw new Error("Hasil WebP tekstur GLB kosong.");
    }
    return outBuf;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function resolveTextureSourceIndex(tex: GlbTexture): number | undefined {
  const ext = tex.extensions?.EXT_texture_webp as
    | { source?: number }
    | undefined;
  return ext?.source ?? tex.source;
}

function classifyImageRoles(
  json: GlbDocument,
): Map<number, TextureOptimizeReport["role"]> {
  const roles = new Map<number, TextureOptimizeReport["role"]>();
  const textures = json.textures ?? [];

  const mark = (
    texInfo: GlbTextureInfo | undefined,
    role: TextureOptimizeReport["role"],
  ) => {
    if (!texInfo) return;
    const tex = textures[texInfo.index];
    if (!tex) return;
    const srcIdx = resolveTextureSourceIndex(tex);
    if (srcIdx === undefined) return;
    // Prioritaskan normal > baseColor > metallicRoughness jika 1 image dipakai ganda
    const current = roles.get(srcIdx);
    if (current === "normal") return;
    if (current === "baseColor" && role !== "normal") return;
    roles.set(srcIdx, role);
  };

  for (const mat of json.materials ?? []) {
    mark(mat.pbrMetallicRoughness?.baseColorTexture, "baseColor");
    mark(mat.normalTexture, "normal");
    mark(
      mat.pbrMetallicRoughness?.metallicRoughnessTexture,
      "metallicRoughness",
    );
  }
  return roles;
}

function readFloatAccessor(
  json: GlbDocument,
  bin: Buffer,
  accIdx: number,
  label: string,
): { values: Float32Array; componentCount: number; count: number } {
  const acc = json.accessors?.[accIdx];
  if (!acc) {
    throw new Error(`Accessor #${accIdx} (${label}) tidak ditemukan.`);
  }
  if (acc.componentType !== 5126) {
    throw new Error(
      `Accessor #${accIdx} (${label}) bukan FLOAT32 (componentType=${acc.componentType}).`,
    );
  }
  if (acc.bufferView === undefined) {
    throw new Error(
      `Accessor #${accIdx} (${label}) tidak memiliki bufferView.`,
    );
  }
  const bv = json.bufferViews?.[acc.bufferView];
  if (!bv) {
    throw new Error(
      `bufferView #${acc.bufferView} (${label}) tidak ditemukan.`,
    );
  }
  const componentCount = TYPE_COMPONENT_COUNTS[acc.type];
  const byteOffset = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const floatCount = acc.count * componentCount;
  const endOffset = byteOffset + floatCount * 4;
  if (endOffset > bin.length) {
    throw new Error(
      `Accessor #${accIdx} (${label}) melebihi panjang buffer BIN.`,
    );
  }
  const values = new Float32Array(floatCount);
  for (let i = 0; i < floatCount; i++) {
    values[i] = bin.readFloatLE(byteOffset + i * 4);
  }
  return { values, componentCount, count: acc.count };
}

function floatArrayToBuffer(arr: Float32Array): Buffer {
  const buf = Buffer.allocUnsafe(arr.length * 4);
  for (let i = 0; i < arr.length; i++) {
    buf.writeFloatLE(arr[i] ?? 0, i * 4);
  }
  return buf;
}

function computeVecMinMax(
  values: Float32Array,
  componentCount: number,
): { min: number[]; max: number[] } {
  const min = Array.from({ length: componentCount }, () => Infinity);
  const max = Array.from({ length: componentCount }, () => -Infinity);
  const count = values.length / componentCount;
  for (let i = 0; i < count; i++) {
    for (let c = 0; c < componentCount; c++) {
      const v = values[i * componentCount + c] ?? 0;
      if (v < (min[c] ?? Infinity)) min[c] = v;
      if (v > (max[c] ?? -Infinity)) max[c] = v;
    }
  }
  return { min, max };
}

function isConstantChannel(
  values: Float32Array,
  componentCount: number,
): boolean {
  const count = values.length / componentCount;
  if (count <= 1) return true;
  for (let i = 1; i < count; i++) {
    for (let c = 0; c < componentCount; c++) {
      const diff = Math.abs(
        (values[i * componentCount + c] ?? 0) - (values[c] ?? 0),
      );
      if (diff >= CONSTANT_EPSILON) return false;
    }
  }
  return true;
}

function resolveSliceRange(
  times: Float32Array,
  cfg: ClipSourceConfig,
): { startIdx: number; endIdx: number } {
  const lastIdx = times.length - 1;
  if (lastIdx <= 0) return { startIdx: 0, endIdx: 0 };

  let startIdx = 0;
  let endIdx = lastIdx;

  if (cfg.startFrame !== undefined) {
    startIdx = Math.max(0, Math.min(lastIdx, Math.floor(cfg.startFrame)));
  } else if (cfg.startSec !== undefined) {
    const startSec = cfg.startSec;
    const found = times.findIndex((t) => t >= startSec - 1e-6);
    startIdx = found === -1 ? lastIdx : found;
  }

  if (cfg.endFrame !== undefined) {
    endIdx = Math.max(0, Math.min(lastIdx, Math.floor(cfg.endFrame)));
  } else if (cfg.endSec !== undefined) {
    const endSec = cfg.endSec;
    let found = 0;
    for (let i = 0; i <= lastIdx; i++) {
      if ((times[i] ?? 0) <= endSec + 1e-6) found = i;
    }
    endIdx = found;
  }

  if (startIdx > endIdx) {
    throw new Error(
      `Rentang trim klip "${cfg.name}" tidak valid (startIdx=${startIdx} > endIdx=${endIdx}).`,
    );
  }
  return { startIdx, endIdx };
}

function hashFloatSlice(arr: Float32Array): string {
  const hasher = new Bun.CryptoHasher("sha256");
  hasher.update(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength));
  return hasher.digest("hex");
}

function pushExtension(list: string[] | undefined, ext: string): string[] {
  const set = new Set(list ?? []);
  set.add(ext);
  return [...set];
}

export async function mergeAndOptimizeGlb(
  options: MergeOptimizeOptions,
): Promise<MergeOptimizeResult> {
  const base = parseGlb(options.baseBuffer);
  const baseJson = base.json;
  const baseBin = base.bin;
  const compressor = options.imageCompressor ?? compressImageToWebp;

  const texCfg: Required<TextureOptimizeConfig> = {
    baseColorMaxSize: options.textures?.baseColorMaxSize ?? 1024,
    normalMaxSize: options.textures?.normalMaxSize ?? 1024,
    metallicRoughnessMaxSize: options.textures?.metallicRoughnessMaxSize ?? 512,
    defaultMaxSize: options.textures?.defaultMaxSize ?? 1024,
    quality: options.textures?.quality ?? 85,
    normalQuality: options.textures?.normalQuality ?? 92,
  };

  const binBuilder = new BinBuilder();
  const nextBufferViews: GlbBufferView[] = [];
  const nextAccessors: GlbAccessor[] = [];
  const bvRemap = new Map<number, number>();
  const accRemap = new Map<number, number>();

  const copyBufferView = (oldIdx: number): number => {
    const existing = bvRemap.get(oldIdx);
    if (existing !== undefined) return existing;
    const oldBv = baseJson.bufferViews?.[oldIdx];
    if (!oldBv) {
      throw new Error(`bufferView base #${oldIdx} tidak ditemukan.`);
    }
    const oldOff = oldBv.byteOffset ?? 0;
    const slice = baseBin.subarray(oldOff, oldOff + oldBv.byteLength);
    const placed = binBuilder.append(slice);
    const newBv: GlbBufferView = {
      buffer: 0,
      byteOffset: placed.byteOffset,
      byteLength: placed.byteLength,
      ...(oldBv.byteStride !== undefined
        ? { byteStride: oldBv.byteStride }
        : {}),
      ...(oldBv.target !== undefined ? { target: oldBv.target } : {}),
      ...(oldBv.name ? { name: oldBv.name } : {}),
    };
    const newIdx = nextBufferViews.length;
    nextBufferViews.push(newBv);
    bvRemap.set(oldIdx, newIdx);
    return newIdx;
  };

  const copyAccessor = (oldIdx: number): number => {
    const existing = accRemap.get(oldIdx);
    if (existing !== undefined) return existing;
    const oldAcc = baseJson.accessors?.[oldIdx];
    if (!oldAcc) {
      throw new Error(`accessor base #${oldIdx} tidak ditemukan.`);
    }
    const newAcc: GlbAccessor = {
      ...oldAcc,
      ...(oldAcc.bufferView !== undefined
        ? { bufferView: copyBufferView(oldAcc.bufferView) }
        : {}),
    };
    const newIdx = nextAccessors.length;
    nextAccessors.push(newAcc);
    accRemap.set(oldIdx, newIdx);
    return newIdx;
  };

  // Salin hanya mesh & skin accessors (membuang data animasi & gambar PNG lama)
  const nextMeshes: GlbMesh[] = (baseJson.meshes ?? []).map((mesh) => ({
    ...mesh,
    primitives: mesh.primitives.map((prim) => {
      const nextAttrs: Record<string, number> = {};
      for (const [key, accIdx] of Object.entries(prim.attributes)) {
        nextAttrs[key] = copyAccessor(accIdx);
      }
      const nextTargets = prim.targets?.map((target) => {
        const mapped: Record<string, number> = {};
        for (const [key, accIdx] of Object.entries(target)) {
          mapped[key] = copyAccessor(accIdx);
        }
        return mapped;
      });
      return {
        ...prim,
        attributes: nextAttrs,
        ...(prim.indices !== undefined
          ? { indices: copyAccessor(prim.indices) }
          : {}),
        ...(nextTargets ? { targets: nextTargets } : {}),
      };
    }),
  }));

  const nextSkins: GlbSkin[] | undefined = baseJson.skins?.map((skin) => ({
    ...skin,
    ...(skin.inverseBindMatrices !== undefined
      ? { inverseBindMatrices: copyAccessor(skin.inverseBindMatrices) }
      : {}),
  }));

  // Kompres seluruh gambar ke WebP
  const imageRoles = classifyImageRoles(baseJson);
  const textureReports: TextureOptimizeReport[] = [];
  const nextImages: GlbImage[] = [];
  const baseImages = baseJson.images ?? [];

  for (let i = 0; i < baseImages.length; i++) {
    const img = baseImages[i];
    if (!img) continue;
    if (img.bufferView === undefined) {
      throw new Error(`Image #${i} tidak embedded di dalam GLB.`);
    }
    const oldBv = baseJson.bufferViews?.[img.bufferView];
    if (!oldBv) {
      throw new Error(
        `bufferView #${img.bufferView} untuk image #${i} tidak ditemukan.`,
      );
    }
    const oldOff = oldBv.byteOffset ?? 0;
    const rawSlice = baseBin.subarray(oldOff, oldOff + oldBv.byteLength);
    const role = imageRoles.get(i) ?? "other";
    const maxSize =
      role === "baseColor"
        ? texCfg.baseColorMaxSize
        : role === "normal"
          ? texCfg.normalMaxSize
          : role === "metallicRoughness"
            ? texCfg.metallicRoughnessMaxSize
            : texCfg.defaultMaxSize;
    const quality = role === "normal" ? texCfg.normalQuality : texCfg.quality;

    const webpBytes = await compressor(
      rawSlice,
      img.mimeType ?? "image/png",
      maxSize,
      quality,
    );
    const placed = binBuilder.append(webpBytes);
    const newBvIdx = nextBufferViews.length;
    // Image bufferView TIDAK boleh memiliki field `target` sesuai spec glTF 2.0
    nextBufferViews.push({
      buffer: 0,
      byteOffset: placed.byteOffset,
      byteLength: placed.byteLength,
    });
    nextImages.push({
      bufferView: newBvIdx,
      mimeType: "image/webp",
      ...(img.name ? { name: img.name } : {}),
    });
    textureReports.push({
      index: i,
      name: img.name ?? `image_${i}`,
      role,
      beforeBytes: rawSlice.length,
      afterBytes: webpBytes.length,
      maxSize,
      quality,
    });
  }

  const nextTextures: GlbTexture[] = (baseJson.textures ?? []).map((tex) => {
    const srcIdx = resolveTextureSourceIndex(tex);
    if (srcIdx === undefined) {
      throw new Error("Texture di GLB base tidak memiliki referensi source.");
    }
    return {
      ...(tex.sampler !== undefined ? { sampler: tex.sampler } : {}),
      ...(tex.name ? { name: tex.name } : {}),
      extensions: {
        EXT_texture_webp: { source: srcIdx },
      },
    };
  });

  // Mapping nama node pada model base untuk mencocokkan channel animasi antar GLB
  const baseNodeByName = new Map<string, number>();
  (baseJson.nodes ?? []).forEach((node, idx) => {
    if (node.name) baseNodeByName.set(node.name, idx);
  });

  // Satu timestamp accessor [0.0] dipakai bersama seluruh channel konstan
  let zeroTimeAccIdx: number | null = null;
  const getZeroTimeAcc = (): number => {
    if (zeroTimeAccIdx !== null) return zeroTimeAccIdx;
    const placed = binBuilder.append(floatArrayToBuffer(new Float32Array([0])));
    const bvIdx = nextBufferViews.length;
    nextBufferViews.push({
      buffer: 0,
      byteOffset: placed.byteOffset,
      byteLength: placed.byteLength,
    });
    zeroTimeAccIdx = nextAccessors.length;
    nextAccessors.push({
      bufferView: bvIdx,
      componentType: 5126,
      count: 1,
      type: "SCALAR",
      min: [0],
      max: [0],
    });
    return zeroTimeAccIdx;
  };

  const nextAnimations: GlbAnimation[] = [];
  const clipReports: ClipOptimizeReport[] = [];

  for (const clipInput of options.clips) {
    const cfg = clipInput.config;
    const speed = cfg.speed ?? 1;
    if (!Number.isFinite(speed) || speed <= 0) {
      throw new Error(`Speed klip "${cfg.name}" harus > 0.`);
    }

    const src = parseGlb(clipInput.buffer);
    const clipIdx = cfg.sourceClipIndex ?? 0;
    const srcAnim = src.json.animations?.[clipIdx];
    if (!srcAnim) {
      throw new Error(
        `Animasi index ${clipIdx} tidak ditemukan di ${cfg.file} (klip "${cfg.name}").`,
      );
    }

    const nextChannels: GlbAnimationChannel[] = [];
    const nextSamplers: GlbAnimationSampler[] = [];
    const timeAccCache = new Map<string, number>();
    let maxDuration = 0;
    let collapsedChannels = 0;
    let totalKeyframes = 0;

    for (const ch of srcAnim.channels) {
      const srcNodeIdx = ch.target.node;
      if (srcNodeIdx === undefined) {
        throw new Error(
          `Channel tanpa target.node ditemukan di klip "${cfg.name}".`,
        );
      }
      const srcNodeName = src.json.nodes?.[srcNodeIdx]?.name;
      if (!srcNodeName) {
        throw new Error(
          `Node sumber #${srcNodeIdx} tanpa nama pada klip "${cfg.name}".`,
        );
      }
      const targetNodeIdx = baseNodeByName.get(srcNodeName);
      if (targetNodeIdx === undefined) {
        throw new Error(
          `Node "${srcNodeName}" dari klip "${cfg.name}" (${cfg.file}) tidak ditemukan pada skeleton base.`,
        );
      }

      const srcSampler = srcAnim.samplers[ch.sampler];
      if (!srcSampler) {
        throw new Error(
          `Sampler #${ch.sampler} tidak ditemukan di klip "${cfg.name}".`,
        );
      }
      const interp = srcSampler.interpolation ?? "LINEAR";
      if (interp === "CUBICSPLINE") {
        throw new Error(
          `Interpolasi CUBICSPLINE pada klip "${cfg.name}" belum didukung.`,
        );
      }

      const timeData = readFloatAccessor(
        src.json,
        src.bin,
        srcSampler.input,
        `${cfg.name}:${srcNodeName}:input`,
      );
      const valData = readFloatAccessor(
        src.json,
        src.bin,
        srcSampler.output,
        `${cfg.name}:${srcNodeName}:output`,
      );

      const { startIdx, endIdx } = resolveSliceRange(timeData.values, cfg);
      const frameCount = endIdx - startIdx + 1;
      const comps = valData.componentCount;

      const slicedTimes = new Float32Array(frameCount);
      const t0 = timeData.values[startIdx] ?? 0;
      for (let i = 0; i < frameCount; i++) {
        slicedTimes[i] =
          i === 0 ? 0 : ((timeData.values[startIdx + i] ?? t0) - t0) / speed;
      }

      const slicedVals = new Float32Array(frameCount * comps);
      const isWeights = ch.target.path === "weights";
      const valStart = isWeights
        ? startIdx * (valData.count / timeData.count)
        : startIdx * comps;
      for (let i = 0; i < slicedVals.length; i++) {
        slicedVals[i] = valData.values[valStart + i] ?? 0;
      }

      if (
        cfg.centerHipsXZ &&
        ch.target.path === "translation" &&
        /^hips$/i.test(srcNodeName) &&
        comps === 3 &&
        frameCount > 0
      ) {
        const x0 = slicedVals[0] ?? 0;
        const z0 = slicedVals[2] ?? 0;
        for (let i = 0; i < frameCount; i++) {
          slicedVals[i * 3] = (slicedVals[i * 3] ?? 0) - x0;
          slicedVals[i * 3 + 2] = (slicedVals[i * 3 + 2] ?? 0) - z0;
        }
      }

      const outType = src.json.accessors?.[srcSampler.output]?.type;
      if (!outType) {
        throw new Error(
          `Tipe accessor output tidak valid pada klip "${cfg.name}".`,
        );
      }

      let inputAccIdx: number;
      let outputAccIdx: number;

      if (!isWeights && isConstantChannel(slicedVals, comps)) {
        collapsedChannels += 1;
        totalKeyframes += 1;
        inputAccIdx = getZeroTimeAcc();
        const singleVal = slicedVals.subarray(0, comps);
        const placedOut = binBuilder.append(floatArrayToBuffer(singleVal));
        const outBvIdx = nextBufferViews.length;
        nextBufferViews.push({
          buffer: 0,
          byteOffset: placedOut.byteOffset,
          byteLength: placedOut.byteLength,
        });
        const mm = computeVecMinMax(singleVal, comps);
        outputAccIdx = nextAccessors.length;
        nextAccessors.push({
          bufferView: outBvIdx,
          componentType: 5126,
          count: 1,
          type: outType,
          min: mm.min,
          max: mm.max,
        });
      } else {
        totalKeyframes += frameCount;
        const lastT = slicedTimes[frameCount - 1] ?? 0;
        if (lastT > maxDuration) maxDuration = lastT;

        const timeKey = hashFloatSlice(slicedTimes);
        const cachedTimeIdx = timeAccCache.get(timeKey);
        if (cachedTimeIdx !== undefined) {
          inputAccIdx = cachedTimeIdx;
        } else {
          const placedTime = binBuilder.append(floatArrayToBuffer(slicedTimes));
          const timeBvIdx = nextBufferViews.length;
          nextBufferViews.push({
            buffer: 0,
            byteOffset: placedTime.byteOffset,
            byteLength: placedTime.byteLength,
          });
          inputAccIdx = nextAccessors.length;
          nextAccessors.push({
            bufferView: timeBvIdx,
            componentType: 5126,
            count: frameCount,
            type: "SCALAR",
            min: [0],
            max: [lastT],
          });
          timeAccCache.set(timeKey, inputAccIdx);
        }

        const placedOut = binBuilder.append(floatArrayToBuffer(slicedVals));
        const outBvIdx = nextBufferViews.length;
        nextBufferViews.push({
          buffer: 0,
          byteOffset: placedOut.byteOffset,
          byteLength: placedOut.byteLength,
        });
        const mm = computeVecMinMax(slicedVals, comps);
        outputAccIdx = nextAccessors.length;
        nextAccessors.push({
          bufferView: outBvIdx,
          componentType: 5126,
          count: frameCount,
          type: outType,
          min: mm.min,
          max: mm.max,
        });
      }

      const samplerIdx = nextSamplers.length;
      nextSamplers.push({
        input: inputAccIdx,
        interpolation: interp,
        output: outputAccIdx,
      });
      nextChannels.push({
        sampler: samplerIdx,
        target: {
          node: targetNodeIdx,
          path: ch.target.path,
        },
      });
    }

    nextAnimations.push({
      name: cfg.name,
      channels: nextChannels,
      samplers: nextSamplers,
    });
    clipReports.push({
      name: cfg.name,
      sourceFile: cfg.file,
      durationSec: maxDuration,
      channels: nextChannels.length,
      collapsedChannels,
      totalKeyframes,
    });
  }

  const finalBin = binBuilder.build();
  const hasWebpExt = nextImages.length > 0;
  const extensionsUsed = hasWebpExt
    ? pushExtension(baseJson.extensionsUsed, "EXT_texture_webp")
    : baseJson.extensionsUsed;
  const extensionsRequired = hasWebpExt
    ? pushExtension(baseJson.extensionsRequired, "EXT_texture_webp")
    : baseJson.extensionsRequired;

  const nextJson: GlbDocument = {
    ...baseJson,
    asset: {
      ...baseJson.asset,
      version: baseJson.asset.version || "2.0",
      generator: "aruji-quest glb-optimizer",
    },
    ...(extensionsUsed ? { extensionsUsed } : {}),
    ...(extensionsRequired ? { extensionsRequired } : {}),
    buffers: [{ byteLength: finalBin.length }],
    bufferViews: nextBufferViews,
    accessors: nextAccessors,
    meshes: nextMeshes,
    ...(nextSkins ? { skins: nextSkins } : {}),
    ...(nextImages.length > 0 ? { images: nextImages } : {}),
    ...(nextTextures.length > 0 ? { textures: nextTextures } : {}),
    ...(nextAnimations.length > 0 ? { animations: nextAnimations } : {}),
  };

  const buffer = encodeGlb(nextJson, finalBin);
  const validation = validateGlbBuffer(buffer);
  return {
    buffer,
    textures: textureReports,
    clips: clipReports,
    validation,
  };
}

export function validateGlbBuffer(buf: Buffer): GlbValidationSummary {
  const { json, bin } = parseGlb(buf);
  const bvs = json.bufferViews ?? [];
  const accs = json.accessors ?? [];
  const imgs = json.images ?? [];
  const texs = json.textures ?? [];
  const nodes = json.nodes ?? [];
  const anims = json.animations ?? [];

  for (let i = 0; i < bvs.length; i++) {
    const bv = bvs[i];
    if (!bv) continue;
    const off = bv.byteOffset ?? 0;
    if (off % 4 !== 0) {
      throw new Error(`bufferView #${i} tidak aligned 4-byte (offset=${off}).`);
    }
    if (off < 0 || bv.byteLength < 0 || off + bv.byteLength > bin.length) {
      throw new Error(
        `bufferView #${i} melebihi panjang buffer BIN (${off}+${bv.byteLength} > ${bin.length}).`,
      );
    }
  }

  for (let i = 0; i < accs.length; i++) {
    const acc = accs[i];
    if (!acc || acc.bufferView === undefined) continue;
    const bv = bvs[acc.bufferView];
    if (!bv) {
      throw new Error(
        `accessor #${i} merujuk bufferView #${acc.bufferView} yang tidak ada.`,
      );
    }
    const compSize = COMPONENT_BYTE_SIZES[acc.componentType];
    const compCount = TYPE_COMPONENT_COUNTS[acc.type];
    if (!compSize || !compCount) {
      throw new Error(
        `accessor #${i} memiliki tipe/componentType tidak valid.`,
      );
    }
    const elemSize = compSize * compCount;
    const stride = bv.byteStride ?? elemSize;
    const accOff = acc.byteOffset ?? 0;
    const required =
      acc.count > 0 ? accOff + (acc.count - 1) * stride + elemSize : accOff;
    if (required > bv.byteLength) {
      throw new Error(
        `accessor #${i} melebihi bufferView #${acc.bufferView} (${required} > ${bv.byteLength}).`,
      );
    }
  }

  for (let i = 0; i < imgs.length; i++) {
    const img = imgs[i];
    if (!img || img.bufferView === undefined) continue;
    const bv = bvs[img.bufferView];
    if (!bv) {
      throw new Error(
        `image #${i} merujuk bufferView #${img.bufferView} tidak ada.`,
      );
    }
    if (bv.target !== undefined) {
      throw new Error(`image #${i} bufferView tidak boleh memiliki target.`);
    }
  }

  for (let i = 0; i < texs.length; i++) {
    const tex = texs[i];
    if (!tex) continue;
    const srcIdx = resolveTextureSourceIndex(tex);
    if (srcIdx === undefined || !imgs[srcIdx]) {
      throw new Error(`texture #${i} memiliki referensi image tidak valid.`);
    }
  }

  const clipNames: string[] = [];
  for (let a = 0; a < anims.length; a++) {
    const anim = anims[a];
    if (!anim) continue;
    clipNames.push(anim.name ?? `anim_${a}`);
    for (let c = 0; c < anim.channels.length; c++) {
      const ch = anim.channels[c];
      if (!ch) continue;
      if (ch.target.node === undefined || !nodes[ch.target.node]) {
        throw new Error(
          `animation "${anim.name}" channel #${c} merujuk node tidak valid.`,
        );
      }
      const sp = anim.samplers[ch.sampler];
      if (!sp || !accs[sp.input] || !accs[sp.output]) {
        throw new Error(
          `animation "${anim.name}" channel #${c} merujuk sampler/accessor tidak valid.`,
        );
      }
      const tData = readFloatAccessor(
        json,
        bin,
        sp.input,
        `${anim.name}:ch${c}:input`,
      );
      for (let k = 0; k < tData.values.length; k++) {
        if (!Number.isFinite(tData.values[k])) {
          throw new Error(
            `animation "${anim.name}" channel #${c} memiliki timestamp NaN/Infinity.`,
          );
        }
      }
    }
  }

  return {
    totalBytes: buf.length,
    bufferViews: bvs.length,
    accessors: accs.length,
    images: imgs.length,
    animations: anims.length,
    clipNames,
  };
}
