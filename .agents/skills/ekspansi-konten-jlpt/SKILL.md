---
name: ekspansi-konten-jlpt
description: >-
  Runbook standar untuk menambah atau merevisi konten kurikulum JLPT (N5–N1) di Aruji Quest:
  Kanji Dojo, urutan guratan 0..100, 8 tema & Jukugo, audio pelafalan lokal (.mp3), serta bank
  soal Petualangan terintegrasi SRS tanpa mengubah skema database. Gunakan saat user meminta
  melengkapi, menambah, atau merevisi materi Dojo/soal N5, N4, N3, N2, atau N1.
---

# SOP Ekspansi Konten JLPT (N5–N1)

## 1. Patokan Kurikulum & Blok `orderIndex`

Selalu konfirmasi target jumlah Kanji sesuai konsensus JLPT modern (JEES/Japan Foundation tidak merilis daftar resmi; CEFR aktif sejak Des 2025):

| Level | CEFR | Target Kanji Baru | Kumulatif | Blok `orderIndex` (Anti-Tabrakan) | Target Soal Petualangan |
| :--- | :--- | :---: | :---: | :--- | :--- |
| Hiragana / Katakana | — | 46 + 46 | — | `1..46` / `101..146` | — |
| **N5** | `CEFR A1` | 103 | 103 | `201..303` | 60 (`40` normal, `11` shortcut, `9` boss) |
| **N4** | `CEFR A2` | 200 | 303 | `401..600` (cadangan s.d. `999`) | 60 (`40` normal, `11` shortcut, `9` boss) |
| **N3** | `CEFR A2–B1` | ~350–370 | ~650 | `1001..1999` | ≥ 60 (`40+` normal, `11+` shortcut, `9+` boss) |
| **N2** | `CEFR B1–B2` | ~350 | ~1.000 | `2001..2999` | ≥ 60 (`40+` normal, `11+` shortcut, `9+` boss) |
| **N1** | `CEFR B2–C1` | ~1.000+ | ~2.000+ | `3001..4999` | ≥ 60 (`40+` normal, `11+` shortcut, `9+` boss) |

## 2. Invarian Keras (Jangan Dilanggar)

1. **Zero Perubahan `src/db/schema.ts`:** Simpan data pengayaan (urutan guratan, pemetaan 8 tema, contoh *Jukugo*) di modul `src/db/lessons/` & `src/db/strokes/`, lalu gabungkan di `src/lib/dojo-service.ts`.
2. **Pertahankan Seluruh ID Lama:** Jangan pernah mengubah `id` materi Dojo lama (termasuk 6 starter N3–N1: `lesson-kanji-n3-kaku`, `lesson-kanji-n3-kai`, `lesson-kanji-n2-ha`, `lesson-kanji-n2-i`, `lesson-kanji-n1-mou`, `lesson-kanji-n1-sui`) maupun `id` soal lama agar FK `lesson_progress` & `learning_history` di Turso tetap utuh.
3. **Disjoint 100% Lintas Level:** Tidak boleh ada simbol Kanji duplikat antar N5–N1.
4. **Standar Pelafalan & Audio:**
   - `reading` pada `SeedLesson` wajib romaji standar (`ou`/`uu`/`ei`, okurigana dalam `()`, dipisah ` / `) **tanpa makron** (`ō`/`ū`) agar `romajiToHiragana` menghasilkan 0 huruf Latin.
   - `reading` pada `KanjiJukugoExample` wajib **Hiragana/Katakana murni** tanpa huruf Latin atau tanda kurung (diputar lewat Web Speech API `ja-JP` tanpa membengkakkan folder `.mp3`).
   - Soal Petualangan yang menguji cara baca wajib memakai frasa `cara membaca` / `cara baca` / `Bacalah` agar anti-spoiler `isReadingQuestionPrompt` di `QuizModal.tsx` otomatis mengunci tombol speaker sebelum dijawab.
5. **Tautan SRS & Batas Query:** Tautkan soal Kanji/kosakata ke `lessonId` terkait agar SRS memprioritaskan materi Dojo berstatus `learning`. Cek batas `.limit(...)` di `src/lib/dojo-service.ts` (naikkan jika total materi mendekati `1000`) dan `src/app/api/adventure/question/route.ts` (naikkan `lessonProgress` limit jika jumlah materi `learning` potensial melewati `500`).
6. **Pecah Berkas Besar:** Batasi ~50–60 Kanji per berkas (`kanji-n3-a.ts`, `kanji-n3-b.ts`, dst.) dan tulis maksimal 2–3 berkas besar per giliran.

## 3. Urutan Eksekusi & Verifikasi Wajib

1. Tambah/pecah berkas pelajaran (`src/db/lessons/kanji-<level>-*.ts`), urutan guratan `0..100` (`src/db/strokes/kanji-<level>-*.ts`), pemetaan 8 tema (`kanji-themes.ts`), dan minimal 2 *Jukugo* per Kanji (`kanji-jukugo-*.ts`).
2. Tambah bank soal Petualangan (`src/db/questions/<level>.ts`) dan rakit di `src/db/seed-data.ts` + `src/db/stroke-data.ts`.
3. Perbarui ekspektasi jumlah pada `src/db/seed-data.test.ts` dan `src/lib/dojo-audio.test.ts`.
4. **Uji data SEBELUM generate audio** (tangkap error romaji/ID/duplikat dalam <1 detik):
   ```powershell
   bun test src/db/seed-data.test.ts src/lib/dojo-audio.test.ts src/lib/dojo-quiz.test.ts
   ```
5. **Generate audio lokal `.mp3` & uji idempotensi 2×** (PowerShell 5.1 memakai `;`, bukan `&&`):
   ```powershell
   bun run assets:audio; if ($LASTEXITCODE -eq 0) { bun run assets:audio }
   ```
   Lalu perbarui manifest statis dan unggah audio baru ke Cloudflare R2 (wajib karena `public/assets/audio/` dikecualikan di `.vercelignore`):
   ```powershell
   bun run assets:manifest
   bun run r2:sync -- --bucket aruji-quest
   ```
6. **Seed DB lokal 2× (idempoten) & rapikan Biome:**
   ```powershell
   bun run db:seed; if ($LASTEXITCODE -eq 0) { bun run db:seed }
   bunx biome check --write src/
   ```
7. **Gerbang kualitas penuh:** Jalankan `bun run check` hingga exit code `0` (`biome`, `tsc`, `bun test`, `6/6 audit:all`, `next build`).
8. **Catat & Sinkronkan Turso Produksi:** Perbarui `docs/project_progress_tracker.md` (tanpa path absolut lokal). Pastikan audio baru sudah terunggah ke R2 (`bun run r2:sync -- --bucket aruji-quest`), lalu jalankan `bun run db:seed:prod` (memakai `.env.turso`; **jangan pernah menghapus/reset database Turso**) dan push kode ke GitHub/Vercel.
