import fs from "node:fs";
import path from "node:path";
import { SEED_LESSONS } from "../src/db/seed-data";
import {
  buildLessonSpeechText,
  getLessonAudioPath,
} from "../src/lib/dojo-audio";

const VOICE = "ja-JP-NanamiNeural";
const RATE = "-6%";
const CONCURRENCY = 4;
const MIN_VALID_BYTES = 500;
const FORCE = process.argv.includes("--force");
const PUBLIC_ROOT = path.resolve(import.meta.dir, "..", "public");
const OUTPUT_DIR = path.join(PUBLIC_ROOT, "assets", "audio", "ja");

interface AudioJob {
  audioPath: string;
  outFile: string;
  speechText: string;
  label: string;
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

async function generateOne(job: AudioJob): Promise<"generated" | "skipped"> {
  if (!FORCE && fs.existsSync(job.outFile)) {
    const stat = fs.statSync(job.outFile);
    if (stat.size > MIN_VALID_BYTES) {
      return "skipped";
    }
  }

  const tmpFile = `${job.outFile}.raw.mp3`;
  try {
    const ttsRes = await runProcess([
      "python",
      "-m",
      "edge_tts",
      "--voice",
      VOICE,
      `--rate=${RATE}`,
      "--text",
      job.speechText,
      "--write-media",
      tmpFile,
    ]);
    if (ttsRes.exitCode !== 0) {
      throw new Error(
        `edge_tts gagal untuk ${job.audioPath} (${job.speechText}): ${ttsRes.stderr.trim()}`,
      );
    }

    const ffRes = await runProcess([
      "ffmpeg",
      "-y",
      "-loglevel",
      "error",
      "-i",
      tmpFile,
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

    const stat = fs.statSync(job.outFile);
    if (stat.size <= MIN_VALID_BYTES) {
      throw new Error(
        `File audio terlalu kecil (${stat.size}B): ${job.audioPath}`,
      );
    }

    return "generated";
  } finally {
    if (fs.existsSync(tmpFile)) {
      fs.unlinkSync(tmpFile);
    }
  }
}

async function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const jobs = buildJobs();

  let generated = 0;
  let skipped = 0;
  let nextIdx = 0;

  async function worker() {
    while (true) {
      const idx = nextIdx;
      nextIdx += 1;
      const job = jobs[idx];
      if (!job) break;

      const status = await generateOne(job);
      if (status === "generated") {
        generated += 1;
        if (generated % 20 === 0 || generated === 1) {
          console.log(
            `[audio] Generated ${generated}/${jobs.length}: ${job.label} -> ${path.basename(job.outFile)}`,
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
    `Selesai: ${jobs.length} file audio lokal (${generated} baru, ${skipped} dilewati), total ${totalMb} MB di public/assets/audio/ja/.`,
  );
}

main().catch((err: unknown) => {
  console.error("Gagal generate audio Dojo:", err);
  process.exit(1);
});
