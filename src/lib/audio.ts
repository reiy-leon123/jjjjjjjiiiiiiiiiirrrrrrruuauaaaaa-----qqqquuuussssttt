import { Howl, Howler } from "howler";

export type BgmTrack = "hub" | "explore" | "combat" | "boss";
export type SfxName =
  | "attack"
  | "crit"
  | "hurt"
  | "correct"
  | "wrong"
  | "click"
  | "levelup"
  | "heal"
  | "victory";

export interface AudioPreferences {
  muted: boolean;
  volume: number;
}

export interface SpeakOptions {
  rate?: number;
}

const STORAGE_KEY = "aruji-quest-audio-v1";
const DEFAULT_PREFS: AudioPreferences = { muted: false, volume: 0.6 };

const BGM_BASE_NAMES: Record<BgmTrack, string> = {
  hub: "bgm-hub",
  explore: "bgm-explore",
  combat: "bgm-combat",
  boss: "bgm-boss",
};

const SFX_BASE_NAMES: Record<SfxName, string> = {
  attack: "sfx-attack",
  crit: "sfx-crit",
  hurt: "sfx-hurt",
  correct: "sfx-correct",
  wrong: "sfx-wrong",
  click: "sfx-click",
  levelup: "sfx-levelup",
  heal: "sfx-heal",
  victory: "sfx-victory",
};

const JAPANESE_CHAR_RE = /[\u3040-\u30ff\u3400-\u9fff]/;

export function extractSpeakableJapanese(raw: string): string {
  const cleaned = raw
    .replace(/\(\s*_+\s*\)/g, "")
    .replace(/（\s*_+\s*）/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "";

  if (JAPANESE_CHAR_RE.test(cleaned)) {
    const withoutLatinParens = cleaned
      .replace(/\s*\([a-zA-Z0-9\s,'"/-]+\)\s*/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return withoutLatinParens || cleaned;
  }

  return cleaned;
}

type PrefsListener = (prefs: AudioPreferences) => void;

class ArujiAudioEngine {
  private prefs: AudioPreferences = { ...DEFAULT_PREFS };
  private prefsLoaded = false;
  private listeners = new Set<PrefsListener>();
  private availableTracks = new Map<string, string>();
  private failedUrls = new Set<string>();
  private sfxCache = new Map<string, Howl>();
  private speechCache = new Map<string, Howl>();
  private activeSpeechHowl: Howl | null = null;
  private bgmHowl: Howl | null = null;
  private activeBgmTrack: BgmTrack | null = null;
  private activeBgmUrl: string | null = null;
  private synthCtx: AudioContext | null = null;
  private synthBgmTimer: number | null = null;
  private synthStep = 0;

  private ensurePrefsLoaded(): void {
    if (this.prefsLoaded || typeof window === "undefined") return;
    this.prefsLoaded = true;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<AudioPreferences>;
      this.prefs = {
        muted: typeof parsed.muted === "boolean" ? parsed.muted : false,
        volume:
          typeof parsed.volume === "number" && Number.isFinite(parsed.volume)
            ? Math.max(0, Math.min(1, parsed.volume))
            : DEFAULT_PREFS.volume,
      };
      Howler.mute(this.prefs.muted);
      Howler.volume(this.prefs.volume);
    } catch {
      this.prefs = { ...DEFAULT_PREFS };
    }
  }

  private persistPrefs(): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.prefs));
    } catch {
      // Abaikan bila storage diblokir oleh mode privat
    }
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.prefs);
    }
  }

  public getPreferences(): AudioPreferences {
    this.ensurePrefsLoaded();
    return this.prefs;
  }

  public subscribe(listener: PrefsListener): () => void {
    this.ensurePrefsLoaded();
    this.listeners.add(listener);
    listener(this.prefs);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public registerAvailableTracks(filenames: string[]): void {
    this.availableTracks.clear();
    for (const name of filenames) {
      const base = name.replace(/\.(mp3|ogg|wav)$/i, "").toLowerCase();
      if (!this.availableTracks.has(base)) {
        this.availableTracks.set(base, `/assets/audio/${name}`);
      }
    }
  }

  public setMuted(muted: boolean): void {
    this.ensurePrefsLoaded();
    this.prefs = { ...this.prefs, muted };
    if (typeof window !== "undefined") {
      Howler.mute(muted);
    }
    if (muted) {
      this.stopSynthBgm();
    } else if (this.activeBgmTrack && !this.bgmHowl) {
      this.startSynthBgm(this.activeBgmTrack);
    }
    this.persistPrefs();
    this.emit();
  }

  public toggleMute(): void {
    this.ensurePrefsLoaded();
    this.setMuted(!this.prefs.muted);
  }

  public setVolume(volume: number): void {
    this.ensurePrefsLoaded();
    const clamped = Math.max(0, Math.min(1, volume));
    this.prefs = {
      muted: clamped === 0 ? true : this.prefs.muted,
      volume: clamped,
    };
    if (typeof window !== "undefined") {
      Howler.volume(clamped);
      Howler.mute(this.prefs.muted);
    }
    if (this.bgmHowl) {
      this.bgmHowl.volume(clamped * 0.45);
    }
    this.persistPrefs();
    this.emit();
  }

  private getSynthContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.synthCtx) {
      const Ctx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return null;
      this.synthCtx = new Ctx();
    }
    if (this.synthCtx.state === "suspended") {
      void this.synthCtx.resume().catch(() => {});
    }
    return this.synthCtx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    gainPeak: number,
    delaySec = 0,
    endFreq?: number,
  ): void {
    if (this.prefs.muted || this.prefs.volume <= 0) return;
    const ctx = this.getSynthContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, endFreq),
        now + durationSec,
      );
    }

    const peak = Math.max(0.001, gainPeak * this.prefs.volume);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private playSynthSfx(name: SfxName): void {
    switch (name) {
      case "click":
        this.playTone(620, 0.06, "triangle", 0.14);
        break;
      case "attack":
        this.playTone(420, 0.14, "sawtooth", 0.12, 0, 120);
        break;
      case "crit":
        this.playTone(587.33, 0.18, "sawtooth", 0.16, 0, 220);
        this.playTone(880, 0.22, "triangle", 0.15, 0.04, 1174.66);
        break;
      case "hurt":
        this.playTone(150, 0.22, "square", 0.15, 0, 58);
        break;
      case "correct":
        this.playTone(523.25, 0.14, "triangle", 0.16, 0);
        this.playTone(659.25, 0.18, "triangle", 0.16, 0.09);
        break;
      case "wrong":
        this.playTone(260, 0.18, "sawtooth", 0.11, 0);
        this.playTone(210, 0.24, "sawtooth", 0.11, 0.12);
        break;
      case "heal":
        this.playTone(440, 0.15, "sine", 0.14, 0);
        this.playTone(554.37, 0.15, "sine", 0.14, 0.08);
        this.playTone(659.25, 0.22, "sine", 0.15, 0.16);
        break;
      case "levelup":
        this.playTone(523.25, 0.14, "triangle", 0.18, 0);
        this.playTone(659.25, 0.14, "triangle", 0.18, 0.1);
        this.playTone(783.99, 0.14, "triangle", 0.18, 0.2);
        this.playTone(1046.5, 0.36, "triangle", 0.2, 0.3);
        break;
      case "victory":
        this.playTone(392, 0.16, "triangle", 0.16, 0);
        this.playTone(523.25, 0.16, "triangle", 0.16, 0.12);
        this.playTone(659.25, 0.18, "triangle", 0.18, 0.24);
        this.playTone(783.99, 0.42, "triangle", 0.2, 0.36);
        break;
    }
  }

  private stopSynthBgm(): void {
    if (this.synthBgmTimer !== null && typeof window !== "undefined") {
      window.clearInterval(this.synthBgmTimer);
      this.synthBgmTimer = null;
    }
  }

  private startSynthBgm(track: BgmTrack): void {
    if (typeof window === "undefined") return;
    this.stopSynthBgm();
    if (this.prefs.muted || this.prefs.volume <= 0) return;

    // Tangga nada pentatonik Jepang (In / Hirajoshi) agar nuansa tetap lembut
    const sequences: Record<BgmTrack, { notes: number[]; intervalMs: number }> =
      {
        hub: { notes: [293.66, 329.63, 440, 392, 329.63], intervalMs: 920 },
        explore: { notes: [293.66, 392, 440, 523.25, 440], intervalMs: 560 },
        combat: { notes: [220, 261.63, 329.63, 293.66], intervalMs: 420 },
        boss: { notes: [196, 207.65, 293.66, 261.63], intervalMs: 320 },
      };

    const config = sequences[track];
    this.synthStep = 0;

    this.synthBgmTimer = window.setInterval(() => {
      if (this.prefs.muted || this.prefs.volume <= 0) return;
      if (this.synthCtx?.state !== "running") return;
      const freq = config.notes[this.synthStep % config.notes.length] ?? 293.66;
      this.synthStep += 1;
      this.playTone(
        freq,
        Math.min(0.45, config.intervalMs / 1200),
        track === "boss" ? "triangle" : "sine",
        track === "hub" ? 0.035 : 0.045,
      );
    }, config.intervalMs);
  }

  public playBgm(track: BgmTrack): void {
    this.ensurePrefsLoaded();
    if (typeof window === "undefined") return;
    if (this.activeBgmTrack === track) return;
    this.activeBgmTrack = track;

    const url = this.availableTracks.get(BGM_BASE_NAMES[track]) ?? null;
    if (url && !this.failedUrls.has(url)) {
      if (this.activeBgmUrl === url && this.bgmHowl) return;
      this.stopSynthBgm();
      this.bgmHowl?.stop();
      this.bgmHowl?.unload();
      this.activeBgmUrl = url;
      this.bgmHowl = new Howl({
        src: [url],
        loop: true,
        volume: this.prefs.volume * 0.45,
        onloaderror: () => {
          this.failedUrls.add(url);
          this.bgmHowl = null;
          this.activeBgmUrl = null;
          if (this.activeBgmTrack === track) {
            this.startSynthBgm(track);
          }
        },
      });
      if (!this.prefs.muted) {
        this.bgmHowl.play();
      }
      return;
    }

    this.bgmHowl?.stop();
    this.bgmHowl?.unload();
    this.bgmHowl = null;
    this.activeBgmUrl = null;
    this.startSynthBgm(track);
  }

  public stopBgm(): void {
    this.activeBgmTrack = null;
    this.activeBgmUrl = null;
    this.bgmHowl?.stop();
    this.bgmHowl?.unload();
    this.bgmHowl = null;
    this.stopSynthBgm();
  }

  public playSfx(name: SfxName): void {
    this.ensurePrefsLoaded();
    if (typeof window === "undefined") return;
    if (this.prefs.muted || this.prefs.volume <= 0) return;

    const url = this.availableTracks.get(SFX_BASE_NAMES[name]);
    if (url && !this.failedUrls.has(url)) {
      let howl = this.sfxCache.get(url);
      if (!howl) {
        howl = new Howl({
          src: [url],
          volume: this.prefs.volume * 0.75,
          onloaderror: () => {
            this.failedUrls.add(url);
            this.playSynthSfx(name);
          },
        });
        this.sfxCache.set(url, howl);
      } else {
        howl.volume(this.prefs.volume * 0.75);
      }
      howl.play();
      return;
    }

    this.playSynthSfx(name);
  }

  private stopActiveSpeech(): void {
    if (this.activeSpeechHowl) {
      this.activeSpeechHowl.stop();
      this.activeSpeechHowl = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Abaikan bila TTS tidak tersedia
      }
    }
  }

  private speakViaWebSpeech(text: string, rate = 1): void {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    const clampedRate = Math.max(0.5, Math.min(1.5, rate * 0.92));
    const speak = () => {
      try {
        synth.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = "ja-JP";
        utterance.rate = clampedRate;
        utterance.volume = Math.max(0.7, this.prefs.volume);
        const jaVoice = synth
          .getVoices()
          .find((v) => v.lang.toLowerCase().startsWith("ja"));
        if (jaVoice) utterance.voice = jaVoice;
        synth.speak(utterance);
      } catch {
        // Abaikan bila perangkat tidak mendukung TTS
      }
    };

    if (synth.getVoices().length > 0) {
      speak();
      return;
    }

    const onVoices = () => {
      synth.removeEventListener("voiceschanged", onVoices);
      speak();
    };
    synth.addEventListener("voiceschanged", onVoices);
    window.setTimeout(() => {
      synth.removeEventListener("voiceschanged", onVoices);
      speak();
    }, 250);
  }

  public speakJapanese(
    rawText: string,
    audioUrl?: string | null,
    options?: SpeakOptions,
  ): void {
    this.ensurePrefsLoaded();
    if (typeof window === "undefined") return;
    const cleanText = extractSpeakableJapanese(rawText);
    if (!cleanText && !audioUrl) return;

    const rate =
      typeof options?.rate === "number" && Number.isFinite(options.rate)
        ? Math.max(0.5, Math.min(1.5, options.rate))
        : 1;

    this.stopActiveSpeech();

    if (audioUrl?.startsWith("/") && !this.failedUrls.has(audioUrl)) {
      let howl = this.speechCache.get(audioUrl);
      if (!howl) {
        howl = new Howl({
          src: [audioUrl],
          volume: Math.max(0.7, this.prefs.volume),
          onloaderror: () => {
            this.failedUrls.add(audioUrl);
            this.speechCache.delete(audioUrl);
            if (cleanText) this.speakViaWebSpeech(cleanText, rate);
          },
          onplayerror: () => {
            if (cleanText) this.speakViaWebSpeech(cleanText, rate);
          },
        });
        this.speechCache.set(audioUrl, howl);
      } else {
        howl.volume(Math.max(0.7, this.prefs.volume));
      }
      howl.rate(rate);
      this.activeSpeechHowl = howl;
      howl.play();
      return;
    }

    if (cleanText) {
      this.speakViaWebSpeech(cleanText, rate);
    }
  }
}

export const audioEngine = new ArujiAudioEngine();
