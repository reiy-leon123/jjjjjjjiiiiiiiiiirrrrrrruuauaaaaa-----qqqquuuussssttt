import fs from "node:fs";
import path from "node:path";
import { SEED_LESSONS } from "../src/db/seed-data";
import {
  buildLessonSpeechText,
  getLessonAudioPath,
} from "../src/lib/dojo-audio";

type TtsProvider = "aivis" | "azure" | "voicevox";

const FORCE = process.argv.includes("--force");
const DRY_RUN = process.argv.includes("--dry-run");
const CONCURRENCY = 4;
const MIN_VALID_BYTES = 500;
const PUBLIC_ROOT = path.resolve(import.meta.dir, "..", "public");
const OUTPUT_DIR = path.join(PUBLIC_ROOT, "assets", "audio", "ja");

const DEFAULT_AZURE_VOICE = "ja-JP-NanamiNeural";
const DEFAULT_AZURE_REGION = "japaneast";
const DEFAULT_AZURE_RATE = "-6%";
const DEFAULT_AIVIS_URL = "http://127.0.0.1:10101";
const DEFAULT_AIVIS_SPEAKER = "888753760";
const AIVIS_SPEED_SCALE = 0.94;
const DEFAULT_VOICEVOX_URL = "http://127.0.0.1:50021";
const DEFAULT_VOICEVOX_SPEAKER = "2";
const VOICEVOX_SPEED_SCALE = 0.94;

interface AudioJob {
  audioPath: string;
  outFile: string;
  speechText: string;
  label: string;
}

function parseProvider(): TtsProvider {
  const arg = process.argv.find((item) => item.startsWith("--provider="));
  const raw = (arg?.split("=")[1] ?? "azure").trim().toLowerCase();
  if (raw === "aivis" || raw === "azure" || raw === "voicevox") {
    return raw;
  }
  throw new Error(
    `Provider TTS tidak dikenal: "${raw}". Gunakan --provider=aivis, --provider=azure, atau --provider=voicevox.`,
  );
}

function escapeXml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function buildJobs(): AudioJob[] {
  const seen = new Map<string, AudioJob>();

  for (const lesson of SEED_LESSONS) {
    const audioPath = getLessonAudioPath(lesson.id);
    if (seen.has(audioPath)) continue;

    const rel = audioPath.replace(/^\/+/, "");
    const outFile = path.join(PUBLIC_ROOT, rel);
    const speechText = buildLessonSpeechText(lesson);
    if (!speechText) {
      throw new Error(
        `speechText kosong untuk ${lesson.id} (${lesson.symbol})`,
      );
    }

    seen.set(audioPath, {
      audioPath,
      outFile,
      speechText,
      label: `${lesson.symbol} (${lesson.reading})`,
    });
  }

  return [...seen.values()];
}

async function runProcess(cmd: string[]): Promise<{
  exitCode: number;
  stderr: string;
}> {
  const proc = Bun.spawn(cmd, {
    stdout: "ignore",
    stderr: "pipe",
  });
  const stderr = await new Response(proc.stderr).text();
  const exitCode = await proc.exited;
  return { exitCode, stderr };
}

function shouldSkip(outFile: string): boolean {
  if (FORCE || !fs.existsSync(outFile)) return false;
  return fs.statSync(outFile).size > MIN_VALID_BYTES;
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function synthesizeWithAzure(job: AudioJob): Promise<void> {
  const key = process.env.AZURE_SPEECH_KEY?.trim();
  const region =
    process.env.AZURE_SPEECH_REGION?.trim() || DEFAULT_AZURE_REGION;
  const voice = process.env.AZURE_SPEECH_VOICE?.trim() || DEFAULT_AZURE_VOICE;

  if (!key) {
    throw new Error(
      "AZURE_SPEECH_KEY belum diatur. Isi AZURE_SPEECH_KEY & AZURE_SPEECH_REGION (Azure AI Speech Free Tier F0) atau jalankan dengan --provider=voicevox.",
    );
  }

  const endpoint = `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`;
  const ssml = `<speak version="1.0" xml:lang="ja-JP"><voice name="${escapeXml(voice)}"><prosody rate="${DEFAULT_AZURE_RATE}">${escapeXml(job.speechText)}</prosody></voice></speak>`;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
        "User-Agent": "aruji-quest-audio-builder",
      },
      body: ssml,
    });

    if (res.ok) {
      const audioBytes = new Uint8Array(await res.arrayBuffer());
      if (audioBytes.byteLength <= MIN_VALID_BYTES) {
        throw new Error(
          `Audio Azure terlalu kecil (${audioBytes.byteLength}B): ${job.audioPath}`,
        );
      }
      fs.writeFileSync(job.outFile, audioBytes);
      return;
    }

    if ((res.status === 429 || res.status === 503) && attempt < 3) {
      await sleep(attempt * 1500);
      continue;
    }

    const detail = await res.text().catch(() => "");
    throw new Error(
      `Azure Speech gagal (${res.status}) untuk ${job.audioPath}: ${detail.slice(0, 200)}`,
    );
  }
}

async function synthesizeWithVoicevoxCompatible(
  job: AudioJob,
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
      "24000",
      "-b:a",
      "48k",
      job.outFile,
    ]);
    if (ffRes.exitCode !== 0) {
      throw new Error(
        `ffmpeg gagal untuk ${job.audioPath}: ${ffRes.stderr.trim()}`,
      );
    }
  } finally {
    if (fs.existsSync(tmpWav)) {
      fs.unlinkSync(tmpWav);
    }
  }
}

async function generateOne(
  job: AudioJob,
  provider: TtsProvider,
): Promise<"generated" | "skipped"> {
  if (shouldSkip(job.outFile)) {
    return "skipped";
  }

  if (provider === "azure") {
    await synthesizeWithAzure(job);
  } else if (provider === "aivis") {
    await synthesizeWithVoicevoxCompatible(job, {
      engineLabel: "AivisSpeech",
      baseUrl: process.env.AIVIS_URL?.trim() || DEFAULT_AIVIS_URL,
      speaker: process.env.AIVIS_SPEAKER?.trim() || DEFAULT_AIVIS_SPEAKER,
      speedScale: AIVIS_SPEED_SCALE,
    });
  } else {
    await synthesizeWithVoicevoxCompatible(job, {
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

  return "generated";
}

async function main() {
  const provider = parseProvider();
  const jobs = buildJobs();
  const pendingJobs = jobs.filter((job) => !shouldSkip(job.outFile));
  const totalChars = pendingJobs.reduce(
    (sum, job) => sum + job.speechText.length,
    0,
  );
  const allChars = jobs.reduce((sum, job) => sum + job.speechText.length, 0);

  if (DRY_RUN) {
    console.log(
      [
        `[dry-run] Provider: ${provider}`,
        `[dry-run] Total materi unik : ${jobs.length} file (${allChars} karakter)`,
        `[dry-run] Akan dibuat       : ${pendingJobs.length} file (${totalChars} karakter)`,
        `[dry-run] Dilewati (ada)    : ${jobs.length - pendingJobs.length} file`,
        `[dry-run] Untuk ganti semua : bun run assets:audio -- --provider=${provider} --force`,
      ].join("\n"),
    );
    return;
  }

  if (provider === "azure" && !process.env.AZURE_SPEECH_KEY?.trim()) {
    throw new Error(
      "AZURE_SPEECH_KEY belum diatur. Isi AZURE_SPEECH_KEY & AZURE_SPEECH_REGION di environment (Azure AI Speech Free Tier F0) atau gunakan --provider=voicevox.",
    );
  }

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  let generated = 0;
  let skipped = 0;
  let nextIdx = 0;

  async function worker() {
    while (true) {
      const idx = nextIdx;
      nextIdx += 1;
      const job = jobs[idx];
      if (!job) break;

      const status = await generateOne(job, provider);
      if (status === "generated") {
        generated += 1;
        if (generated % 20 === 0 || generated === 1) {
          console.log(
            `[audio:${provider}] Generated ${generated}/${pendingJobs.length}: ${job.label} -> ${path.basename(job.outFile)}`,
          );
        }
      } else {
        skipped += 1;
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  let totalBytes = 0;
  let missing = 0;
  for (const job of jobs) {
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
    `Selesai (${provider}): ${jobs.length} file audio lokal (${generated} baru, ${skipped} dilewati), total ${totalMb} MB di public/assets/audio/ja/.`,
  );
  if (provider === "voicevox") {
    console.log(
      "Catatan lisensi VOICEVOX: wajib cantumkan kredit 'VOICEVOX:<Nama Karakter>' pada halaman kredit aplikasi.",
    );
  } else if (provider === "aivis") {
    console.log(
      "Catatan lisensi AivisSpeech (ACML 1.0): pastikan model suara berlisensi ACML 1.0 / CC0 (bukan ACML-NC) dan perbarui halaman /credits.",
    );
  }
}

main().catch((err: unknown) => {
  console.error("Gagal generate audio Dojo:", err);
  process.exit(1);
});
