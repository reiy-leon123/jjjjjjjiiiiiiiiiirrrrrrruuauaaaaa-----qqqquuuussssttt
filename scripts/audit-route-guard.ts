/**
 * Audit proteksi asal permintaan (CSRF Origin Guard) pada setiap handler mutasi
 * (`POST`, `PUT`, `PATCH`, `DELETE`) di `src/app/api/**\/route.ts`.
 *
 * Pengecualian struktural tunggal: `src/app/api/auth/[...all]/route.ts` yang
 * ditangani langsung oleh Better Auth (`trustedOrigins`).
 * DILARANG menambah whitelist palsu.
 */
import path from "node:path";
import {
  collectFiles,
  extractRouteHandlers,
  heading,
  ROOT_DIR,
} from "./lib/scan";

const API_DIR = path.join(ROOT_DIR, "src/app/api");
const INTERNAL_MP_PREFIX = "src/app/api/internal/multiplayer/";
const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const ORIGIN_GUARD = /\b(assert|is)SameOriginMutation\s*\(/;
const INTERNAL_HMAC_GUARD = /\brequireInternalMultiplayerHmac\s*\(/;

heading("Audit Asal Permintaan — setiap handler mutasi membatasi origin");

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

let total = 0;
let guarded = 0;
const violations: string[] = [];

for (const abs of routeFiles) {
  const { handlers, isBetterAuthBridge } = extractRouteHandlers(abs);
  if (isBetterAuthBridge) continue;

  for (const h of handlers) {
    if (!MUTATION_METHODS.has(h.method)) continue;
    total++;
    const isInternalMp = h.file.startsWith(INTERNAL_MP_PREFIX);
    if (
      ORIGIN_GUARD.test(h.maskedBody) ||
      (isInternalMp && INTERNAL_HMAC_GUARD.test(h.maskedBody))
    ) {
      guarded++;
    } else {
      violations.push(`${h.file}:${h.line} ${h.method}`);
    }
  }
}

console.log(`  Handler mutasi : ${total}`);
console.log(`  Terjaga origin : ${guarded}`);
console.log(`  Melanggar      : ${violations.length}`);

if (violations.length > 0) {
  heading("Pelanggaran");
  for (const v of violations) console.log(`  ❌ ${v}`);
  console.error(
    "\n❌ Panggil `assertSameOriginMutation(request)` di awal setiap handler mutasi.\n",
  );
  process.exit(1);
}

console.log("\n🎉 Setiap handler mutasi membatasi asal permintaannya.\n");
