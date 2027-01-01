/**
 * Mengoptimasi seluruh sprite PNG di `public/character/` dan `public/monsters/`
 * menjadi WebP transparan (yuva420p) agar tajam di layar Retina 2x namun ringan
 * untuk Git & VRAM GPU PixiJS v8.
 *
 * Pemakaian: `bun run assets:optimize`
 */
import fs from "node:fs";
import path from "node:path";

const ROOT_DIR = process.cwd();
const TARGET_DIRS = [
  path.join(ROOT_DIR, "public", "character"),
  path.join(ROOT_DIR, "public", "monsters"),
];
const PORTRAIT_NAMES = new Set([
  "male.png",
  "female.png",
  "fist.png",
  "onmyouji.png",
]);
const IGNORED_DIRS = new Set(["aekashics", "aekashics-animated", "pipoya"]);
const CONCURRENCY = 4;

function collectPngFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name.toLowerCase())) continue;
      results.push(...collectPngFiles(abs));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".png")) {
      results.push(abs);
    }
  }
  return results;
}

async function convertOne(pngPath: string): Promise<{
  rel: string;
  beforeBytes: number;
  afterBytes: number;
}> {
  const baseName = path.basename(pngPath).toLowerCase();
  const isPortrait = PORTRAIT_NAMES.has(baseName);
  const isZoneMonster = /[\\/]public[\\/]monsters[\\/]n[1-5][\\/]/i.test(
    pngPath,
  );
  const maxHeight = isPortrait ? 768 : 640;
  const quality = isZoneMonster ? "84" : isPortrait ? "92" : "90";
  const webpPath = pngPath.replace(/\.png$/i, ".webp");
  const beforeBytes = fs.statSync(pngPath).size;

  // Untuk monster 9x6 di public/monsters/n5..n1/, crop otomatis 12 frame aktif -> 3x4 (<=768x1024)
  const filterArgs = isZoneMonster
    ? [
        "-filter_complex",
        "[0:v]split=4[s0][s1][s2][s3];[s0]crop=iw/3:ih/6:0:0[r0];[s1]crop=iw/3:ih/6:iw/3:0[r1];[s2]crop=iw/3:ih/6:0:ih*4/6[r2];[s3]crop=iw/3:ih/6:iw*2/3:ih*5/6[r3];[r0][r1][r2][r3]vstack=inputs=4,scale='if(gt(ih,1024),768,iw)':'if(gt(ih,1024),1024,ih)':flags=lanczos[out]",
        "-map",
        "[out]",
      ]
    : ["-vf", `scale=-2:'min(ih,${maxHeight})':flags=lanczos`];

  const proc = Bun.spawn(
    [
      "ffmpeg",
      "-y",
      "-loglevel",
      "error",
      "-i",
      pngPath,
      ...filterArgs,
      "-pix_fmt",
      "yuva420p",
      "-c:v",
      "libwebp",
      "-quality",
      quality,
      "-compression_level",
      "5",
      webpPath,
    ],
    { stdout: "pipe", stderr: "pipe" },
  );

  const exitCode = await proc.exited;
  if (exitCode !== 0) {
    const errText = await new Response(proc.stderr).text();
    throw new Error(`ffmpeg gagal untuk ${pngPath}: ${errText}`);
  }

  const afterStat = fs.statSync(webpPath);
  if (afterStat.size <= 0) {
    throw new Error(`Output WebP kosong untuk ${webpPath}`);
  }

  fs.unlinkSync(pngPath);
  return {
    rel: path.relative(ROOT_DIR, webpPath).replace(/\\/g, "/"),
    beforeBytes,
    afterBytes: afterStat.size,
  };
}

async function main() {
  const files = TARGET_DIRS.flatMap(collectPngFiles).sort();
  if (files.length === 0) {
    console.log("Tidak ada berkas PNG baru untuk dioptimasi.");
    return;
  }

  console.log(`Mengoptimasi ${files.length} sprite PNG -> WebP...\n`);

  let totalBefore = 0;
  let totalAfter = 0;
  let cursor = 0;

  async function worker() {
    while (cursor < files.length) {
      const idx = cursor++;
      const file = files[idx];
      if (!file) continue;
      const res = await convertOne(file);
      totalBefore += res.beforeBytes;
      totalAfter += res.afterBytes;
      const beforeKb = (res.beforeBytes / 1024).toFixed(0);
      const afterKb = (res.afterBytes / 1024).toFixed(1);
      console.log(`  OK  ${res.rel} (${beforeKb} KB -> ${afterKb} KB)`);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, files.length) }, () => worker()),
  );

  const savedPct =
    totalBefore > 0
      ? (((totalBefore - totalAfter) / totalBefore) * 100).toFixed(1)
      : "0.0";
  console.log(
    `\nSelesai: ${(totalBefore / (1024 * 1024)).toFixed(2)} MB -> ${(
      totalAfter / (1024 * 1024)
    ).toFixed(2)} MB (hemat ${savedPct}%).`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
