---
name: eksekusi-fase
description: >-
  SOP wajib untuk merencanakan dan mengeksekusi fase pengembangan Aruji Quest (Fase 1 sampai Fase 4).
  Gunakan setiap kali user meminta memulai, melanjutkan, atau merencanakan salah satu fase dari docs/.
---

# Eksekusi Fase — Aruji Quest

Ikuti urutan ini secara ketat agar setiap fase presisi, hemat konteks, dan tidak menyimpang dari spesifikasi.

## Langkah 1: Muat Konteks Minimum (Anti Bloat)

1. Baca `docs/prd_master_nihongo_quest.md`.
2. Baca `docs/project_progress_tracker.md` (cek fase aktif, task yang belum `[x]`, dan Catatan Teknis Antar Sesi).
3. Baca **hanya 1 berkas fase aktif** (`docs/phase_N_*.md`). Jangan membaca fase lain yang belum dikerjakan.
4. Buka **hanya** berkas referensi di `.agents/skills/aruji-quest-rules/references/*.md` yang relevan dengan task fase tersebut.

## Langkah 2: Susun Plan Sebelum Eksekusi

1. Sebelum menulis kode aplikasi pada fase baru, susun rencana singkat yang memuat:
   - Daftar berkas yang akan dibuat/diubah per Task.
   - Kontrak skema DB / API / komponen yang disentuh.
   - Unit test yang akan ditambahkan.
   - Pertanyaan/keputusan terbuka (jika ada penyimpangan dari PRD).
2. Jika fase belum disetujui untuk langsung dieksekusi, berhenti dan minta persetujuan user terlebih dahulu.

## Langkah 3: Eksekusi Bertahap & Hemat Konteks

1. Kerjakan task secara berurutan sesuai checklist di berkas fase.
2. Ikuti semua aturan di `AGENTS.md` (server-authoritative, Anti-IDOR, Zod `.strict()`, `<Modal>`, `isSubmittingRef`, Biome, Ponytail YAGNI).
3. Untuk logika domain non-trivial, tulis unit test `bun:test` lalu jalankan tes terarah (`bun test <berkas>.test.ts`).
4. Jangan menjalankan `bun run check` penuh di tengah-tengah tiap task; cukup jalankan tes terarah dan cek typecheck/format di akhir fase.

## Langkah 4: Checkpoint & Verifikasi Akhir Fase

1. Format dan rapikan import berkas yang berubah:
   `bunx biome check --write <berkas-diubah>`
2. Jalankan verifikasi penuh melalui skill `.agents/skills/jalankan-check/SKILL.md` (atau `bun run check` dialihkan ke `.agents/logs/check.log`).
3. Perbarui `docs/project_progress_tracker.md`:
   - Ubah `[ ]` menjadi `[x]` untuk setiap task yang benar-benar terverifikasi.
   - Isi tanggal pembaruan dan catatan teknis singkat di bagian **Catatan Teknis Antar Sesi** (versi penting, path, keputusan yang perlu diketahui sesi berikutnya).
4. Jangan melakukan `git commit` kecuali diminta eksplisit oleh user. Laporkan ringkasan hasil + langkah uji manual di browser.
