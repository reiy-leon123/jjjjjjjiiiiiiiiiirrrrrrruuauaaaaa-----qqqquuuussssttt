# PHASE-4-POLISH: Boss Battle (PixiJS v8), Shop/Equipment, Audio & Bulk Importer

> **Prasyarat:** Semua task di Fase 1–3 (`docs/phase_1_*.md` s.d. `docs/phase_3_*.md`) selesai. Baca `AGENTS.md`, `docs/prd_master_nihongo_quest.md`, dan `docs/project_progress_tracker.md` sebelum memulai.

## Tujuan Fase 4
Menyempurnakan pengalaman bermain **Aruji Quest** dengan menghadirkan pertarungan *Boss* sinematik di akhir setiap zona menggunakan **PixiJS v8**, sistem ekonomi Koin & Toko (*Shop/Equipment/Consumables*), efek suara & pelafalan bahasa Jepang (**Howler.js + Web Speech API**), serta skrip *Bulk Importer* JSON/CSV untuk memuat ribuan soal JLPT N5–N1.

---

## Task 4.1: Boss Battle Sinematik di PixiJS v8
1. **Trigger Boss Zone:**
   - Pada akhir setiap *stage* (misal setelah melewati 3 *checkpoint* utama), picu fase `ENCOUNTER` khusus Boss (`isBoss: true`) dengan nama dan tampilan Boss khas per tingkatan JLPT (misal: *Oni Hiragana* di N5, *Tengu Kanji* di N4, dst.).
2. **Efek Visual Boss di PixiJS v8 (`src/game/`):**
   - Perbesar skala `AnimatedSprite` Boss (`scale.set(1.5)`) dan tambahkan aura/filter visual ringan (misal *tint* merah gelap atau *glow/drop-shadow* saat Boss bersiap menyerang).
   - Tambahkan efek *screen shake* pada container utama PixiJS saat terjadi *Critical Hit* atau serangan Boss, serta transisi warna langit/parallax menjadi lebih dramatis selama *Boss Battle*.
3. **Mekanik Pertarungan Boss:**
   - Boss mengambil soal dengan `difficulty = 'boss'` (timer 12 detik, HP 3x monster biasa, dan memberikan `40 EXP` per jawaban benar + bonus koin besar saat kalah).
   - Jika Boss dikalahkan -> status `adventure_logs` dicatat sebagai `'stage_clear'`, buka *stage* berikutnya di `stage_progress`, dan tampilkan modal kemenangan (*Stage Clear*).

---

## Task 4.2: Sistem Koin, Shop & Equipment (`shop_items` & `character_inventory`)
1. **Perolehan Koin:**
   - Update `POST /api/adventure/answer` agar memberikan koin setiap kali monster dikalahkan (`+10` koin monster normal, `+25` koin shortcut, `+100` koin Boss).
2. **API Shop & Inventory (Wajib Validasi Auth + IDOR + Zod):**
   - `GET /api/shop`: Mengambil daftar item dari `shop_items` beserta kepemilikan user di `character_inventory`.
   - `POST /api/shop/buy`: Memverifikasi saldo `characters.coins`, mengurangi koin, dan menambah item ke `character_inventory` secara transaksional di SQLite/Turso.
   - `POST /api/shop/equip`: Memasang/melepas `weapon` atau `armor` (`isEquipped = true`) yang otomatis menambah bonus `ATK` atau `DEF` karakter di `src/lib/combat.ts`.
   - `POST /api/adventure/use-item`: Menggunakan item `consumable` saat `COMBAT_TURN`:
     - **Onigiri:** Pulihkan `+40 HP` secara instan.
     - **Time Scroll:** Tambah `+5 detik` pada timer soal aktif.
     - **Furigana Glasses:** Menampilkan bantuan *furigana* / `subPrompt` untuk soal Kanji saat itu.
3. **UI Halaman Toko (`src/app/shop/page.tsx`) & Slot Item di `AdventureHUD`:**
   - Buat tampilan toko yang rapi dari Hub Utama (tab: *Senjata*, *Zirah*, *Item Pakai*) dan tambahkan tombol cepat *consumable* di `AdventureHUD` saat bertarung.

---

## Task 4.3: Audio Engine (Howler.js) & Pelafalan Jepang (Web Speech API)
1. Install dependensi:
   ```bash
   bun add howler
   bun add -d @types/howler
   ```
2. Buat `src/lib/audio.ts` (singleton client-side):
   - **BGM:** Loop musik santai untuk Hub/Dojo, musik lari untuk `EXPLORING`, dan musik tegang untuk `COMBAT_TURN` / Boss Battle (menggunakan file `.mp3` / `.ogg` di `public/assets/audio/`).
   - **SFX:** Suara tebasan pedang, *Critical Hit*, terkena serangan, jawaban benar/salah, tombol klik, dan *Level Up*.
   - **Pengaturan Volume & Mute:** Simpan preferensi mute/volume di `localStorage` dan sediakan tombol toggle di Navbar/HUD.
3. **Pelafalan Bahasa Jepang (`speakJapanese(text, audioUrl?)`):**
   - Jika soal/materi Dojo memiliki `audioUrl`, putar via **Howler.js**.
   - Jika belum ada file audio, gunakan **Web Speech API** (`window.speechSynthesis` dengan `lang = 'ja-JP'`) sebagai fallback otomatis. Tambahkan tombol ikon speaker di kartu Dojo dan di `QuizModal`.

---

## Task 4.4: Bulk Question & Lesson Importer (JSON / CSV)
1. Buat skrip CLI di `src/db/import-questions.ts` (dapat dijalankan via `bun src/db/import-questions.ts --file=./data/n5-vocab.json`).
2. Skrip harus:
   - Memvalidasi setiap baris menggunakan skema **Zod** (`jlptLevel`, `category`, `difficulty`, `prompt`, `options` harus tepat 4 item, `correctIndex` 0–3, `explanation`).
   - Melakukan *upsert* (mencegah duplikasi) secara *batch* agar mampu mengimpor ribuan soal N5–N1 ke SQLite lokal maupun Turso produksi dengan cepat.
   - Menyediakan contoh template file `data/sample-questions.json` agar mudah diisi atau digabung dari dataset *open-source* (seperti JMDict / JLPT JSON).

---

## Kriteria Penerimaan (Acceptance Criteria)
- [ ] Boss Battle muncul di akhir zona dengan skala sprite & efek visual khusus di **PixiJS v8** tanpa menurunkan FPS.
- [ ] Transaksi pembelian di Shop memotong koin di server, mencegah saldo negatif, dan bonus ATK/DEF dari *equipment* terhitung otomatis di `src/lib/combat.ts`.
- [ ] Item *consumable* (*Onigiri*, *Time Scroll*, *Furigana Glasses*) berfungsi real-time saat pertarungan dan stoknya berkurang di database.
- [ ] BGM, SFX (Howler.js), dan tombol pelafalan bahasa Jepang (Web Speech API) berjalan mulus dengan tombol *Mute* yang persisten.
- [ ] Skrip `import-questions.ts` berhasil mengimpor file JSON contoh ke SQLite tanpa error validasi dan langsung muncul di Mode Petualangan.
- [ ] `bun run check` (lint, typecheck, test, audit, build) lulus tanpa error.