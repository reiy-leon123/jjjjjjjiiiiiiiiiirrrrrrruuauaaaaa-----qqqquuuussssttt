# Pipeline 1 — Batch Audio TTS Colab Pro

Panduan singkat menghasilkan audio bahasa Jepang di Google Colab Pro GPU menggunakan [01-audio-tts-batch.ipynb](./01-audio-tts-batch.ipynb) dan mengimpornya ke Aruji Quest sesuai [arsitektur_google_cloud_dan_colab.md](../docs/arsitektur_google_cloud_dan_colab.md).

## Keamanan & Lisensi

- **Nol kredensial produksi di Colab:** Jangan pernah menaruh token Cloudflare R2, Turso, Better Auth, atau multiplayer ke notebook atau Google Drive.
- **Gerbang lisensi fail-closed:** `bun run colab:import` menolak bundle dengan `commercialAllowed: false` kecuali memakai `--allow-non-commercial` khusus pengujian lokal. Mode `--sync` ke R2 produksi selalu diblokir untuk aset non-komersial.
- **Atribusi kredit:** Setelah memilih speaker/model dan mengimpor audio baru, catat atribusinya di `src/lib/credits-data.ts`.

## Alur Kerja 4 Langkah

### 1. Ekspor Daftar Job Lokal

```bash
# Gelombang 1: 37 baris suara tempur Hero Fase 8 (Ryuji 16, Hana 17, Kenji skill 2, Yuki skill 2)
bun run colab:export-audio -- --wave=1

# Gelombang 2: JLPT N1 (opsional)
bun run colab:export-audio -- --wave=2 --scope=all

# Gelombang 3: N5-N2 yang belum ada (opsional)
bun run colab:export-audio -- --wave=3 --jlpt=N5,N4,N3,N2 --pack=female,male,chibi --only-missing
```

File output ditulis ke `colab/jobs/audio-jobs-wave<N>.json` (sudah diabaikan oleh `.gitignore`).

### 2. Jalankan Notebook di Colab Pro GPU

1. Buka [01-audio-tts-batch.ipynb](./01-audio-tts-batch.ipynb) di Google Colab dan pilih Runtime **GPU (T4/L4)**.
2. Jalankan Cell 1–3 untuk menyiapkan `ffmpeg`, Google Drive cache (opsional), dan engine TTS lokal (`voicevox` atau `aivisspeech`). Periksa daftar `/speakers` lalu isi `SPEAKER_MAP` serta metadata lisensi di Cell 2.
3. Unggah `audio-jobs-wave1.json` di Cell 4, dengarkan pratinjau suara di Cell 5, lalu jalankan batch sintetis resumable di Cell 6.
4. Jalankan Cell 7 untuk membuat `bundle-audio-wave1-<timestamp>.zip` yang berisi `bundle-manifest.json` dan seluruh berkas MP3 pada jalur `targetRel` yang benar.

### 3. Validasi & Impor Lokal

Selalu jalankan `--dry-run` terlebih dahulu untuk memverifikasi schema, lisensi, path allowlist, checksum SHA-256, validitas header MP3, dan daftar file yang akan tertimpa:

```bash
bun run colab:import path/ke/bundle-audio-wave1.zip --dry-run
```

Jika seluruh pemeriksaan bersih, jalankan impor + sinkronisasi R2:

```bash
bun run colab:import path/ke/bundle-audio-wave1.zip --sync
```

> Bila tidak memakai `--sync`, importer tetap menulis file ke `public/`, memperbarui `src/lib/asset-manifest.generated.json`, dan menjalankan pratinjau `scripts/r2-sync.ts --dry-run`.

### 4. Purge Cache Cloudflare R2 (Bila Ada File Lama yang Ditimpa)

Aset produksi di `https://assets.aruji-quest.web.id` dilayani dengan `Cache-Control: public, max-age=31536000, immutable`. Jika importer melaporkan berkas `timpa-berubah`, daftar URL lengkap otomatis dicetak dan disimpan ke `colab/.staging/purge-urls-<timestamp>.txt`:

1. Buka Cloudflare Dashboard → **Caching** → **Configuration** → **Custom Purge**.
2. Tempel seluruh URL dari berkas `purge-urls-*.txt`, lalu klik **Purge**.
