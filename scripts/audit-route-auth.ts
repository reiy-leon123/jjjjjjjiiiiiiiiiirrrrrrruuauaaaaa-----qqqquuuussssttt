/**
 * Audit penjaga sesi/izin route handler API (`src/app/api/**\/route.ts`) PER HANDLER.
 *
 * Setiap handler HTTP wajib memanggil:
 *   - `requireSession(...)` / `requireOwnedCharacter(...)` (atau helper lokal di berkas yang sama), ATAU
 *   - `aksesPublik("alasan")` (alasan minimal 3 karakter, tidak digabung dengan requireSession).
 *
 * Pengecualian struktural tunggal: `src/app/api/auth/[...all]/route.ts` yang memakai `toNextJsHandler(auth)`.
 * DILARANG menambah whitelist palsu.
 */
import fs from "node:fs";
import path from "node:path";
import {
  collectFiles,
  extractRouteHandlers,
  findMatchingBrace,
  heading,
  maskCommentsAndStrings,
  ROOT_DIR,
} from "./lib/scan";

const API_DIR = path.join(ROOT_DIR, "src/app/api");
const INTERNAL_MP_PREFIX = "src/app/api/internal/multiplayer/";
const GUARD_CALL = /\b(requireSession|requireOwnedCharacter)\s*\(/;
const INTERNAL_HMAC_GUARD = /\brequireInternalMultiplayerHmac\s*\(/;
const PUBLIC_CALL = /\baksesPublik\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/;

function findLocalGuardedHelpers(raw: string): string[] {
  const masked = maskCommentsAndStrings(raw);
  const helpers: string[] = [];
  const re = /(?:^|\n)(?:async\s+)?function\s+(\w+)\s*\([^)]*\)[^{]*\{/g;
  for (const m of masked.matchAll(re)) {
    if (m.index === undefined) continue;
    const open = masked.indexOf("{", m.index + m[0].length - 1);
    const close = findMatchingBrace(masked, open);
    if (close === -1) continue;
    const body = masked.slice(open, close + 1);
    if (GUARD_CALL.test(body)) helpers.push(m[1] as string);
  }
  return helpers;
}

heading("Audit Penjaga Route — sesi per handler atau publik eksplisit");

const routeFiles = collectFiles(
  API_DIR,
  (p) => p.endsWith(`${path.sep}route.ts`) || p.endsWith("/route.ts"),
);

if (routeFiles.length === 0) {
  console.log(
    "  Belum ada route API di src/app/api (pra-Fase 1). Siap menjaga.",
  );
  process.exit(0);
}

let totalHandlers = 0;
let guardedCount = 0;
let publicCount = 0;
const violations: string[] = [];

for (const abs of routeFiles) {
  const raw = fs.readFileSync(abs, "utf8");
  const localHelpers = findLocalGuardedHelpers(raw);
  const localHelperRe =
    localHelpers.length > 0
      ? new RegExp(`\\b(${localHelpers.join("|")})\\s*\\(`)
      : null;

  const { handlers, constExports, isBetterAuthBridge } =
    extractRouteHandlers(abs);

  if (isBetterAuthBridge) {
    totalHandlers++;
    publicCount++;
    continue;
  }

  for (const ce of constExports) {
    violations.push(
      `${ce} — handler diekspor sebagai const; tulis sebagai \`export async function\``,
    );
  }

  for (const h of handlers) {
    totalHandlers++;
    const loc = `${h.file}:${h.line} ${h.method}`;
    const isInternalMp = h.file.startsWith(INTERNAL_MP_PREFIX);
    const hasGuard =
      GUARD_CALL.test(h.maskedBody) ||
      Boolean(localHelperRe?.test(h.maskedBody)) ||
      (isInternalMp && INTERNAL_HMAC_GUARD.test(h.maskedBody));
    const pubMatch = h.rawBody.match(PUBLIC_CALL);
    const hasPublicMarker = /\baksesPublik\s*\(/.test(h.maskedBody);

    if (hasPublicMarker) {
      const reason = pubMatch?.[1]?.trim() ?? "";
      if (reason.length < 3) {
        violations.push(
          `${loc} — alasan aksesPublik kosong atau terlalu pendek`,
        );
      } else if (hasGuard) {
        violations.push(
          `${loc} — menggabungkan aksesPublik dengan penjaga sesi`,
        );
      } else {
        publicCount++;
      }
      continue;
    }

    if (!hasGuard) {
      violations.push(
        `${loc} — tanpa requireSession / requireOwnedCharacter / aksesPublik`,
      );
    } else {
      guardedCount++;
    }
  }
}

console.log(`  Route file       : ${routeFiles.length}`);
console.log(`  Handler terbaca  : ${totalHandlers}`);
console.log(`  Terjaga sesi     : ${guardedCount}`);
console.log(`  Publik bertanda  : ${publicCount}`);
console.log(`  Melanggar        : ${violations.length}`);

if (totalHandlers === 0) {
  console.error(
    "\n❌ Ada berkas route.ts tetapi nol handler terbaca: periksa format ekspor.\n",
  );
  process.exit(1);
}

if (violations.length > 0) {
  heading("Pelanggaran");
  for (const v of violations) console.log(`  ❌ ${v}`);
  process.exit(1);
}

console.log(
  "\n🎉 Setiap API route handler terjaga sesi atau bertanda publik eksplisit.\n",
);
