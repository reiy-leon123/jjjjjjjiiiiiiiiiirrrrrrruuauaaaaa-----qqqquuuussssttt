import { Howl, Howler } from "howler";
import type { HeroId } from "@/db/schema";
import { isAllowedAssetAudioUrl, resolveAssetUrl } from "./asset-url";
import {
  DEFAULT_JAPANESE_VOICE_PACK,
  isJapaneseVoicePack,
  JAPANESE_VOICE_PACK_IDS,
  JAPANESE_VOICE_PACKS,
  type JapaneseVoicePack,
  resolveVoicePackAudioUrl,
} from "./dojo-audio";

export { JAPANESE_VOICE_PACKS, type JapaneseVoicePack };

export type BgmTrack = "hub" | "dojo" | "explore" | "combat" | "boss";
export type AmbienceZone = "n5" | "n4" | "n3" | "n2" | "n1";
export type SfxName =
  | "attack"
  | "crit"
  | "hurt"
  | "correct"
  | "wrong"
  | "click"
  | "cancel"
  | "coin"
  | "levelup"
  | "heal"
  | "victory"
  | "stage_clear"
  | "defeat"
  | "encounter"
  | "sheath"
  | "block"
  | "boss_intro"
  | "monster_atk"
  | "boss_atk"
  | "buff"
  | "warp"
  | "jump"
  | "time_warning"
  | "mission_complete"
  | "mission_claim";

export type VoiceGender = "male" | "female";
export type VoiceActor = VoiceGender | HeroId;
export type VoiceCue =
  | "greeting"
  | "start"
  | "attack"
  | "crit"
  | "skill"
  | "hurt"
  | "block"
  | "boss"
  | "victory"
  | "defeat"
  | "danger";

export type AnnouncerCue =
  | "save_prompt"
  | "save_done"
  | "load_done"
  | "levelup"
  | "quiz_start"
  | "quiz_next"
  | "quiz_last"
  | "quiz_perfect";

export interface AudioPreferences {
  muted: boolean;
  bgmMuted: boolean;
  volume: number;
  speechVoice: JapaneseVoicePack;
}

export interface SpeakOptions {
  rate?: number;
}

export type SpeechFeedbackState =
  "idle" | "loading" | "playing" | "error" | "no_ja_voice";

export interface SpeechFeedback {
  state: SpeechFeedbackState;
  message?: string;
}

/** Seluruh 74 nama dasar berkas audio hasil optimasi `bun run assets:game-audio` */
export const GAME_AUDIO_EXPECTED_TRACKS: readonly string[] = [
  // 5 BGM
  "bgm-hub",
  "bgm-dojo",
  "bgm-explore",
  "bgm-combat",
  "bgm-boss",
  // 5 Ambience
  "amb-n5",
  "amb-n4",
  "amb-n3",
  "amb-n2",
  "amb-n1",
  // 22 Short SFX
  "sfx-attack1",
  "sfx-attack2",
  "sfx-attack3",
  "sfx-crit",
  "sfx-encounter",
  "sfx-sheath",
  "sfx-hurt1",
  "sfx-hurt2",
  "sfx-block",
  "sfx-boss-intro",
  "sfx-monster-atk",
  "sfx-boss-atk",
  "sfx-heal",
  "sfx-buff",
  "sfx-warp",
  "sfx-jump",
  "sfx-click",
  "sfx-cancel",
  "sfx-coin",
  "sfx-correct",
  "sfx-wrong",
  "sfx-time-warning",
  // 4 Jingles
  "sfx-victory",
  "sfx-stage-clear",
  "sfx-defeat",
  "sfx-levelup",
  // 14 Male (Kenji) voices
  "voice-male-greeting",
  "voice-male-start",
  "voice-male-attack1",
  "voice-male-attack2",
  "voice-male-attack3",
  "voice-male-crit1",
  "voice-male-crit2",
  "voice-male-hurt1",
  "voice-male-hurt2",
  "voice-male-defeat",
  "voice-male-block",
  "voice-male-boss",
  "voice-male-victory1",
  "voice-male-victory2",
  // 16 Female (Yuki) voices
  "voice-female-greeting",
  "voice-female-start",
  "voice-female-attack1",
  "voice-female-attack2",
  "voice-female-attack3",
  "voice-female-attack4",
  "voice-female-crit1",
  "voice-female-crit2",
  "voice-female-hurt1",
  "voice-female-hurt2",
  "voice-female-block",
  "voice-female-boss",
  "voice-female-danger",
  "voice-female-victory1",
  "voice-female-victory2",
  "voice-female-defeat",
  // 8 Announcer voices
  "announcer-save-prompt",
  "announcer-save-done",
  "announcer-load-done",
  "announcer-levelup",
  "announcer-quiz-start",
  "announcer-quiz-next",
  "announcer-quiz-last",
  "announcer-quiz-perfect",
];

const STORAGE_KEY = "aruji-quest-audio-v1";
const DEFAULT_PREFS: AudioPreferences = {
  muted: false,
  bgmMuted: false,
  volume: 0.6,
  speechVoice: DEFAULT_JAPANESE_VOICE_PACK,
};

const BGM_VOLUME_SCALE = 0.42;
const AMBIENCE_VOLUME_SCALE = 0.22;
const BGM_DUCK_FACTOR = 0.35;
const AMBIENCE_DUCK_FACTOR = 0.4;
export const VOICE_BGM_DUCK_FACTOR = 0.5;

export function computeEffectiveBackgroundVolume(
  volume: number,
  scale: number,
  speechDuckActive: boolean,
  speechDuckFactor: number,
  voiceDuckActive: boolean,
): number {
  const clamped = Number.isFinite(volume)
    ? Math.max(0, Math.min(1, volume))
    : 0;
  let effective = clamped * scale;
  if (voiceDuckActive) {
    effective *= VOICE_BGM_DUCK_FACTOR;
  }
  if (speechDuckActive) {
    effective *= speechDuckFactor;
  }
  return effective;
}

const BGM_BASE_NAMES: Record<BgmTrack, string> = {
  hub: "bgm-hub",
  dojo: "bgm-dojo",
  explore: "bgm-explore",
  combat: "bgm-combat",
  boss: "bgm-boss",
};

const AMBIENCE_ZONES = new Set<AmbienceZone>(["n5", "n4", "n3", "n2", "n1"]);

const SFX_VARIANTS: Record<SfxName, readonly string[]> = {
  attack: ["sfx-attack1", "sfx-attack2", "sfx-attack3", "sfx-attack"],
  crit: ["sfx-crit"],
  hurt: ["sfx-hurt1", "sfx-hurt2", "sfx-hurt"],
  correct: ["sfx-correct"],
  wrong: ["sfx-wrong"],
  click: ["sfx-click"],
  cancel: ["sfx-cancel"],
  coin: ["sfx-coin"],
  levelup: ["sfx-levelup"],
  heal: ["sfx-heal"],
  victory: ["sfx-victory"],
  stage_clear: ["sfx-stage-clear"],
  defeat: ["sfx-defeat"],
  encounter: ["sfx-encounter"],
  sheath: ["sfx-sheath"],
  block: ["sfx-block"],
  boss_intro: ["sfx-boss-intro"],
  monster_atk: ["sfx-monster-atk"],
  boss_atk: ["sfx-boss-atk"],
  buff: ["sfx-buff"],
  warp: ["sfx-warp"],
  jump: ["sfx-jump"],
  time_warning: ["sfx-time-warning"],
  mission_complete: ["sfx-mission-complete"],
  mission_claim: ["sfx-mission-claim"],
};

const VOICE_VARIANTS: Record<
  VoiceGender,
  Record<VoiceCue, readonly string[]>
> = {
  male: {
    greeting: ["voice-male-greeting"],
    start: ["voice-male-start"],
    attack: ["voice-male-attack1", "voice-male-attack2", "voice-male-attack3"],
    crit: ["voice-male-crit1", "voice-male-crit2"],
    skill: ["voice-male-crit1", "voice-male-crit2"],
    hurt: ["voice-male-hurt1", "voice-male-hurt2"],
    block: ["voice-male-block"],
    boss: ["voice-male-boss"],
    victory: ["voice-male-victory1", "voice-male-victory2"],
    defeat: ["voice-male-defeat"],
    danger: [],
  },
  female: {
    greeting: ["voice-female-greeting"],
    start: ["voice-female-start"],
    attack: [
      "voice-female-attack1",
      "voice-female-attack2",
      "voice-female-attack3",
      "voice-female-attack4",
    ],
    crit: ["voice-female-crit1", "voice-female-crit2"],
    skill: ["voice-female-crit1", "voice-female-crit2"],
    hurt: ["voice-female-hurt1", "voice-female-hurt2"],
    block: ["voice-female-block"],
    boss: ["voice-female-boss"],
    victory: ["voice-female-victory1", "voice-female-victory2"],
    defeat: ["voice-female-defeat"],
    danger: ["voice-female-danger"],
  },
};

const HERO_PRIMARY_VOICE_VARIANTS: Record<
  HeroId,
  Partial<Record<VoiceCue, readonly string[]>>
> = {
  kenji: {
    skill: ["voice-kenji-skill1", "voice-kenji-skill2"],
  },
  yuki: {
    skill: ["voice-yuki-skill1", "voice-yuki-skill2"],
  },
  fist: {
    greeting: ["voice-fist-greeting"],
    start: ["voice-fist-start"],
    attack: ["voice-fist-attack1", "voice-fist-attack2", "voice-fist-attack3"],
    crit: ["voice-fist-crit1", "voice-fist-crit2"],
    skill: ["voice-fist-skill1", "voice-fist-skill2"],
    hurt: ["voice-fist-hurt1", "voice-fist-hurt2"],
    block: ["voice-fist-block"],
    boss: ["voice-fist-boss"],
    victory: ["voice-fist-victory1", "voice-fist-victory2"],
    defeat: ["voice-fist-defeat"],
  },
  onmyouji: {
    greeting: ["voice-onmyouji-greeting"],
    start: ["voice-onmyouji-start"],
    attack: [
      "voice-onmyouji-attack1",
      "voice-onmyouji-attack2",
      "voice-onmyouji-attack3",
    ],
    crit: ["voice-onmyouji-crit1", "voice-onmyouji-crit2"],
    skill: ["voice-onmyouji-skill1", "voice-onmyouji-skill2"],
    hurt: ["voice-onmyouji-hurt1", "voice-onmyouji-hurt2"],
    block: ["voice-onmyouji-block"],
    boss: ["voice-onmyouji-boss"],
    victory: ["voice-onmyouji-victory1", "voice-onmyouji-victory2"],
    defeat: ["voice-onmyouji-defeat"],
    danger: ["voice-onmyouji-danger"],
  },
};

const ANNOUNCER_BASE_NAMES: Record<AnnouncerCue, string> = {
  save_prompt: "announcer-save-prompt",
  save_done: "announcer-save-done",
  load_done: "announcer-load-done",
  levelup: "announcer-levelup",
  quiz_start: "announcer-quiz-start",
  quiz_next: "announcer-quiz-next",
  quiz_last: "announcer-quiz-last",
  quiz_perfect: "announcer-quiz-perfect",
};

const JAPANESE_CHAR_RE = /[\u3040-\u30ff\u3400-\u9fff]/;

export function normalizeAmbienceZone(zone: string): AmbienceZone | null {
  const lower = zone.trim().toLowerCase() as AmbienceZone;
  return AMBIENCE_ZONES.has(lower) ? lower : null;
}

export function resolveSfxVariantBaseNames(name: SfxName): readonly string[] {
  return SFX_VARIANTS[name];
}

export function resolveHeroVoiceGroups(
  actor: VoiceActor,
  cue: VoiceCue,
): { primary: readonly string[]; fallback: readonly string[] } {
  if (actor === "male" || actor === "female") {
    return { primary: VOICE_VARIANTS[actor][cue], fallback: [] };
  }
  if (actor === "kenji") {
    return {
      primary:
        HERO_PRIMARY_VOICE_VARIANTS.kenji[cue] ?? VOICE_VARIANTS.male[cue],
      fallback: cue === "skill" ? VOICE_VARIANTS.male.skill : [],
    };
  }
  if (actor === "yuki") {
    return {
      primary:
        HERO_PRIMARY_VOICE_VARIANTS.yuki[cue] ?? VOICE_VARIANTS.female[cue],
      fallback: cue === "skill" ? VOICE_VARIANTS.female.skill : [],
    };
  }
  if (actor === "fist") {
    return {
      primary: HERO_PRIMARY_VOICE_VARIANTS.fist[cue] ?? [],
      fallback:
        cue === "skill"
          ? [
              ...(HERO_PRIMARY_VOICE_VARIANTS.fist.crit ?? []),
              ...VOICE_VARIANTS.male.crit,
            ]
          : VOICE_VARIANTS.male[cue],
    };
  }
  return {
    primary: HERO_PRIMARY_VOICE_VARIANTS.onmyouji[cue] ?? [],
    fallback:
      cue === "skill"
        ? [
            ...(HERO_PRIMARY_VOICE_VARIANTS.onmyouji.crit ?? []),
            ...VOICE_VARIANTS.female.crit,
          ]
        : VOICE_VARIANTS.female[cue],
  };
}

export function resolveVoiceVariantBaseNames(
  actor: VoiceActor,
  cue: VoiceCue,
): readonly string[] {
  const { primary, fallback } = resolveHeroVoiceGroups(actor, cue);
  return fallback.length === 0 ? primary : [...primary, ...fallback];
}

export function resolveAnnouncerBaseName(cue: AnnouncerCue): string {
  return ANNOUNCER_BASE_NAMES[cue];
}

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

export function buildSpeechCandidateUrls(
  audioUrl: string | null | undefined,
  speechVoice: JapaneseVoicePack = DEFAULT_JAPANESE_VOICE_PACK,
  failedUrls?: ReadonlySet<string>,
  baseUrlOverride?: string | null,
): string[] {
  const resolvedAudioUrl = audioUrl
    ? resolveAssetUrl(audioUrl, baseUrlOverride)
    : null;
  if (
    !resolvedAudioUrl ||
    !isAllowedAssetAudioUrl(resolvedAudioUrl, baseUrlOverride)
  ) {
    return [];
  }

  const candidateUrls: string[] = [];
  const addCandidate = (candidate: string) => {
    if (
      isAllowedAssetAudioUrl(candidate, baseUrlOverride) &&
      !failedUrls?.has(candidate) &&
      !candidateUrls.includes(candidate)
    ) {
      candidateUrls.push(candidate);
    }
  };

  const primaryPackUrl = resolveVoicePackAudioUrl(
    resolvedAudioUrl,
    speechVoice,
  );
  addCandidate(primaryPackUrl);

  const isPackAwareUrl = JAPANESE_VOICE_PACK_IDS.some(
    (pack) =>
      resolveVoicePackAudioUrl(resolvedAudioUrl, pack) !== primaryPackUrl,
  );
  if (isPackAwareUrl) {
    for (const fallbackPack of JAPANESE_VOICE_PACK_IDS) {
      if (fallbackPack === speechVoice) continue;
      addCandidate(resolveVoicePackAudioUrl(resolvedAudioUrl, fallbackPack));
    }
    if (!/(?:^|\/)rg\/[^/?#]+\.mp3(?:[?#].*)?$/i.test(resolvedAudioUrl)) {
      addCandidate(resolvedAudioUrl);
    }
  }

  return candidateUrls;
}

export const SPEECH_BUFFER_CACHE_LIMIT = 24;
export const SFX_CACHE_LIMIT = 14;
export const VOICE_CACHE_LIMIT = 10;

export const SPEECH_ACTIVE_SILENCE_THRESHOLD = 0.01;
export const SPEECH_DEFAULT_TARGET_RMS = 0.16;
export const SPEECH_MALE_TARGET_RMS = 0.2;
export const SPEECH_MAX_AUTO_GAIN = 3.2;
export const SPEECH_AUTO_GAIN_DEADBAND = 1.15;

export function computeSpeechNormalizationGain(
  buffer: AudioBuffer,
  speechVoice: JapaneseVoicePack,
): number {
  if (
    typeof buffer.getChannelData !== "function" ||
    buffer.numberOfChannels <= 0
  ) {
    return 1;
  }
  const data = buffer.getChannelData(0);
  if (data.length === 0) return 1;

  let activeSumSq = 0;
  let activeCount = 0;
  let totalSumSq = 0;

  for (let i = 0; i < data.length; i += 1) {
    const sample = data[i] ?? 0;
    const sq = sample * sample;
    totalSumSq += sq;
    if (Math.abs(sample) >= SPEECH_ACTIVE_SILENCE_THRESHOLD) {
      activeSumSq += sq;
      activeCount += 1;
    }
  }

  const activeRms =
    activeCount >= 64
      ? Math.sqrt(activeSumSq / activeCount)
      : Math.sqrt(totalSumSq / data.length);

  if (!Number.isFinite(activeRms) || activeRms < 0.002) {
    return 1;
  }

  const targetRms =
    speechVoice === "male" ? SPEECH_MALE_TARGET_RMS : SPEECH_DEFAULT_TARGET_RMS;
  const rawGain = targetRms / activeRms;

  if (rawGain < SPEECH_AUTO_GAIN_DEADBAND) {
    return 1;
  }
  return Math.min(SPEECH_MAX_AUTO_GAIN, rawGain);
}

type PrefsListener = (prefs: AudioPreferences) => void;
type SpeechFeedbackListener = (feedback: SpeechFeedback) => void;

const NO_JA_VOICE_MESSAGE =
  "Suara Jepang tidak tersedia di perangkat ini. Aktifkan paket suara bahasa Jepang (ja-JP) pada pengaturan OS atau browser.";
const PLAY_ERROR_MESSAGE =
  "Audio belum dapat diputar otomatis. Klik tombol Putar Audio untuk mendengarkan.";

const MALE_JA_VOICE_PATTERNS: readonly RegExp[] = [
  /daichi/i,
  /keita/i,
  /ichiro/i,
  /otoya/i,
  /hattori/i,
  /ja-jp-x-jac/i,
  /ja-jp-x-jad/i,
  /\bmale\b/i,
  /otoko/i,
];

export function resolveWebSpeechPitch(
  speechVoice: JapaneseVoicePack,
  voice: SpeechSynthesisVoice | null,
): number {
  if (speechVoice === "chibi") return 1.22;
  if (speechVoice === "male") {
    const isNativeMale =
      voice !== null &&
      MALE_JA_VOICE_PATTERNS.some((pattern) => pattern.test(voice.name));
    return isNativeMale ? 1 : 0.82;
  }
  return 1;
}

export function pickPreferredJapaneseVoice(
  voices: SpeechSynthesisVoice[],
  speechVoice: JapaneseVoicePack = DEFAULT_JAPANESE_VOICE_PACK,
): SpeechSynthesisVoice | null {
  const jaVoices = voices.filter((v) => v.lang.toLowerCase().startsWith("ja"));
  if (jaVoices.length === 0) return null;

  const preferredPatterns: readonly RegExp[] =
    speechVoice === "male"
      ? [...MALE_JA_VOICE_PATTERNS, /google\s*日本語/i, /nanami/i, /natural/i]
      : speechVoice === "chibi"
        ? [
            /aoi/i,
            /mayu/i,
            /shiori/i,
            /nanami/i,
            /haruka/i,
            /google\s*日本語/i,
            /kyoko/i,
            /natural/i,
          ]
        : [
            /nanami/i,
            /google\s*日本語/i,
            /haruka/i,
            /kyoko/i,
            /o-ren/i,
            /ichiro/i,
            /natural/i,
          ];
  for (const pattern of preferredPatterns) {
    const match = jaVoices.find((v) => pattern.test(v.name));
    if (match) return match;
  }
  return (
    jaVoices.find((v) => v.lang.toLowerCase() === "ja-jp") ??
    jaVoices[0] ??
    null
  );
}

class ArujiAudioEngine {
  private prefs: AudioPreferences = { ...DEFAULT_PREFS };
  private prefsLoaded = false;
  private listeners = new Set<PrefsListener>();
  private speechFeedbackListeners = new Set<SpeechFeedbackListener>();
  private speechFeedback: SpeechFeedback = { state: "idle" };
  private availableTracks = new Map<string, string>();
  private failedUrls = new Set<string>();
  private sfxCache = new Map<string, Howl>();
  private voiceCache = new Map<string, Howl>();
  private speechBufferCache = new Map<string, AudioBuffer>();
  private speechInflightPrefetch = new Map<string, Promise<boolean>>();
  private lastPickedIndex = new Map<string, number>();

  private activeSpeechAudio: HTMLAudioElement | null = null;
  private activeSpeechSource: AudioBufferSourceNode | null = null;
  private activeSpeechGain: GainNode | null = null;
  private activeSpeechLimiter: DynamicsCompressorNode | null = null;
  private activeSpeechUtterance: SpeechSynthesisUtterance | null = null;
  private speechCancelledRecently = false;
  private speechAbortController: AbortController | null = null;
  private activeVoiceHowl: Howl | null = null;
  private speechCancelTimer: number | null = null;
  private speechVoicesTimer: number | null = null;
  private speechRequestId = 0;

  private bgmHowl: Howl | null = null;
  private activeBgmTrack: BgmTrack | null = null;
  private activeBgmUrl: string | null = null;
  private bgmRate = 1;

  private ambienceHowl: Howl | null = null;
  private activeAmbienceZone: AmbienceZone | null = null;
  private activeAmbienceUrl: string | null = null;

  private duckActive = false;
  private voiceDuckActive = false;
  private backgroundSuspended = false;
  private duckTimer: number | null = null;
  private autoplayUnlockBound = false;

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
        bgmMuted:
          typeof parsed.bgmMuted === "boolean" ? parsed.bgmMuted : false,
        volume:
          typeof parsed.volume === "number" && Number.isFinite(parsed.volume)
            ? Math.max(0, Math.min(1, parsed.volume))
            : DEFAULT_PREFS.volume,
        speechVoice: isJapaneseVoicePack(parsed.speechVoice)
          ? parsed.speechVoice
          : DEFAULT_PREFS.speechVoice,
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

  private getBgmTargetVolume(): number {
    return computeEffectiveBackgroundVolume(
      this.prefs.volume,
      BGM_VOLUME_SCALE,
      this.duckActive,
      BGM_DUCK_FACTOR,
      this.voiceDuckActive,
    );
  }

  private getAmbienceTargetVolume(): number {
    return computeEffectiveBackgroundVolume(
      this.prefs.volume,
      AMBIENCE_VOLUME_SCALE,
      this.duckActive,
      AMBIENCE_DUCK_FACTOR,
      this.voiceDuckActive,
    );
  }

  public setVoiceDucking(active: boolean): void {
    if (this.voiceDuckActive === active) return;
    this.voiceDuckActive = active;
    this.syncBackgroundVolumes();
  }

  public isVoiceDuckingActive(): boolean {
    return this.voiceDuckActive;
  }

  public isBackgroundSuspended(): boolean {
    return this.backgroundSuspended;
  }

  private evictOldestHowl(
    cache: Map<string, Howl>,
    limit: number,
    protectedHowl: Howl | null = null,
  ): void {
    while (cache.size >= limit) {
      let evicted = false;
      for (const [oldestKey, oldestHowl] of cache.entries()) {
        if (oldestHowl === protectedHowl) continue;
        cache.delete(oldestKey);
        try {
          oldestHowl.stop();
          oldestHowl.unload();
        } catch {
          // Abaikan bila instance Howl sudah dilepas lebih dulu oleh browser
        }
        evicted = true;
        break;
      }
      if (!evicted) break;
    }
  }

  public suspendForBackground(): void {
    if (this.backgroundSuspended) return;
    this.backgroundSuspended = true;
    this.stopSynthBgm();
    this.stopActiveVoice();
    this.stopSfx("time_warning");
    this.bgmHowl?.pause();
    this.ambienceHowl?.pause();

    if (typeof window !== "undefined") {
      const howlerCtx = Howler.ctx as AudioContext | null | undefined;
      if (howlerCtx && howlerCtx.state === "running") {
        void howlerCtx.suspend().catch(() => {
          // Abaikan bila browser menolak suspend AudioContext saat transisi tab
        });
      }
      if (this.synthCtx && this.synthCtx.state === "running") {
        void this.synthCtx.suspend().catch(() => {
          // Abaikan bila browser menolak suspend AudioContext synth saat transisi tab
        });
      }
    }
  }

  public resumeFromBackground(): void {
    if (!this.backgroundSuspended) return;
    this.backgroundSuspended = false;

    if (typeof window !== "undefined") {
      const howlerCtx = Howler.ctx as AudioContext | null | undefined;
      if (howlerCtx && howlerCtx.state === "suspended") {
        void howlerCtx.resume().catch(() => {
          // Browser mobile mungkin mensyaratkan gestur pengguna untuk resume audio
        });
      }
      if (this.synthCtx && this.synthCtx.state === "suspended") {
        void this.synthCtx.resume().catch(() => {
          // Browser mobile mungkin mensyaratkan gestur pengguna untuk resume audio
        });
      }
    }

    if (this.prefs.muted || this.prefs.bgmMuted || this.prefs.volume <= 0) {
      return;
    }
    if (this.activeBgmTrack) {
      if (this.bgmHowl) {
        if (!this.bgmHowl.playing()) this.bgmHowl.play();
      } else {
        this.startSynthBgm(this.activeBgmTrack);
      }
    }
    if (this.ambienceHowl && !this.ambienceHowl.playing()) {
      this.ambienceHowl.play();
    }
  }

  private syncBackgroundVolumes(): void {
    if (this.bgmHowl) {
      this.bgmHowl.volume(this.getBgmTargetVolume());
    }
    if (this.ambienceHowl) {
      this.ambienceHowl.volume(this.getAmbienceTargetVolume());
    }
  }

  private applyDuck(active: boolean, safetyMs = 3500): void {
    if (typeof window === "undefined") return;
    if (this.duckTimer !== null) {
      window.clearTimeout(this.duckTimer);
      this.duckTimer = null;
    }
    this.duckActive = active;
    this.syncBackgroundVolumes();

    if (active) {
      this.duckTimer = window.setTimeout(() => {
        this.duckTimer = null;
        this.duckActive = false;
        this.syncBackgroundVolumes();
      }, safetyMs);
    }
  }

  private bindAutoplayUnlock(): void {
    if (typeof window === "undefined" || this.autoplayUnlockBound) return;
    this.autoplayUnlockBound = true;

    const unlock = () => {
      this.autoplayUnlockBound = false;
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      if (this.prefs.muted || this.prefs.bgmMuted) return;
      if (this.bgmHowl && !this.bgmHowl.playing()) {
        this.bgmHowl.play();
      }
      if (this.ambienceHowl && !this.ambienceHowl.playing()) {
        this.ambienceHowl.play();
      }
    };

    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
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

  public subscribeSpeechFeedback(listener: SpeechFeedbackListener): () => void {
    this.speechFeedbackListeners.add(listener);
    listener(this.speechFeedback);
    return () => {
      this.speechFeedbackListeners.delete(listener);
    };
  }

  private emitSpeechFeedback(feedback: SpeechFeedback): void {
    this.speechFeedback = feedback;
    for (const listener of this.speechFeedbackListeners) {
      listener(feedback);
    }
  }

  public registerAvailableTracks(filenames: string[]): void {
    this.availableTracks.clear();
    for (const name of filenames) {
      const base = name.replace(/\.(mp3|ogg|wav)$/i, "").toLowerCase();
      if (!this.availableTracks.has(base)) {
        this.availableTracks.set(
          base,
          resolveAssetUrl(`/assets/audio/${name}`),
        );
      }
    }

    // Upgrade otomatis bila BGM atau Ambience dimulai sebelum track terdaftar
    if (this.activeBgmTrack && !this.bgmHowl) {
      const track = this.activeBgmTrack;
      this.activeBgmTrack = null;
      this.playBgm(track);
    }
    if (this.activeAmbienceZone && !this.ambienceHowl) {
      const zone = this.activeAmbienceZone;
      this.activeAmbienceZone = null;
      this.playAmbience(zone);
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
      this.bgmHowl?.pause();
      this.ambienceHowl?.pause();
    } else if (!this.prefs.bgmMuted && !this.backgroundSuspended) {
      if (this.activeBgmTrack) {
        if (this.bgmHowl) {
          if (!this.bgmHowl.playing()) this.bgmHowl.play();
        } else {
          this.startSynthBgm(this.activeBgmTrack);
        }
      }
      if (this.ambienceHowl && !this.ambienceHowl.playing()) {
        this.ambienceHowl.play();
      }
    }
    this.persistPrefs();
    this.emit();
  }

  public toggleMute(): void {
    this.ensurePrefsLoaded();
    this.setMuted(!this.prefs.muted);
  }

  public setBgmMuted(bgmMuted: boolean): void {
    this.ensurePrefsLoaded();
    this.prefs = { ...this.prefs, bgmMuted };
    if (bgmMuted) {
      this.stopSynthBgm();
      this.bgmHowl?.pause();
      this.ambienceHowl?.pause();
    } else if (!this.prefs.muted && !this.backgroundSuspended) {
      if (this.activeBgmTrack) {
        if (this.bgmHowl) {
          if (!this.bgmHowl.playing()) this.bgmHowl.play();
        } else {
          this.startSynthBgm(this.activeBgmTrack);
        }
      }
      if (this.ambienceHowl && !this.ambienceHowl.playing()) {
        this.ambienceHowl.play();
      }
    }
    this.persistPrefs();
    this.emit();
  }

  public toggleBgmMute(): void {
    this.ensurePrefsLoaded();
    this.setBgmMuted(!this.prefs.bgmMuted);
  }

  public setVolume(volume: number): void {
    this.ensurePrefsLoaded();
    const clamped = Math.max(0, Math.min(1, volume));
    this.prefs = {
      ...this.prefs,
      muted: clamped === 0 ? true : this.prefs.muted,
      volume: clamped,
    };
    if (typeof window !== "undefined") {
      Howler.volume(clamped);
      Howler.mute(this.prefs.muted);
    }
    this.syncBackgroundVolumes();
    this.persistPrefs();
    this.emit();
  }

  public setSpeechVoice(speechVoice: JapaneseVoicePack): void {
    this.ensurePrefsLoaded();
    if (!isJapaneseVoicePack(speechVoice)) return;
    if (this.prefs.speechVoice === speechVoice) return;
    this.prefs = { ...this.prefs, speechVoice };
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
      case "cancel":
        this.playTone(420, 0.08, "triangle", 0.12, 0, 280);
        break;
      case "coin":
        this.playTone(987.77, 0.08, "sine", 0.14, 0);
        this.playTone(1318.51, 0.18, "sine", 0.14, 0.07);
        break;
      case "attack":
      case "encounter":
        this.playTone(420, 0.14, "sawtooth", 0.12, 0, 120);
        break;
      case "sheath":
        this.playTone(900, 0.12, "triangle", 0.1, 0, 320);
        break;
      case "crit":
        this.playTone(587.33, 0.18, "sawtooth", 0.16, 0, 220);
        this.playTone(880, 0.22, "triangle", 0.15, 0.04, 1174.66);
        break;
      case "hurt":
      case "monster_atk":
        this.playTone(150, 0.22, "square", 0.15, 0, 58);
        break;
      case "boss_atk":
      case "boss_intro":
        this.playTone(110, 0.36, "sawtooth", 0.18, 0, 48);
        break;
      case "block":
        this.playTone(320, 0.1, "square", 0.12, 0, 180);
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
      case "buff":
        this.playTone(440, 0.15, "sine", 0.14, 0);
        this.playTone(554.37, 0.15, "sine", 0.14, 0.08);
        this.playTone(659.25, 0.22, "sine", 0.15, 0.16);
        break;
      case "warp":
        this.playTone(300, 0.24, "sine", 0.14, 0, 920);
        break;
      case "jump":
        this.playTone(240, 0.1, "triangle", 0.14, 0, 520);
        break;
      case "time_warning":
        this.playTone(880, 0.08, "square", 0.09, 0);
        break;
      case "levelup":
        this.playTone(523.25, 0.14, "triangle", 0.18, 0);
        this.playTone(659.25, 0.14, "triangle", 0.18, 0.1);
        this.playTone(783.99, 0.14, "triangle", 0.18, 0.2);
        this.playTone(1046.5, 0.36, "triangle", 0.2, 0.3);
        break;
      case "victory":
      case "stage_clear":
        this.playTone(392, 0.16, "triangle", 0.16, 0);
        this.playTone(523.25, 0.16, "triangle", 0.16, 0.12);
        this.playTone(659.25, 0.18, "triangle", 0.18, 0.24);
        this.playTone(783.99, 0.42, "triangle", 0.2, 0.36);
        break;
      case "defeat":
        this.playTone(329.63, 0.24, "triangle", 0.16, 0);
        this.playTone(293.66, 0.24, "triangle", 0.15, 0.22);
        this.playTone(261.63, 0.45, "triangle", 0.16, 0.44);
        break;
      case "mission_complete":
        this.playTone(587.33, 0.14, "sine", 0.16, 0);
        this.playTone(783.99, 0.16, "sine", 0.16, 0.09);
        this.playTone(1046.5, 0.34, "triangle", 0.18, 0.18);
        break;
      case "mission_claim":
        this.playTone(659.25, 0.1, "triangle", 0.18, 0);
        this.playTone(783.99, 0.1, "triangle", 0.18, 0.07);
        this.playTone(1046.5, 0.14, "triangle", 0.19, 0.14);
        this.playTone(1318.51, 0.26, "sine", 0.2, 0.22);
        this.playTone(1567.98, 0.36, "sine", 0.18, 0.3);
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
    if (
      this.backgroundSuspended ||
      this.prefs.muted ||
      this.prefs.bgmMuted ||
      this.prefs.volume <= 0
    ) {
      return;
    }

    // Tangga nada pentatonik Jepang (In / Hirajoshi) sebagai fallback bila MP3 belum tersedia
    const sequences: Record<BgmTrack, { notes: number[]; intervalMs: number }> =
      {
        hub: { notes: [293.66, 329.63, 440, 392, 329.63], intervalMs: 920 },
        dojo: { notes: [261.63, 293.66, 392, 329.63], intervalMs: 1100 },
        explore: { notes: [293.66, 392, 440, 523.25, 440], intervalMs: 560 },
        combat: { notes: [220, 261.63, 329.63, 293.66], intervalMs: 420 },
        boss: { notes: [196, 207.65, 293.66, 261.63], intervalMs: 320 },
      };

    const config = sequences[track];
    this.synthStep = 0;

    this.synthBgmTimer = window.setInterval(() => {
      if (this.prefs.muted || this.prefs.bgmMuted || this.prefs.volume <= 0) {
        return;
      }
      if (this.synthCtx?.state !== "running") return;
      const freq = config.notes[this.synthStep % config.notes.length] ?? 293.66;
      this.synthStep += 1;
      const baseGain = track === "hub" || track === "dojo" ? 0.032 : 0.042;
      const effectiveGain = computeEffectiveBackgroundVolume(
        1,
        baseGain,
        this.duckActive,
        BGM_DUCK_FACTOR,
        this.voiceDuckActive,
      );
      this.playTone(
        freq,
        Math.min(0.45, config.intervalMs / 1200),
        track === "boss" ? "triangle" : "sine",
        effectiveGain,
      );
    }, config.intervalMs);
  }

  private pickAvailableVariantUrl(
    key: string,
    candidates: readonly string[],
  ): string | null {
    const validUrls: string[] = [];
    for (const base of candidates) {
      const url = this.availableTracks.get(base);
      if (url && !this.failedUrls.has(url)) {
        validUrls.push(url);
      }
    }
    if (validUrls.length === 0) return null;
    if (validUrls.length === 1) return validUrls[0] ?? null;

    const prevIdx = this.lastPickedIndex.get(key) ?? -1;
    let nextIdx = Math.floor(Math.random() * validUrls.length);
    if (nextIdx === prevIdx) {
      nextIdx = (nextIdx + 1) % validUrls.length;
    }
    this.lastPickedIndex.set(key, nextIdx);
    return validUrls[nextIdx] ?? validUrls[0] ?? null;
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
        html5: true,
        loop: true,
        rate: this.bgmRate,
        volume: this.getBgmTargetVolume(),
        onloaderror: () => {
          this.failedUrls.add(url);
          this.bgmHowl = null;
          this.activeBgmUrl = null;
          if (this.activeBgmTrack === track) {
            this.startSynthBgm(track);
          }
        },
        onplayerror: () => {
          this.bindAutoplayUnlock();
        },
      });
      if (
        !this.backgroundSuspended &&
        !this.prefs.muted &&
        !this.prefs.bgmMuted
      ) {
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

  public setBgmRate(rate: number): void {
    const clamped = Number.isFinite(rate)
      ? Math.max(0.75, Math.min(1.5, rate))
      : 1;
    this.bgmRate = clamped;
    this.bgmHowl?.rate(clamped);
  }

  public stopBgm(): void {
    this.activeBgmTrack = null;
    this.activeBgmUrl = null;
    this.bgmRate = 1;
    this.bgmHowl?.stop();
    this.bgmHowl?.unload();
    this.bgmHowl = null;
    this.stopSynthBgm();
  }

  public playAmbience(zone: string): void {
    this.ensurePrefsLoaded();
    if (typeof window === "undefined") return;
    const normalized = normalizeAmbienceZone(zone);
    if (!normalized) {
      this.stopAmbience();
      return;
    }
    if (this.activeAmbienceZone === normalized) return;
    this.activeAmbienceZone = normalized;

    const url = this.availableTracks.get(`amb-${normalized}`) ?? null;
    if (!url || this.failedUrls.has(url)) {
      this.ambienceHowl?.stop();
      this.ambienceHowl?.unload();
      this.ambienceHowl = null;
      this.activeAmbienceUrl = null;
      return;
    }

    if (this.activeAmbienceUrl === url && this.ambienceHowl) return;
    this.ambienceHowl?.stop();
    this.ambienceHowl?.unload();
    this.activeAmbienceUrl = url;
    this.ambienceHowl = new Howl({
      src: [url],
      html5: true,
      loop: true,
      volume: this.getAmbienceTargetVolume(),
      onloaderror: () => {
        this.failedUrls.add(url);
        this.ambienceHowl = null;
        this.activeAmbienceUrl = null;
      },
      onplayerror: () => {
        this.bindAutoplayUnlock();
      },
    });
    if (
      !this.backgroundSuspended &&
      !this.prefs.muted &&
      !this.prefs.bgmMuted
    ) {
      this.ambienceHowl.play();
    }
  }

  public stopAmbience(): void {
    this.activeAmbienceZone = null;
    this.activeAmbienceUrl = null;
    this.ambienceHowl?.stop();
    this.ambienceHowl?.unload();
    this.ambienceHowl = null;
  }

  public playSfx(name: SfxName): void {
    this.ensurePrefsLoaded();
    if (typeof window === "undefined") return;
    if (this.prefs.muted || this.prefs.volume <= 0) return;

    const candidates = resolveSfxVariantBaseNames(name);
    const url = this.pickAvailableVariantUrl(`sfx:${name}`, candidates);
    if (url) {
      let howl = this.sfxCache.get(url);
      if (!howl) {
        this.evictOldestHowl(this.sfxCache, SFX_CACHE_LIMIT);
        howl = new Howl({
          src: [url],
          volume: this.prefs.volume * 0.78,
          onloaderror: () => {
            this.failedUrls.add(url);
            this.sfxCache.delete(url);
            this.playSynthSfx(name);
          },
        });
        this.sfxCache.set(url, howl);
      } else {
        // Segarkan urutan LRU
        this.sfxCache.delete(url);
        this.sfxCache.set(url, howl);
        howl.volume(this.prefs.volume * 0.78);
      }
      if (name === "attack" || name === "hurt") {
        howl.rate(0.97 + Math.random() * 0.06);
      } else {
        howl.rate(1);
      }
      howl.play();
      return;
    }

    this.playSynthSfx(name);
  }

  public stopSfx(name: SfxName): void {
    const candidates = resolveSfxVariantBaseNames(name);
    for (const base of candidates) {
      const url = this.availableTracks.get(base);
      if (!url) continue;
      const howl = this.sfxCache.get(url);
      if (howl) {
        howl.stop();
      }
    }
  }

  private stopActiveVoice(): void {
    if (this.activeVoiceHowl) {
      this.activeVoiceHowl.stop();
      this.activeVoiceHowl = null;
    }
  }

  private playVoiceUrl(url: string): void {
    this.stopActiveVoice();
    let howl = this.voiceCache.get(url);
    const targetVolume = Math.min(1, this.prefs.volume * 0.9);
    const releaseDuck = () => {
      if (this.activeVoiceHowl === howl) {
        this.activeVoiceHowl = null;
        this.applyDuck(false);
      }
    };

    if (!howl) {
      this.evictOldestHowl(
        this.voiceCache,
        VOICE_CACHE_LIMIT,
        this.activeVoiceHowl,
      );
      howl = new Howl({
        src: [url],
        volume: targetVolume,
        onend: releaseDuck,
        onstop: releaseDuck,
        onloaderror: () => {
          this.failedUrls.add(url);
          this.voiceCache.delete(url);
          releaseDuck();
        },
        onplayerror: () => {
          releaseDuck();
        },
      });
      this.voiceCache.set(url, howl);
    } else {
      this.voiceCache.delete(url);
      this.voiceCache.set(url, howl);
      howl.volume(targetVolume);
    }

    this.activeVoiceHowl = howl;
    this.applyDuck(true, 3200);
    howl.play();
  }

  public playCharacterVoice(actor: VoiceActor, cue: VoiceCue): void {
    this.ensurePrefsLoaded();
    if (typeof window === "undefined") return;
    if (this.prefs.muted || this.prefs.volume <= 0) return;

    const { primary, fallback } = resolveHeroVoiceGroups(actor, cue);
    const url =
      this.pickAvailableVariantUrl(`voice:${actor}:${cue}:primary`, primary) ??
      this.pickAvailableVariantUrl(`voice:${actor}:${cue}:fallback`, fallback);
    if (!url) return;
    this.playVoiceUrl(url);
  }

  public playAnnouncer(cue: AnnouncerCue): void {
    this.ensurePrefsLoaded();
    if (typeof window === "undefined") return;
    if (this.prefs.muted || this.prefs.volume <= 0) return;

    const base = resolveAnnouncerBaseName(cue);
    const url = this.availableTracks.get(base);
    if (!url || this.failedUrls.has(url)) return;
    this.playVoiceUrl(url);
  }

  private stopActiveSpeech(): void {
    this.speechRequestId += 1;
    if (typeof window !== "undefined") {
      if (this.speechCancelTimer !== null) {
        window.clearTimeout(this.speechCancelTimer);
        this.speechCancelTimer = null;
      }
      if (this.speechVoicesTimer !== null) {
        window.clearTimeout(this.speechVoicesTimer);
        this.speechVoicesTimer = null;
      }
    }
    if (this.speechAbortController) {
      this.speechAbortController.abort();
      this.speechAbortController = null;
    }
    if (this.activeSpeechSource) {
      const source = this.activeSpeechSource;
      this.activeSpeechSource = null;
      source.onended = null;
      try {
        source.stop();
        source.disconnect();
      } catch {
        // Abaikan bila source sudah selesai
      }
    }
    if (this.activeSpeechGain) {
      try {
        this.activeSpeechGain.disconnect();
      } catch {
        // Node WebAudio mungkin sudah terputus lebih dulu saat audio selesai
      }
      this.activeSpeechGain = null;
    }
    if (this.activeSpeechLimiter) {
      try {
        this.activeSpeechLimiter.disconnect();
      } catch {
        // Node limiter WebAudio mungkin sudah terputus lebih dulu
      }
      this.activeSpeechLimiter = null;
    }
    if (this.activeSpeechAudio) {
      const audio = this.activeSpeechAudio;
      this.activeSpeechAudio = null;
      audio.onended = null;
      audio.onerror = null;
      audio.onloadedmetadata = null;
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // Abaikan jika elemen audio belum siap
      }
    }
    this.activeSpeechUtterance = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
          this.speechCancelledRecently = true;
        }
      } catch {
        // Abaikan bila TTS browser tidak tersedia saat menghentikan ucapan
      }
    }
  }

  private getSpeechVolume(): number {
    // Sengaja tetap berbunyi walau audio game sedang di-mute karena tombol belajar dipicu eksplisit.
    return Math.max(0.75, this.prefs.volume > 0 ? this.prefs.volume : 0.85);
  }

  private getSpeechAudioContext(autoResume = true): AudioContext | null {
    if (typeof window === "undefined") return null;
    const howlerCtx = Howler.ctx as AudioContext | null | undefined;
    if (howlerCtx && howlerCtx.state !== "closed") {
      if (autoResume && howlerCtx.state === "suspended") {
        void howlerCtx.resume().catch(() => {});
      }
      return howlerCtx;
    }
    if (!this.synthCtx) {
      const Ctx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return null;
      this.synthCtx = new Ctx();
    }
    if (this.synthCtx.state === "closed") return null;
    if (autoResume && this.synthCtx.state === "suspended") {
      void this.synthCtx.resume().catch(() => {});
    }
    return this.synthCtx;
  }

  public async preloadJapaneseAudio(
    audioUrl: string | null | undefined,
    timeoutMs = 2500,
  ): Promise<boolean> {
    this.ensurePrefsLoaded();
    if (typeof window === "undefined" || !audioUrl) return false;
    if (typeof fetch !== "function") return false;

    const candidateUrls = buildSpeechCandidateUrls(
      audioUrl,
      this.prefs.speechVoice,
      this.failedUrls,
    );
    const primaryUrl = candidateUrls[0];
    if (!primaryUrl) return false;
    if (this.speechBufferCache.has(primaryUrl)) return true;

    const inflightKey = `${this.prefs.speechVoice}:${primaryUrl}`;
    const existing = this.speechInflightPrefetch.get(inflightKey);
    if (existing) return existing;

    const ctx = this.getSpeechAudioContext(false);
    if (!ctx) return false;

    const task = (async (): Promise<boolean> => {
      const controller = new AbortController();
      const safeTimeout = Math.max(400, Math.min(10_000, timeoutMs));
      const timer = window.setTimeout(() => controller.abort(), safeTimeout);
      try {
        for (const targetUrl of candidateUrls) {
          if (controller.signal.aborted) return false;
          const result = await this.fetchSpeechBuffer(
            targetUrl,
            ctx,
            controller.signal,
          );
          if ("buffer" in result) {
            return true;
          }
          if (result.permanent) {
            this.failedUrls.add(targetUrl);
          }
        }
        return false;
      } finally {
        window.clearTimeout(timer);
        this.speechInflightPrefetch.delete(inflightKey);
      }
    })();

    this.speechInflightPrefetch.set(inflightKey, task);
    return task;
  }

  public preloadJapaneseAudioBatch(
    audioUrls: readonly string[],
    concurrency = 3,
  ): void {
    this.ensurePrefsLoaded();
    if (typeof window === "undefined" || audioUrls.length === 0) return;

    const unique = [
      ...new Set(audioUrls.map((u) => u.trim()).filter(Boolean)),
    ].slice(0, SPEECH_BUFFER_CACHE_LIMIT - 8);
    if (unique.length === 0) return;

    const workerCount = Math.max(1, Math.min(4, concurrency, unique.length));
    let cursor = 0;

    const runWorker = async () => {
      while (cursor < unique.length) {
        const idx = cursor;
        cursor += 1;
        const url = unique[idx];
        if (!url) break;
        await this.preloadJapaneseAudio(url, 5000);
      }
    };

    for (let i = 0; i < workerCount; i += 1) {
      void runWorker();
    }
  }

  private cacheSpeechBuffer(url: string, buffer: AudioBuffer): void {
    if (this.speechBufferCache.has(url)) {
      this.speechBufferCache.delete(url);
    } else if (this.speechBufferCache.size >= SPEECH_BUFFER_CACHE_LIMIT) {
      const oldestKey = this.speechBufferCache.keys().next().value;
      if (oldestKey !== undefined) {
        this.speechBufferCache.delete(oldestKey);
      }
    }
    this.speechBufferCache.set(url, buffer);
  }

  private async fetchSpeechBuffer(
    url: string,
    ctx: AudioContext,
    signal: AbortSignal,
  ): Promise<{ buffer: AudioBuffer } | { permanent: boolean }> {
    const cached = this.speechBufferCache.get(url);
    if (cached) {
      return { buffer: cached };
    }
    try {
      const res = await fetch(url, { signal });
      if (!res.ok) {
        return { permanent: res.status === 404 || res.status === 410 };
      }
      const raw = await res.arrayBuffer();
      if (signal.aborted) {
        return { permanent: false };
      }
      const decoded = await ctx.decodeAudioData(raw.slice(0));
      this.cacheSpeechBuffer(url, decoded);
      return { buffer: decoded };
    } catch {
      return { permanent: false };
    }
  }

  private playSpeechBuffer(
    buffer: AudioBuffer,
    ctx: AudioContext,
    rate: number,
    requestId: number,
  ): boolean {
    if (requestId !== this.speechRequestId || ctx.state !== "running") {
      return false;
    }
    try {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      const normGain = computeSpeechNormalizationGain(
        buffer,
        this.prefs.speechVoice,
      );
      const useLimiter =
        normGain > 1 && typeof ctx.createDynamicsCompressor === "function";

      let effectiveNormGain = normGain;
      if (
        normGain > 1 &&
        !useLimiter &&
        typeof buffer.getChannelData === "function" &&
        buffer.numberOfChannels > 0
      ) {
        const data = buffer.getChannelData(0);
        let peak = 0;
        for (let i = 0; i < data.length; i += 1) {
          const abs = Math.abs(data[i] ?? 0);
          if (abs > peak) peak = abs;
        }
        if (peak > 0) {
          effectiveNormGain = Math.min(normGain, 0.95 / peak);
        }
      }

      source.buffer = buffer;
      source.playbackRate.value = rate;
      gain.gain.setValueAtTime(
        this.getSpeechVolume() * effectiveNormGain,
        ctx.currentTime,
      );
      source.connect(gain);

      let limiter: DynamicsCompressorNode | null = null;
      if (useLimiter) {
        limiter = ctx.createDynamicsCompressor();
        const now = ctx.currentTime;
        limiter.threshold.setValueAtTime(-6, now);
        limiter.knee.setValueAtTime(6, now);
        limiter.ratio.setValueAtTime(12, now);
        limiter.attack.setValueAtTime(0.002, now);
        limiter.release.setValueAtTime(0.08, now);
        gain.connect(limiter);
        // Hubungkan langsung ke destination (melewati Howler.masterGain) agar tetap berbunyi saat game di-mute.
        limiter.connect(ctx.destination);
      } else {
        // Hubungkan langsung ke destination (melewati Howler.masterGain) agar tetap berbunyi saat game di-mute.
        gain.connect(ctx.destination);
      }

      this.activeSpeechSource = source;
      this.activeSpeechGain = gain;
      this.activeSpeechLimiter = limiter;
      const duckMs = Math.max(
        4500,
        Math.ceil((buffer.duration / Math.max(0.5, rate)) * 1000) + 1200,
      );
      this.applyDuck(true, duckMs);
      this.emitSpeechFeedback({ state: "playing" });

      source.onended = () => {
        if (this.activeSpeechSource === source) {
          this.activeSpeechSource = null;
          this.applyDuck(false);
        }
        if (this.activeSpeechGain === gain) {
          this.activeSpeechGain = null;
        }
        if (limiter && this.activeSpeechLimiter === limiter) {
          this.activeSpeechLimiter = null;
        }
        try {
          source.disconnect();
          gain.disconnect();
          limiter?.disconnect();
        } catch {
          // Node sumber WebAudio sudah terputus otomatis oleh browser saat onended
        }
        if (requestId === this.speechRequestId) {
          this.emitSpeechFeedback({ state: "idle" });
        }
      };

      source.start(0);
      return true;
    } catch {
      return false;
    }
  }

  private speakViaWebSpeech(
    text: string,
    rate = 1,
    requestId = this.speechRequestId,
  ): void {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      this.emitSpeechFeedback({
        state: "no_ja_voice",
        message: NO_JA_VOICE_MESSAGE,
      });
      return;
    }

    const synth = window.speechSynthesis;
    const clampedRate = Math.max(0.5, Math.min(1.5, rate * 0.92));

    const runSpeak = () => {
      if (requestId !== this.speechRequestId) return;
      const voices = synth.getVoices();
      const jaVoice = pickPreferredJapaneseVoice(
        voices,
        this.prefs.speechVoice,
      );
      const hasMissingJaVoice = voices.length > 0 && !jaVoice;

      const dispatchUtterance = () => {
        if (requestId !== this.speechRequestId) return;
        try {
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = "ja-JP";
          utterance.rate = clampedRate;
          utterance.pitch = resolveWebSpeechPitch(
            this.prefs.speechVoice,
            jaVoice,
          );
          utterance.volume = this.getSpeechVolume();
          if (jaVoice) utterance.voice = jaVoice;
          this.activeSpeechUtterance = utterance;
          this.applyDuck(true, 4500);
          if (hasMissingJaVoice) {
            this.emitSpeechFeedback({
              state: "no_ja_voice",
              message: NO_JA_VOICE_MESSAGE,
            });
          } else {
            this.emitSpeechFeedback({ state: "playing" });
          }
          utterance.onend = () => {
            if (this.activeSpeechUtterance === utterance) {
              this.activeSpeechUtterance = null;
            }
            if (requestId !== this.speechRequestId) return;
            this.applyDuck(false);
            if (!hasMissingJaVoice) {
              this.emitSpeechFeedback({ state: "idle" });
            }
          };
          utterance.onerror = () => {
            if (this.activeSpeechUtterance === utterance) {
              this.activeSpeechUtterance = null;
            }
            if (requestId !== this.speechRequestId) return;
            this.applyDuck(false);
            this.emitSpeechFeedback({
              state: hasMissingJaVoice ? "no_ja_voice" : "error",
              message: hasMissingJaVoice
                ? NO_JA_VOICE_MESSAGE
                : PLAY_ERROR_MESSAGE,
            });
          };
          if (synth.paused) {
            try {
              synth.resume();
            } catch {
              // Abaikan bila browser belum mendukung resume pada speechSynthesis
            }
          }
          synth.speak(utterance);
        } catch {
          this.activeSpeechUtterance = null;
          this.applyDuck(false);
          this.emitSpeechFeedback({
            state: "error",
            message: PLAY_ERROR_MESSAGE,
          });
        }
      };

      // Fix bug Chromium: beri jeda singkat setelah synth.cancel() agar speak() tidak tertelan.
      const needsCancelDelay =
        this.speechCancelledRecently || synth.speaking || synth.pending;
      this.speechCancelledRecently = false;
      if (needsCancelDelay) {
        if (synth.speaking || synth.pending) {
          try {
            synth.cancel();
          } catch {
            // Beberapa browser melempar galat saat speechSynthesis belum siap dibatalkan
          }
        }
        this.speechCancelTimer = window.setTimeout(() => {
          this.speechCancelTimer = null;
          dispatchUtterance();
        }, 60);
      } else {
        dispatchUtterance();
      }
    };

    if (synth.getVoices().length > 0) {
      runSpeak();
      return;
    }

    let fired = false;
    const onceRun = () => {
      if (fired) return;
      fired = true;
      synth.removeEventListener("voiceschanged", onceRun);
      if (this.speechVoicesTimer !== null) {
        window.clearTimeout(this.speechVoicesTimer);
        this.speechVoicesTimer = null;
      }
      runSpeak();
    };
    synth.addEventListener("voiceschanged", onceRun);
    this.speechVoicesTimer = window.setTimeout(onceRun, 300);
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

    // Prioritaskan pelafalan belajar bahasa Jepang: hentikan voice/announcer yang sedang aktif
    this.stopActiveVoice();
    this.stopActiveSpeech();
    const requestId = this.speechRequestId;

    const candidateUrls = buildSpeechCandidateUrls(
      audioUrl,
      this.prefs.speechVoice,
      this.failedUrls,
    );

    if (candidateUrls.length > 0) {
      const fallbackToWebSpeechOrError = () => {
        if (requestId !== this.speechRequestId) return;
        if (cleanText) {
          this.speakViaWebSpeech(cleanText, rate, requestId);
          return;
        }
        this.emitSpeechFeedback({
          state: "error",
          message: PLAY_ERROR_MESSAGE,
        });
      };

      const tryHtmlAudioCandidate = (candidateIndex: number) => {
        if (requestId !== this.speechRequestId) return;
        let idx = candidateIndex;
        while (idx < candidateUrls.length) {
          const maybeUrl = candidateUrls[idx];
          if (maybeUrl && !this.failedUrls.has(maybeUrl)) break;
          idx += 1;
        }
        const targetUrl = candidateUrls[idx];
        if (!targetUrl || typeof Audio === "undefined") {
          fallbackToWebSpeechOrError();
          return;
        }

        const audio = new Audio(targetUrl);
        audio.preload = "auto";
        audio.defaultPlaybackRate = rate;
        audio.playbackRate = rate;
        audio.volume = Math.min(
          1,
          this.getSpeechVolume() *
            (this.prefs.speechVoice === "male" ? 1.35 : 1),
        );
        this.activeSpeechAudio = audio;
        this.applyDuck(true, 4500);
        this.emitSpeechFeedback({ state: "playing" });

        const cleanup = () => {
          if (this.activeSpeechAudio === audio) {
            this.activeSpeechAudio = null;
            this.applyDuck(false);
          }
        };

        const handleFailure = (
          isAutoplayBlocked: boolean,
          isPermanentMediaError: boolean,
        ) => {
          if (requestId !== this.speechRequestId) return;
          cleanup();
          if (isAutoplayBlocked) {
            this.emitSpeechFeedback({
              state: "error",
              message: PLAY_ERROR_MESSAGE,
            });
            return;
          }
          if (isPermanentMediaError) {
            this.failedUrls.add(targetUrl);
          }
          tryHtmlAudioCandidate(idx + 1);
        };

        audio.onloadedmetadata = () => {
          if (requestId !== this.speechRequestId) return;
          audio.playbackRate = rate;
        };
        audio.onended = () => {
          if (requestId !== this.speechRequestId) return;
          cleanup();
          this.emitSpeechFeedback({ state: "idle" });
        };
        audio.onerror = () => {
          const mediaErrCode = audio.error?.code ?? 0;
          // Hanya tandai permanen bila sumber tidak didukung/404 (code 4), bukan gangguan jaringan sementara
          handleFailure(false, mediaErrCode === 4);
        };

        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch((err: unknown) => {
            const errName =
              err && typeof err === "object" && "name" in err
                ? String((err as { name?: unknown }).name)
                : "";
            if (errName === "AbortError") {
              handleFailure(false, false);
              return;
            }
            handleFailure(errName === "NotAllowedError", false);
          });
        }
      };

      const ctx = this.getSpeechAudioContext();
      if (ctx && typeof fetch === "function") {
        // Jalur instan sinkron bila AudioBuffer sudah di-cache dan AudioContext aktif
        const firstUrl = candidateUrls[0];
        const cachedFirst = firstUrl
          ? this.speechBufferCache.get(firstUrl)
          : undefined;
        if (cachedFirst && ctx.state === "running") {
          if (this.playSpeechBuffer(cachedFirst, ctx, rate, requestId)) {
            return;
          }
        }

        const controller = new AbortController();
        this.speechAbortController = controller;
        this.emitSpeechFeedback({ state: "loading" });

        void (async () => {
          if (ctx.state === "suspended") {
            try {
              await ctx.resume();
            } catch {
              // Abaikan, lanjutkan pengecekan state di bawah
            }
          }
          if (requestId !== this.speechRequestId || controller.signal.aborted) {
            return;
          }

          if (ctx.state === "running") {
            for (const targetUrl of candidateUrls) {
              if (
                requestId !== this.speechRequestId ||
                controller.signal.aborted
              ) {
                return;
              }
              const result = await this.fetchSpeechBuffer(
                targetUrl,
                ctx,
                controller.signal,
              );
              if (
                requestId !== this.speechRequestId ||
                controller.signal.aborted
              ) {
                return;
              }
              if ("buffer" in result) {
                if (
                  this.playSpeechBuffer(result.buffer, ctx, rate, requestId)
                ) {
                  if (this.speechAbortController === controller) {
                    this.speechAbortController = null;
                  }
                  return;
                }
                break;
              }
              if (result.permanent) {
                this.failedUrls.add(targetUrl);
              }
            }
          }

          if (this.speechAbortController === controller) {
            this.speechAbortController = null;
          }
          tryHtmlAudioCandidate(0);
        })();
        return;
      }

      tryHtmlAudioCandidate(0);
      return;
    }

    if (cleanText) {
      this.speakViaWebSpeech(cleanText, rate, requestId);
    } else {
      this.emitSpeechFeedback({
        state: "error",
        message: PLAY_ERROR_MESSAGE,
      });
    }
  }
}

export const audioEngine = new ArujiAudioEngine();
