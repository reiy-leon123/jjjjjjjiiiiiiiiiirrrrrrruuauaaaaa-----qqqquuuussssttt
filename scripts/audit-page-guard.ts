/**
 * Audit penjaga halaman privat (`src/app/**\/page.tsx`).
 *
 * Setiap halaman privat di Next.js App Router wajib memverifikasi sesi riil di
 * Server Component melalui `requireCharacterPage()` atau `requireAuthenticatedPage()`
 * — tidak pernah hanya mengandalkan proxy/cookie client.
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

const APP_DIR = path.join(ROOT_DIR, "src/app");
const PUBLIC_PAGES = new Set([
  "src/app/page.tsx",
  "src/app/login/page.tsx",
  "src/app/register/page.tsx",
  "src/app/forgot-password/page.tsx",
  "src/app/reset-password/page.tsx",
  "src/app/credits/page.tsx",
  "src/app/privacy/page.tsx",
  "src/app/terms/page.tsx",
]);
const PRIVATE_GUARD_RE =
  /\b(requireCharacterPage|requireAuthenticatedPage)\s*\(/;

heading(
  "Audit Penjaga Halaman Privat — verifikasi sesi server di setiap page.tsx",
);

const pageFiles = collectFiles(
  APP_DIR,
  (p) => p.endsWith(`${path.sep}page.tsx`) || p.endsWith("/page.tsx"),
);

let privateCount = 0;
let publicCount = 0;
const violations: string[] = [];

for (const abs of pageFiles) {
  const file = relPath(abs);
  if (PUBLIC_PAGES.has(file)) {
    publicCount++;
    continue;
  }
  privateCount++;
  const raw = fs.readFileSync(abs, "utf8");
  const masked = maskCommentsAndStrings(raw);
  if (!PRIVATE_GUARD_RE.test(masked)) {
    violations.push(
      `${file} — halaman privat tanpa requireCharacterPage() / requireAuthenticatedPage()`,
    );
  }
}

console.log(`  Total page.tsx : ${pageFiles.length}`);
console.log(`  Halaman privat : ${privateCount}`);
console.log(`  Halaman publik : ${publicCount}`);
console.log(`  Pelanggaran    : ${violations.length}`);

if (violations.length > 0) {
  heading("Pelanggaran");
  for (const v of violations) console.log(`  ❌ ${v}`);
  process.exit(1);
}

console.log(
  "\n🎉 Seluruh halaman privat memverifikasi sesi di Server Component.\n",
);
