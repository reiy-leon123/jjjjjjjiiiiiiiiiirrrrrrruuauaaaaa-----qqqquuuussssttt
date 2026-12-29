# Panduan Persiapan & Migrasi Aset ke Cloudflare R2

Dokumen ini menjelaskan cara memindahkan aset statis produksi Aruji Quest (`~20,7 MB`, 867 berkas: sprite WebP, background WebP, ikon Toko, serta audio BGM/SFX/Dojo MP3) dari `public/` Vercel ke **Cloudflare R2** agar kuota *bandwidth* Vercel Hobby (100 GB/bulan) tetap awet dengan *egress* Rp0 di R2.

> **Status Kesiapan Kode:** Seluruh titik pemuatan aset di kode (`src/lib/asset-url.ts`, `src/lib/sprite-manifest.ts`, `src/lib/assets.ts`, `src/lib/audio.ts`, `src/lib/dojo-audio.ts`, `src/lib/mp-raid-rotation.ts`, `src/game/AssetLoader.ts`, `src/game/multiplayer/MultiplayerPixiStage.tsx`) sudah mendukung sakelar `NEXT_PUBLIC_ASSET_BASE_URL`. Bila variabel ini kosong, aplikasi tetap berjalan 100% memakai aset lokal di `public/`.

---

## Langkah 1 — Buat Bucket R2 di Cloudflare

1. Masuk ke Dashboard Cloudflare → **R2 Object Storage** → **Create bucket** (misalnya `aruji-quest-assets`).
2. Atau lewat Wrangler CLI (sudah terpasang di `mp-server/`):
   ```powershell
   .\mp-server\node_modules\.bin\wrangler.exe login
   .\mp-server\node_modules\.bin\wrangler.exe r2 bucket create aruji-quest-assets
   ```
   *(Di Linux/Mac: `./mp-server/node_modules/.bin/wrangler ...`, atau gunakan `bunx wrangler ...`.)*

## Langkah 2 — Aktifkan Akses Publik & Domain

Pilih salah satu:
- **Disarankan (Custom Domain):** Di halaman bucket → **Settings** → **Public Access** → **Connect Domain**, masukkan subdomain (misalnya `assets.aruji-quest.web.id`).
- **Cepat untuk Uji Coba (`r2.dev`):** Aktifkan **R2.dev subdomain** di menu **Public Access**, lalu catat URL `https://pub-xxxxxxxx.r2.dev`.

## Langkah 3 — Sesuaikan & Terapkan Aturan CORS

PixiJS v8 (WebGL/WebGPU) dan Howler.js membutuhkan header CORS agar tekstur sprite dan audio lintas origin tidak diblokir browser.

1. Sesuaikan daftar domain aplikasi di [deploy/r2/cors.json](../deploy/r2/cors.json) (`AllowedOrigins`).
2. Terapkan ke bucket:
   ```powershell
   .\mp-server\node_modules\.bin\wrangler.exe r2 bucket cors set aruji-quest-assets --file deploy/r2/cors.json
   ```
   *(Atau tambahkan flag `--apply-cors` saat menjalankan `bun run r2:sync` pada Langkah 4.)*

## Langkah 4 — Uji & Unggah Aset Produksi ke R2

1. Jalankan simulasi terlebih dahulu (tidak mengunggah apa pun, sekaligus memperbarui `src/lib/asset-manifest.generated.json`):
   ```bash
   bun run r2:dry-run
   ```
   Pastikan hanya berkas produksi (~867 berkas / ~20,7 MB) yang masuk daftar — 2+ GB aset mentah (`public/audio/raw/`, `aekashics/`, `pipoya/`, `PSD/`, dll) otomatis dikecualikan oleh [scripts/lib/production-assets.ts](../scripts/lib/production-assets.ts).
2. Unggah secara inkremental (berkas yang sudah sama berdasarkan hash SHA-256 di `.r2-sync-cache.json` akan dilewati):
   ```bash
   bun run r2:sync -- --bucket aruji-quest-assets --apply-cors
   ```

## Langkah 5 — Aktifkan di Vercel & Uji

1. Di Dashboard Vercel → **Settings** → **Environment Variables**, tambahkan:
   ```env
   NEXT_PUBLIC_ASSET_BASE_URL=https://assets.aruji-quest.web.id
   ```
   *(Jangan menambahkan garis miring `/` di akhir, meskipun helper `normalizeAssetBaseUrl` tetap membersihkannya otomatis.)*
2. Redeploy Vercel, lalu buka DevTools → tab **Network**:
   - Pastikan sprite di `/adventure/N5`, avatar di `/hub`, ikon di `/shop`, serta audio BGM/Dojo dimuat dari domain R2 dengan status `200` dan header `cache-control: public, max-age=31536000, immutable`.
   - Pastikan tidak ada error CORS di Console untuk PixiJS maupun Howler.

## Langkah 6 — (Opsional) Kecualikan Aset dari Upload Vercel

Setelah seluruh aset di R2 terverifikasi berjalan mulus di produksi, Anda boleh mengecualikan folder aset yang sudah dipindahkan ke R2 di `.vercelignore` (tambahkan baris berikut hanya bila ingin ukuran deploy Vercel makin tipis):

```gitignore
# Opsional — aktifkan HANYA setelah NEXT_PUBLIC_ASSET_BASE_URL terverifikasi di produksi
# public/assets/audio/
# public/backgrounds/
# public/character/
# public/items/
# public/monsters/
```

Manifest statis [src/lib/asset-manifest.generated.json](../src/lib/asset-manifest.generated.json) memastikan server Next.js tetap mengetahui seluruh daftar sprite dan 74 track audio meskipun folder tersebut tidak ikut ke Vercel. Setiap kali Anda menambah sprite atau audio baru, jalankan `bun run assets:manifest` lalu `bun run r2:sync`.
