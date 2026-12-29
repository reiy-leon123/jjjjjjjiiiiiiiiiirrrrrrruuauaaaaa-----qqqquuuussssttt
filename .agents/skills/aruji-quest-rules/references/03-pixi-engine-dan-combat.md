# 03 — PixiJS v8 Engine, Zustand FSM, Combat & Audio

Dokumen ini menjadi panduan saat menyentuh `src/game/**`, `src/stores/**`, `src/lib/combat.ts`, `src/lib/assets.ts`, dan `src/lib/audio.ts`.

---

## 1. PixiJS v8 SSR Safety & React Strict Mode

- **Isolasi Client:** Semua berkas yang mengimpor `pixi.js` wajib berada di `src/game/` dan hanya dimuat melalui komponen `"use client"` yang diimpor dengan `next/dynamic(..., { ssr: false })`.
- **Inisialisasi Async & Guard Unmount:** React Strict Mode memicu mount -> unmount -> remount secara cepat saat dev.
  - Gunakan flag lokal `let cancelled = false;` sebelum `await app.init(...)`.
  - Jika `cancelled === true` setelah `await app.init()` selesai, langsung panggil `app.destroy(true, { children: true, texture: false })` dan jangan menempelkan `app.canvas` ke DOM.
  - Pada cleanup `useEffect`, set `cancelled = true`, hapus listener/unsubscribe Zustand, dan jalankan `app.destroy(...)` jika `app` sudah terinisialisasi.
- **Satu Konteks GPU:** Jangan pernah memount lebih dari satu `PIXI.Application` secara bersamaan.
- **Zero Per-Frame React Re-render:**
  - Loop 60 FPS (`app.ticker`) hanya memperbarui posisi `TilingSprite` parallax, animasi `AnimatedSprite`, dan efek tween/shake di dalam PixiJS.
  - Komunikasi dari React/Zustand ke PixiJS memakai `useGameStore.subscribe(...)` untuk mendeteksi transisi `phase`, event attack/hurt/critical, dan perubahan monster — tidak memanggil `setState` React di setiap tick.

---

## 2. Manajemen Aset User (`public/`) & Placeholder Fallback

- Pemilik proyek menyediakan sendiri gambar/foto karakter, monster, dan background di `public/` (contoh awal: `public/character/male full.png`).
- **Dilarang menimpa atau menghapus berkas gambar milik user di `public/`.**
- Pusatkan seluruh path gambar dan konfigurasi frame di `src/lib/assets.ts` agar pergantian aset cukup mengubah 1 berkas.
- Di `src/game/AssetLoader.ts`:
  - Coba muat tekstur dari `public/assets/...` via `Assets.load()`.
  - Jika berkas belum tersedia, kembalikan generator `PIXI.Graphics` placeholder (siluet karakter, monster berwarna per tingkat JLPT, bukit/awan/jalan sederhana) sehingga gameplay tetap bisa diuji 100% tanpa error 404 yang mematahkan loop.

---

## 3. Finite State Machine (`useGameStore`)

Seluruh alur Mode Petualangan tunduk pada 7 state resmi:
1. `EXPLORING` — Karakter berlari, parallax bergulir, `distanceProgress` naik menuju target encounter / shortcut / checkpoint.
2. `ENCOUNTER` — Parallax berhenti, monster masuk dari kanan, karakter ke animasi `idle`, lalu masuk `COMBAT_TURN`.
3. `COMBAT_TURN` — `QuizModal` aktif dengan timer; menunggu verifikasi `POST /api/adventure/answer`.
4. `VICTORY_ENCOUNTER` — Animasi monster kalah (`fade-out`), tambah EXP/koin, cek apakah lanjut `EXPLORING` atau `CHECKPOINT_REACHED` / `STAGE_CLEAR`.
5. `SHORTCUT_GATE` — Muncul di titik 50% jarak; pemain memilih ambil soal `shortcut` (8 detik, lompat +35% jarak + 25 EXP) atau jalur normal.
6. `CHECKPOINT_REACHED` — Pulihkan 50% HP (100% jika Level Up), panggil `POST /api/adventure/checkpoint` (auto-save + log), tampilkan modal pilihan lanjut / simpan manual / kembali ke Hub.
7. `GAME_OVER` — Tampilkan ringkasan soal salah di sesi ini; EXP & riwayat tetap tersimpan; opsi Respawn di Checkpoint Terakhir atau Belajar di Dojo.

---

## 4. Rumus Deterministik (`src/lib/combat.ts`)

Semua angka wajib murni, deterministik, dan memiliki unit test `src/lib/combat.test.ts`:
- **Stats awal Lv.1:** `maxHp = 100`, `atk = 15`, `def = 5`, `level = 1`, `exp = 0`, `coins = 0`.
- **Target EXP:** `expToNextLevel(level) = level * 50`.
- **EXP Benar:** `15` (normal), `25` (shortcut), `40` (boss). Bonus kalahkan monster: `+20 EXP`.
- **Naik Level (mendukung multi-level-up bila EXP berlebih):** tiap naik level: `maxHp += 10`, `atk += 3`, `def += 1`, `currentHp = maxHp`.
- **Damage Pemain:** normal `effectiveAtk`; Critical Hit (sisa waktu `>= 0.70`): `Math.round(effectiveAtk * 1.5)`. (`effectiveAtk = character.atk + equippedWeaponBonus`, `effectiveDef = character.def + equippedArmorBonus`).
- **Damage Monster:** `Math.max(2, monsterAtk - effectiveDef)` (untuk gagal shortcut: `Math.max(2, Math.floor(monsterAtk * 0.7) - effectiveDef)`).
- **Timer Default:** `10s` (normal), `8s` (shortcut), `12s` (boss / kanji N2–N1).
- **Scaling Monster per JLPT:** N5 (HP 30–45, ATK 12–16), N4 (45–60, 18–22), N3 (60–80, 24–30), N2 (80–100, 32–38), N1 (100–130, 40–50). Boss: HP 3× monster biasa.

---

## 5. Audio & Pelafalan Jepang (Fase 4 + Dojo Audio)

- Singleton client-side di `src/lib/audio.ts` memakai **Howler.js** dengan aset lokal di `public/assets/audio/`.
- Preferensi `muted` dan `volume` disimpan di `localStorage` (bukan di database).
- Fungsi `speakJapanese(text, audioUrl?, options?)`: prioritaskan `audioUrl` lokal via Howler.js dengan cache `Howl`, pencegahan tumpang tindih (`activeSpeechHowl`), dan dukungan `SpeakOptions { rate }` (`1×` normal & `0.7×` lambat); jika kosong, fallback ke `window.speechSynthesis` dengan `lang = "ja-JP"` (tunggu event `voiceschanged` bila daftar suara belum termuat).
- **Generator Audio Lokal (`scripts/generate-dojo-audio.ts` / `bun run assets:audio`):** mendukung tiga provider resmi & aman komersial lewat `--provider=aivis|azure|voicevox` (default `azure`), `--dry-run`, dan `--force`. Provider `aivis` memanggil **AivisSpeech Engine** lokal (`AIVIS_URL` default `http://127.0.0.1:10101`, `AIVIS_SPEAKER` default `888753760` *まお / ex-Anneli — Normal* berlisensi ACML 1.0) + `ffmpeg`; provider `azure` memanggil **Azure AI Speech REST API** (`ja-JP-NanamiNeural`, rate `-6%`, output langsung `audio-24khz-48kbitrate-mono-mp3` via `AZURE_SPEECH_KEY` & `AZURE_SPEECH_REGION`); provider `voicevox` memanggil **VOICEVOX Engine** lokal (`VOICEVOX_URL`, `VOICEVOX_SPEAKER`) + `ffmpeg` (`-ac 1 -ar 24000 -b:a 48k`, **tanpa** filter `silenceremove` agresif yang dapat memotong vokal pendek 1-mora). Berkas `.mp3` disimpan di `public/assets/audio/ja/`; pasangan Hiragana/Katakana berbagi 1 berkas `kana-<slug>.mp3`.
- **Anti-Spoiler Kuis (`QuizModal.tsx`):** soal yang prompt-nya cocok dengan `isReadingQuestionPrompt` (`cara baca` / `membaca` / `bacalah`) wajib mengunci tombol speaker sebelum dijawab agar tidak membocorkan jawaban bacaan; audio `1×` & `0.7×` aktif di panel feedback setelah verifikasi server.
- **Latihan Pengucapan (`src/lib/pronunciation.ts` + `PronunciationPractice.tsx`):** memakai Web Speech Recognition (`ja-JP`, `maxAlternatives = 5`) dengan normalisasi Katakana→Hiragana, pencocokan okurigana, dan tabel homofon Kana tunggal, serta fallback otomatis ke *Mode Shadowing* bila browser tidak mendukung mikrofon.
