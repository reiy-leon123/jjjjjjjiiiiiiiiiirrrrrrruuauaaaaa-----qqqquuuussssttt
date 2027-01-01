import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseEnvAman, susunLingkungan } from "../deploy/windows/mulai.mjs";
import {
  analisisJalurCgnat,
  formatLaporan,
  formatRencana,
  perbaruiIsiEnv,
  pilihPortKosong,
} from "../deploy/windows/siapkan.mjs";
import { imagePendukung, isiNamaImage, versiSah } from "./build-images";
import { alamatLoopbackPolos, berkasTerlarang } from "./build-paket";
import { parseTursoProdEnv } from "./db-prod";
import {
  collectProductionAssets,
  isExcludedRawPublicPath,
} from "./lib/production-assets";
import { parseResetPasswordArgs } from "./reset-password";

const rootDir = path.resolve(import.meta.dir, "..");
const read = (rel: string) => readFileSync(path.join(rootDir, rel), "utf8");

describe("konfigurasi standalone Windows/Linux & persiapan Cloudflare R2", () => {
  test("filter aset produksi mengecualikan aset mentah dan hanya membawa aset teroptimasi", () => {
    expect(isExcludedRawPublicPath("audio/raw/bgm.wav")).toBe(true);
    expect(isExcludedRawPublicPath("monsters/aekashics/slime.png")).toBe(true);
    expect(isExcludedRawPublicPath("backgrounds/PSD/scene.psd")).toBe(true);
    expect(isExcludedRawPublicPath("items/weapon/sword.png")).toBe(true);
    expect(isExcludedRawPublicPath("monsters/n5/boss-minotaur.webp")).toBe(
      false,
    );
    expect(isExcludedRawPublicPath("assets/audio/bgm-hub.mp3")).toBe(false);
    expect(isExcludedRawPublicPath("assets/audio/ja/kana-a.mp3")).toBe(false);

    const prod = collectProductionAssets(path.join(rootDir, "public"));
    expect(prod.length).toBeGreaterThanOrEqual(800);
    expect(
      prod.every(
        (item) =>
          !item.relPath.startsWith("audio/raw/") &&
          !item.relPath.includes("aekashics") &&
          !item.relPath.endsWith(".psd"),
      ),
    ).toBe(true);
  }, 15_000);

  test("versiSah, isiNamaImage, dan berkasTerlarang menegakkan keamanan paket rilis", () => {
    expect(versiSah("0.1.0")).toBe(true);
    expect(versiSah("1.2.3-rc.1")).toBe(true);
    expect(versiSah("../jahat")).toBe(false);
    expect(versiSah("")).toBe(false);

    const contoh = read("deploy/.env.example");
    const hasil = isiNamaImage(contoh, "1.4.0");
    expect(hasil).toContain("ARUJI_WEB_IMAGE=aruji-quest-web:1.4.0");

    expect(
      berkasTerlarang([
        ".env.example",
        "app/web/server.js",
        "app/web/node_modules/foo/index.ts",
        "app/web/.env.local",
        "app/web/src/page.tsx",
        "app/web/.next/static/app.js.map",
      ]),
    ).toEqual([
      "app/web/.env.local",
      "app/web/src/page.tsx",
      "app/web/.next/static/app.js.map",
    ]);

    expect(alamatLoopbackPolos("http://localhost:3000")).toBe(true);
    expect(alamatLoopbackPolos("ws://127.0.0.1:8787")).toBe(true);
    expect(
      alamatLoopbackPolos(
        "libsql://database-purple-zebra.aws-us-east-1.turso.io",
      ),
    ).toBe(false);
  });

  test("docker-compose.yml, Dockerfile, dan Caddyfile menjaga seluruh invarian keamanan", () => {
    const compose = read("deploy/docker-compose.yml");
    const activeCompose = compose
      .split(/\r?\n/)
      .filter((line) => !line.trimStart().startsWith("#"))
      .join("\n");
    expect(activeCompose).not.toContain(":latest");
    expect(activeCompose).not.toContain("docker.sock");
    expect(imagePendukung(compose)).toContain("caddy:2.11.9-alpine");
    expect(compose).toContain("file:/var/lib/aruji/db/aruji-quest.db");

    const dockerfile = read("Dockerfile");
    expect(dockerfile).not.toContain(":latest");
    expect(dockerfile).toContain("ARUJI_BUILD_STANDALONE=1");
    expect(dockerfile).toContain("aruji-quest-template.db");
    expect(dockerfile).toContain("USER node");

    const caddyfile = read("deploy/Caddyfile");
    expect(caddyfile).toContain("default_sni {$ARUJI_SITE_HOST}");
    expect(caddyfile).toContain("skip_install_trust");
    expect(caddyfile).toContain("admin off");
    const idxRedirect = caddyfile.indexOf("http_redirect");
    const idxTls = caddyfile.indexOf("\t\t\ttls");
    expect(idxRedirect).toBeGreaterThan(-1);
    expect(idxTls).toBeGreaterThan(idxRedirect);
    expect(caddyfile).toContain("/.env");
    expect(caddyfile).toContain("/.git");
    expect(caddyfile).toContain('respond "" 404');

    const wafSnippet = read("deploy/snippets/site-waf.caddy");
    expect(wafSnippet).toContain("max_size 2MB");
    expect(wafSnippet).toContain('respond "" 403');
  });

  test("seluruh skrip shell Linux memakai akhiran baris LF murni (tanpa CRLF)", () => {
    for (const rel of [
      "deploy/docker-entrypoint.sh",
      "deploy/cadangkan.sh",
      "deploy/siapkan-server.sh",
    ]) {
      expect(existsSync(path.join(rootDir, rel))).toBe(true);
      expect(read(rel).includes("\r")).toBe(false);
    }
  });

  test("peluncur Windows mulai.mjs memvalidasi BETTER_AUTH_SECRET & menyusun lingkungan aman", () => {
    const gagalSecret = susunLingkungan(
      {
        ARUJI_SITE_ADDRESS: "localhost",
        BETTER_AUTH_SECRET: "pendek",
      },
      "C:\\ArujiQuest",
    );
    expect(gagalSecret.masalah.length).toBeGreaterThan(0);

    const valid = susunLingkungan(
      {
        ARUJI_SITE_ADDRESS: "192.168.1.25:9443",
        ARUJI_TLS: "internal",
        BETTER_AUTH_SECRET: "rahasia-uji-32-karakter-lebih-panjang-12345",
        ARUJI_WAF_MODE: "On",
      },
      "C:\\ArujiQuest",
    );
    expect(valid.masalah).toHaveLength(0);
    expect(valid.memakaiBerkas).toBe(true);
    expect(valid.web.BETTER_AUTH_URL).toBe("https://192.168.1.25:9443");
    expect(valid.web.TURSO_DATABASE_URL).toBe(
      "file:C:/ArujiQuest/data/aruji-quest.db",
    );
    expect(valid.proxy.ARUJI_SITE_HOST).toBe("192.168.1.25");
    expect(valid.proxy.ARUJI_CADDY_SNIPPET_DIR).toBe("C:/ArujiQuest/snippets");

    const denganBom = parseEnvAman(
      "\uFEFFARUJI_SITE_ADDRESS=localhost\r\nARUJI_TLS=internal\r\n",
    );
    expect(denganBom.ARUJI_SITE_ADDRESS).toBe("localhost");
  });

  test("wizard Windows siapkan.mjs memilih port kosong dan tidak membocorkan secret ke berkas laporan", () => {
    const terpakai = new Set([443, 3000]);
    expect(pilihPortKosong([443, 9443, 9445], terpakai)).toBe(9443);
    expect(pilihPortKosong([3000, 3010, 3100], terpakai)).toBe(3010);

    const updated = perbaruiIsiEnv(read("deploy/windows/.env.example"), {
      ARUJI_SITE_ADDRESS: "192.168.1.10:9443",
      BETTER_AUTH_SECRET: "rahasia-super-aman-yang-tidak-boleh-bocor-1234",
    });
    expect(updated).toContain("ARUJI_SITE_ADDRESS=192.168.1.10:9443");

    const cgnat = analisisJalurCgnat(
      "  1     1 ms     1 ms     1 ms  192.168.1.1\r\n  2     8 ms     8 ms     8 ms  100.64.20.1\r\n",
    );
    expect(cgnat.status).toBe("cgnat");

    const infoPerangkat = {
      hostname: "PC-ARUJI",
      osLabel: "Windows 11",
      arch: "x64",
      isAdmin: true,
      cgnat,
    };
    const rencana = formatRencana({
      infoPerangkat,
      alamatWeb: "192.168.1.10:9443",
      portHttps: 9443,
      tls: "internal",
      databaseUrl: "",
      assetBaseUrl: "",
      portWeb: 3010,
      wafMode: "On",
      pakaiSecretLama: false,
      mauFirewall: true,
      mauPasangOtomatis: true,
    });
    expect(rencana).toContain("PC-ARUJI");
    expect(rencana).toContain("BUKA inbound TCP 9443");

    const laporanBerkas = formatLaporan(
      {
        infoPerangkat,
        berkasEnv: "C:\\ArujiQuest\\.env",
        cadanganEnv: "",
        konfig: {
          alamatWeb: "192.168.1.10:9443",
          tls: "internal",
          databaseUrl: "",
          assetBaseUrl: "",
          portWeb: 3010,
          wafMode: "On",
          authSecret: "rahasia-super-aman-yang-tidak-boleh-bocor-1234",
        },
        langkah: [{ nama: "Tulis .env", status: "berhasil", detail: "OK" }],
        statusSistem: { firewall: "Aktif", jadwal: "Aktif" },
      },
      { sertakanRahasia: false },
    );
    expect(laporanBerkas).not.toContain(
      "rahasia-super-aman-yang-tidak-boleh-bocor-1234",
    );
    expect(laporanBerkas).toContain("TERDETEKSI CGNAT");
  });

  test("next.config.ts memakai sakelar ARUJI_BUILD_STANDALONE dan deploy/r2/cors.json valid", () => {
    const nextCfg = read("next.config.ts");
    expect(nextCfg).toContain("ARUJI_BUILD_STANDALONE");
    expect(nextCfg).toContain('output: "standalone"');

    const cors = JSON.parse(read("deploy/r2/cors.json")) as {
      rules?: Array<{
        allowed?: {
          methods?: string[];
          origins?: string[];
        };
      }>;
    };
    expect(Array.isArray(cors.rules)).toBe(true);
    expect(cors.rules?.[0]?.allowed?.methods).toContain("GET");
    expect(cors.rules?.[0]?.allowed?.methods).toContain("HEAD");
  });

  test("parseTursoProdEnv mewajibkan URL libsql:// & token valid serta menangani BOM", () => {
    const valid = parseTursoProdEnv(
      '\uFEFFTURSO_DATABASE_URL="libsql://aruji-prod.turso.io"\r\nTURSO_AUTH_TOKEN="eyJhbGciOiJFZERTQSJ9.demo"\r\n',
    );
    expect(valid.url).toBe("libsql://aruji-prod.turso.io");
    expect(valid.hostLabel).toBe("aruji-prod.turso.io");

    expect(() =>
      parseTursoProdEnv(
        'TURSO_DATABASE_URL="file:./aruji-quest.db"\nTURSO_AUTH_TOKEN="abc"',
      ),
    ).toThrow("libsql://");
    expect(() =>
      parseTursoProdEnv(
        'TURSO_DATABASE_URL="libsql://aruji-prod.turso.io"\nTURSO_AUTH_TOKEN=""',
      ),
    ).toThrow("TURSO_AUTH_TOKEN");
  });

  test("variabel opsional Resend & Google OAuth terpasang kosong secara aman di Standalone", () => {
    const compose = read("deploy/docker-compose.yml");
    const envLinux = read("deploy/.env.example");
    const envWin = read("deploy/windows/.env.example");

    for (const key of [
      "RESEND_API_KEY",
      "EMAIL_FROM",
      "EMAIL_RESET_REQUIRED",
      "GOOGLE_CLIENT_ID",
      "GOOGLE_CLIENT_SECRET",
    ]) {
      expect(compose).toContain(`${key}=\${${key}:-}`);
      expect(envLinux).toContain(`${key}=`);
      expect(envWin).toContain(`${key}=`);
    }

    const susunan = susunLingkungan(
      {
        ARUJI_SITE_ADDRESS: "localhost",
        BETTER_AUTH_SECRET: "rahasia-uji-32-karakter-lebih-panjang-12345",
      },
      "C:\\ArujiQuest",
    );
    expect(susunan.web.RESEND_API_KEY).toBe("");
    expect(susunan.web.GOOGLE_CLIENT_ID).toBe("");
    expect(susunan.web.GOOGLE_CLIENT_SECRET).toBe("");
  });

  test("parseResetPasswordArgs memvalidasi opsi CLI admin reset password", () => {
    expect(
      parseResetPasswordArgs([
        "--email",
        "Player@Example.COM",
        "--prod",
        "--password-stdin",
      ]),
    ).toEqual({
      email: "player@example.com",
      prod: true,
      passwordStdin: true,
      help: false,
    });
    expect(parseResetPasswordArgs(["--email=test@aruji.id"])).toEqual({
      email: "test@aruji.id",
      prod: false,
      passwordStdin: false,
      help: false,
    });
    expect(() => parseResetPasswordArgs(["--email"])).toThrow("--email");
    expect(() => parseResetPasswordArgs(["--unknown"])).toThrow(
      "tidak dikenal",
    );
  });
});
