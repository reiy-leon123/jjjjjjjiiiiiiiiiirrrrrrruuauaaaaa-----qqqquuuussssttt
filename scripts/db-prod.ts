/**
 * bun run db:push:prod   -> push skema Drizzle ke Turso produksi memakai `.env.turso`
 * bun run db:seed:prod   -> jalankan seed idempotent ke Turso produksi memakai `.env.turso`
 *
 * Memisahkan env Turso ke `.env.turso` (di-gitignore oleh `.env.*`) agar `.env.local`
 * tetap aman memakai SQLite lokal selama `bun run dev` dan `drizzle-kit` tetap menerima
 * kredensial Turso secara eksplisit tanpa perlu mengetik ulang di shell.
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";

const ROOT_DIR = path.resolve(import.meta.dir, "..");
const TURSO_ENV_PATH = path.join(ROOT_DIR, ".env.turso");

export interface TursoProdConfig {
  url: string;
  authToken: string;
  hostLabel: string;
}

export function parseTursoProdEnv(rawContent: string): TursoProdConfig {
  const parsed = parseEnv(rawContent.replace(/^\uFEFF/, ""));
  const url = (parsed.TURSO_DATABASE_URL ?? "").trim();
  const authToken = (parsed.TURSO_AUTH_TOKEN ?? "").trim();

  if (!url.startsWith("libsql://")) {
    throw new Error(
      "TURSO_DATABASE_URL di .env.turso wajib diawali libsql:// (bukan SQLite file: lokal).",
    );
  }
  if (!authToken || authToken.startsWith("replace-with-")) {
    throw new Error(
      "TURSO_AUTH_TOKEN di .env.turso belum diisi dengan token valid.",
    );
  }

  let hostLabel = url;
  try {
    hostLabel = new URL(url).host;
  } catch {
    // Biarkan label apa adanya bila parser URL gagal
  }

  return { url, authToken, hostLabel };
}

function main(): void {
  const action = Bun.argv[2];
  if (action !== "push" && action !== "seed") {
    console.error("Pemakaian: bun scripts/db-prod.ts <push|seed>");
    process.exit(1);
  }

  if (!fs.existsSync(TURSO_ENV_PATH)) {
    console.error(
      "Berkas .env.turso belum ditemukan di root repo.\n" +
        "Buat berkas .env.turso (otomatis di-gitignore) berisi 2 baris:\n\n" +
        '  TURSO_DATABASE_URL="libsql://<database-kamu>.turso.io"\n' +
        '  TURSO_AUTH_TOKEN="<token-turso-kamu>"\n',
    );
    process.exit(1);
  }

  let cfg: TursoProdConfig;
  try {
    cfg = parseTursoProdEnv(fs.readFileSync(TURSO_ENV_PATH, "utf8"));
  } catch (err) {
    console.error(
      `Konfigurasi .env.turso tidak valid: ${err instanceof Error ? err.message : String(err)}`,
    );
    process.exit(1);
  }

  console.log(
    `Menjalankan db:${action} ke Turso produksi (${cfg.hostLabel})...`,
  );

  const env: NodeJS.ProcessEnv = {
    ...process.env,
    TURSO_DATABASE_URL: cfg.url,
    TURSO_AUTH_TOKEN: cfg.authToken,
  };

  const cmd =
    action === "push"
      ? process.platform === "win32"
        ? "bunx.exe"
        : "bunx"
      : process.platform === "win32"
        ? "bun.exe"
        : "bun";
  const args = action === "push" ? ["drizzle-kit", "push"] : ["src/db/seed.ts"];

  const proc = spawnSync(cmd, args, {
    cwd: ROOT_DIR,
    env,
    stdio: "inherit",
    shell: false,
  });

  if (proc.error) {
    console.error(`Gagal menjalankan perintah: ${proc.error.message}`);
    process.exit(1);
  }
  process.exit(proc.status ?? 1);
}

if (import.meta.main) {
  main();
}
