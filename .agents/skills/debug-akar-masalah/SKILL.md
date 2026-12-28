---
name: debug-akar-masalah
description: >-
  Cari akar masalah satu bug di Aruji Quest lalu perbaiki dengan diff minimal. Gunakan untuk error,
  crash, canvas PixiJS duplikat/blank, data tidak tersimpan, hitung combat/SRS salah, atau auth bermasalah.
---

# Debug Akar Masalah — Aruji Quest

1. **Telusuri, jangan langsung sunting:**
   - Lacak dari gejala ke sumber: Komponen UI / `PixiStage` -> `useGameStore` -> `fetch("/api/...")` -> API Route -> `src/lib/*` -> `src/db/schema.ts`.
   - Grep semua pemanggil fungsi yang dicurigai agar perbaikan menambal akar masalah di fungsi bersama, bukan satu gejala saja.
2. **Lapor, lalu berhenti** (kecuali user meminta "langsung perbaiki"):
   - **Gejala:** satu kalimat.
   - **Akar masalah:** tautan `file:baris` + bukti kode/log.
   - **Rencana perbaikan:** diff minimal di titik akar tanpa refactor melebar.
   - **Pemanggil lain yang terdampak.**
3. **Perbaiki & Kunci dengan Tes:**
   - Terapkan perbaikan minimal sesuai prinsip `ponytail`.
   - Tambah 1 unit test `bun:test` yang gagal sebelum perbaikan dan lulus sesudahnya (untuk logika non-trivial).
4. **Verifikasi:**
   - `bunx biome check --write <berkas-diubah>`
   - `bun run typecheck` dan `bun test <berkas>.test.ts`
   - Laporkan apa yang diubah, tes yang lulus, serta langkah uji manual di browser.
