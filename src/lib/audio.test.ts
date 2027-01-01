import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import staticManifest from "./asset-manifest.generated.json";
import {
  audioEngine,
  buildSpeechCandidateUrls,
  computeEffectiveBackgroundVolume,
  computeSpeechNormalizationGain,
  extractSpeakableJapanese,
  GAME_AUDIO_EXPECTED_TRACKS,
  normalizeAmbienceZone,
  pickPreferredJapaneseVoice,
  resolveAnnouncerBaseName,
  resolveHeroVoiceGroups,
  resolveSfxVariantBaseNames,
  resolveVoiceVariantBaseNames,
  resolveWebSpeechPitch,
  SFX_CACHE_LIMIT,
  SPEECH_BUFFER_CACHE_LIMIT,
  SPEECH_MAX_AUTO_GAIN,
  VOICE_BGM_DUCK_FACTOR,
  VOICE_CACHE_LIMIT,
} from "./audio";
import {
  BASIC_KANA_AUDIO_SLUGS,
  getBasicKanaAudioPaths,
  JAPANESE_VOICE_PACK_IDS,
} from "./dojo-audio";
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
    expect(resolveSfxVariantBaseNames("mission_complete")).toEqual([
      "sfx-mission-complete",
    ]);
    expect(resolveSfxVariantBaseNames("mission_claim")).toEqual([
      "sfx-mission-claim",
    ]);
    expect(resolveVoiceVariantBaseNames("male", "attack").length).toBe(3);
    expect(resolveVoiceVariantBaseNames("female", "attack").length).toBe(4);
    expect(resolveVoiceVariantBaseNames("female", "victory").length).toBe(2);
    expect(resolveVoiceVariantBaseNames("male", "danger").length).toBe(0);
    expect(resolveHeroVoiceGroups("kenji", "skill")).toEqual({
      primary: ["voice-kenji-skill1", "voice-kenji-skill2"],
      fallback: ["voice-male-crit1", "voice-male-crit2"],
    });
    expect(resolveHeroVoiceGroups("yuki", "skill")).toEqual({
      primary: ["voice-yuki-skill1", "voice-yuki-skill2"],
      fallback: ["voice-female-crit1", "voice-female-crit2"],
    });
    expect(resolveHeroVoiceGroups("fist", "attack")).toEqual({
      primary: [
        "voice-fist-attack1",
        "voice-fist-attack2",
        "voice-fist-attack3",
      ],
      fallback: [
        "voice-male-attack1",
        "voice-male-attack2",
        "voice-male-attack3",
      ],
    });
    expect(resolveHeroVoiceGroups("onmyouji", "danger")).toEqual({
      primary: ["voice-onmyouji-danger"],
      fallback: ["voice-female-danger"],
    });
    expect(resolveHeroVoiceGroups("fist", "skill").fallback).toEqual([
      "voice-fist-crit1",
      "voice-fist-crit2",
      "voice-male-crit1",
      "voice-male-crit2",
    ]);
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

  test("buildSpeechCandidateUrls menyusun fallback 3 paket suara + URL asli dan melewati failedUrls", () => {
    const r2Base = "https://assets.aruji-quest.web.id";
    expect(
      buildSpeechCandidateUrls(
        "/assets/audio/ja/kana-ku.mp3",
        "female",
        undefined,
        r2Base,
      ),
    ).toEqual([
      `${r2Base}/assets/audio/ja/female/kana-ku.mp3`,
      `${r2Base}/assets/audio/ja/male/kana-ku.mp3`,
      `${r2Base}/assets/audio/ja/chibi/kana-ku.mp3`,
      `${r2Base}/assets/audio/ja/kana-ku.mp3`,
    ]);

    expect(
      buildSpeechCandidateUrls(
        `${r2Base}/assets/audio/ja/female/kana-ku.mp3`,
        "female",
        new Set([`${r2Base}/assets/audio/ja/female/kana-ku.mp3`]),
        r2Base,
      ),
    ).toEqual([
      `${r2Base}/assets/audio/ja/male/kana-ku.mp3`,
      `${r2Base}/assets/audio/ja/chibi/kana-ku.mp3`,
    ]);

    expect(
      buildSpeechCandidateUrls(
        "https://evil.example.com/assets/audio/ja/kana-ku.mp3",
        "female",
        undefined,
        r2Base,
      ),
    ).toEqual([]);
  });

  test("speakJapanese memutar audioUrl kosong-rawText lewat Web Audio API dengan rate 0.7x dan tahan gangguan transien", async () => {
    const origWindow = globalThis.window;
    const origFetch = globalThis.fetch;
    const playedRates: number[] = [];
    const connectedTargets: string[] = [];
    let fetchCount = 0;

    const fakeBuffer = { duration: 0.3 } as AudioBuffer;
    const fakeDestination = { label: "ctx.destination" };

    class FakeAudioContext {
      state: AudioContextState = "running";
      currentTime = 0;
      destination = fakeDestination;
      resume() {
        return Promise.resolve();
      }
      decodeAudioData() {
        return Promise.resolve(fakeBuffer);
      }
      createGain() {
        return {
          gain: { setValueAtTime() {} },
          connect(target: unknown) {
            if (target === fakeDestination) {
              connectedTargets.push("destination");
            }
          },
          disconnect() {},
        };
      }
      createBufferSource() {
        const src = {
          buffer: null as AudioBuffer | null,
          playbackRate: { value: 1 },
          onended: null as (() => void) | null,
          connect() {},
          disconnect() {},
          start() {
            playedRates.push(src.playbackRate.value);
          },
          stop() {},
        };
        return src;
      }
    }

    (globalThis as unknown as { window: unknown }).window = {
      AudioContext: FakeAudioContext,
      setTimeout,
      clearTimeout,
      localStorage: {
        getItem: () => null,
        setItem: () => {},
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    const failFirstThenSucceed = (async () => {
      fetchCount += 1;
      if (fetchCount <= 4) {
        throw new Error("Transient mobile network error");
      }
      return {
        ok: true,
        status: 200,
        arrayBuffer: async () => new ArrayBuffer(16),
      } as unknown as Response;
    }) as unknown as typeof fetch;

    globalThis.fetch = failFirstThenSucceed;

    try {
      // Panggilan pertama gagal karena error jaringan transien — URL tidak boleh diracuni permanen
      audioEngine.speakJapanese("", "/assets/audio/ja/kana-ku.mp3", {
        rate: 1,
      });
      await new Promise((r) => setTimeout(r, 30));
      expect(playedRates.length).toBe(0);

      // Klik ulang manual dengan Lambat (0.7x) tetap mencoba ulang dan berhasil via Web Audio API
      audioEngine.speakJapanese("", "/assets/audio/ja/kana-ku.mp3", {
        rate: 0.7,
      });
      await new Promise((r) => setTimeout(r, 30));
      expect(playedRates).toEqual([0.7]);
      expect(connectedTargets).toEqual(["destination"]);

      // Klik ulang ke-2 memakai AudioBuffer cache secara sinkron tanpa fetch ulang
      const countAfterLoad = fetchCount;
      audioEngine.speakJapanese("", "/assets/audio/ja/kana-ku.mp3", {
        rate: 1,
      });
      expect(fetchCount).toBe(countAfterLoad);
      expect(playedRates).toEqual([0.7, 1]);

      // preloadJapaneseAudio mengisi cache lebih awal (dedup + instan saat speakJapanese dipanggil)
      const countBeforePreload = fetchCount;
      const preloaded = await audioEngine.preloadJapaneseAudio(
        "/assets/audio/ja/kana-ta.mp3",
        1500,
      );
      expect(preloaded).toBe(true);
      expect(fetchCount).toBe(countBeforePreload + 1);
      const countAfterPreload = fetchCount;
      audioEngine.speakJapanese("", "/assets/audio/ja/kana-ta.mp3", {
        rate: 1,
      });
      expect(fetchCount).toBe(countAfterPreload);
      expect(playedRates).toEqual([0.7, 1, 1]);
    } finally {
      globalThis.fetch = origFetch;
      (globalThis as unknown as { window: unknown }).window = origWindow;
    }
  });

  test("getBasicKanaAudioPaths mengembalikan tepat 46 path audio Kana valid di manifest", () => {
    const paths = getBasicKanaAudioPaths();
    expect(BASIC_KANA_AUDIO_SLUGS.length).toBe(46);
    expect(paths.length).toBe(46);
    const available = resolveAvailableJaAudioFiles();
    for (const p of paths) {
      expect(p.startsWith("/assets/audio/ja/kana-")).toBe(true);
      expect(available.has(path.basename(p))).toBe(true);
    }
  });

  test("computeEffectiveBackgroundVolume dan setVoiceDucking menerapkan ducking BGM lapis 1 (-50%)", () => {
    expect(VOICE_BGM_DUCK_FACTOR).toBe(0.5);
    expect(
      computeEffectiveBackgroundVolume(0.8, 0.42, false, 0.35, false),
    ).toBeCloseTo(0.336, 5);
    expect(
      computeEffectiveBackgroundVolume(0.8, 0.42, false, 0.35, true),
    ).toBeCloseTo(0.168, 5);
    expect(
      computeEffectiveBackgroundVolume(0.8, 0.42, true, 0.35, true),
    ).toBeCloseTo(0.0588, 5);
    expect(
      computeEffectiveBackgroundVolume(2, 0.5, false, 0.35, false),
    ).toBeCloseTo(0.5, 5);

    expect(audioEngine.isVoiceDuckingActive()).toBe(false);
    audioEngine.setVoiceDucking(true);
    expect(audioEngine.isVoiceDuckingActive()).toBe(true);
    audioEngine.setVoiceDucking(false);
    expect(audioEngine.isVoiceDuckingActive()).toBe(false);
  });

  test("buildSpeechCandidateUrls untuk path rg/ hanya memakai 3 paket tanpa root fallback 404", () => {
    const r2Base = "https://assets.aruji-quest.web.id";
    expect(
      buildSpeechCandidateUrls(
        "/assets/audio/ja/rg/rg-0123456789abcdef.mp3",
        "chibi",
        undefined,
        r2Base,
      ),
    ).toEqual([
      `${r2Base}/assets/audio/ja/chibi/rg/rg-0123456789abcdef.mp3`,
      `${r2Base}/assets/audio/ja/female/rg/rg-0123456789abcdef.mp3`,
      `${r2Base}/assets/audio/ja/male/rg/rg-0123456789abcdef.mp3`,
    ]);
  });

  test("pickPreferredJapaneseVoice dan resolveWebSpeechPitch membedakan female, male, dan chibi", () => {
    const mkVoice = (name: string, lang = "ja-JP"): SpeechSynthesisVoice =>
      ({ name, lang }) as SpeechSynthesisVoice;

    const googleOnly = [mkVoice("Google 日本語")];
    const withAndroidMale = [
      mkVoice("Google 日本語"),
      mkVoice("ja-jp-x-jac-local"),
    ];

    const pickedMaleAndroid = pickPreferredJapaneseVoice(
      withAndroidMale,
      "male",
    );
    expect(pickedMaleAndroid?.name).toBe("ja-jp-x-jac-local");
    expect(resolveWebSpeechPitch("male", pickedMaleAndroid)).toBe(1);

    const pickedMaleFallback = pickPreferredJapaneseVoice(googleOnly, "male");
    expect(pickedMaleFallback?.name).toBe("Google 日本語");
    expect(resolveWebSpeechPitch("male", pickedMaleFallback)).toBe(0.82);

    const pickedChibi = pickPreferredJapaneseVoice(googleOnly, "chibi");
    expect(resolveWebSpeechPitch("chibi", pickedChibi)).toBe(1.22);

    const pickedFemale = pickPreferredJapaneseVoice(googleOnly, "female");
    expect(resolveWebSpeechPitch("female", pickedFemale)).toBe(1);
  });

  test("speakJapanese via Web Speech menunda speak setelah cancel dan memanggil resume saat paused", async () => {
    const origWindow = globalThis.window;
    const origUtterance = globalThis.SpeechSynthesisUtterance;
    const events: string[] = [];

    class FakeUtterance {
      text: string;
      lang = "";
      rate = 1;
      pitch = 1;
      volume = 1;
      voice: SpeechSynthesisVoice | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    const fakeSynth = {
      speaking: true,
      pending: false,
      paused: true,
      getVoices: () =>
        [{ name: "Google 日本語", lang: "ja-JP" }] as SpeechSynthesisVoice[],
      cancel() {
        events.push("cancel");
        fakeSynth.speaking = false;
        fakeSynth.pending = false;
      },
      resume() {
        events.push("resume");
        fakeSynth.paused = false;
      },
      speak(u: FakeUtterance) {
        events.push(`speak:${u.text}:pitch=${u.pitch}`);
      },
      addEventListener() {},
      removeEventListener() {},
    };

    (
      globalThis as unknown as { SpeechSynthesisUtterance: unknown }
    ).SpeechSynthesisUtterance = FakeUtterance;
    (globalThis as unknown as { window: unknown }).window = {
      speechSynthesis: fakeSynth,
      setTimeout,
      clearTimeout,
      localStorage: {
        getItem: () => null,
        setItem: () => {},
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    try {
      audioEngine.setSpeechVoice("chibi");
      audioEngine.speakJapanese("つき", null, { rate: 1 });
      // Tidak boleh langsung speak secara sinkron setelah cancel() (bug Chromium)
      expect(events).toEqual(["cancel"]);

      await new Promise((r) => setTimeout(r, 90));
      expect(events).toEqual(["cancel", "resume", "speak:つき:pitch=1.22"]);
    } finally {
      audioEngine.setSpeechVoice("female");
      (
        globalThis as unknown as { SpeechSynthesisUtterance: unknown }
      ).SpeechSynthesisUtterance = origUtterance;
      (globalThis as unknown as { window: unknown }).window = origWindow;
    }
  });

  test("computeSpeechNormalizationGain menaikkan audio male/rg pelan tanpa double-boost audio normal", () => {
    const mkBuffer = (amplitude: number, len = 256): AudioBuffer => {
      const samples = new Float32Array(len);
      samples.fill(amplitude);
      return {
        duration: len / 24000,
        numberOfChannels: 1,
        getChannelData: () => samples,
      } as unknown as AudioBuffer;
    };

    // male pelan (RMS 0.07 ~= -23 dBFS) -> target 0.2 => ~2.86x
    const maleQuietGain = computeSpeechNormalizationGain(
      mkBuffer(0.07),
      "male",
    );
    expect(maleQuietGain).toBeCloseTo(0.2 / 0.07, 2);
    expect(maleQuietGain).toBeLessThanOrEqual(SPEECH_MAX_AUTO_GAIN);

    // male sangat pelan dibatasi SPEECH_MAX_AUTO_GAIN
    expect(computeSpeechNormalizationGain(mkBuffer(0.02), "male")).toBe(
      SPEECH_MAX_AUTO_GAIN,
    );

    // male yang sudah ternormalisasi (RMS 0.185 ~= -14.7 dBFS) -> deadband => 1
    expect(computeSpeechNormalizationGain(mkBuffer(0.185), "male")).toBe(1);

    // female / chibi normal -> 1
    expect(computeSpeechNormalizationGain(mkBuffer(0.16), "female")).toBe(1);
    expect(computeSpeechNormalizationGain(mkBuffer(0.18), "chibi")).toBe(1);

    // chibi pelan (seperti chibi/rg RMS ~0.085) -> ~1.88x
    expect(
      computeSpeechNormalizationGain(mkBuffer(0.085), "chibi"),
    ).toBeCloseTo(0.16 / 0.085, 2);

    // hening atau buffer mock tanpa getChannelData -> 1
    expect(computeSpeechNormalizationGain(mkBuffer(0), "male")).toBe(1);
    expect(
      computeSpeechNormalizationGain({ duration: 0.3 } as AudioBuffer, "male"),
    ).toBe(1);
  });

  test("speakJapanese merutekan audio male pelan lewat DynamicsCompressorNode limiter", async () => {
    const origWindow = globalThis.window;
    const origFetch = globalThis.fetch;
    const setGains: number[] = [];
    const graph: string[] = [];

    const samples = new Float32Array(256).fill(0.07);
    const quietBuffer = {
      duration: 0.3,
      numberOfChannels: 1,
      getChannelData: () => samples,
    } as unknown as AudioBuffer;
    const fakeDestination = { label: "ctx.destination" };

    class FakeLimiterAudioContext {
      state: AudioContextState = "running";
      currentTime = 0;
      destination = fakeDestination;
      resume() {
        return Promise.resolve();
      }
      decodeAudioData() {
        return Promise.resolve(quietBuffer);
      }
      createGain() {
        return {
          gain: {
            setValueAtTime(val: number) {
              setGains.push(val);
            },
          },
          connect(target: unknown) {
            if (
              target &&
              typeof target === "object" &&
              "label" in target &&
              typeof (target as { label: unknown }).label === "string"
            ) {
              graph.push(
                `gain->${String((target as { label: string }).label)}`,
              );
            }
          },
          disconnect() {},
        };
      }
      createDynamicsCompressor() {
        const param = { setValueAtTime() {} };
        return {
          label: "limiter",
          threshold: param,
          knee: param,
          ratio: param,
          attack: param,
          release: param,
          connect(target: unknown) {
            if (target === fakeDestination) {
              graph.push("limiter->destination");
            }
          },
          disconnect() {},
        };
      }
      createBufferSource() {
        return {
          buffer: null as AudioBuffer | null,
          playbackRate: { value: 1 },
          onended: null as (() => void) | null,
          connect() {},
          disconnect() {},
          start() {},
          stop() {},
        };
      }
    }

    (globalThis as unknown as { window: unknown }).window = {
      AudioContext: FakeLimiterAudioContext,
      setTimeout,
      clearTimeout,
      localStorage: {
        getItem: () => null,
        setItem: () => {},
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    const engineInternal = audioEngine as unknown as {
      synthCtx: AudioContext | null;
    };
    const origSynthCtx = engineInternal.synthCtx;
    engineInternal.synthCtx =
      new FakeLimiterAudioContext() as unknown as AudioContext;

    globalThis.fetch = (async () =>
      ({
        ok: true,
        status: 200,
        arrayBuffer: async () => new ArrayBuffer(16),
      }) as unknown as Response) as unknown as typeof fetch;

    try {
      audioEngine.setSpeechVoice("male");
      audioEngine.speakJapanese("", "/assets/audio/ja/kana-u.mp3", {
        rate: 1,
      });
      await new Promise((r) => setTimeout(r, 30));

      expect(setGains.length).toBe(1);
      // getSpeechVolume() pada volume default 0.6 adalah 0.75; dengan normGain ~2.86x harus jauh di atas 0.75
      expect(setGains[0] ?? 0).toBeGreaterThan(0.75 * 2);
      expect(graph).toEqual(["gain->limiter", "limiter->destination"]);
    } finally {
      audioEngine.setSpeechVoice("female");
      engineInternal.synthCtx = origSynthCtx;
      globalThis.fetch = origFetch;
      (globalThis as unknown as { window: unknown }).window = origWindow;
    }
  });

  test("suspendForBackground dan resumeFromBackground menyelaraskan status tidur audio & batas cache LRU", () => {
    expect(SFX_CACHE_LIMIT).toBeGreaterThan(0);
    expect(SFX_CACHE_LIMIT).toBeLessThanOrEqual(20);
    expect(VOICE_CACHE_LIMIT).toBeGreaterThan(0);
    expect(VOICE_CACHE_LIMIT).toBeLessThanOrEqual(16);
    expect(SPEECH_BUFFER_CACHE_LIMIT).toBeLessThanOrEqual(32);

    expect(audioEngine.isBackgroundSuspended()).toBe(false);
    audioEngine.suspendForBackground();
    expect(audioEngine.isBackgroundSuspended()).toBe(true);
    audioEngine.resumeFromBackground();
    expect(audioEngine.isBackgroundSuspended()).toBe(false);
  });
});
