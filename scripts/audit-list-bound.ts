/**
 * Audit batas query daftar (`audit:list-bound`) untuk tabel bertumbuh di Drizzle ORM.
 *
 * Menegakkan AGENTS.md Larangan 12 secara mekanis: setiap query `.select(...).from(<tabel>)`
 * pada tabel bertumbuh wajib memiliki `.limit(...)` kecuali query agregasi `count()`.
 */
import fs from "node:fs";
import path from "node:path";
import {
  collectFiles,
  heading,
  maskCommentsAndStrings,
  ROOT_DIR,
  relPath,
} from "./lib/scan";

const SRC_DIR = path.join(ROOT_DIR, "src");
const GROWING_TABLES = [
  "adventureLogs",
  "learningHistory",
  "srsCards",
  "questions",
  "lessons",
  "lessonProgress",
  "saveSlots",
  "practiceDecks",
  "multiplayerMatches",
  "shadowRecordings",
  "session",
  "rateLimits",
];
const TABLE_RE = new RegExp(
  `\\.from\\s*\\(\\s*(${GROWING_TABLES.join("|")})\\b`,
  "g",
);

heading(
  "Audit Batas Query Tabel Bertumbuh — wajib .limit() pada setiap .from()",
);

const sourceFiles = collectFiles(
  SRC_DIR,
  (p) =>
    (p.endsWith(".ts") || p.endsWith(".tsx")) &&
    !p.endsWith(".test.ts") &&
    !p.endsWith(".test.tsx") &&
    !relPath(p).startsWith("src/db/seed"),
);

let checkedQueries = 0;
const violations: string[] = [];

for (const abs of sourceFiles) {
  const file = relPath(abs);
  const raw = fs.readFileSync(abs, "utf8");
  const masked = maskCommentsAndStrings(raw);

  for (const m of masked.matchAll(TABLE_RE)) {
    if (m.index === undefined) continue;
    const tableName = m[1] as string;
    const line = masked.slice(0, m.index).split("\n").length;

    // Cek apakah ini query agregat `select({ ... count() ... })`
    const before = masked.slice(Math.max(0, m.index - 220), m.index);
    if (/\bcount\s*\(/.test(before)) continue;

    // Cek jendela rantai method Drizzle sampai titik koma/penutup statement terdekat
    const tail = masked.slice(m.index, m.index + 900);
    const stmtEnd = tail.search(/;/);
    const chain = stmtEnd === -1 ? tail : tail.slice(0, stmtEnd);

    // Jika query ini disimpan ke variabel lalu di-limit pada pemanggilan cabang berikut
    const rawAround = raw.slice(Math.max(0, m.index - 120), m.index + 900);
    checkedQueries++;

    if (!/\.limit\s*\(/.test(chain) && !/\/\/\s*batas:/.test(rawAround)) {
      violations.push(
        `${file}:${line} — query .from(${tableName}) tanpa .limit(...)`,
      );
    }
  }
}

console.log(`  Query bertumbuh dicek : ${checkedQueries}`);
console.log(`  Tanpa .limit()        : ${violations.length}`);

if (violations.length > 0) {
  heading("Pelanggaran");
  for (const v of violations) console.log(`  ❌ ${v}`);
  process.exit(1);
}

console.log("\n🎉 Seluruh query tabel bertumbuh memiliki batas .limit().\n");
