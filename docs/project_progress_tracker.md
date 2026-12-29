# PROGRESS TRACKER: Aruji Quest

> **Instruksi untuk AI Agent (Antigravity):** Perbarui status `[ ]` menjadi `[x]` segera setelah setiap task selesai dan terverifikasi (`bun run check` / skill `jalankan-check`). Catat juga keputusan teknis penting di bagian *Notes* agar sesi berikutnya tidak mengulang pekerjaan.

## Status Global
- **Fase Aktif:** Fase 6 — Multiplayer (Co-op Boss Raid & 1v1 Versus Arena) *(Tahap 6A selesai & terverifikasi; siap lanjut Tahap 6B Versus 1v1)*
- **Terakhir Diperbarui:** 2026-12-29

---

## Persiapan Awal (Foundation Rules, Skills & Quality Gates)
- [x] Inisialisasi Git (`main`), `.gitignore`, dan `biome.json`
- [x] Aturan coding, DOs & DON'Ts (`AGENTS.md`, `CLAUDE.md`, `.agents/rules/ponytail.md`)
- [x] Skill proyek & referensi domain (`.agents/skills/aruji-quest-rules/`, `eksekusi-fase`, `jalankan-check`, `jalankan-antislop`, `audit-lalu-perbaiki`, `debug-akar-masalah`)
- [x] Skrip gerbang audit (`scripts/audit-*.ts`) lulus `bun scripts/audit-all.ts`
- [x] Penyelarasan dokumen PRD di `docs/`

---

## Fase 1: Foundation, Auth & Hub (`docs/phase_1_foundation_auth_hub.md`)
- [x] Task 1.1: Inisialisasi Next.js 16 + Tailwind v4 + Biome + Drizzle + libSQL + Better Auth
- [x] Task 1.2: Skema Database lengkap (4 tabel Better Auth + 10 tabel domain) & `bun run db:push`
- [x] Task 1.3: Script Seed awal (`src/db/seed.ts`) + jalankan `bun run db:seed`
- [x] Task 1.4: Sistem Auth Better Auth (`/login`, `/register`, `/api/auth/[...all]`, session HttpOnly, route guard)
- [x] Task 1.5: Character Creation (`/create-character` + `POST /api/character`)
- [x] Task 1.6: Hub Utama (`/hub` — Status Card, Menu Dojo, Selector N5–N1, Riwayat)
- [x] Verifikasi Build, Audit & Typecheck Fase 1 (`bun run check`)

## Fase 2: Core Game Loop & Combat (`docs/phase_2_core_game_loop_combat.md`)
- [x] Task 2.1: Setup PixiJS v8 + Zustand State Bridge
- [x] Task 2.2: Scene Jalan Lurus (*Parallax*) & Encounter Monster
- [x] Task 2.3: Sistem Combat (Kuis 4 Opsi, Timer, ATK/DEF/HP, Level Up)
- [x] Task 2.4: Mekanik Jalan Pintas (*Shortcut Gate*)
- [x] Task 2.5: Checkpoint, Auto-Save, Manual Save/Load & Respawn
- [x] Verifikasi Build, Audit & Typecheck Fase 2 (`bun run check`)

## Fase 3: Learning Dojo & Smart History (`docs/phase_3_learning_dojo_smart_history.md`)
- [x] Task 3.1: Halaman Dojo (Hiragana, Katakana, Kanji + Trik Hafal Cepat)
- [x] Task 3.2: Kanvas Latihan Tulis (*Drawing Pad*) & Status Penguasaan
- [x] Task 3.3: Halaman Riwayat Belajar & Grimoire (Soal Lemah/Hafal)
- [x] Task 3.4: Algoritma Prioritas Soal (SRS Ringan + Sinkronisasi Dojo)
- [x] Verifikasi Build, Audit & Typecheck Fase 3 (`bun run check`)

## Fase 4: RPG Polish, Audio & Content Scaling (`docs/phase_4_rpg_polish_audio_content_scaling.md`)
- [x] Task 4.1: Boss Battle di Akhir Zona (PixiJS v8)
- [x] Task 4.2: Sistem Koin, Shop & Equipment/Consumables
- [x] Task 4.3: Audio SFX/BGM (Howler.js) & Pelafalan Bahasa Jepang
- [x] Task 4.4: Bulk Question Importer (JSON/CSV untuk N5–N1)
- [x] Verifikasi Build, Audit & Typecheck Fase 4 (`bun run check`)

## Fase 6: Multiplayer — Co-op Boss Raid & 1v1 Versus Arena (`docs/phase_6_multiplayer_specification.md`)
- [x] Task 6A.1: Skema 6 tabel Multiplayer (`src/db/schema.ts`), paket seed minimum +15 soal MCQ N2 & +15 soal MCQ N1, katalog Honor Shop & isolasi monorepo (`tsconfig.json`, `.vercelignore`, `.gitignore`, `biome.json`)
- [x] Task 6A.2: Guard kriptografis S2S `requireInternalMultiplayerHmac`, penyelarasan `scripts/audit-*.ts`, API `/api/multiplayer/{ticket,save-mistakes}` & `/api/internal/multiplayer/{questions,finalize}` + unit test
- [x] Task 6A.3: Inisialisasi Cloudflare Worker `mp-server/` (Origin whitelist, JWT verify, single-session, rate limit) & `CoopRaidRoom` Durable Object + unit test
- [x] Task 6A.4: Pintu masuk Hub, UI Lobby Co-op (Kode 6 Karakter, Link Undang, Public Party), `MultiplayerPixiStage` (2–4 pemain vs Raid Boss), `CoopHUD`, `EmoteBar`, & `MatchSummaryModal` (Opt-in FSRS)
- [ ] Task 6B.1: `Matchmaker` DO (Ranked per JLPT, anti-win-trading, Public Party), `VersusRoom` DO (*Speed Clash*, *Overdrive*, *Sudden Death*, Friendly modifiers) & `/api/internal/multiplayer/ghost` (+ Synthetic NPC cold-start)
- [ ] Task 6B.2: Mode 1v1 Mirror di `MultiplayerPixiStage` (`scale.x = -1`), UI Lobby/Arena Versus, `VersusHUD`, transisi naik pangkat (*Minarai → Aruji*), & *Instant Rematch*
- [ ] Task 6C.1: API & Halaman Leaderboard Mingguan (Lazy Reset WIB) & All-Time per JLPT (`/multiplayer/leaderboard`)
- [ ] Task 6C.2: API & Halaman Honor Shop kosmetik (`/multiplayer/shop`) + integrasi lintas aplikasi (*Title* & *Frame* di Hub/`CharacterAvatar`, *Slash Aura Tint* di PixiJS Multiplayer & Adventure)
- [ ] Task 6C.3: Rotasi Raid Boss Mingguan (5 Boss asli), *Daily First Clear*, uji lokal `wrangler dev` + `bun run dev`, serta verifikasi penuh (`bun run check` + test `mp-server/`)

## Fase 7: Practice Arena, SRS 4 Level (FSRS), Multi-Arah Soal & Boss Rage Mode (`docs/phase_7_practice_fsrs_modes_boss_rage.md`)
- [x] Task 7A.1: Instalasi `ts-fsrs`, Skema DB (`srs_cards`, `practice_decks`, `preferredStudyMode`, `questionFormat`, `boss_rage`) & `bun run db:push` (plus fondasi `validators.ts`, AES-GCM `challenge-token.ts`, & rumus Boss Rage di `combat.ts`)
- [x] Task 7A.2: Engine FSRS 4 Level (`src/lib/fsrs.ts`), Dynamic Multi-Direction Generator (`src/lib/question-engine.ts`) & Enkripsi Token Anti-Cheat
- [x] Task 7A.3: Integrasi Adventure API, Hub/HUD Mode Switcher, Feedback Override SRS & Grimoire FSRS (`/history`)
- [x] Task 7B.1: API Custom Deck & Practice (`/api/practice/decks`, `/session`, `/rate`)
- [x] Task 7B.2: Halaman `/practice` (Custom Character Picker, Drill Flashcard 4 Tombol AnkiDroid & Sparring Arena Boneka Kayu)
- [x] Task 7C.1: Bank 40 Soal Boss Rage N5–N1 (Baca Panjang & Susun Kalimat) + Formula Combat Rage Server-Authoritative
- [x] Task 7C.2: UI Sentence Builder & Boss Rage Banner + Efek PixiJS v8 (Aura/Shake/Hitstop) & Tempo BGM `1.12×`
- [x] Verifikasi Build, Seed Idempoten, Audit & Typecheck Fase 7 (`bun run check`)

---

## Catatan Teknis Antar Sesi (Session Notes)
- **2026-12-28 (Persiapan Awal):**
  - Stack tooling disepakati: **Bun 1.5 + Biome + `bun:test` + Next.js 16 + React 19 + Tailwind CSS v4**.
  - Autentikasi disepakati: **Better Auth + Drizzle Adapter (`provider: "sqlite"`) + `nextCookies()`** pada endpoint `/api/auth/[...all]` (4 tabel auth: `user`, `session`, `account`, `verification`; siap untuk Google OAuth nanti).
  - Tema visual: **Dark Theme RPG Jepang** (slate/indigo malam + aksen crimson/emas).
  - Aset visual: pemilik proyek akan menyediakan sendiri gambar/foto ke `public/` (saat ini tersedia `public/character/male full.png`); semua path aset diisolasi di `src/lib/assets.ts` & `src/game/AssetLoader.ts` dengan fallback placeholder.
  - Database lokal: `file:./aruji-quest.db` (masuk `.gitignore`).
- **2026-12-28 (Fase 1 — Selesai & Terverifikasi):**
  - Versi terpasang: `next@16.5.3`, `react@19.3.1`, `typescript@7.1.2` (memerlukan `"types": ["bun", "node"]` di `tsconfig.json`), `tailwindcss@4.3.5`, `drizzle-orm@0.45.4`, `@libsql/client@0.18.0`, `better-auth@1.7.32`, `zod@4.6.7`, `zustand@5.1.1`, `motion@15.0.3`, `@biomejs/biome@2.6.12` (mengabaikan `**/*.md` agar YAML frontmatter SKILL.md tidak rusak).
  - Aset Kenji asli sudah tertata di `public/character/male/male.png` (serta frame `male_idle1..4`, `male_att1..4`, `male_hurt1..2`, `male_jump` yang siap dipakai Fase 2); terpusat di `src/lib/assets.ts` bersama fallback bersih untuk Yuki (`public/character/female/female.png`).
  - Database `aruji-quest.db` berisi 14 tabel (4 Better Auth + 10 domain) dan seed idempotent terverifikasi 2× (35 materi Dojo + 45 soal JLPT N5–N1).
  - Seluruh gerbang kualitas `bun run check` lulus (Biome 0 error/warning, `tsc --noEmit`, 11/11 `bun test`, 6/6 `audit:all`, `next build`). Ringkasan tersimpan di `.agents/HASIL.md`.
- **2026-12-28 (Fase 2 — Selesai & Terverifikasi):**
  - Dependensi terpasang: `pixi.js@8.24.0` (WebGPU dengan fallback otomatis WebGL), diisolasi di `src/game/` dan dimuat via `next/dynamic(..., { ssr: false })` dengan cleanup Strict Mode ketat.
  - Seluruh sprite karakter `public/character/{male,female}/` dioptimasi ke WebP transparan via `scripts/optimize-sprites.ts` (`bun run assets:optimize`); `src/lib/sprite-manifest.ts` memindai otomatis frame `.webp`/`.png` terbaru (termasuk `run` Kenji/Yuki yang sedang diperbarui) tanpa hardcode jumlah frame dan bebas error 404.
  - Monster & background parallax 3 lapis sementara dibuat prosedural per zona N5–N1 di `src/game/AssetLoader.ts` dengan auto-deteksi opsional untuk `public/monsters/` dan `public/backgrounds/`.
  - Engine combat deterministik (`src/lib/combat.ts`), HMAC `challenge-token.ts`, dan 4 API route server-authoritative (`/api/adventure/question`, `/api/adventure/answer`, `/api/adventure/checkpoint`, `/api/saves`) terintegrasi dengan `useGameStore` (zero `correctIndex` sebelum dijawab), `AdventureHUD`, `QuizModal` tersemat di bawah kanvas, `ShortcutGateModal`, `CheckpointModal`, `GameOverModal`, `SaveLoadModal`, `HubClient`, dan `SaveSlotsPanel` di `/history`.
  - Seluruh gerbang kualitas `bun run check` lulus (exit code `0`, 17/17 `bun test`, 6/6 `audit:all`, `next build`). Ringkasan tersimpan di `.agents/HASIL.md`.
- **2026-12-28 (Fase 3 — Selesai & Terverifikasi):**
  - Mode **Ringkas** sesuai persetujuan: 15 Hiragana, 10 Katakana, 10 Kanji N5, dan 8 Kanji starter N4–N1 (`43` materi Dojo, tertaut ke soal Kanji N4–N1) lengkap dengan data urutan guratan ternormalisasi `0..100` di `src/db/stroke-data.ts` (seed idempotent 2× terverifikasi via `bun run db:seed`).
  - Engine SRS deterministik `src/lib/srs.ts` (`selectWeightedQuestion` 50% lemah/jatuh tempo, 30% materi Dojo `learning`, 20% soal baru; fallback `review_pool`), `classifyGrimoireStatus`, dan `parseStrokeDataJson`. Formula `calculateSrsNextReview` di `src/lib/combat.ts` diselaraskan ke PRD Fase 3 (`+masteryScore * 12 jam` jika benar, `+10 menit` jika salah).
  - API & service baru: `src/lib/dojo-service.ts`, `src/lib/history-service.ts`, `GET /api/dojo/lessons`, `POST /api/dojo/progress` (origin guard + transaksi upsert), `GET /api/history/summary`, dan peningkatan SRS berbobot di `GET /api/adventure/question` (tetap tanpa bocor `correctIndex`).
  - UI baru: `DojoClient.tsx`, `LessonDetailModal.tsx` (memakai `<Modal>`), `WritingCanvas.tsx` (HTML5 Canvas HiDPI Pointer Events `touch-action: none`, Undo, Clear, Toggle Panduan, animasi *Putar Urutan Guratan*), dan `HistoryClient.tsx` 3 tab (Riwayat Petualangan + akurasi + *Lanjut dari Sini*, Save & Load Slots, Buku Catatan / Grimoire).
  - Perbaikan produksi Better Auth: `resolveTrustedOrigins()` di `src/lib/origin-guard.ts` otomatis mengizinkan pasangan apex/www (`aruji-quest.web.id` & `www.aruji-quest.web.id`) serta `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL`.
  - Seluruh gerbang kualitas `bun run check` lulus (exit code `0`, Biome 81 berkas bersih, `tsc --noEmit` 0 error, 34/34 `bun test`, 6/6 `audit:all`, `next build` sukses). Ringkasan tersimpan di `.agents/HASIL.md`.
- **2026-12-28 (Fase 4 — Selesai & Terverifikasi):**
  - Dependensi terpasang: `howler@2.2.4` dan `@types/howler@2.2.13`. Tidak ada perubahan pada `src/db/schema.ts` (seluruh 14 tabel sudah tersedia sejak Fase 1).
  - Boss Battle PixiJS v8: `isBossCheckpointSegment` (setiap akhir 3 checkpoint pada jarak `96%`, tidak bisa dilewati Shortcut Gate), `getBossForStage` (`Oni Hiragana` N5 s.d. `Kaisar Aruji` N1, HP 3× monster biasa), generator Boss prosedural + auto-deteksi opsional `public/monsters/<jlpt>/boss*.{webp,png}`, skala sprite `1.5×`, aura crimson-emas berdenyut, *tint* atmosfer langit Boss di `ParallaxController`, screen shake lebih kuat, dan `StageClearModal` (`mode: "stage_clear"` di `/api/adventure/checkpoint`).
  - Sistem Koin, Shop, Equipment & Consumables: 15 soal `boss` (3 per N5–N1) + 11 item Toko (4 senjata, 4 zirah, 3 consumable: *Onigiri Hangat*, *Gulungan Waktu*, *Kacamata Furigana*) di `src/db/seed-data.ts` (seed idempotent 2× -> `43 materi Dojo, 60 soal JLPT (N5–N1), 11 item Toko`). API baru: `GET /api/shop`, `POST /api/shop/buy` (transaksi atomik `coins >= totalPrice`), `POST /api/shop/equip`, `POST /api/adventure/use-item` (stok atomik, bonus `+5d` token HMAC, petunjuk Furigana tanpa bocor `correctIndex`). Bonus equipment ATK/DEF & koin (`+10` normal, `+25` shortcut, `+100` boss) aktif di `POST /api/adventure/answer`.
  - Audio Engine (`src/lib/audio.ts`): Howler.js dengan auto-deteksi berkas lokal di `public/assets/audio/` (`resolveAvailableAudioTracks` + `<AudioBootstrap />`) serta fallback Web Audio API pentatonik lokal (zero 404 tanpa CDN). Pelafalan Jepang `speakJapanese` memakai audio lokal atau fallback Web Speech API (`ja-JP`). Preferensi mute/volume persisten di `localStorage` lewat `<AudioToggle />` di Hub, Dojo, Shop, dan `AdventureHUD`.
  - Bulk Question Importer: `src/lib/question-importer.ts` + `src/db/import-questions.ts` (`bun run db:import`), mendukung JSON/CSV dengan validasi Zod `.strict()` dan ID deterministik. Template contoh di `data/sample-questions.json` (10 soal) dan `data/sample-questions.csv` (5 soal), terverifikasi dry-run & idempotent upsert 2×.
  - Seluruh gerbang kualitas `bun run check` lulus (exit code `0`, Biome 97 berkas bersih, `tsc --noEmit` 0 error, 48/48 `bun test`, 6/6 `audit:all`, `next build` sukses). Ringkasan tersimpan di `.agents/HASIL.md`.
  - Catatan deploy: jalankan `bun run db:seed` (dan opsional `bun run db:import --file=./data/sample-questions.json`) sekali lagi terhadap database Turso produksi setelah deploy agar 15 soal Boss dan 11 item Toko muncul di situs live.
- **2026-12-29 (Kelengkapan Materi Dojo N5 — Selesai & Terverifikasi):**
  - Seluruh materi pembelajaran Dojo fondasi & JLPT N5 dilengkapi menjadi **203 materi**: **46 Hiragana** (Gojūon `あ–ん`), **46 Katakana** (Gojūon `ア–ン`), **103 Kanji N5** (Angka, Waktu, Arah, Keluarga/Tubuh, Alam, Tempat/Sekolah, Kata Sifat, Kata Kerja), dan **8 Kanji starter N4–N1**.
  - Data dipecah rapi ke `src/db/lessons/` (`types.ts`, `hiragana.ts`, `katakana.ts`, `kanji-n5-a.ts`, `kanji-n5-b.ts`, `kanji-advanced.ts`) dan `src/db/strokes/` (urutan guratan standar Jepang ternormalisasi `0..100` untuk seluruh 203 materi), dirakit ulang oleh `src/db/seed-data.ts` dan `src/db/stroke-data.ts` dengan seluruh 43 ID legacy tetap utuh.
  - Batas query ditingkatkan agar tidak terpotong di 120 baris: `src/lib/dojo-service.ts` (`lessons` & `lessonProgress` -> `limit(1000)`) dan `src/app/api/adventure/question/route.ts` (`lessonProgress` -> `limit(500)`).
  - UI Dojo ditambah lencana jumlah Kanji per level JLPT di `src/components/dojo/DojoClient.tsx` dan lencana `{jumlah} guratan` di `src/components/dojo/WritingCanvas.tsx`.
  - Verifikasi penuh lulus: `bun test src/db/seed-data.test.ts` (4/4, 1477 assertion), `bun run db:seed` 2× idempotent (`203 materi Dojo, 70 soal JLPT (N5–N1), 11 item Toko`), dan `bun run check` exit code `0` (`biome check .` 108 berkas bersih, `tsc --noEmit`, `bun test`, 6/6 `audit:all`, `next build`).
  - Catatan deploy: jalankan `bun run db:seed` terhadap database Turso produksi agar 203 materi Dojo tampil di situs live.
- **2026-12-29 (Opsi B: Audio Pelafalan Lokal N5, Latihan Kuis & Listening, Latihan Pengucapan — Selesai & Terverifikasi):**
  - **Generator Audio Lokal:** `src/lib/dojo-audio.ts` + `scripts/generate-dojo-audio.ts` (`bun run assets:audio`) menghasilkan **157 file `.mp3` lokal** (`ja-JP-NanamiNeural` + `ffmpeg`, total **1.99 MB**) di `public/assets/audio/ja/` (46 Kana bersama + 111 Kanji dari bacaan Hiragana murni). Zero dependensi npm baru & zero perubahan `src/db/schema.ts`.
  - **Engine Audio & Anti-Spoiler Kuis:** `src/lib/audio.ts` kini mendukung cache `Howl`, anti tumpang tindih, dan kecepatan `rate` (`1×` / `0.7×`). `src/lib/dojo-service.ts` dan `GET /api/adventure/question` otomatis menautkan `audioUrl` lokal bila berkas tersedia. `src/components/game/QuizModal.tsx` menyembunyikan tombol speaker sebelum menjawab khusus soal baca (`isReadingQuestionPrompt`) lalu menampilkan tombol **Dengarkan (1×)** dan **Lambat (0.7×)** di panel feedback.
  - **Latihan Pengucapan (Speaking):** `src/lib/pronunciation.ts` + `src/components/dojo/PronunciationPractice.tsx` memakai Web Speech Recognition (`ja-JP`, `maxAlternatives = 5`) dengan tabel homofon Kana tunggal serta fallback otomatis ke **Mode Shadowing** bila browser belum mendukung mikrofon; tersemat di `src/components/dojo/LessonDetailModal.tsx`.
  - **Mode Latihan Kuis & Listening Dojo:** `src/lib/dojo-quiz.ts` + `POST /api/dojo/quiz-complete` (origin guard, auth guard, Zod `.strict()`, `db.transaction`) + `src/components/dojo/DojoQuizPanel.tsx` (shortcut `1–4`, `Enter`/`Space`, auto-play Listening, auto-save progres, *Ulangi Huruf yang Salah*, *Tandai Semua Jawaban Benar sebagai Hafal*) terintegrasi di `src/components/dojo/DojoClient.tsx`.
  - **Verifikasi penuh:** `bun run assets:audio` idempotent (0 baru, 157 dilewati, 1.99 MB), `bun run check` exit code `0` (`biome check .` 118 berkas bersih, `tsc --noEmit`, seluruh `bun test`, 6/6 `audit:all`, `next build`).
- **2026-12-29 (Paket Lengkap JLPT N4 — Opsi 3: Dojo, Jukugo, Filter Tema, Audio Lokal & Petualangan — Selesai & Terverifikasi):**
  - **170 Kanji N4 Lengkap & Re-index N3–N1:** seluruh 170 Kanji JLPT N4 (2 ID legacy `lesson-kanji-n4-ben`, `lesson-kanji-n4-kei` utuh + 168 Kanji baru, `orderIndex: 401..570`) disusun di `src/db/lessons/kanji-n4-{a,b,c}.ts` lengkap dengan urutan guratan vektor `0..100` di `src/db/strokes/kanji-n4-{a,b,c}.ts`. Total Dojo naik dari `203` menjadi **371 materi**. Blok `orderIndex` starter N3–N1 di `src/db/lessons/kanji-advanced.ts` digeser bebas tabrakan (`N3: 1001..1002`, `N2: 2001..2002`, `N1: 3001..3002`). Zero perubahan pada `src/db/schema.ts`.
  - **8 Tema Kanji & 2 Contoh Kata Majemuk (*Jukugo*) per Kanji:** dibuat di `src/db/lessons/kanji-themes.ts` dan `src/db/lessons/kanji-jukugo*.ts` untuk seluruh **279 Kanji** (103 N5 + 170 N4 + 6 N3–N1) dengan bacaan Hiragana murni tanpa huruf Latin, digabungkan di `src/lib/dojo-service.ts` (`theme`, `themeLabel`, `jukugo`).
  - **168 File Audio Pelafalan Lokal N4:** `bun run assets:audio` menghasilkan **325 file `.mp3` lokal** (`168` baru + `157` dilewati, total **4.14 MB**) di `public/assets/audio/ja/`, terverifikasi idempoten 2× (`0 baru, 325 dilewati`).
  - **52 Soal Petualangan N4 Baru (Total 60 Soal N4):** `src/db/questions/n4.ts` menambah `36 normal` (14 Kanji tertaut `lessonId` untuk SRS, 11 kosakata, 11 tata bahasa inti N4), `10 shortcut`, dan `6 boss` (total 9 soal Boss N4 melawan *Garuda Es*). Batas query `GET /api/adventure/question` dinaikkan dari `100` ke `200` (tetap zero `correctIndex`).
  - **Pembaruan UI Dojo & Kuis Dojo:** `DojoClient.tsx` menambah dropdown filter 8 Tema Kanji + pencarian kata *Jukugo*; `LessonDetailModal.tsx` menampilkan lencana Tema & kartu **Contoh Kata (Jukugo)** dengan tombol audio Web Speech API `ja-JP` per kata; `DojoQuizPanel.tsx` & `src/lib/dojo-quiz.ts` memakai hitungan Kanji dinamis per level JLPT dan filter Tema Kanji opsional.
  - **Verifikasi penuh:** `bun run db:seed` 2× idempoten (`371 materi Dojo, 122 soal JLPT (N5–N1), 11 item Toko`), `bun run assets:audio` 2× idempoten (`325` file `.mp3`, `4.14 MB`), `bun run check` exit code `0` (`biome check .` 130 berkas bersih, `tsc --noEmit` 0 error, seluruh `bun test` lulus termasuk 7.001 assertion data/audio/kuis, 6/6 `audit:all` lulus termasuk 17/17 label formulir, `next build` sukses dalam `12.6s`).
  - **Catatan deploy:** jalankan `bun run db:seed` terhadap database Turso produksi dan commit/deploy `public/assets/audio/ja/*.mp3` agar seluruh 371 materi Dojo, 60 soal N4, dan audio lokal N4 aktif di situs live.
- **2026-12-29 (Revisi 2: Genapkan 200 Kanji N4 + 60 Soal N5 + Badge CEFR A1–C1 — Selesai & Terverifikasi):**
  - **200 Kanji N4 Lengkap (Total Dojo 401 Materi):** menambah 30 Kanji N4 berfrekuensi tinggi (`orderIndex: 571..600`) di `src/db/lessons/kanji-n4-d.ts`, urutan guratan di `src/db/strokes/kanji-n4-d.ts`, pemetaan tema di `src/db/lessons/kanji-themes.ts`, dan 2 contoh *Jukugo* murni per Kanji di `src/db/lessons/kanji-jukugo-n4-c.ts`. Total Dojo: **401 materi** (46 Hiragana, 46 Katakana, 103 Kanji N5, **200 Kanji N4**, 6 starter N3–N1; kumulatif N5+N4 = **303 Kanji**). Soal `q-n4-022` (`決める`) dan `q-n4-026` (`予約`) ikut ditautkan ke `lessonId` baru.
  - **+30 Audio Lokal `.mp3`:** `bun run assets:audio` menghasilkan **355 file `.mp3` lokal** (`30` baru + `325` dilewati, total **4.54 MB**), terverifikasi idempoten 2×.
  - **60 Soal Petualangan N5 (Menyamai N4):** menambah 32 soal N5 baru di `src/db/questions/n5.ts` (`21 normal`, `5 shortcut`, `6 boss`) -> total N5 menjadi **60 soal** (`40 normal`, `11 shortcut`, `9 boss`).
  - **Badge CEFR Resmi (JLPT 2025/2026):** menambahkan `cefrTag` (`CEFR A1`–`CEFR B2–C1`) di `src/lib/assets.ts` (`JLPT_ZONE_META`) dan menampilkannya pada banner *Lanjutkan Terakhir* serta 5 kartu zona di `src/components/hub/HubClient.tsx`.
  - **Verifikasi penuh:** `bun run db:seed` 2× idempoten (`401 materi Dojo, 154 soal JLPT (N5–N1), 11 item Toko`), `bun run check` exit code `0` (`biome check .` 134 berkas bersih, `tsc --noEmit` 0 error, seluruh `bun test` lulus termasuk `7.757` assertion data/audio/kuis, `6/6` `audit:all` lulus termasuk `17/17` label formulir, `next build` sukses `13.1s`).
- **2026-12-29 (Paket Lengkap JLPT N3 — CEFR A2–B1: Dojo, Jukugo, Audio Lokal & Petualangan — Selesai & Terverifikasi):**
  - **360 Kanji N3 Lengkap (Total Dojo 759 Materi):** 2 ID legacy (`lesson-kanji-n3-kaku`, `lesson-kanji-n3-kai`) + 358 Kanji N3 baru (`orderIndex: 1001..1360`, tepat 45 Kanji × 8 tema) disusun di `src/db/lessons/kanji-n3-{a,b,c,d,e,f}.ts`, urutan guratan vektor `0..100` di `src/db/strokes/kanji-n3-{a,b,c,d,e,f}.ts`, serta pemetaan tema di `src/db/lessons/kanji-themes.ts`. Total Dojo: **759 materi** (`46` Hiragana, `46` Katakana, `103` Kanji N5, `200` Kanji N4, **360 Kanji N3**, `4` starter N2–N1; **667 total Kanji**, kumulatif N5+N4+N3 = **663 Kanji**). Memperbaiki 1 ID duplikat (`留` dipisah dari `泊` menjadi `lesson-kanji-n3-ryuu-stay`). Zero perubahan pada `src/db/schema.ts`.
  - **Jukugo N3 (360 × 2 Contoh):** dibuat di `src/db/lessons/kanji-jukugo-n3-{a,b,c,d}.ts` dan digabungkan di `src/db/lessons/kanji-jukugo.ts` dengan bacaan Hiragana/Katakana murni tanpa huruf Latin/tanda kurung.
  - **52 Soal Petualangan N3 Baru (Total 60 Soal N3):** `src/db/questions/n3.ts` menambah `36 normal` (14 Kanji tertaut `lessonId` untuk SRS, 11 kosakata, 11 tata bahasa inti N3), `10 shortcut`, dan `6 boss` (total **60 soal N3**: `40 normal`, `11 shortcut`, `9 boss` melawan *Phoenix Api*).
  - **Batas Query & Dropdown Level:** menaikkan `.limit()` di `src/lib/dojo-service.ts` (`1000` -> `2000`) dan `src/app/api/adventure/question/route.ts` `lessonProgress` (`500` -> `1000`), serta mengurutkan dropdown level di `src/components/dojo/DojoQuizPanel.tsx` menjadi `N5..N1` lalu `Semua Level`.
  - **+358 Audio Lokal `.mp3`:** `bun run assets:audio` (2× idempoten) menghasilkan **713 file `.mp3` lokal** (`358` baru + `355` dilewati, total **9.19 MB**) di `public/assets/audio/ja/`.
  - **Verifikasi penuh:** `bun test src/db/seed-data.test.ts src/lib/dojo-audio.test.ts src/lib/dojo-quiz.test.ts` lulus (`14/14`, `13.315+` assertion), `bun run db:seed` 2× idempoten (`759 materi Dojo, 206 soal JLPT (N5–N1), 11 item Toko`), `bun run check` exit code `0` (`biome check .` 153 berkas bersih, `tsc --noEmit` 0 error, seluruh `bun test` lulus, `6/6` `audit:all` lulus termasuk `17/17` label formulir, `next build` sukses).
  - **Catatan deploy:** tidak perlu reset Turso. Commit/deploy `public/assets/audio/ja/*.mp3` lalu jalankan `bun run db:seed` sekali terhadap database Turso produksi.
- **2026-12-29 (Fase 7 — Selesai & Terverifikasi):**
  - **FSRS 4 Level & Question Engine (`7A.2`):** menambahkan `src/lib/study-modes.ts` (client-safe), `src/lib/fsrs.ts` (`ts-fsrs@6.0.1` dengan auto-rating `1..4`, preview interval 4 tombol, *Sibling Burying* 6 giliran, jendela exclude 24 kartu, jeda minimal 3 soal untuk *Again*), dan `src/lib/question-engine.ts` (smart distractors visual/tema, multi-arah dinamis 5 arah dari 759 `lessons`, serta enkripsi `sealAnswerData` AES-256-GCM sehingga `GET /api/adventure/question` tidak pernah menyebut `correctIndex`).
  - **Adventure API, Mode Switcher & Grimoire FSRS (`7A.3`):** memperbarui `PATCH /api/character` (`preferredStudyMode`), membuat `POST /api/adventure/srs-override`, memperbarui `GET /api/adventure/question`, `POST /api/adventure/answer`, `POST /api/adventure/use-item` (support `dyn:...` & `+10s` di Boss Rage), `src/lib/history-service.ts` (baca `srs_cards` + fallback `learning_history`), `HubClient.tsx`, `AdventureHUD.tsx`, `AdventureClient.tsx`, `QuizModal.tsx`, dan `HistoryClient.tsx`.
  - **Practice Arena `/practice` (`7B`):** membuat API `/api/practice/decks` (maks. 10 deck/karakter), `/api/practice/session`, dan `/api/practice/rate`, serta halaman `/practice` lengkap (`PracticeClient.tsx` dengan preset Gojūon/Tema Kanji/Leech/Belum Hafal, `PracticeDrillPanel.tsx` 4 tombol AnkiDroid, dan `PracticeSparringPanel.tsx` Boneka Kayu Dojo berbasis Framer Motion tanpa konteks WebGL kedua).
  - **Boss Rage Mode (`7C`):** menambahkan 40 soal Boss Rage (`src/db/questions/boss-rage.ts`: 4 `mcq` dokkai + 4 `sentence_builder` per level N5–N1), wiring `seed-data.ts` & `seed.ts` (idempoten 2×: `759 materi Dojo, 246 soal JLPT (N5–N1), 11 item Toko`), UI Banner Rage & Sentence Builder di `QuizModal.tsx`, efek aura/tint/shake/hitstop 80ms di `PixiStage.tsx` / `EntitySprite.ts` / `ParallaxController.ts`, serta `setBgmRate(1.12)` di `src/lib/audio.ts`.
  - **Verifikasi penuh:** `bun run db:seed` 2× idempoten, `bun run check:quick` exit code `0` (`biome check .` 169 berkas bersih, `tsc --noEmit` 0 error, `84/84 bun test` dengan `16.543` assertion, `6/6 audit:all` lulus termasuk `0` pelanggaran anti-cheat & `25/25` label formulir), dan `bun run build` (`next build`).
  - **Catatan deploy:** jalankan `bun run db:push` dan `bun run db:seed` terhadap database Turso produksi setelah deploy agar tabel `srs_cards`/`practice_decks`, kolom baru, dan 40 soal Boss Rage aktif di situs live.
- **2026-12-29 (Sinkronisasi & Final PRD Fase 6 Multiplayer — Siap Eksekusi):**
  - Seluruh keputusan desain Fase 6 diselaraskan dengan kondisi codebase pasca-Fase 7 & fitur *Ubah Karakter*: arsitektur Hybrid Vercel + Cloudflare Workers & SQLite-backed Durable Objects (`mp-server/` diisolasi di `tsconfig.json`, `.vercelignore`, `.gitignore`, `biome.json`), guard kriptografis S2S `requireInternalMultiplayerHmac` pada `scripts/audit-*.ts` (tanpa whitelist palsu), gabungan soal MCQ statis + generator dinamis Fase 7 (tanpa `sentence_builder`/`listening`, kategori `Kana` khusus N5) + paket seed minimum `+15 MCQ N2` & `+15 MCQ N1`, opt-in 1-klik simpan soal salah ke `srs_cards` (FSRS `Again = 1`), snapshot stok Shop *Onigiri* & *Gulungan Waktu* di JWT + potong atomik di `/finalize`, kosmetik Honor Shop lintas aplikasi (Hub/`CharacterAvatar` + PixiJS Multiplayer & Adventure), reuse 5 Boss animated asli untuk rotasi mingguan, Synthetic NPC Shadow untuk *cold start* Ranked (Co-op tetap 2–4 pemain asli), dan *Lazy Period-Key Reset* WIB tanpa Cron.
  - Dokumen `docs/phase_6_multiplayer_specification.md`, `docs/prd_master_nihongo_quest.md`, dan `docs/project_progress_tracker.md` telah disinkronkan; menunggu perintah eksekusi Tahap 6A.
- **2026-12-29 (Fase 6 — Tahap 6A: Selesai & Terverifikasi):**
  - **Task 6A.1:** Menambahkan 6 tabel baru ke `src/db/schema.ts` (`multiplayer_ranks`, `character_mp_meta`, `multiplayer_matches`, `shadow_recordings`, `honor_shop_items`, `character_cosmetics`), paket +15 MCQ N2 (`src/db/questions/n2.ts`) & +15 MCQ N1 (`src/db/questions/n1.ts`), katalog seed 14 item kosmetik (`src/db/honor-shop-data.ts`), dan isolasi `mp-server/` di `tsconfig.json`, `.vercelignore`, `.gitignore`, `biome.json`, serta `.env.example`. `bun run db:push --force` & `bun run db:seed` 2× idempoten: `759 materi Dojo, 276 soal JLPT (N5–N1), 11 item Toko, 14 item Honor Shop`.
  - **Task 6A.2:** Mengimplementasikan `src/lib/mp-internal-guard.ts` (`requireInternalMultiplayerHmac`, fail-closed di prod, anti-replay `<= 30s`, `timingSafeEqual`), `src/lib/mp-ticket.ts` (JWT HS256 60s), `src/lib/mp-categories.ts` (client-safe agar Turbopack tidak menarik `node:fs`), `src/lib/mp-cosmetics.ts`, `src/lib/mp-ranking.ts` (WIB `UTC+7` Lazy Reset, 6 pangkat, MMR, Demotion Shield, hadiah), `src/lib/mp-raid-rotation.ts` (5 Boss animated asli), `src/lib/mp-questions.ts` (statis + dinamis non-`listening`), dan `src/lib/mp-service.ts` (transaksi finalize idempoten + potong consumable atomik + opt-in FSRS `saveMatchMistakesToFsrs`). Menyelaraskan `scripts/audit-route-auth.ts`, `scripts/audit-route-guard.ts`, dan `scripts/audit-anti-cheat.ts` (struktural, tanpa whitelist palsu) serta membuat 4 API route baru (`/api/multiplayer/{ticket,save-mistakes}` dan `/api/internal/multiplayer/{questions,finalize}`).
  - **Task 6A.3:** Menginisialisasi proyek terisolasi `mp-server/` (Cloudflare Workers + SQLite-backed Durable Objects `CoopRaidRoom` & `Matchmaker`, `wrangler.toml`, `tsconfig.json`, `package.json`), library murni Web Crypto (`src/lib/{security,room-code,combat}.ts`), dan router `src/index.ts` (Origin whitelist, JWT verify, single-session kick, rate limit 3 room/menit, payload cap 2 KB, WebSocket Hibernation API, reconnect grace 15d, Boss HP `-25%` saat DC permanen, *All-Out Slash*, *Enrage Shield*, *Cheer & Revive*, anti-bot `< 300ms` 3×). `bun run --cwd mp-server typecheck` & `bun test mp-server/src` lulus (`10 pass, 0 fail`).
  - **Task 6A.4:** Menambahkan kartu Arena Multiplayer di `src/app/hub/page.tsx` & `src/components/hub/HubClient.tsx`, store `src/stores/useMultiplayerStore.ts` (zero `correctIndex`), `src/game/multiplayer/MultiplayerPixiStage.tsx` (`next/dynamic` `{ ssr: false }`), serta halaman & UI Co-op (`/multiplayer`, `/multiplayer/coop/[code]`, `MultiplayerHubClient.tsx`, `CoopArenaClient.tsx`, `CoopHUD.tsx`, `EmoteBar.tsx`, `MatchSummaryModal.tsx` dengan opt-in *"Masukkan ke Grimoire FSRS"*).
  - **Verifikasi Penuh:** `bun run check` exit code `0` (`biome check .`, `tsc --noEmit`, seluruh `bun test`, `6/6 audit:all` — `13/13 isSubmittingRef`, `0` dialog ilegal, `33/33` label formulir, `0` pelanggaran anti-cheat — dan `next build` Turbopack sukses).