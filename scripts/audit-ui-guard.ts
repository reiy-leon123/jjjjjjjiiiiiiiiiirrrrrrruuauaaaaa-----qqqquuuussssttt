/**
 * Audit penjaga anti klik ganda (`isSubmittingRef`) pada berkas client TSX
 * yang menjalankan mutasi API (`POST`/`PUT`/`PATCH`/`DELETE`) atau mutasi auth.
 *
 * DILARANG menambah daftar pengecualian palsu.
 */
import fs from "node:fs";
import path from "node:path";
import {
  collectFiles,
  findMatchingBrace,
  heading,
  maskCommentsAndStrings,
  ROOT_DIR,
  relPath,
} from "./lib/scan";

const TARGET_DIRS = [
  path.join(ROOT_DIR, "src/app"),
  path.join(ROOT_DIR, "src/components"),
];

const MUTATING_FETCH =
  /\bfetch\s*\([\s\S]{0,240}method\s*:\s*["'`](POST|PUT|PATCH|DELETE)["'`]/;
const MUTATING_AUTH = /\b(signIn|signUp)\.(email|social)\s*\(|\bsignOut\s*\(/;
const GUARD_NAME = "isSubmittingRef";

heading("Audit Penjaga Formulir — anti klik ganda (isSubmittingRef)");

const tsxFiles = TARGET_DIRS.flatMap((d) =>
  collectFiles(d, (p) => p.endsWith(".tsx")),
);

if (tsxFiles.length === 0) {
  console.log("  Belum ada berkas TSX di src/ (pra-Fase 1). Siap menjaga.");
  process.exit(0);
}

let checked = 0;
let guarded = 0;
const violations: string[] = [];

for (const abs of tsxFiles) {
  const raw = fs.readFileSync(abs, "utf8");
  const file = relPath(abs);
  const hasMutation = MUTATING_FETCH.test(raw) || MUTATING_AUTH.test(raw);
  if (!hasMutation) continue;

  checked++;
  const masked = maskCommentsAndStrings(raw);

  if (!masked.includes(GUARD_NAME)) {
    violations.push(`${file} — memanggil mutasi tanpa ${GUARD_NAME}`);
    continue;
  }

  const refPos = masked.indexOf(`const ${GUARD_NAME} = useRef`);
  const earlyReturnPos = masked.search(
    /\n\s{2}if\s*\([^)]*\)\s*\{\n\s+return\b/,
  );
  if (refPos !== -1 && earlyReturnPos !== -1 && refPos > earlyReturnPos) {
    violations.push(
      `${file} — ${GUARD_NAME} dideklarasikan setelah early return (hook bersyarat)`,
    );
    continue;
  }

  let handlerMissed = false;
  const handlerRe =
    /\n\s{2,4}(?:async\s+function\s+(\w+)|const\s+(\w+)\s*=\s*async)\s*\([^)]*\)[^{]*\{/g;
  for (const m of masked.matchAll(handlerRe)) {
    if (m.index === undefined) continue;
    const open = masked.indexOf("{", m.index + m[0].length - 1);
    const close = findMatchingBrace(masked, open);
    if (close === -1) continue;
    const rawBody = raw.slice(open, close + 1);
    const maskedBody = masked.slice(open, close + 1);
    if (
      (MUTATING_FETCH.test(rawBody) || MUTATING_AUTH.test(rawBody)) &&
      !maskedBody.includes(`${GUARD_NAME}.current`)
    ) {
      const name = (m[1] ?? m[2] ?? "handler") as string;
      violations.push(
        `${file} — ${name}() tidak memeriksa ${GUARD_NAME}.current`,
      );
      handlerMissed = true;
    }
  }

  if (!handlerMissed) guarded++;
}

console.log(`  Komponen/halaman bermutasi : ${checked}`);
console.log(`  Terjaga isSubmittingRef    : ${guarded}`);
console.log(`  Melanggar                  : ${violations.length}`);

if (violations.length > 0) {
  heading("Pelanggaran");
  for (const v of violations) console.log(`  ❌ ${v}`);
  process.exit(1);
}

console.log("\n🎉 Setiap aksi mutasi UI terlindungi anti klik ganda.\n");
