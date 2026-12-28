---
name: jalankan-antislop
description: >-
  Merapikan komentar kode dan teks antarmuka pada berkas yang baru diubah di repo Aruji Quest
  memakai aturan antislop global, lalu menulis ringkasannya ke `.agents/ANTISLOP.md`. Manual only:
  jalankan HANYA saat user memanggil `/antislop`, "rapikan komentar", atau "bersihkan teks".
---

# Jalankan Antislop pada Berkas yang Berubah

Tugasmu: menyunting komentar kode AI-slop dan teks antarmuka yang kaku pada berkas yang berubah. Jangan menyentuh logika. Jangan menjalankan `bun run check` dan jangan commit.

## Langkah

1. **Tentukan cakupan** dari root repo:
   - `git diff --name-only`
   - `git ls-files --others --exclude-standard`

2. **Buang dari cakupan** (catat di bagian "Dilewati"):
   - `AGENTS.md`, `CLAUDE.md`, `docs/`, semua isi `.agents/`, `.claude/`, `node_modules/`, `.next/`, `out/`, `public/`.
   - Berkas kunci & data: `*.lock`, `bun.lock*`, `package.json`, `biome.json`, `data/*.json`, `*.db`.
   - Berkas tes (`*.test.ts`, `*.test.tsx`): vektor dan fixture adalah data.

3. **Muat aturan antislop** (hanya sub-skill yang sesuai jenis berkas berubah):
   - Inti: skill global `antislop`
   - Komentar kode: `antislop-code`
   - Tampilan `.tsx`/CSS: `antislop-ui`
   - Teks/copywriting UI: `antislop-copywriting`
   - Tata letak mobile: `antislop-layoutmobile`
   - Kontras & fokus: `antislop-human` (laporkan saja, jangan ubah palet warna tanpa izin)

4. **Batas ketat penyuntingan:**
   - **Boleh:** hapus komentar generik/redundant, perbaiki teks antarmuka bahasa Indonesia yang kaku atau terasa seperti terjemahan mesin.
   - **Dilarang:** ubah logika, nama fungsi/variabel/tipe, nama kolom Drizzle, kunci JSON, kode galat (`VALIDATION_ERROR`, dll.), nilai enum (`'male'`, `'female'`, `'EXPLORING'`, `'N5'`, dll.), teks bahasa Jepang (Hiragana/Katakana/Kanji), atau string yang dicek unit test.
   - **Jangan hapus/ubah** penanda audit & kompromi: `shortcut:`, `aksesPublik(...)`.

5. **Tulis `.agents/ANTISLOP.md`** (timpa, maksimal 40 baris):

   ```markdown
   # ANTISLOP.md — hasil antislop

   - Waktu: <tanggal dan jam WIB>
   - Commit: <hash pendek atau belum ada commit> (+ <N> berkas berubah)
   - Berkas disunting: <jumlah>

   ## Disunting
   - `<berkas>` — <komentar | teks UI> — <ringkasan satu baris>

   ## Dilewati
   - `<berkas>` — <alasan>

   ## Perlu tindakan
   <kosong bila tidak ada>
   ```

6. **Balas user maksimal 3 baris:** selesai/tidak, jumlah berkas disunting, dan sarankan langkah berikutnya menjalankan `jalankan-check` (`/check`).
