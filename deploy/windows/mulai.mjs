// Peluncur Aruji Quest Standalone untuk Windows tanpa Docker.
//
// Menjalankan dua proses dan menjaganya tetap hidup:
//   1. `web`   : Next.js 16 standalone (mendengarkan di 127.0.0.1:ARUJI_PORT_WEB)
//   2. `proxy` : Caddy HTTPS + WAF ringan (pintu masuk satu-satunya dari LAN/internet)
//
// Dijalankan oleh `runtime\node.exe` bawaan paket tanpa perlu install Node/Bun/Docker.
//
//   node mulai.mjs            menjalankan aplikasi dan proxy HTTPS
//   node mulai.mjs --periksa  memeriksa `.env` & ketersediaan port lalu berhenti

import { spawn } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const root = path.dirname(fileURLToPath(import.meta.url));
const exe = process.platform === "win32" ? ".exe" : "";

function tanpaPort(alamat) {
  return alamat.replace(/:\d+$/, "");
}

function portDari(alamat) {
  return Number(alamat.match(/:(\d+)$/)?.[1] ?? 443);
}

/**
 * Baca isi `.env` dengan menghapus UTF-8 BOM (`\uFEFF`) bila ada
 * (Notepad / PowerShell sering menulis BOM pada baris pertama).
 */
export function parseEnvAman(isi) {
  return parseEnv(String(isi ?? "").replace(/^\uFEFF/, ""));
}

/**
 * Susun environment untuk proses `web` dan `proxy` dari isi `.env`.
 * Mengembalikan daftar `masalah` bila ada konfigurasi wajib yang belum sah.
 */
export function susunLingkungan(isian, akar) {
  const masalah = [];
  const ambil = (kunci) => (isian[kunci] ?? "").trim();

  const alamatWeb = ambil("ARUJI_SITE_ADDRESS")
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "");
  if (!alamatWeb) {
    masalah.push("ARUJI_SITE_ADDRESS belum diisi.");
  }

  const authSecret = ambil("BETTER_AUTH_SECRET");
  if (
    !authSecret ||
    authSecret.length < 32 ||
    authSecret.includes("ganti-dengan")
  ) {
    masalah.push(
      "BETTER_AUTH_SECRET wajib diisi minimal 32 karakter acak (jalankan Siapkan.cmd untuk membuat otomatis).",
    );
  }

  const portWeb = ambil("ARUJI_PORT_WEB") || "3000";
  if (!/^\d{2,5}$/.test(portWeb)) {
    masalah.push("ARUJI_PORT_WEB harus berupa angka port yang valid.");
  }

  const wafMode = ambil("ARUJI_WAF_MODE") || "On";
  const berkasDatabase = path
    .join(akar, "data", "aruji-quest.db")
    .replace(/\\/g, "/");
  const databaseUrl = ambil("TURSO_DATABASE_URL") || `file:${berkasDatabase}`;
  const betterAuthUrl = ambil("BETTER_AUTH_URL") || `https://${alamatWeb}`;
  const appOrigin = ambil("APP_ORIGIN") || betterAuthUrl;

  return {
    masalah,
    alamatWeb,
    databaseUrl,
    berkasDatabase: path.join(akar, "data", "aruji-quest.db"),
    memakaiBerkas: databaseUrl.startsWith("file:"),
    portWajib: [
      {
        port: portDari(alamatWeb),
        saran: `Beri ARUJI_SITE_ADDRESS port sendiri, misalnya ${tanpaPort(alamatWeb || "localhost")}:9443.`,
      },
      {
        port: Number(portWeb),
        saran: "Ganti ARUJI_PORT_WEB dengan port lain (mis. 3010).",
      },
    ],
    web: {
      ...isian,
      NODE_ENV: "production",
      HOSTNAME: "127.0.0.1",
      PORT: portWeb,
      TURSO_DATABASE_URL: databaseUrl,
      TURSO_AUTH_TOKEN: ambil("TURSO_AUTH_TOKEN"),
      BETTER_AUTH_SECRET: authSecret,
      BETTER_AUTH_URL: betterAuthUrl,
      BETTER_AUTH_TRUSTED_ORIGINS: ambil("BETTER_AUTH_TRUSTED_ORIGINS"),
      APP_ORIGIN: appOrigin,
      MULTIPLAYER_SECRET: ambil("MULTIPLAYER_SECRET"),
      NEXT_PUBLIC_MP_WS_URL: ambil("NEXT_PUBLIC_MP_WS_URL"),
      NEXT_PUBLIC_ASSET_BASE_URL: ambil("NEXT_PUBLIC_ASSET_BASE_URL"),
      RESEND_API_KEY: ambil("RESEND_API_KEY"),
      EMAIL_FROM: ambil("EMAIL_FROM"),
      EMAIL_RESET_REQUIRED: ambil("EMAIL_RESET_REQUIRED"),
      GOOGLE_CLIENT_ID: ambil("GOOGLE_CLIENT_ID"),
      GOOGLE_CLIENT_SECRET: ambil("GOOGLE_CLIENT_SECRET"),
    },
    proxy: {
      ARUJI_SITE_ADDRESS: alamatWeb,
      ARUJI_SITE_HOST: tanpaPort(alamatWeb),
      ARUJI_TLS: ambil("ARUJI_TLS") || "internal",
      ARUJI_HSTS: ambil("ARUJI_TLS").includes("@")
        ? "header Strict-Transport-Security max-age=31536000"
        : "",
      ARUJI_WEB_UPSTREAM: `127.0.0.1:${portWeb}`,
      ARUJI_CADDY_ACCESS_LOG: path
        .join(akar, "log", "access.log")
        .replace(/\\/g, "/"),
      ARUJI_CADDY_SNIPPET_DIR: (wafMode.toLowerCase() === "on"
        ? path.join(akar, "snippets")
        : path.join(akar, "data", "caddy-runtime")
      ).replace(/\\/g, "/"),
      XDG_DATA_HOME: path.join(akar, "data", "caddy"),
      XDG_CONFIG_HOME: path.join(akar, "data", "caddy-config"),
    },
  };
}

function prosesHidup(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (galat) {
    return galat.code === "EPERM";
  }
}

function portTerpakai(port) {
  return new Promise((selesai) => {
    const soket = net.connect({ port, host: "127.0.0.1" });
    const jawab = (terpakai) => {
      soket.destroy();
      selesai(terpakai);
    };
    soket.setTimeout(1000);
    soket.once("connect", () => jawab(true));
    soket.once("error", () => jawab(false));
    soket.once("timeout", () => jawab(false));
  });
}

function siapkanDatabaseAwal(susunan, akar) {
  if (!susunan.memakaiBerkas) return;
  const targetPath = susunan.databaseUrl.slice("file:".length);
  if (!targetPath) return;
  const absTarget = path.isAbsolute(targetPath)
    ? targetPath
    : path.resolve(akar, targetPath);
  mkdirSync(path.dirname(absTarget), { recursive: true });
  const templateDb = path.join(akar, "seed", "aruji-quest-template.db");
  if (!existsSync(absTarget) && existsSync(templateDb)) {
    copyFileSync(templateDb, absTarget);
    console.log(`  Database awal  : disiapkan otomatis di ${absTarget}`);
  }
}

async function utama() {
  const berkasEnv = path.join(root, ".env");
  if (!existsSync(berkasEnv)) {
    console.error(
      "Berkas .env belum ada. Jalankan Siapkan.cmd atau salin .env.example menjadi .env.",
    );
    process.exit(1);
  }
  const susunan = susunLingkungan(
    parseEnvAman(readFileSync(berkasEnv, "utf8")),
    root,
  );
  if (susunan.masalah.length > 0) {
    console.error("Berkas .env belum lengkap:");
    for (const masalah of susunan.masalah) console.error(`  - ${masalah}`);
    process.exit(1);
  }

  console.log("Aruji Quest (Standalone Windows)");
  console.log(`  Alamat         : https://${susunan.alamatWeb}`);
  console.log(
    `  Database       : ${susunan.memakaiBerkas ? "SQLite lokal di folder data\\" : "Turso / libSQL jarak jauh dari .env"}`,
  );

  const berkasPid = path.join(root, "data", "mulai.pid");
  if (existsSync(berkasPid)) {
    const lama = Number(readFileSync(berkasPid, "utf8").trim());
    if (Number.isInteger(lama) && lama > 0 && prosesHidup(lama)) {
      console.error(
        `\nSudah berjalan (proses ${lama}). Jalankan Hentikan.cmd lebih dulu bila ingin memulai ulang.`,
      );
      process.exit(1);
    }
  }

  const bentrok = new Map();
  for (const { port, saran } of susunan.portWajib) {
    if (!bentrok.has(port) && (await portTerpakai(port))) {
      bentrok.set(port, saran);
    }
  }
  if (bentrok.size > 0) {
    console.error("\nPort berikut sudah dipakai program lain di komputer ini:");
    for (const [port, saran] of bentrok) {
      console.error(`  - Port ${port}. ${saran}`);
    }
    console.error(
      "Ubah berkas .env atau jalankan Siapkan.cmd, lalu coba lagi.",
    );
    process.exit(1);
  }

  if (await portTerpakai(80)) {
    susunan.proxy.ARUJI_AUTO_HTTPS = "auto_https disable_redirects";
    console.log(
      "\nPort 80 sudah dipakai program lain. Alamat tanpa port wajib diketik lengkap dengan https://.",
    );
  }

  if (process.argv.includes("--periksa")) {
    console.log(
      "\nBerkas .env sah dan semua port kosong. Tidak ada yang dijalankan (--periksa).",
    );
    return;
  }

  mkdirSync(path.join(root, "data"), { recursive: true });
  mkdirSync(path.join(root, "data", "caddy-runtime"), { recursive: true });
  mkdirSync(path.join(root, "log"), { recursive: true });
  siapkanDatabaseAwal(susunan, root);
  writeFileSync(berkasPid, String(process.pid), "utf8");

  const node = path.join(root, "runtime", `node${exe}`);
  const layanan = [
    {
      nama: "web",
      perintah: node,
      args: ["server.js"],
      cwd: path.join(root, "app", "web"),
      env: susunan.web,
    },
    {
      nama: "proxy",
      perintah: path.join(root, "runtime", `caddy${exe}`),
      args: [
        "run",
        "--config",
        path.join(root, "Caddyfile"),
        "--adapter",
        "caddyfile",
      ],
      cwd: root,
      env: susunan.proxy,
    },
  ];

  let berhenti = false;
  const anak = new Map();

  function jalankan(item, jedaMs = 1000) {
    const log = openSync(path.join(root, "log", `${item.nama}.log`), "a");
    const proses = spawn(item.perintah, item.args, {
      cwd: item.cwd,
      env: { ...process.env, ...item.env },
      stdio: ["ignore", log, log],
      windowsHide: true,
    });
    const mulai = Date.now();
    anak.set(item.nama, proses);
    console.log(`[${item.nama}] berjalan (proses ${proses.pid})`);

    const ulang = (alasan) => {
      if (berhenti || anak.get(item.nama) !== proses) return;
      anak.delete(item.nama);
      const berikut =
        Date.now() - mulai > 60_000 ? 1000 : Math.min(jedaMs * 2, 30_000);
      console.error(
        `[${item.nama}] berhenti (${alasan}). Lihat log/${item.nama}.log. Dijalankan lagi dalam ${Math.round(jedaMs / 1000)} detik.`,
      );
      setTimeout(() => {
        if (!berhenti) jalankan(item, berikut);
      }, jedaMs);
    };
    proses.on("exit", (kode, sinyal) => ulang(sinyal ?? `kode ${kode}`));
    proses.on("error", (galat) => ulang(galat.message));
  }

  function hentikan() {
    if (berhenti) return;
    berhenti = true;
    console.log("\nMenghentikan...");
    for (const proses of anak.values()) proses.kill();
    rmSync(berkasPid, { force: true });
    setTimeout(() => process.exit(0), 500);
  }
  for (const sinyal of ["SIGINT", "SIGTERM", "SIGBREAK", "SIGHUP"]) {
    process.on(sinyal, hentikan);
  }

  for (const item of layanan) jalankan(item);
  console.log("\nBiarkan jendela ini terbuka. Tekan Ctrl+C untuk berhenti.");
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await utama();
}
