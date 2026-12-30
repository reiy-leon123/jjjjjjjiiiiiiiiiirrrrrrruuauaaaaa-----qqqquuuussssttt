---
name: deploy-r2-dan-standalone
description: >-
  Runbook dan cheatsheet operasional untuk sinkronisasi aset Cloudflare R2 (assets.aruji-quest.web.id),
  pengelolaan DNS/Cache Cloudflare + Vercel, push/seed database Turso produksi (.env.turso),
  deploy Worker multiplayer (mp-server/), serta build rilis Standalone Windows (.zip) dan Linux/WSL 2 Docker (.tar).
  Gunakan saat user meminta sinkronisasi aset R2, troubleshooting DNS/CORS/cache produksi,
  update skema/data ke Turso produksi, atau merakit paket standalone.
---

# Runbook Deploy: Cloudflare R2, Turso Produksi, & Standalone

## 1. Sinkronisasi Aset ke Cloudflare R2 (`aruji-quest`)

5 folder aset produksi (`public/assets/audio/`, `public/backgrounds/`, `public/character/`, `public/items/`, `public/monsters/`) dikecualikan di `.vercelignore`, namun tetap dipertahankan di Git/lokal untuk dev dan paket standalone.

### Urutan Wajib Saat Menambah/Mengubah Aset di `public/`
1. Pastikan seluruh path aset baru di `src/` melewati `resolveAssetUrl()` (`src/lib/asset-url.ts`).
2. Perbarui manifest statis dan sinkronkan ke R2:
   ```powershell
   bun run assets:manifest
   bun run r2:sync -- --bucket aruji-quest
   ```
3. Bila menimpa berkas dengan **nama file yang sama**, lakukan **Purge Cache** untuk URL tersebut di Dashboard Cloudflare karena Cache Rule R2 meng-cache 1 bulan (`max-age=2678400`).

### Gotcha Teknis Cloudflare R2 & Wrangler (Windows + Bun)
- **Lokasi biner Wrangler:** tidak selalu di `PATH` global, dan Bun di Windows menamainya `wrangler.exe` (bukan `.cmd`): jalankan dari root repo via `.\mp-server\node_modules\.bin\wrangler.exe`.
- **Mode unggah cepat (`Bun.S3Client`):** `scripts/r2-sync.ts` otomatis memakai `Bun.S3Client` (20 paralel, ~15–30 detik) jika `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, dan `R2_ENDPOINT` tersedia di `.env.local` (suffix `/<bucket>` dari dashboard S3 API otomatis dipangkas). Tanpa variabel itu, skrip fallback ke Wrangler CLI (~25–35 menit untuk 867 file).
- **Format CORS R2 API (Wrangler v4):** `deploy/r2/cors.json` wajib memakai objek `{ "rules": [{ "allowed": { "origins": [...], "methods": ["GET", "HEAD"], "headers": ["*"] }, ... }] }` (bukan array S3 lama), dan perintah CLI wajib memakai `-y` (`wrangler r2 bucket cors set <bucket> --file deploy/r2/cors.json -y`).

## 2. Pengaturan & Verifikasi DNS/Cache (Cloudflare + Vercel)

- **DNS Cloudflare untuk `aruji-quest.web.id`:**
  - Record `@` (`A` → IP Vercel) dan `www` (`CNAME` → target Vercel) **WAJIB `DNS only` (awan abu-abu)** agar SSL Vercel tidak *redirect loop*.
  - Record `assets` (`R2` → bucket `aruji-quest`) **WAJIB `Proxied` (awan oranye)** dengan Custom Domain R2 `assets.aruji-quest.web.id` (Minimum TLS `1.2`, *Public Development URL* `r2.dev` biarkan *Disabled*).
  - Cache Rule Cloudflare untuk `Hostname equals assets.aruji-quest.web.id`: `Eligible for cache`, Edge TTL `1 month`, Browser TTL `1 month` (penting karena `Bun.S3Client` tidak menulis `Cache-Control`).
- **Verifikasi DNS & Edge Cache dari Windows/ISP Indonesia:**
  - ISP lokal kadang mencegat/men-cache DNS UDP port 53; verifikasi DNS global lewat Cloudflare DoH (`https://cloudflare-dns.com/dns-query?name=assets.aruji-quest.web.id&type=A`).
  - Uji `cf-cache-status: HIT` dengan **2× request `GET`** (`curl.exe -s -o NUL -D - ...`), **bukan `HEAD` (`-I`)**, karena `HEAD` tidak mengisi edge cache Cloudflare.
- **Custom Domain Worker Multiplayer (`mp.aruji-quest.web.id`):**
  - Jangan membiarkan produksi memakai subdomain bawaan `*.workers.dev` di `NEXT_PUBLIC_MP_WS_URL` karena operator seluler Indonesia sering memblokir/menghambat `*.workers.dev`.
  - Pasang Custom Domain `mp.aruji-quest.web.id` pada Worker `aruji-quest-mp` lewat Dashboard Cloudflare (*Settings → Domains & Routes → Add Custom Domain*), lalu set `NEXT_PUBLIC_MP_WS_URL=wss://mp.aruji-quest.web.id` di Vercel. Selama `mp-server/wrangler.toml` tidak mendefinisikan `routes`, Custom Domain Dashboard tetap aman lintas `bun run deploy`.
- **Canonical `www` vs Redirect `308` untuk S2S Worker (`VERCEL_APP_URL`):**
  - Vercel melakukan `308 Permanent Redirect` dari `https://aruji-quest.web.id` ke `https://www.aruji-quest.web.id`. Secret `VERCEL_APP_URL` di Worker `mp-server` wajib disetel langsung ke `https://www.aruji-quest.web.id` (bukan apex tanpa `www.`, dan tidak pernah `localhost`) agar panggilan S2S HMAC (`/api/internal/multiplayer/*`) berjalan langsung tanpa hop redirect.
- **Diagnostik Cloud vs Data Seluler (Anti-Salah Dugaan Dependensi Laptop):**
  - Seluruh jalur produksi (`www.aruji-quest.web.id`, Turso Cloud, R2 `assets.aruji-quest.web.id`, Worker `mp-server`, Cloudflare Realtime SFU/TURN, dan Turnstile) berjalan 100% di cloud dan **tidak** melewati layanan `cloudflared` lokal di laptop.
  - Bila fitur Cloudflare (Turnstile `challenges.cloudflare.com` atau Worker) gagal diakses di HP saat laptop mati, bedakan lebih dulu **data seluler 4G+ vs Wi-Fi** (filter DNS/CGNAT operator Indonesia) dan verifikasi endpoint live via Cloudflare DoH + `curl.exe` sebelum mencurigai dependensi mesin lokal.

## 3. Database Lokal vs Turso Produksi

- **Jangan pernah menghapus database Turso** walau aset sudah pindah ke R2 — R2 hanya menyimpan file statis, sedangkan Turso menyimpan akun, progres karakter, materi, soal, FSRS, dan ranking.
- `.env.local` menyimpan SQLite lokal (`file:./aruji-quest.db`) agar dev/tes aman. Root `.env.example` di-gitignore & di-untrack; jangan pernah di-commit.
- Kredensial Turso produksi disimpan di `.env.turso` (ter-ignore otomatis oleh `.env.*`). Untuk update skema/data ke Turso produksi:
  ```powershell
  bun run db:push:prod
  bun run db:seed:prod
  ```
- Jika ada perubahan di `mp-server/`, deploy terpisah dari folder `mp-server/`: `cd mp-server; bun run deploy`.

## 4. Build Paket Standalone (Windows & Linux/WSL 2)

- **Windows tanpa Docker (.zip):** `bun run paket:build --versi <versi>` (wajib di Windows 64-bit; otomatis membungkus `.next/standalone`, `867` aset produksi, template SQLite bersih 0 akun, `node.exe`, `caddy.exe`, serta audit anti-bocor `.env`/`.ts`/`.tsx`/`.map`/secret pengembang).
- **Linux / WSL 2 / VPS (Docker `.tar`):** `bun run image:build --versi <versi>` (wajib Docker menyala; menghasilkan arsip offline image `aruji-quest-web` + `caddy:2.11.9-alpine` tanpa `:latest`).
- **Invarian wajib sebelum rilis:**
  - Sakelar `output: "standalone"` di `next.config.ts` tetap di balik `ARUJI_BUILD_STANDALONE === "1"`.
  - Seluruh `deploy/*.sh` wajib LF murni (tanpa CRLF).
  - `deploy/.env.example` & `deploy/windows/.env.example` wajib 100% placeholder.
  - Verifikasi penuh lewat `bun run check:quick` (mencakup `src/lib/asset-url.test.ts` dan `scripts/deploy-standalone.test.ts`).
