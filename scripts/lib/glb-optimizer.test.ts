import { describe, expect, test } from "bun:test";
import {
  encodeGlb,
  type GlbDocument,
  mergeAndOptimizeGlb,
  parseGlb,
  validateGlbBuffer,
} from "./glb-optimizer";
import {
  getAssetContentType,
  isExcludedRawPublicPath,
} from "./production-assets";

function createSyntheticRiggedGlb(options?: {
  swapNodes?: boolean;
  frames?: number;
  hipsOffset?: [number, number, number];
  clipName?: string;
}): Buffer {
  const swapNodes = options?.swapNodes ?? false;
  const frames = options?.frames ?? 10;
  const [hx, hy, hz] = options?.hipsOffset ?? [1, 0.9, 2];
  const clipName = options?.clipName ?? "test_clip";

  // Susunan binary: positions(36B) + fakePng(24B) + times(frames*4) + hipsT(frames*12) + spineT(frames*12)
  const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const posBuf = Buffer.from(positions.buffer);
  const fakePng = Buffer.from("FAKEPNGDATA0123456789ABC"); // 24 bytes (aligned 4)

  const times = new Float32Array(frames);
  const hipsT = new Float32Array(frames * 3);
  const spineT = new Float32Array(frames * 3);
  for (let i = 0; i < frames; i++) {
    times[i] = i * 0.1;
    hipsT[i * 3] = hx + i * 0.1;
    hipsT[i * 3 + 1] = hy;
    hipsT[i * 3 + 2] = hz + i * 0.2;
    // Spine konstan -> harus di-collapse jadi 1 keyframe
    spineT[i * 3] = 0;
    spineT[i * 3 + 1] = 0.5;
    spineT[i * 3 + 2] = 0;
  }

  const timeBuf = Buffer.from(times.buffer);
  const hipsBuf = Buffer.from(hipsT.buffer);
  const spineBuf = Buffer.from(spineT.buffer);

  const bin = Buffer.concat([posBuf, fakePng, timeBuf, hipsBuf, spineBuf]);
  const offPos = 0;
  const offPng = offPos + posBuf.length;
  const offTime = offPng + fakePng.length;
  const offHips = offTime + timeBuf.length;
  const offSpine = offHips + hipsBuf.length;

  const nodes = swapNodes
    ? [
        { name: "Spine", translation: [0, 0.5, 0] },
        { name: "Hips", children: [0], translation: [hx, hy, hz] },
      ]
    : [
        { name: "Hips", children: [1], translation: [hx, hy, hz] },
        { name: "Spine", translation: [0, 0.5, 0] },
      ];
  const hipsIdx = swapNodes ? 1 : 0;
  const spineIdx = swapNodes ? 0 : 1;

  const doc: GlbDocument = {
    asset: { version: "2.0", generator: "synthetic-test" },
    buffers: [{ byteLength: bin.length }],
    bufferViews: [
      {
        buffer: 0,
        byteOffset: offPos,
        byteLength: posBuf.length,
        target: 34962,
      },
      { buffer: 0, byteOffset: offPng, byteLength: fakePng.length },
      { buffer: 0, byteOffset: offTime, byteLength: timeBuf.length },
      { buffer: 0, byteOffset: offHips, byteLength: hipsBuf.length },
      { buffer: 0, byteOffset: offSpine, byteLength: spineBuf.length },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: "VEC3",
        min: [0, 0, 0],
        max: [1, 1, 0],
      },
      {
        bufferView: 2,
        componentType: 5126,
        count: frames,
        type: "SCALAR",
        min: [0],
        max: [(frames - 1) * 0.1],
      },
      {
        bufferView: 3,
        componentType: 5126,
        count: frames,
        type: "VEC3",
      },
      {
        bufferView: 4,
        componentType: 5126,
        count: frames,
        type: "VEC3",
      },
    ],
    images: [{ bufferView: 1, mimeType: "image/png", name: "Image_0" }],
    textures: [{ source: 0 }],
    materials: [
      {
        name: "Mat_0",
        pbrMetallicRoughness: { baseColorTexture: { index: 0 } },
      },
    ],
    meshes: [
      {
        name: "Mesh_0",
        primitives: [{ attributes: { POSITION: 0 }, material: 0 }],
      },
    ],
    nodes,
    animations: [
      {
        name: clipName,
        samplers: [
          { input: 1, interpolation: "LINEAR", output: 2 },
          { input: 1, interpolation: "LINEAR", output: 3 },
        ],
        channels: [
          { sampler: 0, target: { node: hipsIdx, path: "translation" } },
          { sampler: 1, target: { node: spineIdx, path: "translation" } },
        ],
      },
    ],
  };

  return encodeGlb(doc, bin);
}

describe("glb-optimizer", () => {
  test("parseGlb/encodeGlb roundtrip dan validateGlbBuffer lulus", () => {
    const raw = createSyntheticRiggedGlb();
    const parsed = parseGlb(raw);
    const reencoded = encodeGlb(parsed.json, parsed.bin);
    const summary = validateGlbBuffer(reencoded);

    expect(summary.animations).toBe(1);
    expect(summary.images).toBe(1);
    expect(summary.clipNames).toEqual(["test_clip"]);
  });

  test("merge by node name, trim, speed scale, centerHipsXZ, collapse constant channel, dan WebP", async () => {
    const base = createSyntheticRiggedGlb({ swapNodes: false, frames: 10 });
    const other = createSyntheticRiggedGlb({
      swapNodes: true,
      frames: 10,
      hipsOffset: [5, 1.2, -3],
      clipName: "other_raw",
    });

    const mockWebp = Buffer.from("RIFFWEBP");
    const result = await mergeAndOptimizeGlb({
      baseBuffer: base,
      clips: [
        {
          config: {
            name: "idle",
            file: "idle.glb",
          },
          buffer: base,
        },
        {
          config: {
            name: "dash",
            file: "dash.glb",
            startFrame: 2,
            endFrame: 8,
            speed: 2,
            centerHipsXZ: true,
          },
          buffer: other,
        },
      ],
      imageCompressor: async () => mockWebp,
    });

    expect(result.validation.clipNames).toEqual(["idle", "dash"]);
    expect(result.clips[1]?.durationSec).toBeCloseTo(0.3, 5);
    expect(result.clips[1]?.collapsedChannels).toBe(1);

    const out = parseGlb(result.buffer);
    expect(out.json.extensionsUsed).toContain("EXT_texture_webp");
    expect(out.json.images?.[0]?.mimeType).toBe("image/webp");
    expect(out.json.textures?.[0]?.extensions?.EXT_texture_webp).toEqual({
      source: 0,
    });
    expect(out.json.textures?.[0]?.source).toBeUndefined();

    // Verifikasi gambar lama dibuang dan diganti WebP mock
    const imgBv =
      out.json.bufferViews?.[out.json.images?.[0]?.bufferView ?? -1];
    expect(imgBv?.byteLength).toBe(mockWebp.length);
    expect(imgBv?.target).toBeUndefined();

    // Verifikasi node index "dash" tetap mengarah ke node "Hips" pada model base (index 0)
    const dashAnim = out.json.animations?.[1];
    const hipsChannel = dashAnim?.channels.find(
      (c) => out.json.nodes?.[c.target.node ?? -1]?.name === "Hips",
    );
    expect(hipsChannel?.target.node).toBe(0);

    // Verifikasi centerHipsXZ menolkan X dan Z frame awal sambil mempertahankan Y=1.2
    const hipsSampler = dashAnim?.samplers[hipsChannel?.sampler ?? -1];
    const outAcc = out.json.accessors?.[hipsSampler?.output ?? -1];
    const outBv = out.json.bufferViews?.[outAcc?.bufferView ?? -1];
    const baseOff = (outBv?.byteOffset ?? 0) + (outAcc?.byteOffset ?? 0);
    expect(out.bin.readFloatLE(baseOff)).toBeCloseTo(0, 5);
    expect(out.bin.readFloatLE(baseOff + 4)).toBeCloseTo(1.2, 5);
    expect(out.bin.readFloatLE(baseOff + 8)).toBeCloseTo(0, 5);
    expect(outAcc?.count).toBe(7);

    // Verifikasi channel Spine yang konstan di-collapse jadi 1 keyframe
    const spineChannel = dashAnim?.channels.find(
      (c) => out.json.nodes?.[c.target.node ?? -1]?.name === "Spine",
    );
    const spineSampler = dashAnim?.samplers[spineChannel?.sampler ?? -1];
    expect(out.json.accessors?.[spineSampler?.output ?? -1]?.count).toBe(1);
    expect(out.json.accessors?.[spineSampler?.input ?? -1]?.count).toBe(1);
  });

  test("filter production-assets mengecualikan 3D/raw dan mengenali mimeType GLB", () => {
    expect(isExcludedRawPublicPath("3D/raw/chara/fist/fist_dead.glb")).toBe(
      true,
    );
    expect(isExcludedRawPublicPath("3D/chara/fist.glb")).toBe(false);
    expect(getAssetContentType("fist.glb")).toBe("model/gltf-binary");
    expect(getAssetContentType("scene.gltf")).toBe("model/gltf+json");
  });
});
