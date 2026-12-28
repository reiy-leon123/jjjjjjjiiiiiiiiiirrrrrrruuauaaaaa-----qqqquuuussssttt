import fs from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { parseQuestionsPayload } from "@/lib/question-importer";
import { db, lessons, questions } from "./index";

function getArgValue(args: string[], flag: string): string | null {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] ?? "";
    if (arg.startsWith(`${flag}=`)) {
      return arg.slice(flag.length + 1);
    }
    if (arg === flag && args[i + 1]) {
      return args[i + 1] ?? null;
    }
  }
  return null;
}

async function runImport() {
  const args = process.argv.slice(2);
  const fileArg = getArgValue(args, "--file");
  const dryRun = args.includes("--dry-run");
  const strict = args.includes("--strict");
  const formatArg = getArgValue(args, "--format");
  const batchArg = getArgValue(args, "--batch-size");
  const batchSize = Math.max(
    1,
    Math.min(500, Number.parseInt(batchArg ?? "200", 10) || 200),
  );

  if (!fileArg) {
    console.error(
      "Penggunaan: bun src/db/import-questions.ts --file=./data/sample-questions.json [--format=json|csv] [--dry-run] [--batch-size=200]",
    );
    process.exit(1);
  }

  const resolvedPath = path.resolve(process.cwd(), fileArg);
  if (!fs.existsSync(resolvedPath)) {
    console.error(`File tidak ditemukan: ${resolvedPath}`);
    process.exit(1);
  }

  const ext = path.extname(resolvedPath).toLowerCase();
  const format: "json" | "csv" | null =
    formatArg === "json" || formatArg === "csv"
      ? formatArg
      : ext === ".json"
        ? "json"
        : ext === ".csv"
          ? "csv"
          : null;

  if (!format) {
    console.error(
      "Format file tidak dikenali. Gunakan .json, .csv, atau flag --format=json|csv.",
    );
    process.exit(1);
  }

  const rawContent = fs.readFileSync(resolvedPath, "utf8");
  const { valid, errors } = parseQuestionsPayload(rawContent, format);

  console.log(
    `Hasil validasi (${format.toUpperCase()}): ${valid.length} valid, ${errors.length} tidak valid.`,
  );

  if (errors.length > 0) {
    for (const err of errors.slice(0, 20)) {
      console.warn(`  [Baris ${err.row}] ${err.message}`);
    }
    if (errors.length > 20) {
      console.warn(`  ... dan ${errors.length - 20} error lainnya.`);
    }
  }

  if (valid.length === 0 || (strict && errors.length > 0)) {
    console.error(
      "Impor dibatalkan karena tidak ada data valid / mode strict.",
    );
    process.exit(1);
  }

  if (dryRun) {
    console.log(
      `Dry-run selesai: ${valid.length} soal siap di-upsert ke database (tidak ada perubahan ditulis).`,
    );
    return;
  }

  const existingLessons = await db
    .select({ id: lessons.id })
    .from(lessons)
    .limit(5000);
  const validLessonIds = new Set(existingLessons.map((l) => l.id));

  let detachedLessons = 0;
  let importedCount = 0;

  for (let start = 0; start < valid.length; start += batchSize) {
    const chunk = valid.slice(start, start + batchSize);
    await db.transaction(async (tx) => {
      for (const q of chunk) {
        let safeLessonId = q.lessonId;
        if (safeLessonId && !validLessonIds.has(safeLessonId)) {
          safeLessonId = null;
          detachedLessons += 1;
        }

        await tx
          .insert(questions)
          .values({
            id: q.id,
            jlptLevel: q.jlptLevel,
            category: q.category,
            difficulty: q.difficulty,
            prompt: q.prompt,
            subPrompt: q.subPrompt,
            optionsJson: JSON.stringify(q.options),
            correctIndex: q.correctIndex,
            explanation: q.explanation,
            lessonId: safeLessonId,
            audioUrl: q.audioUrl,
          })
          .onConflictDoUpdate({
            target: questions.id,
            set: {
              jlptLevel: sql`excluded.jlpt_level`,
              category: sql`excluded.category`,
              difficulty: sql`excluded.difficulty`,
              prompt: sql`excluded.prompt`,
              subPrompt: sql`excluded.sub_prompt`,
              optionsJson: sql`excluded.options_json`,
              correctIndex: sql`excluded.correct_index`,
              explanation: sql`excluded.explanation`,
              lessonId: sql`excluded.lesson_id`,
              audioUrl: sql`excluded.audio_url`,
            },
          });
        importedCount += 1;
      }
    });
  }

  if (detachedLessons > 0) {
    console.warn(
      `Peringatan: ${detachedLessons} referensi lessonId tidak ditemukan dan disetel menjadi null.`,
    );
  }
  console.log(
    `Impor selesai: ${importedCount} soal berhasil di-upsert dalam batch ukuran ${batchSize}.`,
  );
}

runImport()
  .then(() => {
    process.exit(0);
  })
  .catch((err: unknown) => {
    console.error("Gagal menjalankan impor soal:", err);
    process.exit(1);
  });
