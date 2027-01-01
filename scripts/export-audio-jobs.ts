/**
 * bun run colab:export-audio -- --wave=1
 * bun run colab:export-audio -- --wave=2 --scope=all
 * bun run colab:export-audio -- --wave=3 --jlpt=N5,N4 --pack=female,male,chibi --only-missing
 *
 * Mengekspor daftar pekerjaan sintetis TTS deterministik ke `colab/jobs/audio-jobs-wave<N>.json`
 * untuk diproses di Google Colab Pro GPU (`colab/01-audio-tts-batch.ipynb`).
 */

import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { KANJI_READING_GUIDES_BY_ID } from "../src/db/lessons/kanji-readings";
import { HERO_IDS, type HeroId, type LessonJlptLevel } from "../src/db/schema";
import { SEED_LESSONS } from "../src/db/seed-data";
import {
  buildLessonSpeechText,
  getLessonAudioPath,
  getReadingAudioFilename,
  JAPANESE_VOICE_PACK_IDS,
  type JapaneseVoicePack,
} from "../src/lib/dojo-audio";
import { MIN_VALID_AUDIO_BYTES } from "./lib/colab-bundle";

const ROOT_DIR = path.resolve(import.meta.dir, "..");
const DEFAULT_PUBLIC_DIR = path.join(ROOT_DIR, "public");

export type AudioJobPreset = "voice" | "dojo";

export interface ExportedAudioJob {
  id: string;
  wave: 1 | 2 | 3;
  targetRel: string;
  speakerKey: string;
  text: string;
  preset: AudioJobPreset;
  sampleRate: number;
  bitrateKbps: number;
  loudnessTargetDb: number;
  channels: 1;
  heroId?: HeroId;
  cue?: string;
  voicePack?: JapaneseVoicePack;
  jlptLevel?: LessonJlptLevel;
  label: string;
}

export interface ExportedAudioJobsFile {
  schemaVersion: 1;
  wave: 1 | 2 | 3;
  kind: "audio-voice" | "audio-dojo";
  generatedAt: string;
  totalJobs: number;
  jobs: ExportedAudioJob[];
}

interface HeroVoiceScriptEntry {
  heroId: HeroId;
  speakerKey: string;
  event: string;
  cue: string;
  text: string;
  label: string;
}

/**
 * 37 baris dialog suara tempur Hero Fase 8 (Gelombang 1):
 * - Ryuji (`fist`): 16 baris
 * - Hana (`onmyouji`): 17 baris (+ danger)
 * - Kenji (`kenji`): 2 baris skill
 * - Yuki (`yuki`): 2 baris skill
 */
export const WAVE1_HERO_VOICE_SCRIPTS: readonly HeroVoiceScriptEntry[] = [
  // Ryuji (fist) — 16 baris
  {
    heroId: "fist",
    speakerKey: "voice-fist",
    event: "greeting",
    cue: "greeting",
    text: "よろしくな！この拳で道を開く！",
    label: "Ryuji · sapaan",
  },
  {
    heroId: "fist",
    speakerKey: "voice-fist",
    event: "start",
    cue: "start",
    text: "よし、行くぞ！全力で勝負だ！",
    label: "Ryuji · mulai petualangan",
  },
  {
    heroId: "fist",
    speakerKey: "voice-fist",
    event: "attack1",
    cue: "attack",
    text: "はっ！",
    label: "Ryuji · serang 1",
  },
  {
    heroId: "fist",
    speakerKey: "voice-fist",
    event: "attack2",
    cue: "attack",
    text: "おりゃあ！",
    label: "Ryuji · serang 2",
  },
  {
    heroId: "fist",
    speakerKey: "voice-fist",
    event: "attack3",
    cue: "attack",
    text: "そこだ！",
    label: "Ryuji · serang 3",
  },
  {
    heroId: "fist",
    speakerKey: "voice-fist",
    event: "crit1",
    cue: "crit",
    text: "燃えろ！渾身の一撃だ！",
    label: "Ryuji · kritikal 1",
  },
  {
    heroId: "fist",
    speakerKey: "voice-fist",
    event: "crit2",
    cue: "crit",
    text: "受け止められるか！",
    label: "Ryuji · kritikal 2",
  },
  {
    heroId: "fist",
    speakerKey: "voice-fist",
    event: "skill1",
    cue: "skill",
    text: "金剛掌拳！",
    label: "Ryuji · skill 1 (Kongo Shoken)",
  },
  {
    heroId: "fist",
    speakerKey: "voice-fist",
    event: "skill2",
    cue: "skill",
    text: "秘技、金剛掌拳！ぶち抜くぞ！",
    label: "Ryuji · skill 2 (Kongo Shoken)",
  },
  {
    heroId: "fist",
    speakerKey: "voice-fist",
    event: "hurt1",
    cue: "hurt",
    text: "ぐっ…！",
    label: "Ryuji · terkena 1",
  },
  {
    heroId: "fist",
    speakerKey: "voice-fist",
    event: "hurt2",
    cue: "hurt",
    text: "くそっ、まだまだ！",
    label: "Ryuji · terkena 2",
  },
  {
    heroId: "fist",
    speakerKey: "voice-fist",
    event: "block",
    cue: "block",
    text: "甘いな！その程度か！",
    label: "Ryuji · tahan serangan",
  },
  {
    heroId: "fist",
    speakerKey: "voice-fist",
    event: "boss",
    cue: "boss",
    text: "いい相手だ！俺の拳が疼くぜ！",
    label: "Ryuji · hadapi boss",
  },
  {
    heroId: "fist",
    speakerKey: "voice-fist",
    event: "victory1",
    cue: "victory",
    text: "やったな！俺たちの勝ちだ！",
    label: "Ryuji · menang 1",
  },
  {
    heroId: "fist",
    speakerKey: "voice-fist",
    event: "victory2",
    cue: "victory",
    text: "ふう、いい汗かいたぜ！",
    label: "Ryuji · menang 2",
  },
  {
    heroId: "fist",
    speakerKey: "voice-fist",
    event: "defeat",
    cue: "defeat",
    text: "ぐっ…次は絶対に負けねぇ…！",
    label: "Ryuji · kalah",
  },

  // Hana (onmyouji) — 17 baris
  {
    heroId: "onmyouji",
    speakerKey: "voice-onmyouji",
    event: "greeting",
    cue: "greeting",
    text: "はじめまして。陰陽の力で、お守りしますね。",
    label: "Hana · sapaan",
  },
  {
    heroId: "onmyouji",
    speakerKey: "voice-onmyouji",
    event: "start",
    cue: "start",
    text: "準備は整いました。参りましょう。",
    label: "Hana · mulai petualangan",
  },
  {
    heroId: "onmyouji",
    speakerKey: "voice-onmyouji",
    event: "attack1",
    cue: "attack",
    text: "ていっ！",
    label: "Hana · serang 1",
  },
  {
    heroId: "onmyouji",
    speakerKey: "voice-onmyouji",
    event: "attack2",
    cue: "attack",
    text: "封じます！",
    label: "Hana · serang 2",
  },
  {
    heroId: "onmyouji",
    speakerKey: "voice-onmyouji",
    event: "attack3",
    cue: "attack",
    text: "お札よ、飛べ！",
    label: "Hana · serang 3",
  },
  {
    heroId: "onmyouji",
    speakerKey: "voice-onmyouji",
    event: "crit1",
    cue: "crit",
    text: "光よ、悪しきを祓え！",
    label: "Hana · kritikal 1",
  },
  {
    heroId: "onmyouji",
    speakerKey: "voice-onmyouji",
    event: "crit2",
    cue: "crit",
    text: "急々如律令！",
    label: "Hana · kritikal 2",
  },
  {
    heroId: "onmyouji",
    speakerKey: "voice-onmyouji",
    event: "skill1",
    cue: "skill",
    text: "式神の舞！",
    label: "Hana · skill 1 (Shikigami no Mai)",
  },
  {
    heroId: "onmyouji",
    speakerKey: "voice-onmyouji",
    event: "skill2",
    cue: "skill",
    text: "お札よ舞え、式神の舞！浄化します！",
    label: "Hana · skill 2 (Shikigami no Mai)",
  },
  {
    heroId: "onmyouji",
    speakerKey: "voice-onmyouji",
    event: "hurt1",
    cue: "hurt",
    text: "きゃっ…！",
    label: "Hana · terkena 1",
  },
  {
    heroId: "onmyouji",
    speakerKey: "voice-onmyouji",
    event: "hurt2",
    cue: "hurt",
    text: "くっ、結界が…！",
    label: "Hana · terkena 2",
  },
  {
    heroId: "onmyouji",
    speakerKey: "voice-onmyouji",
    event: "block",
    cue: "block",
    text: "護符で受け止めました！",
    label: "Hana · tahan serangan",
  },
  {
    heroId: "onmyouji",
    speakerKey: "voice-onmyouji",
    event: "boss",
    cue: "boss",
    text: "強い妖気…気を引き締めて参ります。",
    label: "Hana · hadapi boss",
  },
  {
    heroId: "onmyouji",
    speakerKey: "voice-onmyouji",
    event: "danger",
    cue: "danger",
    text: "危ないです！体勢を立て直しましょう！",
    label: "Hana · bahaya",
  },
  {
    heroId: "onmyouji",
    speakerKey: "voice-onmyouji",
    event: "victory1",
    cue: "victory",
    text: "お見事でした。清らかな空気が戻りましたね。",
    label: "Hana · menang 1",
  },
  {
    heroId: "onmyouji",
    speakerKey: "voice-onmyouji",
    event: "victory2",
    cue: "victory",
    text: "無事に祓えました。お疲れさまです。",
    label: "Hana · menang 2",
  },
  {
    heroId: "onmyouji",
    speakerKey: "voice-onmyouji",
    event: "defeat",
    cue: "defeat",
    text: "申し訳ありません…もう一度、修行を…",
    label: "Hana · kalah",
  },

  // Kenji (kenji) — 2 baris skill
  {
    heroId: "kenji",
    speakerKey: "voice-kenji",
    event: "skill1",
    cue: "skill",
    text: "居合斬り！",
    label: "Kenji · skill 1 (Iaijutsu)",
  },
  {
    heroId: "kenji",
    speakerKey: "voice-kenji",
    event: "skill2",
    cue: "skill",
    text: "一閃、居合斬り！受けよ！",
    label: "Kenji · skill 2 (Iaijutsu)",
  },

  // Yuki (yuki) — 2 baris skill
  {
    heroId: "yuki",
    speakerKey: "voice-yuki",
    event: "skill1",
    cue: "skill",
    text: "瞬歩・影嵐！",
    label: "Yuki · skill 1 (Shunpo Kagearashi)",
  },
  {
    heroId: "yuki",
    speakerKey: "voice-yuki",
    event: "skill2",
    cue: "skill",
    text: "逃さないよ！瞬歩・影嵐！",
    label: "Yuki · skill 2 (Shunpo Kagearashi)",
  },
];

function isValidExistingFile(publicDir: string, targetRel: string): boolean {
  const abs = path.join(publicDir, targetRel);
  if (!fs.existsSync(abs)) return false;
  try {
    return fs.statSync(abs).size >= MIN_VALID_AUDIO_BYTES;
  } catch {
    return false;
  }
}

export function buildWave1VoiceJobs(options?: {
  heroes?: readonly HeroId[];
  publicDir?: string;
  onlyMissing?: boolean;
}): ExportedAudioJob[] {
  const heroSet = options?.heroes ? new Set(options.heroes) : null;
  const publicDir = options?.publicDir ?? DEFAULT_PUBLIC_DIR;
  const onlyMissing = options?.onlyMissing ?? false;

  const jobs: ExportedAudioJob[] = [];
  for (const script of WAVE1_HERO_VOICE_SCRIPTS) {
    if (heroSet && !heroSet.has(script.heroId)) continue;
    const targetRel = `assets/audio/voice-${script.heroId}-${script.event}.mp3`;
    if (onlyMissing && isValidExistingFile(publicDir, targetRel)) continue;

    jobs.push({
      id: `voice-${script.heroId}-${script.event}`,
      wave: 1,
      targetRel,
      speakerKey: script.speakerKey,
      text: script.text,
      preset: "voice",
      sampleRate: 44100,
      bitrateKbps: 64,
      loudnessTargetDb: -14.0,
      channels: 1,
      heroId: script.heroId,
      cue: script.cue,
      label: script.label,
    });
  }

  return jobs;
}

function extractPureFilename(assetPathOrUrl: string): string {
  const parsed = new URL(assetPathOrUrl, "https://local.test");
  return path.posix.basename(parsed.pathname);
}

export function buildDojoWaveJobs(options: {
  wave: 2 | 3;
  jlptLevels: readonly LessonJlptLevel[];
  packs: readonly JapaneseVoicePack[];
  scope: "lessons" | "readings" | "all";
  publicDir?: string;
  onlyMissing?: boolean;
}): ExportedAudioJob[] {
  const levelSet = new Set<LessonJlptLevel>(options.jlptLevels);
  const publicDir = options.publicDir ?? DEFAULT_PUBLIC_DIR;
  const onlyMissing = options.onlyMissing ?? false;
  const filteredLessons = SEED_LESSONS.filter((lesson) =>
    levelSet.has(lesson.jlptLevel),
  );

  const jobs: ExportedAudioJob[] = [];
  const seenTargets = new Set<string>();

  const pushJob = (job: ExportedAudioJob) => {
    if (seenTargets.has(job.targetRel)) return;
    seenTargets.add(job.targetRel);
    if (onlyMissing && isValidExistingFile(publicDir, job.targetRel)) return;
    jobs.push(job);
  };

  for (const pack of options.packs) {
    const loudnessTargetDb = pack === "male" ? -14.0 : -15.5;

    if (options.scope === "lessons" || options.scope === "all") {
      for (const lesson of filteredLessons) {
        const logicalPath = getLessonAudioPath(lesson.id);
        const filename = extractPureFilename(logicalPath);
        const text = buildLessonSpeechText(lesson);
        if (!text) continue;
        pushJob({
          id: `dojo-${pack}-${lesson.id}`,
          wave: options.wave,
          targetRel: `assets/audio/ja/${pack}/${filename}`,
          speakerKey: pack,
          text,
          preset: "dojo",
          sampleRate: 24000,
          bitrateKbps: 48,
          loudnessTargetDb,
          channels: 1,
          voicePack: pack,
          jlptLevel: lesson.jlptLevel,
          label: `${lesson.jlptLevel} · ${lesson.symbol} (${lesson.reading})`,
        });
      }
    }

    if (options.scope === "readings" || options.scope === "all") {
      for (const lesson of filteredLessons) {
        const guide = KANJI_READING_GUIDES_BY_ID[lesson.id];
        if (!guide) continue;

        for (const item of [...guide.kunyomi, ...guide.onyomi]) {
          for (const ex of item.examples) {
            const text = ex.reading.trim();
            const filename = getReadingAudioFilename(text);
            if (!text || !filename) continue;
            pushJob({
              id: `dojo-rg-${pack}-${filename.replace(/\.mp3$/, "")}`,
              wave: options.wave,
              targetRel: `assets/audio/ja/${pack}/rg/${filename}`,
              speakerKey: pack,
              text,
              preset: "dojo",
              sampleRate: 24000,
              bitrateKbps: 32,
              loudnessTargetDb,
              channels: 1,
              voicePack: pack,
              jlptLevel: lesson.jlptLevel,
              label: `${lesson.jlptLevel} · kata ${ex.word} (${text})`,
            });
          }

          const sentenceText = item.sentence.jp.trim();
          const sentenceFilename = getReadingAudioFilename(sentenceText);
          if (sentenceText && sentenceFilename) {
            pushJob({
              id: `dojo-rg-${pack}-${sentenceFilename.replace(/\.mp3$/, "")}`,
              wave: options.wave,
              targetRel: `assets/audio/ja/${pack}/rg/${sentenceFilename}`,
              speakerKey: pack,
              text: sentenceText,
              preset: "dojo",
              sampleRate: 24000,
              bitrateKbps: 32,
              loudnessTargetDb,
              channels: 1,
              voicePack: pack,
              jlptLevel: lesson.jlptLevel,
              label: `${lesson.jlptLevel} · kalimat ${sentenceText.slice(0, 24)}`,
            });
          }
        }
      }
    }
  }

  return jobs;
}

const VALID_JLPT_LEVELS = new Set<LessonJlptLevel>([
  "BASIC",
  "N5",
  "N4",
  "N3",
  "N2",
  "N1",
]);

function parseCsvList(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function main(): void {
  const { values } = parseArgs({
    options: {
      wave: { type: "string", default: "1" },
      heroes: { type: "string" },
      jlpt: { type: "string" },
      pack: { type: "string", default: JAPANESE_VOICE_PACK_IDS.join(",") },
      scope: { type: "string", default: "all" },
      "only-missing": { type: "boolean", default: false },
      force: { type: "boolean", default: false },
      out: { type: "string" },
    },
    strict: true,
  });

  const waveNum = Number.parseInt(values.wave ?? "1", 10);
  if (waveNum !== 1 && waveNum !== 2 && waveNum !== 3) {
    throw new Error(
      `Nilai --wave harus 1, 2, atau 3 (diterima: "${values.wave}").`,
    );
  }
  const wave = waveNum as 1 | 2 | 3;
  const onlyMissing = values.force ? false : Boolean(values["only-missing"]);

  let jobs: ExportedAudioJob[];
  let kind: "audio-voice" | "audio-dojo";

  if (wave === 1) {
    kind = "audio-voice";
    const heroRaw = parseCsvList(values.heroes);
    const heroes =
      heroRaw.length > 0
        ? heroRaw.map((h) => {
            if (!HERO_IDS.includes(h as HeroId)) {
              throw new Error(
                `HeroId tidak dikenal: "${h}". Pilihan: ${HERO_IDS.join(", ")}.`,
              );
            }
            return h as HeroId;
          })
        : undefined;
    jobs = buildWave1VoiceJobs({
      heroes,
      publicDir: DEFAULT_PUBLIC_DIR,
      onlyMissing,
    });
  } else {
    kind = "audio-dojo";
    const scope = values.scope ?? "all";
    if (scope !== "lessons" && scope !== "readings" && scope !== "all") {
      throw new Error(
        `Nilai --scope harus lessons, readings, atau all (diterima: "${scope}").`,
      );
    }

    const packRaw = parseCsvList(values.pack);
    const packs = packRaw.map((p) => {
      if (!JAPANESE_VOICE_PACK_IDS.includes(p as JapaneseVoicePack)) {
        throw new Error(
          `Pack tidak dikenal: "${p}". Pilihan: ${JAPANESE_VOICE_PACK_IDS.join(", ")}.`,
        );
      }
      return p as JapaneseVoicePack;
    });

    const jlptRaw = parseCsvList(values.jlpt);
    const defaultLevels: LessonJlptLevel[] =
      wave === 2 ? ["N1"] : ["BASIC", "N5", "N4", "N3", "N2"];
    const jlptLevels =
      jlptRaw.length > 0
        ? jlptRaw.map((lvl) => {
            const upper = lvl.toUpperCase() as LessonJlptLevel;
            if (!VALID_JLPT_LEVELS.has(upper)) {
              throw new Error(
                `Level JLPT tidak dikenal: "${lvl}". Pilihan: BASIC, N5, N4, N3, N2, N1.`,
              );
            }
            return upper;
          })
        : defaultLevels;

    jobs = buildDojoWaveJobs({
      wave,
      jlptLevels,
      packs,
      scope,
      publicDir: DEFAULT_PUBLIC_DIR,
      onlyMissing,
    });
  }

  const defaultOut = path.join(
    ROOT_DIR,
    "colab",
    "jobs",
    `audio-jobs-wave${wave}.json`,
  );
  const outPath = values.out ? path.resolve(ROOT_DIR, values.out) : defaultOut;
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const payload: ExportedAudioJobsFile = {
    schemaVersion: 1,
    wave,
    kind,
    generatedAt: new Date().toISOString(),
    totalJobs: jobs.length,
    jobs,
  };

  fs.writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  const relOut = path.relative(ROOT_DIR, outPath).replaceAll("\\", "/");
  console.log(
    `[colab:export-audio] Berhasil menulis ${jobs.length} job (wave=${wave}, kind=${kind}, onlyMissing=${onlyMissing}) ke ${relOut}.`,
  );
}

if (import.meta.main) {
  main();
}
