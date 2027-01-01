import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { resolveHeroVoiceGroups, type VoiceCue } from "../../src/lib/audio";
import { runColabImport } from "../colab-import";
import {
  buildWave1VoiceJobs,
  WAVE1_HERO_VOICE_SCRIPTS,
} from "../export-audio-jobs";
import {
  buildCloudflarePurgeUrls,
  COLAB_ASSET_CDN_ORIGIN,
  createZipArchiveBuffer,
  detectOverwrites,
  isLikelyValidMp3Buffer,
  normalizeRelPath,
  parseBundleManifest,
  readZipArchiveEntries,
  sha256Buffer,
  validateBundleTargetRel,
  validateLoadedBundle,
} from "./colab-bundle";

function makeFakeMp3(tag = "A", totalBytes = 1024): Buffer {
  const buf = Buffer.alloc(totalBytes, 0x55);
  buf[0] = 0x49; // 'I'
  buf[1] = 0x44; // 'D'
  buf[2] = 0x33; // '3'
  buf[3] = 0x03;
  buf[4] = 0x00;
  buf.write(tag, 10, "utf8");
  return buf;
}

describe("colab-bundle helpers", () => {
  test("parseBundleManifest menerima manifest valid dan menolak field asing (.strict)", () => {
    const valid = {
      schemaVersion: 1,
      kind: "audio-voice",
      generatedAt: "2027-01-01T00:00:00.000Z",
      engine: "voicevox",
      license: {
        speakerOrModel: "VOICEVOX Test",
        commercialAllowed: true,
        attributionText: "VOICEVOX: Test",
      },
      files: [
        {
          targetRel: "assets/audio/voice-fist-greeting.mp3",
          sha256: "a".repeat(64),
          bytes: 1024,
        },
      ],
    };

    expect(parseBundleManifest(valid).kind).toBe("audio-voice");
    expect(
      parseBundleManifest({
        ...valid,
        license: { ...valid.license, attributionText: null },
      }).license.attributionText,
    ).toBeNull();
    expect(() =>
      parseBundleManifest({
        ...valid,
        license: { ...valid.license, attributionText: "" },
      }),
    ).toThrow();
    expect(() => parseBundleManifest({ ...valid, extraField: true })).toThrow();
    expect(() =>
      parseBundleManifest({
        ...valid,
        license: { ...valid.license, sneaky: 1 },
      }),
    ).toThrow();
  });

  test("normalizeRelPath dan validateBundleTargetRel menolak traversal, path absolut, dan aset RAW", () => {
    expect(normalizeRelPath("assets\\audio\\test.mp3")).toBe(
      "assets/audio/test.mp3",
    );
    expect(() => normalizeRelPath("../secret.mp3")).toThrow();
    expect(() => normalizeRelPath("assets/../secret.mp3")).toThrow();
    expect(() => normalizeRelPath("/etc/passwd")).toThrow();
    expect(() => normalizeRelPath("C:/Windows/win.ini")).toThrow();

    expect(
      validateBundleTargetRel(
        "audio-voice",
        "assets/audio/voice-fist-attack1.mp3",
      ),
    ).toBe("assets/audio/voice-fist-attack1.mp3");
    expect(
      validateBundleTargetRel(
        "audio-dojo",
        "assets/audio/ja/female/rg/rg-0123abcd.mp3",
      ),
    ).toBe("assets/audio/ja/female/rg/rg-0123abcd.mp3");
    expect(
      validateBundleTargetRel("sprite-2d", "character/ryuji/ryuji_idle1.webp"),
    ).toBe("character/ryuji/ryuji_idle1.webp");
    expect(validateBundleTargetRel("raw-3d", "3D/raw/hero/ryuji.glb")).toBe(
      "3D/raw/hero/ryuji.glb",
    );

    expect(() =>
      validateBundleTargetRel("audio-voice", "audio/raw/raw-voice.mp3"),
    ).toThrow();
    expect(() =>
      validateBundleTargetRel("audio-voice", "assets/audio/voice-fist.wav"),
    ).toThrow();
    expect(() =>
      validateBundleTargetRel("sprite-2d", "monsters/aekashics/slime.png"),
    ).toThrow();
    expect(() =>
      validateBundleTargetRel("audio-dojo", "assets/audio/ja/other/kana-a.mp3"),
    ).toThrow();
  });

  test("isLikelyValidMp3Buffer memverifikasi ukuran minimal dan header ID3/MPEG", () => {
    expect(isLikelyValidMp3Buffer(makeFakeMp3("ID3"))).toBe(true);
    const mpegSync = Buffer.alloc(600, 0x00);
    mpegSync[12] = 0xff;
    mpegSync[13] = 0xfb; // MPEG1 Layer3
    mpegSync[14] = 0x90;
    expect(isLikelyValidMp3Buffer(mpegSync)).toBe(true);

    expect(isLikelyValidMp3Buffer(makeFakeMp3("TINY", 200))).toBe(false);
    expect(isLikelyValidMp3Buffer(Buffer.alloc(1024, 0x11))).toBe(false);
  });

  test("createZipArchiveBuffer dan readZipArchiveEntries round-trip Stored & Deflate serta menolak Zip Slip", () => {
    const mp3 = makeFakeMp3("ZIPTEST", 1200);
    const entries = {
      "bundle-manifest.json": JSON.stringify({ ok: true }),
      "assets/audio/voice-fist-greeting.mp3": mp3,
    };

    for (const compress of [false, true]) {
      const zipBuf = createZipArchiveBuffer(entries, { compress });
      const parsed = readZipArchiveEntries(zipBuf);
      expect(parsed.size).toBe(2);
      expect(parsed.get("bundle-manifest.json")?.toString("utf8")).toBe(
        JSON.stringify({ ok: true }),
      );
      expect(parsed.get("assets/audio/voice-fist-greeting.mp3")).toEqual(mp3);
    }

    const maliciousZip = createZipArchiveBuffer(
      { "../evil.mp3": mp3 },
      { compress: false },
    );
    expect(() => readZipArchiveEntries(maliciousZip)).toThrow(/traversal/i);
  });

  test("validateLoadedBundle menegakkan lisensi komersial fail-closed, SHA-256, ukuran, dan duplikasi", () => {
    const mp3 = makeFakeMp3("VALID", 800);
    const sha = sha256Buffer(mp3);
    const baseManifest = parseBundleManifest({
      schemaVersion: 1,
      kind: "audio-voice",
      generatedAt: "2027-01-01T00:00:00.000Z",
      engine: "voicevox",
      license: {
        speakerOrModel: "Test Speaker",
        commercialAllowed: false,
        attributionText: "Test Attr",
      },
      files: [
        {
          targetRel: "assets/audio/voice-fist-greeting.mp3",
          sha256: sha,
          bytes: mp3.length,
        },
      ],
    });
    const getter = (rel: string) =>
      rel === "assets/audio/voice-fist-greeting.mp3" ? mp3 : null;

    // Non-commercial ditolak secara default
    const denied = validateLoadedBundle({
      manifest: baseManifest,
      getFileBuffer: getter,
    });
    expect(denied.ok).toBe(false);

    // Lokal dengan --allow-non-commercial boleh
    const allowedLocal = validateLoadedBundle({
      manifest: baseManifest,
      getFileBuffer: getter,
      allowNonCommercial: true,
    });
    expect(allowedLocal.ok).toBe(true);

    // Sync R2 selalu diblokir untuk commercialAllowed: false walau allowNonCommercial=true
    const deniedSync = validateLoadedBundle({
      manifest: baseManifest,
      getFileBuffer: getter,
      allowNonCommercial: true,
      syncRequested: true,
    });
    expect(deniedSync.ok).toBe(false);

    // SHA-256 tidak cocok ditolak
    const badSha = parseBundleManifest({
      ...baseManifest,
      license: { ...baseManifest.license, commercialAllowed: true },
      files: [
        {
          targetRel: "assets/audio/voice-fist-greeting.mp3",
          sha256: "b".repeat(64),
          bytes: mp3.length,
        },
      ],
    });
    expect(
      validateLoadedBundle({ manifest: badSha, getFileBuffer: getter }).ok,
    ).toBe(false);

    // Duplikasi targetRel ditolak
    const dupManifest = parseBundleManifest({
      ...baseManifest,
      license: { ...baseManifest.license, commercialAllowed: true },
      files: [
        {
          targetRel: "assets/audio/voice-fist-greeting.mp3",
          sha256: sha,
          bytes: mp3.length,
        },
        {
          targetRel: "assets/audio/voice-fist-greeting.mp3",
          sha256: sha,
          bytes: mp3.length,
        },
      ],
    });
    expect(
      validateLoadedBundle({ manifest: dupManifest, getFileBuffer: getter }).ok,
    ).toBe(false);
  });

  test("buildWave1VoiceJobs menghasilkan tepat 37 job yang selaras dengan resolveHeroVoiceGroups", () => {
    const jobs = buildWave1VoiceJobs({ onlyMissing: false });
    expect(jobs.length).toBe(37);
    expect(WAVE1_HERO_VOICE_SCRIPTS.length).toBe(37);

    const byHero: Record<string, number> = {};
    for (const job of jobs) {
      expect(validateBundleTargetRel("audio-voice", job.targetRel)).toBe(
        job.targetRel,
      );
      expect(job.heroId).toBeDefined();
      expect(job.cue).toBeDefined();
      if (!job.heroId || !job.cue) continue;
      byHero[job.heroId] = (byHero[job.heroId] ?? 0) + 1;
      const baseName = path.posix.basename(job.targetRel).replace(/\.mp3$/, "");
      const { primary } = resolveHeroVoiceGroups(
        job.heroId,
        job.cue as VoiceCue,
      );
      expect(primary.includes(baseName)).toBe(true);
    }

    expect(byHero).toEqual({
      fist: 16,
      onmyouji: 17,
      kenji: 2,
      yuki: 2,
    });
  });

  test("detectOverwrites, buildCloudflarePurgeUrls, dan runColabImport (dry-run & apply) bekerja atomik", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "aruji-colab-test-"));
    try {
      const publicDir = path.join(tmpDir, "public");
      const stagingDir = path.join(tmpDir, "staging");
      const overwriteRel = "assets/audio/voice-fist-greeting.mp3";
      const newRel = "assets/audio/voice-onmyouji-greeting.mp3";

      const oldBuf = makeFakeMp3("OLD", 900);
      const newOverwriteBuf = makeFakeMp3("NEW_OVERWRITE", 950);
      const newFileBuf = makeFakeMp3("NEW_FILE", 920);

      fs.mkdirSync(path.dirname(path.join(publicDir, overwriteRel)), {
        recursive: true,
      });
      fs.writeFileSync(path.join(publicDir, overwriteRel), oldBuf);

      const report = detectOverwrites(publicDir, [
        {
          targetRel: overwriteRel,
          sha256: sha256Buffer(newOverwriteBuf),
          bytes: newOverwriteBuf.length,
        },
        {
          targetRel: newRel,
          sha256: sha256Buffer(newFileBuf),
          bytes: newFileBuf.length,
        },
      ]);
      expect(report.overwrittenChanged).toEqual([overwriteRel]);
      expect(report.newFiles).toEqual([newRel]);
      expect(buildCloudflarePurgeUrls(report.overwrittenChanged)).toEqual([
        `${COLAB_ASSET_CDN_ORIGIN}/${overwriteRel}`,
      ]);

      const manifest = {
        schemaVersion: 1,
        kind: "audio-voice",
        generatedAt: "2027-01-01T00:00:00.000Z",
        engine: "voicevox",
        license: {
          speakerOrModel: "VOICEVOX Unit Test",
          commercialAllowed: true,
          attributionText: "VOICEVOX: Unit Test",
        },
        files: [
          {
            targetRel: overwriteRel,
            sha256: sha256Buffer(newOverwriteBuf),
            bytes: newOverwriteBuf.length,
          },
          {
            targetRel: newRel,
            sha256: sha256Buffer(newFileBuf),
            bytes: newFileBuf.length,
          },
        ],
      };

      const zipPath = path.join(tmpDir, "bundle.zip");
      const zipBuf = createZipArchiveBuffer({
        "bundle-manifest.json": JSON.stringify(manifest),
        [overwriteRel]: newOverwriteBuf,
        [newRel]: newFileBuf,
      });
      fs.writeFileSync(zipPath, zipBuf);

      // Dry-run tidak menulis file apa pun ke publicDir
      const dryResult = runColabImport({
        inputPath: zipPath,
        dryRun: true,
        publicDir,
        stagingDir,
        skipManifest: true,
        skipR2: true,
        quiet: true,
      });
      expect(dryResult.applied).toBe(false);
      expect(dryResult.purgeUrls).toEqual([
        `${COLAB_ASSET_CDN_ORIGIN}/${overwriteRel}`,
      ]);
      expect(fs.existsSync(path.join(publicDir, newRel))).toBe(false);
      expect(fs.readFileSync(path.join(publicDir, overwriteRel))).toEqual(
        oldBuf,
      );

      // Apply mode menulis file & menyimpan purge-urls-*.txt
      const applyResult = runColabImport({
        inputPath: zipPath,
        dryRun: false,
        publicDir,
        stagingDir,
        skipManifest: true,
        skipR2: true,
        quiet: true,
      });
      expect(applyResult.applied).toBe(true);
      expect(fs.readFileSync(path.join(publicDir, newRel))).toEqual(newFileBuf);
      expect(fs.readFileSync(path.join(publicDir, overwriteRel))).toEqual(
        newOverwriteBuf,
      );
      expect(applyResult.purgeFilePath).not.toBeNull();
      if (applyResult.purgeFilePath) {
        expect(fs.existsSync(applyResult.purgeFilePath)).toBe(true);
        const purgeContent = fs.readFileSync(applyResult.purgeFilePath, "utf8");
        expect(purgeContent.trim()).toBe(
          `${COLAB_ASSET_CDN_ORIGIN}/${overwriteRel}`,
        );
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
