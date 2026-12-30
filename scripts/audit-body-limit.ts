/**
 * Audit batas ukuran body JSON/teks & header `Cache-Control: no-store` pada seluruh API Route.
 *
 * Menegakkan standar keamanan (diadaptasi dari C:/dev/sekolah):
 * 1. Tidak ada `request.json()` atau `request.text()` mentah di `src/app/api/**\/route.ts`
 *    (wajib memakai `parseJsonBodySafe` / `readBoundedJsonBody` / `readBoundedTextBody`).
 * 2. Tidak ada `NextResponse.json(...)` langsung di `src/app/api/**\/route.ts`
 *    (wajib memakai `noStoreJson(...)` atau `apiError(...)` agar `Cache-Control: no-store` selalu terpasang).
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

const API_DIR = path.join(ROOT_DIR, "src/app/api");

heading("Audit Bounded Body & Cache-Control no-store pada API Route");

const routeFiles = collectFiles(
  API_DIR,
  (p) => p.endsWith(`${path.sep}route.ts`) || p.endsWith("/route.ts"),
);

const violations: string[] = [];

for (const abs of routeFiles) {
  const file = relPath(abs);
  const raw = fs.readFileSync(abs, "utf8");
  const masked = maskCommentsAndStrings(raw);

  for (const m of masked.matchAll(/\brequest\.(json|text)\s*\(/g)) {
    if (m.index === undefined) continue;
    const line = masked.slice(0, m.index).split("\n").length;
    violations.push(
      `${file}:${line} — memakai request.${m[1]}() mentah; ganti dengan parseJsonBodySafe / readBoundedTextBody`,
    );
  }

  for (const m of masked.matchAll(/\bNextResponse\.json\s*\(/g)) {
    if (m.index === undefined) continue;
    const line = masked.slice(0, m.index).split("\n").length;
    violations.push(
      `${file}:${line} — memakai NextResponse.json() langsung; gunakan noStoreJson() atau apiError()`,
    );
  }
}

console.log(`  Route API dipindai : ${routeFiles.length}`);
console.log(`  Pelanggaran        : ${violations.length}`);

if (violations.length > 0) {
  heading("Pelanggaran");
  for (const v of violations) console.log(`  ❌ ${v}`);
  process.exit(1);
}

console.log(
  "\n🎉 Seluruh API route memakai pembacaan body berbatas dan Cache-Control: no-store.\n",
);
