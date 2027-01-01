import fs from "node:fs";
import path from "node:path";
import { KANJI_READING_GUIDES_BY_ID } from "../src/db/lessons/kanji-readings";
import { SEED_LESSONS } from "../src/db/seed-data";
import {
  buildLessonSpeechText,
  getLessonAudioPath,
  getReadingAudioFilename,
  type JapaneseVoicePack,
} from "../src/lib/dojo-audio";

type TtsProvider = "aivis" | "azure" | "voicevox";
type AudioScope = "lessons" | "readings" | "all";
type AudioJobKind = "lesson" | "word" | "sentence";

const FORCE = process.argv.includes("--force");
const DRY_RUN = process.argv.includes("--dry-run");
const NORMALIZE_MODE = process.argv.includes("--normalize");
const LOCAL_CONCURRENCY = 4;
const DEFAULT_NORMALIZE_CONCURRENCY = 6;
const MIN_VALID_BYTES = 500;
const PUBLIC_ROOT = path.resolve(import.meta.dir, "..", "public");
const JA_AUDIO_ROOT = path.join(PUBLIC_ROOT, "assets", "audio", "ja");
const NULL_DEVICE = process.platform === "win32" ? "NUL" : "/dev/null";

const SILENCE_TRIM_FILTER =
  "silenceremove=start_periods=1:start_duration=0:start_threshold=-45dB:stop_periods=-1:stop_duration=0.05:stop_threshold=-45dB";
const NORMALIZE_LIMITER_FILTER =
  "alimiter=limit=-1.0dB:level=false:attack=2:release=40";
const NORMALIZE_MAX_GAIN_DB = 14;
const NORMALIZE_TARGET_DB: Record<JapaneseVoicePack, number> = {
  male: -14.0,
  female: -15.5,
  chibi: -15.5,
};
const NORMALIZE_SKIP_THRESHOLD_DB: Record<JapaneseVoicePack, number> = {
  male: -15.8,
  female: -16.8,
  chibi: -16.8,
};

const DEFAULT_AZURE_REGION = "eastasia";
const DEFAULT_AZURE_RATE = "-6%";
const DEFAULT_AIVIS_URL = "http://127.0.0.1:10101";
const DEFAULT_AIVIS_SPEAKER = "888753760";
const AIVIS_SPEED_SCALE = 0.94;
const DEFAULT_VOICEVOX_URL = "http://127.0.0.1:50021";
const DEFAULT_VOICEVOX_SPEAKER = "2";
const VOICEVOX_SPEED_SCALE = 0.94;

const PACK_DEFAULTS: Record<
  JapaneseVoicePack,
  { provider: TtsProvider; azureVoice: string; label: string }
> = {
  female: {
    provider: "azure",
    azureVoice: "ja-JP-NanamiNeural",
    label: "Wanita Dewasa (NanamiNeural)",
  },
  male: {
    provider: "azure",
    azureVoice: "ja-JP-DaichiNeural",
    label: "Pria Dewasa (DaichiNeural)",
  },
  chibi: {
    provider: "aivis",
    azureVoice: "ja-JP-AoiNeural",
    label: "Chibi Anime (AivisSpeech まお)",
  },
};

// Azure Speech Free Tier F0: batas resmi 20 request / 60 detik.
// Kita pakai buffer aman 18 request / 62 detik + batching SSML agar cepat dan tidak kena 429.
const AZURE_MAX_REQ_PER_WINDOW = 18;
const AZURE_WINDOW_MS = 62_000;
const AZURE_BATCH_BREAK_MS = 1600;
const PCM_SAMPLE_RATE = 24_000;
const SILENCE_AMPLITUDE_THRESHOLD = 120;
const MIN_SPLIT_SILENCE_MS = 1100;
const SEGMENT_PAD_MS = 60;
const MIN_SEGMENT_MS = 100;
const MAX_SEGMENT_MS = 25_000;
const MIN_SEGMENT_PEAK = 2500;
const DEFAULT_LESSON_BITRATE_KBPS = 48;
const DEFAULT_READING_BITRATE_KBPS = 32;

interface AudioJob {
  kind: AudioJobKind;
  filename: string;
  audioPath: string;
  outFile: string;
  speechText: string;
  label: string;
  bitrateKbps: number;
}

function getArgValue(prefix: string): string | undefined {
  const arg = process.argv.find((item) => item.startsWith(prefix));
  return arg ? arg.slice(prefix.length).trim() : undefined;
}

function parseVoicePack(): JapaneseVoicePack {
  const raw = (getArgValue("--pack=") ?? "female").toLowerCase();
  if (raw === "female" || raw === "male" || raw === "chibi") {
    return raw;
  }
  throw new Error(
    `Paket suara tidak dikenal: "${raw}". Gunakan --pack=female, --pack=male, atau --pack=chibi.`,
  );
}

function parseProvider(pack: JapaneseVoicePack): TtsProvider {
  const raw = (
    getArgValue("--provider=") ?? PACK_DEFAULTS[pack].provider
  ).toLowerCase();
  if (raw === "aivis" || raw === "azure" || raw === "voicevox") {
    return raw;
  }
  throw new Error(
    `Provider TTS tidak dikenal: "${raw}". Gunakan --provider=aivis, --provider=azure, atau --provider=voicevox.`,
  );
}

function parseScope(): AudioScope {
  const raw = (getArgValue("--scope=") ?? "lessons").toLowerCase();
  if (raw === "lessons" || raw === "readings" || raw === "all") {
    return raw;
  }
  throw new Error(
    `Scope tidak dikenal: "${raw}". Gunakan --scope=lessons, --scope=readings, atau --scope=all.`,
  );
}

function parsePositiveInt(flag: string, fallback: number): number {
  const raw = getArgValue(flag);
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Nilai ${flag} harus bilangan bulat positif.`);
  }
  return parsed;
}

function escapeXml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function buildJobs(pack: JapaneseVoicePack): AudioJob[] {
  const seen = new Map<string, AudioJob>();
  const packDir = path.join(JA_AUDIO_ROOT, pack);

  for (const lesson of SEED_LESSONS) {
    const logicalPath = getLessonAudioPath(lesson.id);
    const filename = path.basename(logicalPath);
    if (seen.has(filename)) continue;

    const outFile = path.join(packDir, filename);
    const speechText = buildLessonSpeechText(lesson);
    if (!speechText) {
      throw new Error(
        `speechText kosong untuk ${lesson.id} (${lesson.symbol})`,
      );
    }

    seen.set(filename, {
      kind: "lesson",
      filename,
      audioPath: `/assets/audio/ja/${pack}/${filename}`,
      outFile,
      speechText,
      label: `${lesson.symbol} (${lesson.reading})`,
      bitrateKbps: DEFAULT_LESSON_BITRATE_KBPS,
    });
  }

  return [...seen.values()];
}

function buildReadingJobs(pack: JapaneseVoicePack): AudioJob[] {
  const seen = new Map<string, AudioJob>();
  const rgDir = path.join(JA_AUDIO_ROOT, pack, "rg");

  // Kumpulkan semua contoh kata terlebih dulu agar batch Azure homogen per kind.
  for (const guide of Object.values(KANJI_READING_GUIDES_BY_ID)) {
    for (const item of [...guide.kunyomi, ...guide.onyomi]) {
      for (const ex of item.examples) {
        const speechText = ex.reading.trim();
        const filename = getReadingAudioFilename(speechText);
        if (!filename || seen.has(filename)) continue;
        seen.set(filename, {
          kind: "word",
          filename,
          audioPath: `/assets/audio/ja/${pack}/rg/${filename}`,
          outFile: path.join(rgDir, filename),
          speechText,
          label: `${ex.word} (${speechText})`,
          bitrateKbps: DEFAULT_READING_BITRATE_KBPS,
        });
      }
    }
  }

  for (const guide of Object.values(KANJI_READING_GUIDES_BY_ID)) {
    for (const item of [...guide.kunyomi, ...guide.onyomi]) {
      const speechText = item.sentence.jp.trim();
      const filename = getReadingAudioFilename(speechText);
      if (!filename || seen.has(filename)) continue;
      seen.set(filename, {
        kind: "sentence",
        filename,
        audioPath: `/assets/audio/ja/${pack}/rg/${filename}`,
        outFile: path.join(rgDir, filename),
        speechText,
        label: speechText.slice(0, 24),
        bitrateKbps: DEFAULT_READING_BITRATE_KBPS,
      });
    }
  }

  return [...seen.values()];
}

function groupAzureBatches(
  jobs: AudioJob[],
  explicitBatchSize?: number,
): AudioJob[][] {
  const byKind: Record<AudioJobKind, AudioJob[]> = {
    lesson: [],
    word: [],
    sentence: [],
  };
  for (const job of jobs) {
    byKind[job.kind].push(job);
  }

  const batches: AudioJob[][] = [];
  const defaultSize: Record<AudioJobKind, number> = {
    lesson: 20,
    word: 40,
    sentence: 20,
  };

  for (const kind of ["lesson", "word", "sentence"] as const) {
    const group = byKind[kind];
    if (group.length === 0) continue;
    const size = explicitBatchSize ?? defaultSize[kind];
    for (let i = 0; i < group.length; i += size) {
      batches.push(group.slice(i, i + size));
    }
  }
  return batches;
}

async function runProcess(
  cmd: string[],
  stdinBytes?: Uint8Array,
): Promise<{
  exitCode: number;
  stderr: string;
}> {
  const proc = Bun.spawn(cmd, {
    stdin: stdinBytes ? new Blob([stdinBytes]) : undefined,
    stdout: "ignore",
    stderr: "pipe",
  });
  const stderr = await new Response(proc.stderr).text();
  const exitCode = await proc.exited;
  return { exitCode, stderr };
}

function buildNormalizePreFilter(pack: JapaneseVoicePack): string {
  const parts = ["highpass=f=85"];
  if (pack === "male") {
    parts.push("equalizer=f=2400:width_type=o:width=1.4:g=2.5");
  }
  parts.push(
    "acompressor=threshold=-20dB:ratio=3:attack=5:release=60:makeup=1dB",
  );
  return parts.join(",");
}

async function measureActiveMeanDb(
  filePath: string,
  preFilter?: string,
): Promise<number> {
  const af = preFilter
    ? `${preFilter},${SILENCE_TRIM_FILTER},volumedetect`
    : `${SILENCE_TRIM_FILTER},volumedetect`;
  const res = await runProcess([
    "ffmpeg",
    "-i",
    filePath,
    "-af",
    af,
    "-f",
    "null",
    NULL_DEVICE,
  ]);
  if (res.exitCode !== 0) {
    throw new Error(
      `ffmpeg gagal mengukur volume ${path.basename(filePath)}: ${res.stderr.trim()}`,
    );
  }
  const match = res.stderr.match(/mean_volume:\s*([-\d.]+)\s*dB/);
  const parsed = match?.[1] ? Number.parseFloat(match[1]) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

async function normalizeAudioFileInPlace(
  outFile: string,
  pack: JapaneseVoicePack,
  bitrateKbps: number,
  force: boolean,
): Promise<"normalized" | "skipped"> {
  if (!force) {
    const rawActiveMean = await measureActiveMeanDb(outFile);
    if (
      Number.isFinite(rawActiveMean) &&
      rawActiveMean >= NORMALIZE_SKIP_THRESHOLD_DB[pack]
    ) {
      return "skipped";
    }
  }

  const preFilter = buildNormalizePreFilter(pack);
  const preActiveMean = await measureActiveMeanDb(outFile, preFilter);
  const targetDb = NORMALIZE_TARGET_DB[pack];
  const gainDb = Number.isFinite(preActiveMean)
    ? Math.max(0, Math.min(NORMALIZE_MAX_GAIN_DB, targetDb - preActiveMean))
    : 0;

  const tmpFile = `${outFile}.norm.mp3`;
  const fullFilter = `${preFilter},volume=${gainDb.toFixed(2)}dB,${NORMALIZE_LIMITER_FILTER}`;

  try {
    const ffRes = await runProcess([
      "ffmpeg",
      "-y",
      "-loglevel",
      "error",
      "-i",
      outFile,
      "-af",
      fullFilter,
      "-ac",
      "1",
      "-ar",
      String(PCM_SAMPLE_RATE),
      "-b:a",
      `${bitrateKbps}k`,
      tmpFile,
    ]);
    if (ffRes.exitCode !== 0) {
      throw new Error(
        `ffmpeg gagal menormalisasi ${path.basename(outFile)}: ${ffRes.stderr.trim()}`,
      );
    }

    const stat = fs.statSync(tmpFile);
    if (stat.size <= MIN_VALID_BYTES) {
      throw new Error(
        `File hasil normalisasi terlalu kecil (${stat.size}B): ${path.basename(outFile)}`,
      );
    }

    fs.renameSync(tmpFile, outFile);
    return "normalized";
  } finally {
    if (fs.existsSync(tmpFile)) {
      fs.unlinkSync(tmpFile);
    }
  }
}

function shouldSkip(outFile: string): boolean {
  if (FORCE || !fs.existsSync(outFile)) return false;
  return fs.statSync(outFile).size > MIN_VALID_BYTES;
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

class SlidingWindowLimiter {
  private timestamps: number[] = [];

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number,
  ) {}

  async acquire(): Promise<void> {
    while (true) {
      const now = Date.now();
      this.timestamps = this.timestamps.filter((t) => now - t < this.windowMs);
      if (this.timestamps.length < this.maxRequests) {
        this.timestamps.push(now);
        return;
      }
      const oldest = this.timestamps[0] ?? now;
      const waitMs = Math.max(250, oldest + this.windowMs - now + 150);
      await sleep(waitMs);
    }
  }
}

function extractWavPcmData(wavBytes: Uint8Array): Int16Array {
  const view = new DataView(
    wavBytes.buffer,
    wavBytes.byteOffset,
    wavBytes.byteLength,
  );
  if (
    wavBytes.byteLength < 44 ||
    String.fromCharCode(wavBytes[0], wavBytes[1], wavBytes[2], wavBytes[3]) !==
      "RIFF"
  ) {
    throw new Error("Header WAV RIFF dari Azure tidak valid.");
  }

  let offset = 12;
  while (offset + 8 <= wavBytes.byteLength) {
    const chunkId = String.fromCharCode(
      wavBytes[offset],
      wavBytes[offset + 1],
      wavBytes[offset + 2],
      wavBytes[offset + 3],
    );
    const chunkSize = view.getUint32(offset + 4, true);
    const dataStart = offset + 8;
    if (chunkId === "data") {
      const byteLen = Math.min(chunkSize, wavBytes.byteLength - dataStart);
      const sampleCount = Math.floor(byteLen / 2);
      const samples = new Int16Array(sampleCount);
      for (let i = 0; i < sampleCount; i += 1) {
        samples[i] = view.getInt16(dataStart + i * 2, true);
      }
      return samples;
    }
    offset = dataStart + chunkSize + (chunkSize % 2);
  }

  throw new Error("Chunk 'data' PCM tidak ditemukan dalam respons WAV Azure.");
}

function splitPcmByLongSilence(
  samples: Int16Array,
): Array<{ start: number; end: number }> {
  const minSilenceSamples = Math.floor(
    (MIN_SPLIT_SILENCE_MS / 1000) * PCM_SAMPLE_RATE,
  );
  const padSamples = Math.floor((SEGMENT_PAD_MS / 1000) * PCM_SAMPLE_RATE);

  const silenceRuns: Array<{ start: number; end: number }> = [];
  let runStart = -1;

  for (let i = 0; i < samples.length; i += 1) {
    const amp = Math.abs(samples[i] ?? 0);
    if (amp <= SILENCE_AMPLITUDE_THRESHOLD) {
      if (runStart === -1) runStart = i;
    } else if (runStart !== -1) {
      if (i - runStart >= minSilenceSamples) {
        silenceRuns.push({ start: runStart, end: i });
      }
      runStart = -1;
    }
  }
  if (runStart !== -1 && samples.length - runStart >= minSilenceSamples) {
    silenceRuns.push({ start: runStart, end: samples.length });
  }

  const rawRanges: Array<{ start: number; end: number }> = [];
  let cursor = 0;
  for (const run of silenceRuns) {
    if (run.start > cursor) {
      rawRanges.push({ start: cursor, end: run.start });
    }
    cursor = run.end;
  }
  if (cursor < samples.length) {
    rawRanges.push({ start: cursor, end: samples.length });
  }

  const trimmed: Array<{ start: number; end: number }> = [];
  for (const range of rawRanges) {
    let s = range.start;
    let e = range.end;
    while (s < e && Math.abs(samples[s] ?? 0) <= SILENCE_AMPLITUDE_THRESHOLD) {
      s += 1;
    }
    while (
      e > s &&
      Math.abs(samples[e - 1] ?? 0) <= SILENCE_AMPLITUDE_THRESHOLD
    ) {
      e -= 1;
    }
    if (e - s <= 0) continue;
    trimmed.push({
      start: Math.max(0, s - padSamples),
      end: Math.min(samples.length, e + padSamples),
    });
  }

  return trimmed;
}

async function encodePcmToMp3(
  samples: Int16Array,
  startSample: number,
  endSample: number,
  outFile: string,
  pack: JapaneseVoicePack,
  bitrateKbps = DEFAULT_LESSON_BITRATE_KBPS,
): Promise<void> {
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  const slice = samples.subarray(startSample, endSample);
  const pcmBytes = new Uint8Array(
    slice.buffer,
    slice.byteOffset,
    slice.byteLength,
  );
  const ffRes = await runProcess(
    [
      "ffmpeg",
      "-y",
      "-loglevel",
      "error",
      "-f",
      "s16le",
      "-ar",
      String(PCM_SAMPLE_RATE),
      "-ac",
      "1",
      "-i",
      "pipe:0",
      "-ac",
      "1",
      "-ar",
      String(PCM_SAMPLE_RATE),
      "-b:a",
      `${bitrateKbps}k`,
      outFile,
    ],
    pcmBytes,
  );
  if (ffRes.exitCode !== 0) {
    throw new Error(
      `ffmpeg gagal mengonversi PCM ke ${path.basename(outFile)}: ${ffRes.stderr.trim()}`,
    );
  }
  await normalizeAudioFileInPlace(outFile, pack, bitrateKbps, true);
}

async function fetchAzureTts(
  ssml: string,
  outputFormat: string,
  limiter: SlidingWindowLimiter,
  label: string,
): Promise<Uint8Array> {
  const key = process.env.AZURE_SPEECH_KEY?.trim();
  const region =
    process.env.AZURE_SPEECH_REGION?.trim() || DEFAULT_AZURE_REGION;

  if (!key) {
    throw new Error(
      "AZURE_SPEECH_KEY belum diatur di .env.local. Isi AZURE_SPEECH_KEY & AZURE_SPEECH_REGION.",
    );
  }

  const endpoint = `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`;

  for (let attempt = 1; attempt <= 6; attempt += 1) {
    await limiter.acquire();
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": outputFormat,
        "User-Agent": "aruji-quest-audio-builder",
      },
      body: ssml,
    });

    if (res.ok) {
      return new Uint8Array(await res.arrayBuffer());
    }

    if ((res.status === 429 || res.status === 503) && attempt < 6) {
      const retryAfterSec = Number.parseInt(
        res.headers.get("retry-after") ?? "",
        10,
      );
      const waitMs =
        Number.isFinite(retryAfterSec) && retryAfterSec > 0
          ? retryAfterSec * 1000 + 500
          : attempt * 5000;
      console.log(
        `[audio:azure] HTTP ${res.status} pada ${label}, menunggu ${(waitMs / 1000).toFixed(1)}s sebelum ulang (${attempt}/5)...`,
      );
      await sleep(waitMs);
      continue;
    }

    const detail = await res.text().catch(() => "");
    throw new Error(
      `Azure Speech gagal (HTTP ${res.status}) untuk ${label}: ${detail.slice(0, 220)}`,
    );
  }

  throw new Error(`Azure Speech gagal setelah 6 percobaan untuk ${label}.`);
}

async function synthesizeSingleWithAzure(
  job: AudioJob,
  voice: string,
  pack: JapaneseVoicePack,
  limiter: SlidingWindowLimiter,
): Promise<void> {
  fs.mkdirSync(path.dirname(job.outFile), { recursive: true });
  const ssml = `<speak version="1.0" xml:lang="ja-JP"><voice name="${escapeXml(voice)}"><prosody rate="${DEFAULT_AZURE_RATE}">${escapeXml(job.speechText)}</prosody></voice></speak>`;
  const audioBytes = await fetchAzureTts(
    ssml,
    "audio-24khz-48kbitrate-mono-mp3",
    limiter,
    job.audioPath,
  );
  if (audioBytes.byteLength <= MIN_VALID_BYTES) {
    throw new Error(
      `Audio Azure terlalu kecil (${audioBytes.byteLength}B): ${job.audioPath}`,
    );
  }
  fs.writeFileSync(job.outFile, audioBytes);
  await normalizeAudioFileInPlace(job.outFile, pack, job.bitrateKbps, true);
}

async function synthesizeBatchWithAzure(
  batch: AudioJob[],
  voice: string,
  pack: JapaneseVoicePack,
  limiter: SlidingWindowLimiter,
): Promise<number> {
  if (batch.length === 1) {
    const single = batch[0];
    if (single) await synthesizeSingleWithAzure(single, voice, pack, limiter);
    return batch.length;
  }

  const body = batch
    .map(
      (job) =>
        `<p><s><prosody rate="${DEFAULT_AZURE_RATE}">${escapeXml(job.speechText)}</prosody></s></p>`,
    )
    .join(`<break time="${AZURE_BATCH_BREAK_MS}ms"/>`);

  const ssml = `<speak version="1.0" xml:lang="ja-JP"><voice name="${escapeXml(voice)}">${body}</voice></speak>`;
  const wavBytes = await fetchAzureTts(
    ssml,
    "riff-24khz-16bit-mono-pcm",
    limiter,
    `batch(${batch[0]?.filename}..${batch[batch.length - 1]?.filename})`,
  );

  const samples = extractWavPcmData(wavBytes);
  const segments = splitPcmByLongSilence(samples);

  const durationsValid =
    segments.length === batch.length &&
    segments.every((seg) => {
      const ms = ((seg.end - seg.start) / PCM_SAMPLE_RATE) * 1000;
      if (ms < MIN_SEGMENT_MS || ms > MAX_SEGMENT_MS) return false;
      let peak = 0;
      for (let i = seg.start; i < seg.end; i += 1) {
        const amp = Math.abs(samples[i] ?? 0);
        if (amp > peak) peak = amp;
      }
      return peak >= MIN_SEGMENT_PEAK;
    });

  if (!durationsValid) {
    console.warn(
      `[audio:azure] Split batch tidak tepat (${segments.length} segmen untuk ${batch.length} materi), fallback ke mode satuan untuk batch ini...`,
    );
    for (const job of batch) {
      await synthesizeSingleWithAzure(job, voice, pack, limiter);
    }
    return batch.length;
  }

  for (let i = 0; i < batch.length; i += 1) {
    const job = batch[i];
    const seg = segments[i];
    if (!job || !seg) continue;
    await encodePcmToMp3(
      samples,
      seg.start,
      seg.end,
      job.outFile,
      pack,
      job.bitrateKbps,
    );
    const stat = fs.statSync(job.outFile);
    if (stat.size <= MIN_VALID_BYTES) {
      throw new Error(
        `File audio hasil split terlalu kecil (${stat.size}B): ${job.audioPath}`,
      );
    }
  }

  return batch.length;
}

async function synthesizeWithVoicevoxCompatible(
  job: AudioJob,
  pack: JapaneseVoicePack,
  config: {
    engineLabel: string;
    baseUrl: string;
    speaker: string;
    speedScale: number;
  },
): Promise<void> {
  const baseUrl = config.baseUrl.replace(/\/+$/, "");
  const tmpWav = `${job.outFile}.raw.wav`;

  try {
    const queryRes = await fetch(
      `${baseUrl}/audio_query?text=${encodeURIComponent(job.speechText)}&speaker=${encodeURIComponent(config.speaker)}`,
      { method: "POST" },
    );
    if (!queryRes.ok) {
      throw new Error(
        `${config.engineLabel} audio_query gagal (${queryRes.status}) untuk ${job.audioPath}. Pastikan ${config.engineLabel} Engine aktif di ${baseUrl}.`,
      );
    }

    const queryJson = (await queryRes.json()) as Record<string, unknown>;
    queryJson.speedScale = config.speedScale;

    const synthRes = await fetch(
      `${baseUrl}/synthesis?speaker=${encodeURIComponent(config.speaker)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(queryJson),
      },
    );
    if (!synthRes.ok) {
      throw new Error(
        `${config.engineLabel} synthesis gagal (${synthRes.status}) untuk ${job.audioPath}.`,
      );
    }

    const wavBytes = new Uint8Array(await synthRes.arrayBuffer());
    fs.mkdirSync(path.dirname(job.outFile), { recursive: true });
    fs.writeFileSync(tmpWav, wavBytes);

    const ffRes = await runProcess([
      "ffmpeg",
      "-y",
      "-loglevel",
      "error",
      "-i",
      tmpWav,
      "-ac",
      "1",
      "-ar",
      String(PCM_SAMPLE_RATE),
      "-b:a",
      `${job.bitrateKbps}k`,
      job.outFile,
    ]);
    if (ffRes.exitCode !== 0) {
      throw new Error(
        `ffmpeg gagal untuk ${job.audioPath}: ${ffRes.stderr.trim()}`,
      );
    }
    await normalizeAudioFileInPlace(job.outFile, pack, job.bitrateKbps, true);
  } finally {
    if (fs.existsSync(tmpWav)) {
      fs.unlinkSync(tmpWav);
    }
  }
}

async function generateOneLocal(
  job: AudioJob,
  pack: JapaneseVoicePack,
  provider: Exclude<TtsProvider, "azure">,
): Promise<void> {
  if (provider === "aivis") {
    await synthesizeWithVoicevoxCompatible(job, pack, {
      engineLabel: "AivisSpeech",
      baseUrl: process.env.AIVIS_URL?.trim() || DEFAULT_AIVIS_URL,
      speaker: process.env.AIVIS_SPEAKER?.trim() || DEFAULT_AIVIS_SPEAKER,
      speedScale: AIVIS_SPEED_SCALE,
    });
  } else {
    await synthesizeWithVoicevoxCompatible(job, pack, {
      engineLabel: "VOICEVOX",
      baseUrl: process.env.VOICEVOX_URL?.trim() || DEFAULT_VOICEVOX_URL,
      speaker: process.env.VOICEVOX_SPEAKER?.trim() || DEFAULT_VOICEVOX_SPEAKER,
      speedScale: VOICEVOX_SPEED_SCALE,
    });
  }

  const stat = fs.statSync(job.outFile);
  if (stat.size <= MIN_VALID_BYTES) {
    throw new Error(
      `File audio terlalu kecil (${stat.size}B): ${job.audioPath}`,
    );
  }
}

async function main() {
  const pack = parseVoicePack();
  const provider = parseProvider(pack);
  const scope = parseScope();
  const limit = getArgValue("--limit=")
    ? parsePositiveInt("--limit=", 1)
    : undefined;
  const explicitBatchSize = getArgValue("--batch-size=")
    ? parsePositiveInt("--batch-size=", 20)
    : undefined;
  const concurrency = parsePositiveInt("--concurrency=", LOCAL_CONCURRENCY);
  const azureVoice =
    getArgValue("--voice=") ||
    process.env.AZURE_SPEECH_VOICE?.trim() ||
    PACK_DEFAULTS[pack].azureVoice;

  const jobs = [
    ...(scope === "lessons" || scope === "all" ? buildJobs(pack) : []),
    ...(scope === "readings" || scope === "all" ? buildReadingJobs(pack) : []),
  ];

  if (NORMALIZE_MODE) {
    const normConcurrency = parsePositiveInt(
      "--concurrency=",
      DEFAULT_NORMALIZE_CONCURRENCY,
    );
    const existingJobs = jobs.filter((job) => fs.existsSync(job.outFile));
    const targetNormJobs =
      limit !== undefined ? existingJobs.slice(0, limit) : existingJobs;

    if (DRY_RUN) {
      console.log(
        [
          `[dry-run] Mode              : --normalize`,
          `[dry-run] Paket suara       : ${pack} — ${PACK_DEFAULTS[pack].label}`,
          `[dry-run] Scope             : ${scope}`,
          `[dry-run] Target active dB  : ${NORMALIZE_TARGET_DB[pack]} dB (skip >= ${NORMALIZE_SKIP_THRESHOLD_DB[pack]} dB)`,
          `[dry-run] File tersedia     : ${existingJobs.length}/${jobs.length} file`,
          `[dry-run] Akan diproses     : ${targetNormJobs.length} file (concurrency=${normConcurrency}, force=${FORCE})`,
        ].join("\n"),
      );
      return;
    }

    let nextIdx = 0;
    let processed = 0;
    let normalizedCount = 0;
    let skippedNormCount = 0;

    async function normalizeWorker() {
      while (true) {
        const idx = nextIdx;
        nextIdx += 1;
        const job = targetNormJobs[idx];
        if (!job) break;
        const status = await normalizeAudioFileInPlace(
          job.outFile,
          pack,
          job.bitrateKbps,
          FORCE,
        );
        if (status === "normalized") normalizedCount += 1;
        else skippedNormCount += 1;
        processed += 1;
        if (
          processed === 1 ||
          processed % 200 === 0 ||
          processed === targetNormJobs.length
        ) {
          console.log(
            `[audio:normalize:${pack}:${scope}] ${processed}/${targetNormJobs.length} (dinormalisasi: ${normalizedCount}, dilewati: ${skippedNormCount})`,
          );
        }
      }
    }

    await Promise.all(
      Array.from({ length: normConcurrency }, () => normalizeWorker()),
    );
    console.log(
      `Selesai normalisasi (${pack}/${scope}): ${normalizedCount} dinormalisasi, ${skippedNormCount} dilewati dari ${targetNormJobs.length} file.`,
    );
    return;
  }

  const pendingAll = jobs.filter((job) => !shouldSkip(job.outFile));
  const targetJobs =
    limit !== undefined ? pendingAll.slice(0, limit) : pendingAll;

  const totalChars = targetJobs.reduce(
    (sum, job) => sum + job.speechText.length,
    0,
  );
  const allChars = jobs.reduce((sum, job) => sum + job.speechText.length, 0);
  const wordCount = targetJobs.filter((j) => j.kind === "word").length;
  const sentenceCount = targetJobs.filter((j) => j.kind === "sentence").length;
  const lessonCount = targetJobs.filter((j) => j.kind === "lesson").length;
  const azureBatches = groupAzureBatches(targetJobs, explicitBatchSize);

  if (DRY_RUN) {
    const estRequests =
      provider === "azure" ? azureBatches.length : targetJobs.length;
    console.log(
      [
        `[dry-run] Paket suara       : ${pack} — ${PACK_DEFAULTS[pack].label}`,
        `[dry-run] Scope             : ${scope} (lesson:${lessonCount}, word:${wordCount}, sentence:${sentenceCount})`,
        `[dry-run] Provider / Voice  : ${provider} (${provider === "azure" ? azureVoice : provider})`,
        `[dry-run] Folder tujuan     : public/assets/audio/ja/${pack}/${scope === "readings" ? "rg/" : ""}`,
        `[dry-run] Total materi unik : ${jobs.length} file (${allChars} karakter)`,
        `[dry-run] Akan dibuat       : ${targetJobs.length} file (${totalChars} karakter, ~${estRequests} request)`,
        `[dry-run] Dilewati (ada)    : ${jobs.length - pendingAll.length} file`,
      ].join("\n"),
    );
    return;
  }

  if (provider === "azure" && !process.env.AZURE_SPEECH_KEY?.trim()) {
    throw new Error(
      "AZURE_SPEECH_KEY belum diatur di .env.local. Isi AZURE_SPEECH_KEY & AZURE_SPEECH_REGION (Azure AI Speech Free Tier F0).",
    );
  }

  const packDir = path.join(JA_AUDIO_ROOT, pack);
  fs.mkdirSync(packDir, { recursive: true });
  if (scope === "readings" || scope === "all") {
    fs.mkdirSync(path.join(packDir, "rg"), { recursive: true });
  }

  let generated = 0;
  const skipped = jobs.length - pendingAll.length;

  if (provider === "azure") {
    const limiter = new SlidingWindowLimiter(
      AZURE_MAX_REQ_PER_WINDOW,
      AZURE_WINDOW_MS,
    );
    const totalBatches = azureBatches.length;
    for (let batchIdx = 0; batchIdx < azureBatches.length; batchIdx += 1) {
      const batch = azureBatches[batchIdx] ?? [];
      const batchNo = batchIdx + 1;
      const doneCount = await synthesizeBatchWithAzure(
        batch,
        azureVoice,
        pack,
        limiter,
      );
      generated += doneCount;
      const last = batch[batch.length - 1];
      if (batchNo === 1 || batchNo % 5 === 0 || batchNo === totalBatches) {
        console.log(
          `[audio:azure:${pack}] Batch ${batchNo}/${totalBatches} (${generated}/${targetJobs.length}): terakhir [${last?.kind ?? ""}] ${last?.label ?? ""} -> ${last?.filename ?? ""}`,
        );
      }
    }
  } else {
    let nextIdx = 0;
    async function worker() {
      while (true) {
        const idx = nextIdx;
        nextIdx += 1;
        const job = targetJobs[idx];
        if (!job) break;
        await generateOneLocal(job, pack, provider);
        generated += 1;
        if (
          generated % 50 === 0 ||
          generated === 1 ||
          generated === targetJobs.length
        ) {
          console.log(
            `[audio:${provider}:${pack}] Generated ${generated}/${targetJobs.length}: ${job.label} -> ${job.filename}`,
          );
        }
      }
    }
    await Promise.all(Array.from({ length: concurrency }, () => worker()));
  }

  const checkJobs = limit !== undefined ? targetJobs : jobs;
  let totalBytes = 0;
  let missing = 0;
  for (const job of checkJobs) {
    if (!fs.existsSync(job.outFile)) {
      missing += 1;
      continue;
    }
    const stat = fs.statSync(job.outFile);
    if (stat.size <= MIN_VALID_BYTES) {
      missing += 1;
    }
    totalBytes += stat.size;
  }

  if (missing > 0) {
    throw new Error(`${missing} file audio hilang atau tidak valid.`);
  }

  const totalMb = (totalBytes / (1024 * 1024)).toFixed(2);
  console.log(
    `Selesai (${provider}/${pack}): ${generated} baru, ${skipped} dilewati (${checkJobs.length} diverifikasi, ${totalMb} MB) di public/assets/audio/ja/${pack}/.`,
  );
}

main().catch((err: unknown) => {
  console.error("Gagal generate audio Dojo:", err);
  process.exit(1);
});
