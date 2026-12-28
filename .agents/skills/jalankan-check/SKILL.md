---
name: jalankan-check
description: >-
  Menjalankan gerbang kualitas `bun run check` (atau `check:quick`) di root repo Aruji Quest dan
  menulis ringkasannya ke `.agents/HASIL.md`. Gunakan setiap kali user meminta verifikasi, tes,
  quality gate, atau menjalankan `/check`.
---

# Jalankan Check dan Tulis `.agents/HASIL.md`

Tugasmu hanya MENJALANKAN dan MELAPORKAN. Jangan memperbaiki kode kecuali user meminta secara eksplisit.

## Langkah

1. Pastikan folder `.agents/logs` ada, lalu jalankan perintah dari root repo dan alihkan seluruh output ke berkas log (jangan membanjiri percakapan dengan log mentah):
   - Mode penuh (default): `bun run check` -> `.agents/logs/check.log`
   - Mode cepat (jika user meminta `quick`): `bun run check:quick` -> `.agents/logs/check.log`

2. Kumpulkan metadata git singkat:
   - `git rev-parse --short HEAD` (tulis `(belum ada commit)` bila repo baru)
   - `git status --short`

3. Baca `.agents/logs/check.log` secukupnya (cari `error`, `FAIL`, `✗`, `❌`, `error TS`). Jangan baca seluruh berkas bila hijau; cukup ringkasan akhir tiap gate.

4. TIMPA `.agents/HASIL.md` dengan format persis ini:

   ```markdown
   # HASIL.md — hasil `bun run check`

   - Waktu: <tanggal dan jam WIB>
   - Commit: <hash pendek atau belum ada commit> (+ <N> berkas berubah)
   - Perintah: `bun run check` (atau `bun run check:quick`)
   - Exit code: <angka>
   - Status: **LULUS** atau **GAGAL**
   - Log penuh: `.agents/logs/check.log`

   ## Ringkasan Gate
   | Gate | Status |
   |---|---|
   | lint (Biome) | LULUS / GAGAL / tidak sempat jalan |
   | typecheck (`tsc --noEmit`) | LULUS / GAGAL / tidak sempat jalan |
   | test (`bun test`) | LULUS / GAGAL / tidak sempat jalan |
   | audit (`audit:all`) | LULUS / GAGAL / tidak sempat jalan |
   | build (`next build`) | LULUS / GAGAL / dilewati |

   ## Galat (maks 10, urutan kemunculan)
   1. `<file>:<baris>` — <gate>: <pesan galat singkat>

   ## Catatan
   <kosong bila tidak ada; hanya fakta dari log>
   ```

5. Balas user dalam MAKSIMAL 3 baris: status, jumlah galat, dan bahwa rinciannya ada di `.agents/HASIL.md`.

## Aturan

- Jangan menempelkan log mentah ke percakapan maupun ke `HASIL.md`.
- Jangan mengubah kode, `AGENTS.md`, atau skrip audit agar check lulus.
