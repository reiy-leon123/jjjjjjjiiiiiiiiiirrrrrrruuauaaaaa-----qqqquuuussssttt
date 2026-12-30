/**
 * Audit Anti-Cheat & Keamanan Game Web Aruji Quest.
 *
 * Memeriksa 4 invarian keras:
 * 1. Tidak ada `dangerouslySetInnerHTML` di `src/`.
 * 2. Tidak ada rahasia server diprefiks `NEXT_PUBLIC_` (`TURSO_AUTH_TOKEN`, `BETTER_AUTH_SECRET`, `CLIENT_SECRET`).
 * 3. Handler `GET` pengambil soal (`src/app/api/adventure/**` atau `questions/**`) DILARANG menyertakan `correctIndex`
 *    atau melakukan `select()` tanpa proyeksi kolom pada tabel `questions`.
 * 4. Store client (`src/stores/**`) DILARANG menyimpan `correctIndex` di dalam tipe/objek `activeQuestion`.
 */
import fs from "node:fs";
import path from "node:path";
import {
  collectFiles,
  extractRouteHandlers,
  heading,
  maskCommentsAndStrings,
  ROOT_DIR,
  relPath,
} from "./lib/scan";

const SRC_DIR = path.join(ROOT_DIR, "src");
const MP_SRC_DIR = path.join(ROOT_DIR, "mp-server/src");

heading("Audit Anti-Cheat & Keamanan Game");

const sourceFiles = collectFiles(
  SRC_DIR,
  (p) =>
    (p.endsWith(".ts") || p.endsWith(".tsx")) &&
    !p.endsWith(".test.ts") &&
    !p.endsWith(".test.tsx"),
);
const mpSourceFiles = collectFiles(
  MP_SRC_DIR,
  (p) =>
    (p.endsWith(".ts") || p.endsWith(".tsx")) &&
    !p.endsWith(".test.ts") &&
    !p.endsWith(".test.tsx"),
);

if (sourceFiles.length === 0) {
  console.log("  Belum ada berkas sumber di src/ (pra-Fase 1). Siap menjaga.");
  process.exit(0);
}

const violations: string[] = [];

for (const abs of sourceFiles) {
  const raw = fs.readFileSync(abs, "utf8");
  const masked = maskCommentsAndStrings(raw);
  const file = relPath(abs);

  if (/\bdangerouslySetInnerHTML\b/.test(masked)) {
    violations.push(`${file} — memakai dangerouslySetInnerHTML (risiko XSS)`);
  }

  if (
    /NEXT_PUBLIC_(?:TURSO_AUTH_TOKEN|BETTER_AUTH_SECRET|AUTH_SECRET|GOOGLE_CLIENT_SECRET|MULTIPLAYER_SECRET|TURNSTILE_SECRET)/.test(
      raw,
    )
  ) {
    violations.push(
      `${file} — secret server dibocorkan lewat variabel NEXT_PUBLIC_*`,
    );
  }

  if (
    (file.startsWith("src/app/api/adventure/") ||
      file.startsWith("src/app/api/questions/")) &&
    file.endsWith("/route.ts")
  ) {
    const { handlers } = extractRouteHandlers(abs);
    for (const h of handlers) {
      if (h.method !== "GET") continue;
      if (/\bcorrectIndex\b/.test(h.maskedBody)) {
        violations.push(
          `${file}:${h.line} GET — merujuk correctIndex di endpoint GET (risiko bocor kunci jawaban)`,
        );
      }
      if (/\.select\s*\(\s*\)\s*\.from\s*\(\s*questions\b/.test(h.maskedBody)) {
        violations.push(
          `${file}:${h.line} GET — db.select().from(questions) tanpa proyeksi kolom eksplisit`,
        );
      }
    }
  }

  if (
    file.startsWith("src/app/api/multiplayer/") &&
    file.endsWith("/route.ts")
  ) {
    const { handlers } = extractRouteHandlers(abs);
    for (const h of handlers) {
      if (/\bcorrectIndex\b/.test(h.maskedBody)) {
        violations.push(
          `${file}:${h.line} ${h.method} — merujuk correctIndex di endpoint browser multiplayer`,
        );
      }
    }
  }

  if (
    file.startsWith("src/app/api/adventure/") &&
    file.endsWith("/route.ts") &&
    /\bmonsterRemainingHp\b/.test(masked)
  ) {
    violations.push(
      `${file} — dilarang membaca monsterRemainingHp dari klien (wajib state server adventure_encounters)`,
    );
  }

  if (file === "src/lib/validators.ts") {
    const answerBlock = raw.match(/submitAnswerSchema\s*=[\s\S]{0,700}/);
    if (
      answerBlock &&
      /challengeToken[\s\S]{0,120}\.optional\s*\(/.test(answerBlock[0])
    ) {
      violations.push(
        `${file} — challengeToken pada submitAnswerSchema dilarang bersifat .optional()`,
      );
    }
  }

  if (file === "src/stores/useMultiplayerStore.ts") {
    if (/\bcorrectIndex\b/.test(masked)) {
      violations.push(
        `${file} — store multiplayer client dilarang memuat field correctIndex`,
      );
    }
  } else if (file.startsWith("src/stores/")) {
    const activeQBlock = raw.match(/activeQuestion[\s\S]{0,400}/);
    if (activeQBlock && /\bcorrectIndex\b/.test(activeQBlock[0])) {
      violations.push(
        `${file} — activeQuestion di store client memuat field correctIndex`,
      );
    }
  }
}

for (const abs of mpSourceFiles) {
  const raw = fs.readFileSync(abs, "utf8");
  const file = relPath(abs);
  if (/DEV_FALLBACK_MP_SECRET/.test(raw)) {
    violations.push(
      `${file} — mp-server dilarang memiliki fallback secret hardcoded (wajib fail-closed)`,
    );
  }
}

console.log(`  Berkas dipindai : ${sourceFiles.length + mpSourceFiles.length}`);
console.log(`  Pelanggaran     : ${violations.length}`);

if (violations.length > 0) {
  heading("Pelanggaran");
  for (const v of violations) console.log(`  ❌ ${v}`);
  process.exit(1);
}

console.log(
  "\n🎉 Tidak ditemukan celah anti-cheat, XSS, atau kebocoran secret.\n",
);
