import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import staticManifest from "./asset-manifest.generated.json";
import {
  audioEngine,
  extractSpeakableJapanese,
  GAME_AUDIO_EXPECTED_TRACKS,
  normalizeAmbienceZone,
  resolveAnnouncerBaseName,
  resolveSfxVariantBaseNames,
  resolveVoiceVariantBaseNames,
} from "./audio";
import { JAPANESE_VOICE_PACK_IDS } from "./dojo-audio";
import { resolveAvailableJaAudioFiles } from "./dojo-service";
import { resolveAvailableAudioTracks } from "./sprite-manifest";

const AUDIO_DIR = path.join(process.cwd(), "public", "assets", "audio");

describe("game-audio manifest & helpers", () => {
  test("seluruh 74 berkas audio game tersedia di public/assets/audio/ dengan nama ASCII valid", () => {
    expect(GAME_AUDIO_EXPECTED_TRACKS.length).toBe(74);

    for (const baseName of GAME_AUDIO_EXPECTED_TRACKS) {
      expect(/^[a-z0-9-]+$/.test(baseName)).toBe(true);
      const absPath = path.join(AUDIO_DIR, `${baseName}.mp3`);
      expect(fs.existsSync(absPath)).toBe(true);
      const stat = fs.statSync(absPath);
      expect(stat.size).toBeGreaterThan(1000);
    }
  });

  test("resolveAvailableAudioTracks mendeteksi seluruh audio root tanpa bocor ke folder ja/", () => {
    const tracks = resolveAvailableAudioTracks();
    expect(tracks.some((name) => name.startsWith("ja/"))).toBe(false);
    expect(tracks.some((name) => name.includes("kana-"))).toBe(false);

    const trackSet = new Set(tracks);
    for (const baseName of GAME_AUDIO_EXPECTED_TRACKS) {
      expect(trackSet.has(`${baseName}.mp3`)).toBe(true);
    }
  });

  test("helper pemetaan varian SFX, Voice, Announcer, dan Ambience akurat", () => {
    expect(resolveSfxVariantBaseNames("attack").length).toBeGreaterThanOrEqual(
      3,
    );
    expect(resolveSfxVariantBaseNames("hurt").length).toBeGreaterThanOrEqual(2);
    expect(resolveVoiceVariantBaseNames("male", "attack").length).toBe(3);
    expect(resolveVoiceVariantBaseNames("female", "attack").length).toBe(4);
    expect(resolveVoiceVariantBaseNames("female", "victory").length).toBe(2);
    expect(resolveVoiceVariantBaseNames("male", "danger").length).toBe(0);
    expect(resolveAnnouncerBaseName("save_done")).toBe("announcer-save-done");
    expect(normalizeAmbienceZone("N5")).toBe("n5");
    expect(normalizeAmbienceZone("invalid")).toBeNull();
  });

  test("extractSpeakableJapanese membersihkan placeholder kosong dan teks latin dalam kurung", () => {
    expect(extractSpeakableJapanese("猫 (neko)")).toBe("猫");
    expect(extractSpeakableJapanese("(___) です")).toBe("です");
  });

  test("asset-manifest.generated.json memuat seluruh 1071 file jaAudioFiles dan 3 paket suara", () => {
    expect(staticManifest.jaAudioFiles.length).toBeGreaterThanOrEqual(1071);
    expect(staticManifest.jaAudioFiles.includes("kana-a.mp3")).toBe(true);
    expect(staticManifest.jaAudioFiles.includes("lesson-kanji-hi.mp3")).toBe(
      true,
    );
    expect(
      staticManifest.jaAudioFiles.includes("lesson-kanji-n2-tou-unite.mp3"),
    ).toBe(true);
    for (const pack of JAPANESE_VOICE_PACK_IDS) {
      expect(staticManifest.jaVoicePacks[pack]).toBeGreaterThanOrEqual(1071);
      expect(
        fs.existsSync(path.join(AUDIO_DIR, "ja", pack, "kana-a.mp3")),
      ).toBe(true);
      expect(
        fs.existsSync(path.join(AUDIO_DIR, "ja", pack, "lesson-kanji-hi.mp3")),
      ).toBe(true);
    }
    const available = resolveAvailableJaAudioFiles();
    expect(available.size).toBeGreaterThanOrEqual(1071);
    expect(available.has("kana-a.mp3")).toBe(true);
    expect(available.has("lesson-kanji-hi.mp3")).toBe(true);
    expect(available.has("lesson-kanji-n2-tou-unite.mp3")).toBe(true);
  });

  test("preferensi speechVoice default ke female dan dapat diubah antar 3 paket", () => {
    expect(audioEngine.getPreferences().speechVoice).toBe("female");
    audioEngine.setSpeechVoice("male");
    expect(audioEngine.getPreferences().speechVoice).toBe("male");
    audioEngine.setSpeechVoice("chibi");
    expect(audioEngine.getPreferences().speechVoice).toBe("chibi");
    audioEngine.setSpeechVoice("female");
    expect(audioEngine.getPreferences().speechVoice).toBe("female");
  });
});
