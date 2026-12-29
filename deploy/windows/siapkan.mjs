// Wizard persiapan otomatis Aruji Quest Standalone (Windows tanpa Docker).
//
// Alur kerja:
//   1. Deteksi perangkat, OS, hak Administrator, IP LAN, CGNAT, & port kosong
//   2. Kumpulkan konfigurasi (semua ada bawaan, tinggal tekan Enter)
//   3. Tampilkan RENCANA PERUBAHAN bernomor dan minta konfirmasi [1/2/3]
//   4. Tulis `.env` (otomatis buat BETTER_AUTH_SECRET 32 byte bila kosong),
//      opsional atur Windows Firewall Private & jadwal auto-start/backup harian,
//      lalu simpan laporan ke `HASIL-SIAPKAN.txt` tanpa membocorkan secret.

import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { parseEnvAman, susunLingkungan } from "./mulai.mjs";

const root = path.dirname(fileURLToPath(import.meta.url));
const NAMA_ATURAN_FIREWALL = "Aruji Quest (Caddy HTTPS)";

export function adalahIpv4(host) {
  return /^(\d{1,3}\.){3}\d{1,3}$/.test(host.trim());
}

export function klasifikasiIpHop(ip) {
  const bagian = ip.trim().split(".").map(Number);
  if (
    bagian.length !== 4 ||
    bagian.some((n) => !Number.isInteger(n) || n < 0 || n > 255)
  ) {
    return "tidak_valid";
  }
  const [a, b] = bagian;
  if (a === 100 && b >= 64 && b <= 127) return "cgnat";
  if (a === 10) return "privat";
  if (a === 172 && b >= 16 && b <= 31) return "privat";
  if (a === 192 && b === 168) return "privat";
  if (a === 127 || (a === 169 && b === 254)) return "lokal";
  return "publik";
}

export function analisisJalurCgnat(keluaranTracert) {
  const hops = [];
  for (const baris of keluaranTracert.split(/\r?\n/)) {
    const cocok = baris.match(/^\s*(\d+)\s+.*?(\d{1,3}(?:\.\d{1,3}){3})\s*$/);
    if (cocok) hops.push({ hop: Number(cocok[1]), ip: cocok[2] });
  }
  const hopLuar = hops.filter((h) => h.hop >= 2);
  if (hopLuar.length === 0) {
    return {
      status: "tidak_terdeteksi",
      ringkasan:
        "Tidak dapat dipastikan (offline atau router ISP memblokir ICMP tracert)",
      ipHop2: "",
    };
  }
  for (const h of hopLuar) {
    const jenis = klasifikasiIpHop(h.ip);
    if (jenis === "cgnat" || jenis === "privat") {
      return {
        status: "cgnat",
        ringkasan: `TERDETEKSI CGNAT / Double-NAT (hop ${h.hop}: ${h.ip})`,
        ipHop2: h.ip,
      };
    }
  }
  return {
    status: "publik",
    ringkasan: `Bukan CGNAT (hop ${hopLuar[0].hop} sudah IP publik: ${hopLuar[0].ip})`,
    ipHop2: hopLuar[0].ip,
  };
}

export function pisahHostPort(alamat, portBawaan = 443) {
  const bersih = alamat
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "");
  const cocok = bersih.match(/^(.+):(\d{1,5})$/);
  if (cocok) return { host: cocok[1], port: Number(cocok[2]) };
  return { host: bersih, port: portBawaan };
}

export function gabungHostPort(host, port) {
  return Number(port) === 443 ? host : `${host}:${port}`;
}

export function pilihPortKosong(kandidat, terpakai) {
  for (const port of kandidat) {
    if (!terpakai.has(port)) {
      terpakai.add(port);
      return port;
    }
  }
  let coba = Math.max(...kandidat) + 1;
  while (terpakai.has(coba) && coba < 65000) coba += 1;
  terpakai.add(coba);
  return coba;
}

export function perbaruiIsiEnv(isiAsal, nilaiBaru) {
  const bersih = String(isiAsal ?? "").replace(/^\uFEFF/, "");
  const akhiran = bersih.includes("\r\n") ? "\r\n" : "\n";
  const sisa = new Map(Object.entries(nilaiBaru));
  const barisHasil = bersih.split(/\r?\n/).map((baris) => {
    const cocok = baris.match(/^\s*([A-Z0-9_]+)\s*=/);
    if (!cocok) return baris;
    const kunci = cocok[1];
    if (!sisa.has(kunci)) return baris;
    const nilai = sisa.get(kunci);
    sisa.delete(kunci);
    return `${kunci}=${nilai}`;
  });
  for (const [kunci, nilai] of sisa) {
    barisHasil.push(`${kunci}=${nilai}`);
  }
  return barisHasil.join(akhiran).replace(/(\r?\n)*$/, akhiran);
}

export function formatRencana(rencana) {
  const garis = "=".repeat(70);
  const out = [
    garis,
    "RENCANA PERUBAHAN YANG AKAN DIJALANKAN",
    garis,
    `Perangkat : ${rencana.infoPerangkat.hostname} (${rencana.infoPerangkat.osLabel} / ${rencana.infoPerangkat.arch})`,
    `Hak akses : ${rencana.infoPerangkat.isAdmin ? "Administrator" : "User biasa (langkah sistem dilewati)"}`,
    ...(rencana.infoPerangkat.cgnat
      ? [`Jaringan  : ${rencana.infoPerangkat.cgnat.ringkasan}`]
      : []),
    "",
    "1. Buat/perbarui berkas .env:",
    `   - Alamat aplikasi   : https://${rencana.alamatWeb}`,
    `   - Mode TLS          : ${rencana.tls}`,
    `   - Database          : ${rencana.databaseUrl || "SQLite lokal data\\aruji-quest.db"}`,
    `   - Aset R2           : ${rencana.assetBaseUrl || "aset lokal bawaan paket"}`,
    `   - Port internal web : ${rencana.portWeb}`,
    `   - Mode WAF Caddy    : ${rencana.wafMode}`,
    `   - BETTER_AUTH_SECRET: ${rencana.pakaiSecretLama ? "pertahankan secret yang sudah ada di .env" : "buat secret acak baru (32 byte)"}`,
    `2. Windows Defender Firewall : ${
      !rencana.infoPerangkat.isAdmin
        ? "DILEWATI (butuh Run as administrator)"
        : rencana.mauFirewall
          ? `BUKA inbound TCP ${rencana.portHttps} (profil Private saja)`
          : "DILEWATI (pilihan pengguna)"
    }`,
    `3. Auto-start & backup 02.00 : ${
      !rencana.infoPerangkat.isAdmin
        ? "DILEWATI (butuh Run as administrator)"
        : rencana.mauPasangOtomatis
          ? "DAFTARKAN ke Windows Task Scheduler"
          : "DILEWATI (pilihan pengguna)"
    }`,
    garis,
  ];
  return out.join("\r\n");
}

export function formatLaporan(data, { sertakanRahasia = false } = {}) {
  const garis = "=".repeat(70);
  const sub = "-".repeat(70);
  const out = [];

  out.push(garis);
  out.push("LAPORAN PERSIAPAN OTOMATIS - ARUJI QUEST (WINDOWS STANDALONE)");
  out.push(garis);
  if (data.infoPerangkat) {
    out.push(
      `Perangkat : ${data.infoPerangkat.hostname} (${data.infoPerangkat.osLabel} / ${data.infoPerangkat.arch})`,
    );
    out.push(
      `Hak akses : ${data.infoPerangkat.isAdmin ? "Administrator" : "User biasa"}`,
    );
    if (data.infoPerangkat.cgnat) {
      out.push(`Jaringan  : ${data.infoPerangkat.cgnat.ringkasan}`);
    }
  }
  out.push("");
  out.push("1. RINGKASAN STATUS");
  out.push(sub);
  for (const item of data.langkah) {
    const label =
      item.status === "berhasil"
        ? "[BERHASIL]"
        : item.status === "gagal"
          ? "[GAGAL]   "
          : "[DILEWATI]";
    out.push(`${label} ${item.nama}`);
    if (item.detail) out.push(`           ${item.detail}`);
  }
  out.push("");
  out.push("2. KONFIGURASI AKTIF");
  out.push(sub);
  out.push(`- Berkas konfigurasi : ${data.berkasEnv}`);
  if (data.cadanganEnv) out.push(`- Cadangan .env lama : ${data.cadanganEnv}`);
  out.push(`- Alamat aplikasi    : https://${data.konfig.alamatWeb}`);
  out.push(`- Mode TLS           : ${data.konfig.tls}`);
  out.push(
    `- Database           : ${data.konfig.databaseUrl || "SQLite lokal data\\aruji-quest.db"}`,
  );
  out.push(
    `- Aset R2            : ${data.konfig.assetBaseUrl || "aset lokal bawaan paket"}`,
  );
  out.push(`- Port internal web  : ${data.konfig.portWeb}`);
  out.push(`- Mode WAF Caddy     : ${data.konfig.wafMode}`);
  out.push(
    `- BETTER_AUTH_SECRET : ${
      sertakanRahasia
        ? data.konfig.authSecret
        : "(tersimpan di berkas .env - jangan dibagikan)"
    }`,
  );
  out.push(`- Aturan Firewall    : ${data.statusSistem.firewall}`);
  out.push(`- Jadwal otomatis    : ${data.statusSistem.jadwal}`);
  out.push("");
  out.push("3. LANGKAH BERIKUTNYA");
  out.push(sub);
  out.push(
    `1. Jalankan Mulai.cmd, tunggu ~5 detik, lalu buka: https://${data.konfig.alamatWeb}`,
  );
  out.push("2. Daftar akun pertama melalui /register dan buat karakter.");
  if (data.infoPerangkat?.cgnat?.status !== "publik") {
    out.push(
      "3. KONEKSI CGNAT / TANPA IP PUBLIK:\n" +
        "   - Akses LAN tetap normal. Untuk akses dari luar jaringan, gunakan\n" +
        `     Cloudflare Tunnel menuju http://127.0.0.1:${data.konfig.portWeb} atau Tailscale (lihat README.md).`,
    );
  }
  out.push(
    "   Bila ada kendala: jalankan runtime\\node.exe mulai.mjs --periksa dan cek folder log\\.",
  );
  out.push(garis);

  return `${out.join("\n").replace(/\r?\n/g, "\r\n")}\r\n`;
}

function deteksiIpLan() {
  const daftar = [];
  for (const [nama, alamatList] of Object.entries(os.networkInterfaces())) {
    if (!alamatList) continue;
    const lower = nama.toLowerCase();
    const virtual =
      lower.includes("vethernet") ||
      lower.includes("wsl") ||
      lower.includes("hyper-v") ||
      lower.includes("virtual") ||
      lower.includes("vmware") ||
      lower.includes("docker") ||
      lower.includes("loopback");
    for (const info of alamatList) {
      if (info.family !== "IPv4" || info.internal) continue;
      if (info.address.startsWith("169.254.")) continue;
      daftar.push({ ip: info.address, virtual });
    }
  }
  daftar.sort((a, b) => Number(a.virtual) - Number(b.virtual));
  return daftar[0]?.ip ?? "localhost";
}

function cekPortTerpakai(port) {
  return new Promise((selesai) => {
    const soket = net.connect({ port, host: "127.0.0.1" });
    const jawab = (terpakai) => {
      soket.destroy();
      selesai(terpakai);
    };
    soket.setTimeout(600);
    soket.once("connect", () => jawab(true));
    soket.once("error", () => jawab(false));
    soket.once("timeout", () => jawab(false));
  });
}

function jalankanPowerShell(perintah) {
  const hasil = spawnSync(
    "powershell",
    ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", perintah],
    { encoding: "utf8" },
  );
  return {
    ok: !hasil.error && hasil.status === 0,
    stdout: (hasil.stdout ?? "").trim(),
    stderr: (hasil.stderr ?? hasil.error?.message ?? "").trim(),
  };
}

function apakahAdminWindows() {
  if (process.platform !== "win32") return false;
  const cek = jalankanPowerShell(
    "([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)",
  );
  return cek.ok && cek.stdout.toLowerCase() === "true";
}

function deteksiCgnatWindows() {
  if (process.platform !== "win32") {
    return {
      status: "tidak_terdeteksi",
      ringkasan: "Tidak diperiksa di luar Windows",
      ipHop2: "",
    };
  }
  const hasil = spawnSync(
    "tracert",
    ["-d", "-h", "3", "-w", "800", "8.8.8.8"],
    { encoding: "utf8", timeout: 6000 },
  );
  return analisisJalurCgnat(hasil.stdout ?? "");
}

async function tanya(rl, pertanyaan, bawaan) {
  const label = bawaan !== undefined ? ` [${bawaan}]` : "";
  const jawaban = (await rl.question(`${pertanyaan}${label}: `)).trim();
  return jawaban === "" && bawaan !== undefined ? String(bawaan) : jawaban;
}

async function tanyaYaTidak(rl, pertanyaan, bawaanYa = true) {
  const petunjuk = bawaanYa ? "Y/t" : "y/T";
  const jawaban = (await rl.question(`${pertanyaan} [${petunjuk}]: `))
    .trim()
    .toLowerCase();
  if (!jawaban) return bawaanYa;
  return jawaban === "y" || jawaban === "ya" || jawaban === "yes";
}

async function utama() {
  const modeOtomatis = process.argv.includes("--otomatis");
  const berkasEnv = path.join(root, ".env");
  const berkasContoh = path.join(root, ".env.example");

  console.log(
    "======================================================================",
  );
  console.log("WIZARD PERSIAPAN OTOMATIS - ARUJI QUEST (WINDOWS STANDALONE)");
  console.log(
    "======================================================================",
  );

  const isAdmin = apakahAdminWindows();
  const ipTerdeteksi = deteksiIpLan();
  const infoPerangkat = {
    hostname: os.hostname(),
    osLabel: `${os.version ? os.version() : os.type()} (${os.release()})`,
    arch: os.arch(),
    isAdmin,
    cgnat: deteksiCgnatWindows(),
  };

  const portSibuk = new Set();
  await Promise.all(
    [443, 9443, 9445, 10443, 3000, 3010, 3100].map(async (p) => {
      if (await cekPortTerpakai(p)) portSibuk.add(p);
    }),
  );

  console.log(`  - Komputer  : ${infoPerangkat.hostname}`);
  console.log(`  - Hak akses : ${isAdmin ? "Administrator" : "User biasa"}`);
  console.log(`  - IP LAN    : ${ipTerdeteksi}`);
  console.log(`  - Cek CGNAT : ${infoPerangkat.cgnat.ringkasan}`);

  const isiLama = existsSync(berkasEnv)
    ? parseEnvAman(readFileSync(berkasEnv, "utf8"))
    : {};
  const templateDasar = existsSync(berkasEnv)
    ? readFileSync(berkasEnv, "utf8")
    : existsSync(berkasContoh)
      ? readFileSync(berkasContoh, "utf8")
      : [
          "ARUJI_SITE_ADDRESS=localhost",
          "ARUJI_TLS=internal",
          "BETTER_AUTH_SECRET=",
          "BETTER_AUTH_URL=",
          "ARUJI_PORT_WEB=3000",
          "ARUJI_WAF_MODE=On",
          "TURSO_DATABASE_URL=",
          "TURSO_AUTH_TOKEN=",
          "NEXT_PUBLIC_ASSET_BASE_URL=",
        ].join("\r\n");

  const terpakai = new Set(portSibuk);
  const lama = isiLama.ARUJI_SITE_ADDRESS
    ? pisahHostPort(isiLama.ARUJI_SITE_ADDRESS, 443)
    : null;
  const hostDefault = lama?.host || ipTerdeteksi;
  const portHttpsDefault = pilihPortKosong(
    lama ? [lama.port, 9443, 443, 9445, 10443] : [443, 9443, 9445, 10443],
    terpakai,
  );
  const portWebInt = pilihPortKosong([3000, 3010, 3100], terpakai);

  const databaseUrl = isiLama.TURSO_DATABASE_URL?.trim() || "";
  const databaseToken = isiLama.TURSO_AUTH_TOKEN?.trim() || "";
  const wafMode = isiLama.ARUJI_WAF_MODE?.trim() || "On";
  const secretLama = isiLama.BETTER_AUTH_SECRET?.trim() || "";
  const pakaiSecretLama =
    secretLama.length >= 32 && !secretLama.includes("ganti-dengan");

  let hostWeb = hostDefault;
  let portHttps = portHttpsDefault;
  let tls = isiLama.ARUJI_TLS?.trim() || "internal";
  let assetBaseUrl = isiLama.NEXT_PUBLIC_ASSET_BASE_URL?.trim() || "";
  let mauFirewall = isAdmin;
  let mauPasangOtomatis = isAdmin;

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    if (!modeOtomatis) {
      let disetujui = false;
      while (!disetujui) {
        console.log("\nTekan Enter untuk menerima nilai bawaan [ ].\n");
        const inputHost = (
          await tanya(
            rl,
            "1. Alamat IP LAN, localhost, atau domain Aruji Quest",
            hostDefault,
          )
        )
          .replace(/^https?:\/\//i, "")
          .replace(/\/.*$/, "");
        const pisah = pisahHostPort(inputHost, portHttpsDefault);
        hostWeb = pisah.host;

        const portMasukan = Number(
          await tanya(rl, "2. Port HTTPS (bawaan 443 / 9443)", pisah.port),
        );
        portHttps =
          Number.isInteger(portMasukan) &&
          portMasukan >= 1 &&
          portMasukan <= 65535
            ? portMasukan
            : pisah.port;

        if (!adalahIpv4(hostWeb) && hostWeb !== "localhost") {
          tls = await tanya(
            rl,
            "3. Sertifikat HTTPS ('internal' untuk LAN/Tunnel, atau email untuk domain publik)",
            tls,
          );
        } else {
          tls = "internal";
        }

        assetBaseUrl = await tanya(
          rl,
          "4. URL aset Cloudflare R2 (kosongkan untuk memakai aset lokal bawaan)",
          assetBaseUrl,
        );

        if (isAdmin) {
          mauFirewall = await tanyaYaTidak(
            rl,
            `5. Atur Windows Firewall (buka inbound TCP ${portHttps} di jaringan Private)?`,
            true,
          );
          mauPasangOtomatis = await tanyaYaTidak(
            rl,
            "6. Daftarkan auto-start saat Windows menyala + backup harian jam 02.00?",
            true,
          );
        }

        console.log(
          `\n${formatRencana({
            infoPerangkat,
            alamatWeb: gabungHostPort(hostWeb, portHttps),
            portHttps,
            tls,
            databaseUrl,
            assetBaseUrl,
            portWeb: portWebInt,
            wafMode,
            pakaiSecretLama,
            mauFirewall,
            mauPasangOtomatis,
          })}\n`,
        );
        console.log("  [1] Ya, jalankan semua sekarang");
        console.log("  [2] Ulangi pengaturan dari awal");
        console.log("  [3] Keluar (batal, tidak ada yang diubah)");
        const pilihan =
          (await rl.question("Pilihan [1/2/3] [1]: ")).trim() || "1";
        if (pilihan === "1") disetujui = true;
        else if (pilihan === "3") {
          console.log("\nDibatalkan. Tidak ada yang diubah.");
          return;
        }
      }
    }
  } finally {
    rl.close();
  }

  const alamatWeb = gabungHostPort(hostWeb, portHttps);
  const authSecret = pakaiSecretLama
    ? secretLama
    : randomBytes(32).toString("base64url");

  const langkah = [];
  let cadanganEnv = "";
  const statusSistem = {
    firewall: "Belum diubah",
    jadwal: "Belum diubah",
  };

  try {
    if (existsSync(berkasEnv)) {
      const cap = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      cadanganEnv = path.join(root, `.env.bak-${cap}`);
      copyFileSync(berkasEnv, cadanganEnv);
    }
    const isiEnvBaru = perbaruiIsiEnv(templateDasar, {
      ARUJI_SITE_ADDRESS: alamatWeb,
      ARUJI_TLS: tls,
      BETTER_AUTH_SECRET: authSecret,
      BETTER_AUTH_URL: `https://${alamatWeb}`,
      ARUJI_PORT_WEB: String(portWebInt),
      ARUJI_WAF_MODE: wafMode,
      TURSO_DATABASE_URL: databaseUrl,
      TURSO_AUTH_TOKEN: databaseToken,
      NEXT_PUBLIC_ASSET_BASE_URL: assetBaseUrl,
    });
    writeFileSync(berkasEnv, isiEnvBaru, "utf8");

    const cek = susunLingkungan(parseEnvAman(isiEnvBaru), root);
    if (cek.masalah.length > 0) {
      langkah.push({
        nama: "Membuat & memeriksa berkas .env",
        status: "gagal",
        detail: cek.masalah.join(" | "),
      });
    } else {
      langkah.push({
        nama: "Membuat & memeriksa berkas .env",
        status: "berhasil",
        detail: `Alamat: https://${alamatWeb}, port internal: ${portWebInt}.`,
      });
    }
  } catch (galat) {
    langkah.push({
      nama: "Membuat & memeriksa berkas .env",
      status: "gagal",
      detail: galat instanceof Error ? galat.message : String(galat),
    });
  }

  if (!isAdmin) {
    langkah.push({
      nama: "Mengatur Windows Defender Firewall",
      status: "dilewati",
      detail:
        "Butuh hak Administrator (klik kanan Siapkan.cmd -> Run as administrator).",
    });
    statusSistem.firewall = "Dilewati (bukan Administrator)";
  } else if (!mauFirewall) {
    langkah.push({
      nama: "Mengatur Windows Defender Firewall",
      status: "dilewati",
      detail: "Dipilih dilewati oleh pengguna.",
    });
    statusSistem.firewall = "Dilewati oleh pengguna";
  } else {
    const ps = `
      $ErrorActionPreference = 'Stop';
      $nama = '${NAMA_ATURAN_FIREWALL}';
      if (Get-NetFirewallRule -DisplayName $nama -ErrorAction SilentlyContinue) { Remove-NetFirewallRule -DisplayName $nama | Out-Null }
      New-NetFirewallRule -DisplayName $nama -Direction Inbound -Protocol TCP -LocalPort ${portHttps} -Action Allow -Profile Private | Out-Null;
      Write-Output "TCP ${portHttps} (Private)"
    `;
    const fw = jalankanPowerShell(ps);
    if (fw.ok) {
      langkah.push({
        nama: "Mengatur Windows Defender Firewall",
        status: "berhasil",
        detail: `Aturan "${NAMA_ATURAN_FIREWALL}" dibuka untuk ${fw.stdout}.`,
      });
      statusSistem.firewall = `Aktif (TCP ${portHttps}, Private)`;
    } else {
      langkah.push({
        nama: "Mengatur Windows Defender Firewall",
        status: "gagal",
        detail: fw.stderr || "Gagal mengatur Firewall.",
      });
      statusSistem.firewall = "Gagal diatur";
    }
  }

  if (!isAdmin) {
    langkah.push({
      nama: "Mendaftarkan auto-start & backup harian 02.00",
      status: "dilewati",
      detail: "Butuh hak Administrator.",
    });
    statusSistem.jadwal = "Dilewati (bukan Administrator)";
  } else if (!mauPasangOtomatis) {
    langkah.push({
      nama: "Mendaftarkan auto-start & backup harian 02.00",
      status: "dilewati",
      detail: "Dipilih dilewati oleh pengguna.",
    });
    statusSistem.jadwal = "Dilewati oleh pengguna";
  } else {
    const pasang = spawnSync(
      "cmd.exe",
      ["/c", path.join(root, "Pasang-otomatis.cmd")],
      { cwd: root, input: "\r\n", encoding: "utf8" },
    );
    if (!pasang.error && pasang.status === 0) {
      langkah.push({
        nama: "Mendaftarkan auto-start & backup harian 02.00",
        status: "berhasil",
        detail: "Task Scheduler Aruji Quest & backup 02.00 aktif.",
      });
      statusSistem.jadwal = "Aktif di Task Scheduler";
    } else {
      langkah.push({
        nama: "Mendaftarkan auto-start & backup harian 02.00",
        status: "gagal",
        detail:
          "Jalankan Pasang-otomatis.cmd secara manual sebagai Administrator.",
      });
      statusSistem.jadwal = "Gagal didaftarkan";
    }
  }

  const dataLaporan = {
    infoPerangkat,
    berkasEnv,
    cadanganEnv,
    konfig: {
      alamatWeb,
      tls,
      databaseUrl,
      assetBaseUrl,
      portWeb: portWebInt,
      wafMode,
      authSecret,
    },
    langkah,
    statusSistem,
  };

  const laporanLayar = formatLaporan(dataLaporan, { sertakanRahasia: false });
  const laporanBerkas = formatLaporan(dataLaporan, { sertakanRahasia: false });
  writeFileSync(path.join(root, "HASIL-SIAPKAN.txt"), laporanBerkas, "utf8");
  console.log(`\n${laporanLayar}`);
  console.log(`Laporan disimpan ke: ${path.join(root, "HASIL-SIAPKAN.txt")}`);
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await utama();
}
