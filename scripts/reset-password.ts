/**
 * bun run auth:reset-password -- --email <email> [--prod] [--password-stdin]
 *
 * CLI admin offline untuk mengatur ulang kata sandi pengguna pada server
 * Standalone Offline/LAN (default `.env.local` / SQLite lokal) atau Turso
 * produksi (`--prod`, membaca `.env.turso`).
 *
 * Menghash kata sandi memakai `hashPassword` resmi `better-auth/crypto`
 * dan mencabut seluruh sesi aktif pengguna dalam satu transaksi atomik.
 */

import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { validateNewPasswordStrength } from "../src/lib/password-policy";
import { parseTursoProdEnv } from "./db-prod";

const ROOT_DIR = path.resolve(import.meta.dir, "..");
const TURSO_ENV_PATH = path.join(ROOT_DIR, ".env.turso");

export interface ResetPasswordArgs {
  email: string;
  prod: boolean;
  passwordStdin: boolean;
  help: boolean;
}

export function parseResetPasswordArgs(argv: string[]): ResetPasswordArgs {
  let email = "";
  let prod = false;
  let passwordStdin = false;
  let help = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--prod") {
      prod = true;
    } else if (arg === "--password-stdin") {
      passwordStdin = true;
    } else if (arg === "--email") {
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        throw new Error("Opsi --email memerlukan alamat email.");
      }
      email = next.trim().toLowerCase();
      i++;
    } else if (arg?.startsWith("--email=")) {
      email = arg.slice("--email=".length).trim().toLowerCase();
    } else if (arg) {
      throw new Error(`Argumen tidak dikenal: ${arg}`);
    }
  }

  return { email, prod, passwordStdin, help };
}

function readUsage(): string {
  return [
    "Pemakaian:",
    "  bun run auth:reset-password -- --email <email> [--prod] [--password-stdin]",
    "",
    "Opsi:",
    "  --email <email>    Alamat email akun target (wajib)",
    "  --prod             Gunakan Turso produksi dari berkas .env.turso",
    "  --password-stdin   Baca kata sandi baru dari stdin (tanpa prompt interaktif)",
    "  --help             Tampilkan bantuan ini",
  ].join("\n");
}

async function readPasswordFromStdin(): Promise<string> {
  const text = await new Response(Bun.stdin.stream()).text();
  return text.replace(/\r?\n$/, "");
}

function readPasswordHidden(promptLabel: string): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(
        new Error(
          "Terminal tidak interaktif. Gunakan --password-stdin untuk memasukkan kata sandi.",
        ),
      );
      return;
    }

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });

    const mutableOutput = process.stdout;
    const origWrite = mutableOutput.write.bind(mutableOutput);
    let muted = false;

    mutableOutput.write = ((
      chunk: string | Uint8Array,
      encoding?: BufferEncoding | ((err?: Error | null) => void),
      cb?: (err?: Error | null) => void,
    ) => {
      if (!muted) {
        if (typeof encoding === "function") {
          return origWrite(chunk, encoding);
        }
        return origWrite(chunk, encoding, cb);
      }
      if (typeof encoding === "function") {
        encoding();
      } else if (cb) {
        cb();
      }
      return true;
    }) as typeof process.stdout.write;

    origWrite(promptLabel);
    muted = true;

    rl.question("", (answer) => {
      muted = false;
      mutableOutput.write = origWrite;
      origWrite("\n");
      rl.close();
      resolve(answer);
    });
  });
}

async function main(): Promise<void> {
  let args: ResetPasswordArgs;
  try {
    args = parseResetPasswordArgs(Bun.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error(`\n${readUsage()}`);
    process.exit(1);
  }

  if (args.help) {
    console.log(readUsage());
    return;
  }

  if (!args.email || !args.email.includes("@")) {
    console.error("Wajib menyertakan --email <alamat-email-valid>.");
    console.error(`\n${readUsage()}`);
    process.exit(1);
  }

  if (args.prod) {
    if (!fs.existsSync(TURSO_ENV_PATH)) {
      console.error("Berkas .env.turso belum ditemukan di root repo.");
      process.exit(1);
    }
    const cfg = parseTursoProdEnv(fs.readFileSync(TURSO_ENV_PATH, "utf8"));
    process.env.TURSO_DATABASE_URL = cfg.url;
    process.env.TURSO_AUTH_TOKEN = cfg.authToken;
    console.log(`Target database: Turso produksi (${cfg.hostLabel})`);
  } else {
    console.log(
      `Target database: ${process.env.TURSO_DATABASE_URL || "file:./aruji-quest.db"}`,
    );
  }

  // Muat modul DB setelah environment target ditetapkan.
  const { account, db, session, user } = await import("../src/db");

  const [targetUser] = await db
    .select({
      id: user.id,
      email: user.email,
      name: user.name,
    })
    .from(user)
    .where(eq(user.email, args.email))
    .limit(1);

  if (!targetUser) {
    console.error(`Pengguna dengan email "${args.email}" tidak ditemukan.`);
    process.exit(1);
  }

  const newPassword = args.passwordStdin
    ? await readPasswordFromStdin()
    : await readPasswordHidden("Masukkan kata sandi baru: ");

  if (!args.passwordStdin) {
    const confirmPassword = await readPasswordHidden(
      "Ulangi kata sandi baru  : ",
    );
    if (newPassword !== confirmPassword) {
      console.error("Konfirmasi kata sandi tidak cocok.");
      process.exit(1);
    }
  }

  const strength = validateNewPasswordStrength(newPassword, {
    email: targetUser.email,
    name: targetUser.name,
  });
  if (!strength.ok) {
    console.error(`Kata sandi ditolak: ${strength.message}`);
    process.exit(1);
  }

  const passwordHash = await hashPassword(newPassword);
  const now = new Date();

  await db.transaction(async (tx) => {
    const [existingCredential] = await tx
      .select({ id: account.id })
      .from(account)
      .where(
        and(
          eq(account.userId, targetUser.id),
          eq(account.providerId, "credential"),
        ),
      )
      .limit(1);

    if (existingCredential) {
      await tx
        .update(account)
        .set({ password: passwordHash, updatedAt: now })
        .where(eq(account.id, existingCredential.id));
    } else {
      await tx.insert(account).values({
        id: randomUUID(),
        accountId: targetUser.id,
        providerId: "credential",
        userId: targetUser.id,
        password: passwordHash,
        createdAt: now,
        updatedAt: now,
      });
    }

    await tx.delete(session).where(eq(session.userId, targetUser.id));
  });

  console.log(
    `Berhasil: kata sandi untuk "${targetUser.email}" telah diperbarui dan seluruh sesi aktif dicabut.`,
  );
}

if (import.meta.main) {
  await main();
}
