/**
 * Audit kegagalan yang didiamkan (diadaptasi dari `C:/dev/sekolah/scripts/audit-silent-catch.ts`).
 *
 * Blok `catch` kosong tanpa kode nyata hanya diperbolehkan jika disertai
 * komentar penjelasan yang bermakna (>= 20 karakter, bukan sekadar "Ignore").
 */
import fs from "node:fs";
import path from "node:path";
import {
  collectFiles,
  findMatchingBrace,
  heading,
  ROOT_DIR,
  relPath,
} from "./lib/scan";

const TARGET_DIRS = [
  path.join(ROOT_DIR, "src/app"),
  path.join(ROOT_DIR, "src/components"),
  path.join(ROOT_DIR, "src/lib"),
  path.join(ROOT_DIR, "mp-server/src"),
];

const EMPTY_MEANING_RE =
  /^(ignore|ignored|abaikan|skip|noop|no-op|silent|silently handled|handled silently|do nothing|nothing)\.?$/i;

heading("Audit Kegagalan Didiamkan — blok catch kosong wajib beralasan jelas");

let totalCatches = 0;
let intentionalSilent = 0;
const violations: Array<{ file: string; line: number; reason: string }> = [];

for (const dir of TARGET_DIRS) {
  const files = collectFiles(
    dir,
    (p) => /\.tsx?$/.test(p) && !/\.test\.tsx?$/.test(p),
  );

  for (const abs of files) {
    const source = fs.readFileSync(abs, "utf8");
    const file = relPath(abs);

    for (const m of source.matchAll(/\bcatch\s*(?:\([^)]*\))?\s*\{/g)) {
      if (m.index === undefined) continue;
      const open = source.indexOf("{", m.index);
      const close = findMatchingBrace(source, open);
      if (close === -1) continue;
      totalCatches++;

      const body = source.slice(open + 1, close);
      const withoutComments = body
        .replace(/\/\/[^\n]*/g, "")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .trim();

      if (withoutComments !== "") continue;
      intentionalSilent++;

      const commentText = [...body.matchAll(/\/\/\s*(.*)/g)]
        .map((k) => (k[1] as string).trim())
        .filter(Boolean)
        .join(" ");
      const line = source.slice(0, m.index).split("\n").length;

      if (commentText === "") {
        violations.push({
          file,
          line,
          reason: "blok catch kosong tanpa komentar alasan",
        });
      } else if (
        EMPTY_MEANING_RE.test(commentText) ||
        commentText.length < 20
      ) {
        violations.push({
          file,
          line,
          reason: `komentar alasan terlalu singkat/tidak jelas: "${commentText}"`,
        });
      }
    }
  }
}

console.log(`  Total blok catch   : ${totalCatches}`);
console.log(`  Sengaja diam       : ${intentionalSilent}`);
console.log(`  Tanpa alasan jelas : ${violations.length}`);

if (violations.length > 0) {
  heading("Pelanggaran");
  for (const v of violations) {
    console.log(`  ❌ ${v.file}:${v.line} — ${v.reason}`);
  }
  process.exit(1);
}

console.log("\n🎉 Setiap kegagalan yang didiamkan memiliki alasan tertulis.\n");
