/**
 * bun scripts/build-standalone-db.ts --out <path-sqlite.db>
 *
 * Membangun berkas SQLite awal yang bersih untuk paket standalone (Windows & Linux):
 * - Seluruh 15 tabel Drizzle (auth + game + multiplayer + FSRS)
 * - Seluruh materi Dojo, bank soal JLPT N5-N1, katalog Toko, & Honor Shop
 * - 0 akun user, 0 sesi, 0 karakter pengembang
 * - Di-checkpoint dari WAL menjadi berkas `.db` tunggal yang siap disalin saat start pertama.
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { createClient } from "@libsql/client";

const ROOT_DIR = path.resolve(import.meta.dir, "..");

function runOrThrow(cmd: string, args: string[], env: NodeJS.ProcessEnv): void {
  const proc = spawnSync(cmd, args, {
    cwd: ROOT_DIR,
    env,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (proc.error) throw proc.error;
  if (proc.status !== 0) {
    throw new Error(
      `Perintah "${cmd} ${args.join(" ")}" gagal dengan kode ${proc.status}.`,
    );
  }
}

export async function buildStandaloneTemplateDb(outFile: string): Promise<{
  path: string;
  sizeBytes: number;
  lessons: number;
  questions: number;
}> {
  const absOut = path.resolve(outFile);
  fs.mkdirSync(path.dirname(absOut), { recursive: true });

  for (const suffix of ["", "-wal", "-shm", "-journal"]) {
    fs.rmSync(`${absOut}${suffix}`, { force: true });
  }

  const dbUrl = `file:${absOut.replace(/\\/g, "/")}`;
  const isolatedEnv: NodeJS.ProcessEnv = {
    ...process.env,
    TURSO_DATABASE_URL: dbUrl,
    TURSO_AUTH_TOKEN: "",
  };

  const bunx = process.platform === "win32" ? "bunx.exe" : "bunx";
  const bun = process.platform === "win32" ? "bun.exe" : "bun";

  runOrThrow(bunx, ["drizzle-kit", "push", "--force"], isolatedEnv);
  runOrThrow(bun, ["src/db/seed.ts"], isolatedEnv);

  const client = createClient({ url: dbUrl });
  try {
    await client.execute("PRAGMA wal_checkpoint(TRUNCATE);");
    const userCountRes = await client.execute(
      "SELECT COUNT(*) AS total FROM user;",
    );
    const lessonCountRes = await client.execute(
      "SELECT COUNT(*) AS total FROM lessons;",
    );
    const questionCountRes = await client.execute(
      "SELECT COUNT(*) AS total FROM questions;",
    );

    const userCount = Number(userCountRes.rows[0]?.total ?? 0);
    const lessons = Number(lessonCountRes.rows[0]?.total ?? 0);
    const questions = Number(questionCountRes.rows[0]?.total ?? 0);

    if (userCount !== 0) {
      throw new Error(
        `Template DB tidak bersih: ditemukan ${userCount} baris pada tabel user.`,
      );
    }
    if (lessons === 0 || questions === 0) {
      throw new Error(
        `Template DB gagal terisi seed (lessons=${lessons}, questions=${questions}).`,
      );
    }

    await client.execute("PRAGMA journal_mode = DELETE;");
    await client.execute("VACUUM;");
    client.close();

    for (const suffix of ["-wal", "-shm", "-journal"]) {
      fs.rmSync(`${absOut}${suffix}`, { force: true });
    }

    const sizeBytes = fs.statSync(absOut).size;
    return { path: absOut, sizeBytes, lessons, questions };
  } catch (err) {
    client.close();
    throw err;
  }
}

if (import.meta.main) {
  const { values } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      out: {
        type: "string",
        default: path.join(
          ROOT_DIR,
          "rilis",
          ".cache",
          "aruji-quest-template.db",
        ),
      },
    },
  });

  const info = await buildStandaloneTemplateDb(
    values.out ??
      path.join(ROOT_DIR, "rilis", ".cache", "aruji-quest-template.db"),
  );
  console.log(
    `Template DB standalone siap: ${info.path} (${(info.sizeBytes / 1_048_576).toFixed(2)} MB, ${info.lessons} materi Dojo, ${info.questions} soal JLPT, 0 akun).`,
  );
}
