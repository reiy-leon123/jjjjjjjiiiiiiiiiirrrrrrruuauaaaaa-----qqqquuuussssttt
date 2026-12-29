/**
 * bun run image:build [--versi 0.1.0]
 *
 * Membangun image Docker standalone Linux (`aruji-quest-web:<versi>`) beserta
 * image proxy Caddy yang terkunci versinya, lalu mengemas satu folder rilis
 * siap pakai di `rilis/aruji-quest-<versi>/`:
 *
 *   aruji-quest-<versi>.tar   image web + caddy (dimuat dengan `docker load`)
 *   docker-compose.yml        konfigurasi compose tanpa :latest
 *   Caddyfile, snippets/      proxy HTTPS & WAF ringan
 *   .env.example              nama image sudah terisi otomatis
 *   siapkan-server.sh         wizard Linux / WSL 2
 *   cadangkan.sh, README.md   skrip backup & panduan pemasangan
 */

import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

const rootDir = path.resolve(import.meta.dir, "..");
const PRODUCT = "aruji-quest";
const WEB_IMAGE_NAME = `${PRODUCT}-web`;

function gagal(pesan: string): never {
  console.error(`\nGagal: ${pesan}`);
  process.exit(1);
}

/** Tag Docker yang sah agar salah ketik tidak menghasilkan nama berkas rusak. */
export function versiSah(versi: string): boolean {
  return /^[0-9A-Za-z][0-9A-Za-z._-]{0,62}$/.test(versi);
}

/**
 * Ambil semua image pihak ketiga dari `deploy/docker-compose.yml` (baris `image:`
 * yang bukan variabel `${...}`).
 */
export function imagePendukung(compose: string): string[] {
  return [
    ...new Set(
      [...compose.matchAll(/^\s*image:\s*(\S+)\s*$/gm)]
        .map((cocok) => cocok[1] as string)
        .filter((nama) => !nama.startsWith("${")),
    ),
  ];
}

/** Isi baris `ARUJI_WEB_IMAGE=` di `deploy/.env.example` dengan tag versi baru. */
export function isiNamaImage(contoh: string, versi: string): string {
  const baris = /^ARUJI_WEB_IMAGE=.*$/m;
  if (!baris.test(contoh)) {
    throw new Error(
      "deploy/.env.example tidak memuat baris ARUJI_WEB_IMAGE=. Nama image tidak bisa diisikan.",
    );
  }
  return contoh.replace(baris, `ARUJI_WEB_IMAGE=${WEB_IMAGE_NAME}:${versi}`);
}

function jalankan(perintah: string, args: string[], cwd: string): void {
  console.log(`\n$ ${perintah} ${args.join(" ")}`);
  const hasil = spawnSync(perintah, args, { cwd, stdio: "inherit" });
  if (hasil.error) {
    const kode = (hasil.error as NodeJS.ErrnoException).code;
    gagal(
      kode === "ENOENT"
        ? "Docker tidak ditemukan. Pasang Docker Desktop atau Docker Engine terlebih dahulu."
        : hasil.error.message,
    );
  }
  if (hasil.status !== 0) {
    gagal(`"${perintah} ${args[0]}" berhenti dengan kode ${hasil.status}.`);
  }
}

function utama(): void {
  const { values } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      versi: { type: "string" },
    },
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

  jalankan("docker", ["version", "--format", "{{.Server.Version}}"], rootDir);

  const webTag = `${WEB_IMAGE_NAME}:${versi}`;
  jalankan("docker", ["build", "--pull", "-t", webTag, "."], rootDir);

  const mapCheck = spawnSync(
    "docker",
    [
      "run",
      "--rm",
      "--entrypoint",
      "sh",
      webTag,
      "-c",
      "find /app -name '*.map' -not -path '*/node_modules/*' -print",
    ],
    { encoding: "utf8" },
  );
  if (mapCheck.status !== 0) {
    gagal(`Pemeriksaan source map pada image ${webTag} gagal dijalankan.`);
  }
  const foundMaps = (mapCheck.stdout ?? "").trim();
  if (foundMaps) {
    gagal(`Image ${webTag} memuat berkas source map (.map):\n${foundMaps}`);
  }

  const deploy = path.join(rootDir, "deploy");
  const pendukung = imagePendukung(
    readFileSync(path.join(deploy, "docker-compose.yml"), "utf8"),
  );
  if (pendukung.length === 0) {
    gagal(
      "deploy/docker-compose.yml tidak memuat image proxy pendukung. Arsip tidak bisa dipasang offline.",
    );
  }
  for (const image of pendukung) jalankan("docker", ["pull", image], rootDir);

  const folder = path.join(rootDir, "rilis", `${PRODUCT}-${versi}`);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });

  const arsip = path.join(folder, `${PRODUCT}-${versi}.tar`);
  jalankan("docker", ["save", "-o", arsip, webTag, ...pendukung], rootDir);

  for (const berkas of [
    "docker-compose.yml",
    "Caddyfile",
    "README.md",
    "cadangkan.sh",
    "siapkan-server.sh",
  ]) {
    copyFileSync(path.join(deploy, berkas), path.join(folder, berkas));
  }
  cpSync(path.join(deploy, "snippets"), path.join(folder, "snippets"), {
    recursive: true,
  });
  writeFileSync(
    path.join(folder, ".env.example"),
    isiNamaImage(
      readFileSync(path.join(deploy, ".env.example"), "utf8"),
      versi,
    ),
    "utf8",
  );

  if (!existsSync(arsip) || statSync(arsip).size === 0) {
    gagal(`Arsip image kosong atau tidak terbentuk: ${arsip}`);
  }
  const ukuranMb = (statSync(arsip).size / 1_048_576).toFixed(0);

  console.log(`\nRilis Linux Docker ${versi} siap dipakai:`);
  console.log(`  ${folder}`);
  console.log(`    ${PRODUCT}-${versi}.tar (${ukuranMb} MB)`);
  for (const image of [webTag, ...pendukung]) console.log(`      ${image}`);
  console.log(
    "    docker-compose.yml, Caddyfile, snippets/, .env.example, siapkan-server.sh, cadangkan.sh, README.md",
  );
}

if (import.meta.main) utama();
