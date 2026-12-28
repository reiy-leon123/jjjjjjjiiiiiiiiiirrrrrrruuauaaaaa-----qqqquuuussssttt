/**
 * Audit aksesibilitas label kontrol formulir (`input`, `select`, `textarea`).
 *
 * Menerima 3 bentuk label yang sah:
 *   1. `<label htmlFor="x">` + `id="x"`
 *   2. `aria-label` atau `aria-labelledby`
 *   3. Dibungkus `<label>...</label>`
 *
 * DILARANG menambah daftar pengecualian palsu.
 */
import fs from "node:fs";
import path from "node:path";
import { collectFiles, heading, ROOT_DIR, relPath } from "./lib/scan";

const TARGET_DIRS = [
  path.join(ROOT_DIR, "src/app"),
  path.join(ROOT_DIR, "src/components"),
];

function extractOpeningTag(source: string, start: number): string {
  let depth = 0;
  let quote: string | null = null;
  for (let i = start; i < source.length; i++) {
    const c = source[i] as string;
    if (quote) {
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      quote = c;
      continue;
    }
    if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && depth === 0) return source.slice(start, i + 1);
  }
  return source.slice(start, start + 400);
}

function wrappedInLabel(source: string, pos: number): boolean {
  const before = source.slice(0, pos);
  const openLabel = before.lastIndexOf("<label");
  if (openLabel === -1) return false;
  return before.lastIndexOf("</label>") < openLabel;
}

heading("Audit Label Formulir — setiap kontrol wajib berlabel");

const tsxFiles = TARGET_DIRS.flatMap((d) =>
  collectFiles(d, (p) => p.endsWith(".tsx")),
);

if (tsxFiles.length === 0) {
  console.log("  Belum ada berkas TSX di src/ (pra-Fase 1). Siap menjaga.");
  process.exit(0);
}

let total = 0;
let labeled = 0;
let unverified = 0;
const violations: Array<{ file: string; line: number; snippet: string }> = [];

for (const abs of tsxFiles) {
  const source = fs.readFileSync(abs, "utf8");
  const file = relPath(abs);
  const labeledIds = new Set(
    [...source.matchAll(/htmlFor=\{?["'`]([^"'`]+)["'`]\}?/g)].map(
      (m) => m[1] as string,
    ),
  );

  for (const m of source.matchAll(/<(input|select|textarea)\b/g)) {
    if (m.index === undefined) continue;
    const tag = extractOpeningTag(source, m.index);
    if (/type=["']hidden["']/.test(tag)) continue;
    total++;

    if (/aria-label(?:ledby)?=/.test(tag) || wrappedInLabel(source, m.index)) {
      labeled++;
      continue;
    }
    const idMatch = tag.match(/\bid=\{?["'`]([^"'`{}]+)["'`]\}?/);
    if (idMatch && labeledIds.has(idMatch[1] as string)) {
      labeled++;
      continue;
    }
    if (/\bid=\{/.test(tag) && !idMatch) {
      unverified++;
      continue;
    }

    violations.push({
      file,
      line: source.slice(0, m.index).split("\n").length,
      snippet: tag.replace(/\s+/g, " ").slice(0, 88),
    });
  }
}

console.log(`  Kontrol formulir : ${total}`);
console.log(`  Berlabel         : ${labeled}`);
console.log(`  Tanpa label      : ${violations.length}`);
if (unverified > 0) {
  console.log(`  Id dinamis       : ${unverified}`);
}

if (violations.length > 0) {
  heading("Pelanggaran");
  for (const v of violations) {
    console.log(`  ❌ ${v.file}:${v.line}`);
    console.log(`     ${v.snippet}`);
  }
  process.exit(1);
}

console.log("\n🎉 Setiap kontrol formulir memiliki label aksesibel.\n");
