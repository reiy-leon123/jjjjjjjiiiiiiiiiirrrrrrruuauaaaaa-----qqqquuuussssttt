/**
 * bun run paket:build [--versi 0.1.0]
 *
 * Merakit paket Standalone Windows 64-bit TANPA Docker untuk Aruji Quest.
 * Hasilnya satu folder dan satu arsip `.zip` di `rilis/`:
 *
 *   aruji-quest-<versi>-windows/
 *     app/web/                       hasil build Next.js `standalone` + aset produksi (~20,7 MB)
 *     seed/aruji-quest-template.db   SQLite bersih (15 tabel + kurikulum + soal + toko, 0 akun)
 *     runtime/node.exe               Node.js resmi (checksum diverifikasi)
 *     runtime/caddy.exe              proxy HTTPS Caddy resmi (checksum diverifikasi)
 *     snippets/                      WAF ringan Caddy offline
 *     mulai.mjs, siapkan.mjs, *.cmd  peluncur & wizard otomatis Windows
 *     Caddyfile, .env.example, README.md
 *
 * Pemeriksaan keamanan yang WAJIB lulus sebelum `.zip` dibuat:
 *   1. Tidak ada `.env*` pengembang (selain `.env.example` di akar paket), `.ts`, `.tsx`, `.map`.
 *   2. Tidak ada nilai token/rahasia dari `.env*` pengembang yang bocor ke dalam paket.
 *   3. Checksum SHA-256/SHA-512 biner `node.exe` & `caddy.exe` cocok dengan versi yang dipatok.
 */

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { parseArgs, parseEnv } from "node:util";
import { versiSah } from "./build-images";
import { buildStandaloneTemplateDb } from "./build-standalone-db";
import { writeStaticAssetManifest } from "./generate-asset-manifest";
import { collectProductionAssets } from "./lib/production-assets";

const rootDir = path.resolve(import.meta.dir, "..");
const PRODUCT = "aruji-quest";

const NODE_VERSI = "26.15.1";
const CADDY_VERSI = "2.11.9";
const UNDUHAN = {
  node: {
    berkas: `node-${NODE_VERSI}.exe`,
    url: `https://nodejs.org/dist/v${NODE_VERSI}/win-x64/node.exe`,
    algoritme: "sha256",
    checksum:
      "b1ace379282a421fdd144e7b4b6870bec23daba268f8919e3405b307d7c5500e",
  },
  lisensiNode: {
    berkas: `LICENSE-node-${NODE_VERSI}.txt`,
    url: `https://raw.githubusercontent.com/nodejs/node/v${NODE_VERSI}/LICENSE`,
    algoritme: "sha256",
    checksum:
      "1566d3e45ef9276ddbf693d9eb7e4fa60d25261c13f9feebb800158294d88cc8",
  },
  caddy: {
    berkas: `caddy-${CADDY_VERSI}.zip`,
    url: `https://github.com/caddyserver/caddy/releases/download/v${CADDY_VERSI}/caddy_${CADDY_VERSI}_windows_amd64.zip`,
    algoritme: "sha512",
    checksum:
      "98753d5d42650383d00619ac70917a217141f9e92314185bf6c1b8b439cfcfdf8393da0ebb4675c8cb3b23d29a19aabe99dc5aca64fa1bfc3a1ba22509b06871",
  },
} as const;

function gagal(pesan: string): never {
  console.error(`\nGagal: ${pesan}`);
  process.exit(1);
}

function jalankan(
  perintah: string,
  args: string[],
  cwd: string,
  env?: NodeJS.ProcessEnv,
): void {
  console.log(`\n$ ${perintah} ${args.join(" ")}`);
  const hasil = spawnSync(perintah, args, { cwd, env, stdio: "inherit" });
  if (hasil.error) gagal(hasil.error.message);
  if (hasil.status !== 0) {
    gagal(
      `"${perintah} ${args.join(" ")}" berhenti dengan kode ${hasil.status}.`,
    );
  }
}

function daftarBerkas(folder: string, awalan = ""): string[] {
  return readdirSync(path.join(folder, awalan), {
    withFileTypes: true,
  }).flatMap((isi) => {
    const relatif = awalan ? `${awalan}/${isi.name}` : isi.name;
    return isi.isDirectory() ? daftarBerkas(folder, relatif) : [relatif];
  });
}

const dalamNodeModules = (relatif: string) =>
  relatif.split("/").includes("node_modules");

/**
 * Berkas yang tidak boleh lolos ke paket rilis: `.env*` (kecuali `.env.example`
 * di akar paket), source `.ts`/`.tsx`, dan source map `.map`.
 */
export function berkasTerlarang(daftar: string[]): string[] {
  return daftar.filter((relatif) => {
    if (relatif === ".env.example" || dalamNodeModules(relatif)) return false;
    const nama = relatif.slice(relatif.lastIndexOf("/") + 1);
    return nama.startsWith(".env") || /\.(ts|tsx|map)$/.test(nama);
  });
}

function berkasEnvPengembang(): string[] {
  return readdirSync(rootDir)
    .filter((nama) => nama.startsWith(".env"))
    .map((nama) => path.join(rootDir, nama));
}

function lingkunganBuild(): NodeJS.ProcessEnv {
  const kosong: Record<string, string> = {};
  for (const berkas of berkasEnvPengembang()) {
    for (const kunci of Object.keys(parseEnv(readFileSync(berkas, "utf8")))) {
      kosong[kunci] = "";
    }
  }
  return {
    ...process.env,
    ...kosong,
    NODE_ENV: "production",
    NEXT_TELEMETRY_DISABLED: "1",
    ARUJI_BUILD_STANDALONE: "1",
  };
}

/** Alamat loopback polos (mis. `http://localhost:3000`) bukan rahasia. */
export function alamatLoopbackPolos(nilai: string): boolean {
  if (!URL.canParse(nilai)) return false;
  const url = new URL(nilai);
  return (
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
    !url.username &&
    !url.password &&
    !url.search
  );
}

function rahasiaPengembang(): Map<string, string> {
  const rahasia = new Map<string, string>();
  for (const berkas of berkasEnvPengembang()) {
    const isi = parseEnv(readFileSync(berkas, "utf8"));
    for (const [kunci, nilai] of Object.entries(isi)) {
      if (
        nilai &&
        nilai.length >= 12 &&
        /TOKEN|PASSWORD|SECRET|_KEY|_URL$/.test(kunci) &&
        !alamatLoopbackPolos(nilai) &&
        !nilai.startsWith("replace-with-") &&
        !nilai.startsWith("ganti-dengan-")
      ) {
        rahasia.set(nilai, `${kunci} (${path.basename(berkas)})`);
      }
    }
  }
  return rahasia;
}

async function unduh(
  cache: string,
  unduhan: (typeof UNDUHAN)[keyof typeof UNDUHAN],
): Promise<string> {
  const tujuan = path.join(cache, unduhan.berkas);
  const cocok = () =>
    createHash(unduhan.algoritme).update(readFileSync(tujuan)).digest("hex") ===
    unduhan.checksum;
  if (existsSync(tujuan) && cocok()) return tujuan;

  console.log(`\nMengunduh ${unduhan.url}`);
  const jawaban = await fetch(unduhan.url);
  if (!jawaban.ok) {
    gagal(`Unduhan ${unduhan.url} menjawab ${jawaban.status}.`);
  }
  writeFileSync(tujuan, Buffer.from(await jawaban.arrayBuffer()));
  if (!cocok()) {
    rmSync(tujuan, { force: true });
    gagal(
      `Checksum ${unduhan.berkas} tidak cocok dengan nilai yang dipatok. Berkasnya dibuang.`,
    );
  }
  return tujuan;
}

function keluaran(perintah: string, args: string[]): string {
  const hasil = spawnSync(perintah, args, { encoding: "utf8" });
  return hasil.status === 0 ? hasil.stdout.trim() : "";
}

async function utama(): Promise<void> {
  if (process.platform !== "win32" || process.arch !== "x64") {
    gagal(
      "Paket Windows hanya bisa dirakit di Windows 64-bit. Untuk Linux, gunakan `bun run image:build`.",
    );
  }

  const { values } = parseArgs({
    args: Bun.argv.slice(2),
    options: { versi: { type: "string" } },
  });
  const paket = JSON.parse(
    readFileSync(path.join(rootDir, "package.json"), "utf8"),
  ) as { version?: string };
  const versi = values.versi ?? paket.version ?? "";
  if (!versiSah(versi)) {
    gagal(
      `Versi "${versi}" tidak sah. Pakai huruf, angka, titik, garis bawah, atau tanda minus, mis. --versi 1.0.0.`,
    );
  }

  const tar = path.join(
    process.env.SystemRoot ?? "C:\\Windows",
    "System32",
    "tar.exe",
  );
  if (!existsSync(tar)) gagal(`${tar} tidak ditemukan.`);

  const cache = path.join(rootDir, "rilis", ".cache");
  mkdirSync(cache, { recursive: true });
  const nodeExe = await unduh(cache, UNDUHAN.node);
  const lisensiNode = await unduh(cache, UNDUHAN.lisensiNode);
  const caddyZip = await unduh(cache, UNDUHAN.caddy);

  writeStaticAssetManifest();

  rmSync(path.join(rootDir, ".next", "standalone"), {
    recursive: true,
    force: true,
  });
  jalankan("bun", ["run", "build"], rootDir, lingkunganBuild());
  if (!existsSync(path.join(rootDir, ".next", "standalone", "server.js"))) {
    gagal("Build tidak menghasilkan .next/standalone/server.js.");
  }

  const nama = `${PRODUCT}-${versi}-windows`;
  const folder = path.join(rootDir, "rilis", nama);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(path.join(folder, "runtime"), { recursive: true });

  const appTujuan = path.join(folder, "app", "web");
  const salin = (dari: string, ke: string) =>
    cpSync(dari, ke, { recursive: true, dereference: true });
  salin(path.join(rootDir, ".next", "standalone"), appTujuan);
  salin(
    path.join(rootDir, ".next", "static"),
    path.join(appTujuan, ".next", "static"),
  );

  // Salin HANYA aset produksi public/ (~20,7 MB), bukan 2+ GB aset mentah.
  const prodAssets = collectProductionAssets(path.join(rootDir, "public"));
  const targetPublic = path.join(appTujuan, "public");
  rmSync(targetPublic, { recursive: true, force: true });
  for (const asset of prodAssets) {
    const dest = path.join(targetPublic, ...asset.relPath.split("/"));
    mkdirSync(path.dirname(dest), { recursive: true });
    copyFileSync(asset.absPath, dest);
  }

  // Bangun template SQLite awal bersih (0 akun pengembang).
  await buildStandaloneTemplateDb(
    path.join(folder, "seed", "aruji-quest-template.db"),
  );

  copyFileSync(nodeExe, path.join(folder, "runtime", "node.exe"));
  copyFileSync(lisensiNode, path.join(folder, "runtime", "LICENSE-node.txt"));
  jalankan(
    tar,
    [
      "-xf",
      caddyZip,
      "-C",
      path.join(folder, "runtime"),
      "caddy.exe",
      "LICENSE",
    ],
    rootDir,
  );
  copyFileSync(
    path.join(folder, "runtime", "LICENSE"),
    path.join(folder, "runtime", "LICENSE-caddy.txt"),
  );
  rmSync(path.join(folder, "runtime", "LICENSE"));

  const deploy = path.join(rootDir, "deploy");
  copyFileSync(path.join(deploy, "Caddyfile"), path.join(folder, "Caddyfile"));
  cpSync(path.join(deploy, "snippets"), path.join(folder, "snippets"), {
    recursive: true,
  });
  for (const entri of readdirSync(path.join(deploy, "windows"), {
    withFileTypes: true,
  })) {
    if (!entri.isFile()) continue;
    copyFileSync(
      path.join(deploy, "windows", entri.name),
      path.join(folder, entri.name),
    );
  }

  // Hapus `.env*` yang mungkin terbawa Next.js lalu periksa ketat.
  for (const relatif of daftarBerkas(folder)) {
    const berkasNama = relatif.slice(relatif.lastIndexOf("/") + 1);
    const isEnv = berkasNama.startsWith(".env") && relatif !== ".env.example";
    if (isEnv && !dalamNodeModules(relatif)) {
      rmSync(path.join(folder, relatif));
    }
  }
  const semua = daftarBerkas(folder);
  const terlarang = berkasTerlarang(semua);
  if (terlarang.length > 0) {
    gagal(
      `Berkas yang tidak boleh ikut paket:\n${terlarang.map((b) => `  ${b}`).join("\n")}`,
    );
  }

  const rahasia = rahasiaPengembang();
  const bocor = new Set<string>();
  for (const relatif of semua) {
    if (relatif.startsWith("runtime/") || relatif.startsWith("seed/")) continue;
    const isi = readFileSync(path.join(folder, relatif));
    for (const [nilai, kunci] of rahasia) {
      if (isi.includes(nilai)) bocor.add(`${relatif}: nilai ${kunci}`);
    }
  }
  if (bocor.size > 0) {
    gagal(
      `Nilai dari .env pengembang ditemukan di dalam paket:\n${[...bocor].map((b) => `  ${b}`).join("\n")}`,
    );
  }

  const versiNode = keluaran(path.join(folder, "runtime", "node.exe"), [
    "--version",
  ]);
  if (versiNode !== `v${NODE_VERSI}`) {
    gagal(`runtime/node.exe melapor "${versiNode}", bukan v${NODE_VERSI}.`);
  }
  const versiCaddy = keluaran(path.join(folder, "runtime", "caddy.exe"), [
    "version",
  ]);
  if (!versiCaddy.startsWith(`v${CADDY_VERSI} `)) {
    gagal(`runtime/caddy.exe melapor "${versiCaddy}", bukan v${CADDY_VERSI}.`);
  }

  const zip = path.join(rootDir, "rilis", `${nama}.zip`);
  rmSync(zip, { force: true });
  jalankan(
    tar,
    ["-a", "-c", "-f", zip, "-C", path.join(rootDir, "rilis"), nama],
    rootDir,
  );
  if (!existsSync(zip) || statSync(zip).size === 0) {
    gagal(`Zip kosong atau tidak terbentuk: ${zip}`);
  }

  console.log(`\nPaket Standalone Windows ${versi} siap dipakai:`);
  console.log(`  ${zip} (${(statSync(zip).size / 1_048_576).toFixed(0)} MB)`);
  console.log(
    `  ${semua.length} berkas (${prodAssets.length} aset produksi), Node ${versiNode}, Caddy v${CADDY_VERSI}`,
  );
  console.log(
    `  Disisir terhadap ${rahasia.size} nilai rahasia dari .env pengembang: bersih.`,
  );
}

if (import.meta.main) await utama();
