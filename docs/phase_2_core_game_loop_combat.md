# PHASE-2-GAME: PixiJS v8 Runner Engine, Combat, Shortcut & Save/Load

> **Prasyarat:** Semua task di `docs/phase_1_foundation_auth_hub.md` selesai. Baca `AGENTS.md`, `docs/prd_master_nihongo_quest.md` (terutama Bagian 5, 6, dan 8), dan `docs/project_progress_tracker.md` sebelum memulai.

## Tujuan Fase 2
Membangun inti permainan *2D Side-Scrolling Runner RPG* menggunakan **PixiJS v8** yang terhubung mulus dengan **Zustand** dan **React/Framer Motion HUD**, mencakup mekanik berjalan lurus, pertarungan kuis pilihan ganda berbatas waktu, jalan pintas (*Shortcut Gate*), checkpoint, serta sistem Auto-Save dan Manual Save/Load.

---

## Task 2.1: Setup PixiJS v8 & Canvas Wrapper (SSR-Safe)
1. Install dependensi:
   ```bash
   bun add pixi.js zustand
   ```
2. Buat komponen `src/game/PixiStage.tsx` dengan direktif `"use client"`.
   - Inisialisasi `new Application()` dari `pixi.js` (v8) secara *asynchronous* (`await app.init({ resizeTo: containerRef.current, backgroundAlpha: 0, antialias: true, preference: 'webgpu' })` dengan fallback otomatis ke WebGL).
   - Pastikan cleanup yang ketat di `useEffect` return (`app.destroy(true, { children: true, texture: false })`) untuk mencegah *memory leak* atau duplikasi kanvas di React Strict Mode.
3. Di halaman `src/app/adventure/[jlptLevel]/page.tsx`, impor `PixiStage` menggunakan `next/dynamic` dengan `{ ssr: false }` dan tampilkan *loading skeleton* RPG saat kanvas sedang diinisialisasi.

## Task 2.2: Asset Loader, Parallax (`TilingSprite`) & Sprite Controller
1. Buat `src/game/AssetLoader.ts`:
   - Gunakan `Assets.load()` dari PixiJS v8 untuk memuat **Texture Atlas (`.png` + `.json`)** atau **PNG Sprite Sheet** dari `public/assets/sprites/` dan lapisan latar dari `public/assets/bg/`.
   - **Fallback Placeholder:** Jika file aset belum tersedia di `public/assets/`, sediakan generator `Graphics` PixiJS (karakter kotak/siluet dengan pedang, monster dengan warna berbeda per tipe, dan bukit/awan sederhana) agar game tetap bisa dimainkan dan diuji 100% tanpa error.
2. Buat `src/game/ParallaxController.ts`:
   - Gunakan `TilingSprite` untuk 3 lapisan latar (*Sky/Mountains*, *Trees/Village*, *Ground*).
   - Saat state `EXPLORING`, geser `tilePosition.x` dengan kecepatan berbeda per lapisan (misal `0.3`, `1.0`, `2.5` px/frame) di dalam `app.ticker`.
   - Saat state selain `EXPLORING`, hentikan pergerakan *parallax* secara mulus.
3. Buat `src/game/EntitySprite.ts`:
   - Mengelola `AnimatedSprite` untuk karakter pemain (`male`/`female` sesuai DB) dan monster dengan state animasi: `idle`, `run`, `attack`, `hurt`.
   - Sediakan helper animasi visual ringan di PixiJS: efek *flash* merah saat kena hit, *lunge* maju saat menyerang, dan *fade-out* saat monster dikalahkan.

## Task 2.3: Zustand Store & Finite State Machine (`useGameStore`)
1. Buat `src/stores/useGameStore.ts` untuk mengelola state real-time:
   - `phase`: `'EXPLORING' | 'ENCOUNTER' | 'COMBAT_TURN' | 'VICTORY_ENCOUNTER' | 'SHORTCUT_GATE' | 'CHECKPOINT_REACHED' | 'GAME_OVER'`
   - `jlptLevel`, `currentStage`, `distanceProgress` (0–100% menuju checkpoint berikutnya), `currentCheckpoint`
   - `playerStats` (`hp, maxHp, atk, def, level, exp, expToNextLevel`)
   - `currentMonster` (`id, name, hp, maxHp, atk, isShortcutGate`)
   - `activeQuestion` (`id, prompt, subPrompt, options, timeLimit, difficulty`) — **tanpa `correctIndex`**
   - `sessionStats` (`monstersDefeated, questionsCorrect, questionsWrong, wrongQuestionsList`)
2. Hubungkan `PixiStage.tsx` ke `useGameStore.subscribe()` agar perubahan `phase` langsung memicu animasi karakter/monster dan pergerakan *parallax* tanpa menyebabkan React *re-render* di setiap frame (60 FPS tetap murni di `app.ticker`).

## Task 2.4: Combat Logic, API Verifikasi Server & React HUD
1. Buat `src/lib/combat.ts` berisi seluruh rumus deterministik dari `PRD-MASTER.md` Bagian 6 (`calculatePlayerDamage`, `calculateMonsterDamage`, `calculateExpAndLevelUp`).
2. Buat API Route Handlers (wajib cek sesi Auth + kepemilikan `characterId` + validasi Zod):
   - `GET /api/adventure/question?jlptLevel=N5&difficulty=normal`: Mengambil 1 soal acak dari tabel `questions` (tanpa mengirim `correctIndex`).
   - `POST /api/adventure/answer`: Menerima `{ characterId, questionId, selectedIndex, remainingTimeRatio, difficulty }`.
     - Server memverifikasi jawaban terhadap `questions.correctIndex`.
     - Server menghitung damage, EXP, dan Level Up, lalu memperbarui tabel `characters` dan `learning_history`.
     - Mengembalikan `{ isCorrect, correctIndex, explanation, damageDealt, isCritical, expGained, leveledUp, updatedCharacter }`.
3. Buat komponen UI overlay di atas kanvas PixiJS (menggunakan Tailwind + Framer Motion):
   - `src/components/game/AdventureHUD.tsx`: Bar HP & EXP karakter, indikator Level, jarak ke Checkpoint, dan tombol Pause/Save.
   - `src/components/game/QuizModal.tsx`: Menampilkan soal, 4 tombol pilihan ganda (mendukung klik & shortcut keyboard `1–4`), bar *countdown timer*, efek *Critical Hit* / angka damage melayang, serta *feedback* singkat (`explanation`) setelah menjawab.
   - `src/components/game/GameOverModal.tsx`: Menampilkan ringkasan soal yang salah dijawab di sesi ini + tombol *"Respawn di Checkpoint Terakhir"* dan *"Belajar di Dojo"*.

## Task 2.5: Jalan Pintas (*Shortcut Gate*) & Sistem Checkpoint
1. **Shortcut Gate:** Pada titik 50% jarak antar checkpoint, picu state `SHORTCUT_GATE` dengan modal pilihan:
   - **Ambil Jalan Pintas:** Meminta 1 soal `difficulty=shortcut` (timer 8 detik). Jika benar -> `distanceProgress` langsung meloncat +35% melewati 2 monster + bonus 25 EXP. Jika salah -> kena damage ringan (`Math.max(2, Math.floor(monsterAtk * 0.7) - def)`) & lanjut jalur normal.
   - **Jalur Normal:** Langsung kembali ke `EXPLORING`.
2. **Checkpoint Reached:** Saat `distanceProgress >= 100%`:
   - Pulihkan 50% HP pemain (atau 100% jika baru Level Up).
   - Panggil `POST /api/adventure/checkpoint` untuk memperbarui `stage_progress` (`lastCheckpoint`, `highestCheckpoint`, `currentHp`) dan membuat/memperbarui slot **Auto-Save** di `save_slots` serta mencatat ke `adventure_logs`.
   - Tampilkan modal *"Checkpoint Tercapai! Progress Tersimpan Otomatis"* dengan opsi **"Lanjut Jalan"** atau **"Kembali ke Hub Utama"**.

## Task 2.6: Manual Save/Load & Integrasi Hub Utama
1. Buat API `GET /api/saves` dan `POST /api/saves` (maksimal 3 slot manual + 1 slot Auto-Save per karakter).
2. Buat tombol **"Simpan Game"** di `AdventureHUD` (aktif saat `EXPLORING` atau `CHECKPOINT_REACHED`) yang menyimpan posisi checkpoint, HP, dan metadata ke `save_slots`.
3. Hubungkan tombol **"Lanjutkan Terakhir"** dan daftar **"Pilih Tingkatan (N5–N1)"** di Hub Utama (Fase 1) agar langsung memuat state dari `stage_progress` / `save_slots` ke halaman `/adventure/[jlptLevel]`.

---

## Kriteria Penerimaan (Acceptance Criteria)
- [ ] Kanvas PixiJS v8 tampil penuh responsif tanpa error SSR (`window is not defined`) dan tidak menduplikasi kanvas saat navigasi bolak-balik ke Hub.
- [ ] Karakter berjalan mulus dengan *parallax* `TilingSprite`, berhenti saat bertemu monster, dan menjalankan animasi serang/kena hit.
- [ ] Jawaban diverifikasi 100% di server; `correctIndex` tidak pernah muncul di network payload sebelum dijawab.
- [ ] EXP, Level Up (Full Heal + kenaikan stats), dan *Critical Hit* bekerja sesuai rumus di `PRD-MASTER.md`.
- [ ] Fitur *Shortcut Gate*, *Checkpoint Auto-Save*, dan *Manual Save/Load* tersimpan permanen di SQLite dan bisa dilanjutkan setelah *refresh* browser.
- [ ] `bun run check` (lint, typecheck, test, audit, build) lulus tanpa error.