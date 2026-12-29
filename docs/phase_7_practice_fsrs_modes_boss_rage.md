# FASE 7: Practice Arena, SRS 4 Level (FSRS), Multi-Arah Soal & Boss Rage Mode

> **Status:** Selesai & Terverifikasi (Fase 6 Multiplayer kini menjadi fase aktif berikutnya).
> **Ketergantungan:** Memerlukan Fase 1–4 serta paket materi Dojo N5–N3 dan audio lokal `.mp3`.

---

## 1. Tujuan & Ringkasan Fitur

Fase 7 meningkatkan kualitas belajar jangka panjang dan variasi gameplay Aruji Quest melalui empat pilar utama:

1. **Halaman Khusus `/practice` (Custom Deck, Drill 4 Level Anki & Sparring Arena):**
   - Dapat diakses dari Hub utama maupun lewat tombol pintas *"Latihan Dulu"* di setiap kartu zona JLPT N5–N1.
   - Multi-pilih tingkat (`BASIC` Kana, `N5`–`N1`), kategori (`hiragana`, `katakana`, `kanji`), dan **pemilih huruf/Kanji spesifik** lengkap dengan preset cepat (Baris Gojūon, Tema Kanji, Belum Hafal, Sering Salah / Leech).
   - Preset **Custom Deck** tersimpan di database akun (`practice_decks`, maksimal 10 deck per karakter) sehingga sinkron lintas perangkat.
   - Dua sub-mode latihan:
     - **Drill Flashcard (4 Tombol AnkiDroid):** Latihan pilihan ganda 4 opsi tanpa tekanan timer wajib, menampilkan 4 tombol penilaian FSRS (*Ulang Cepat / Again*, *Ulang Sedang / Hard*, *Ulang Normal / Good*, *Beberapa Hari / Easy*) beserta estimasi interval nyata.
     - **Sparring Arena vs Boneka Kayu Dojo (木人):** Simulasi combat berbatas waktu dengan animasi Framer Motion + SFX audio tanpa risiko HP habis/Game Over dan tanpa farming koin/EXP.
   - Toggle **"Sinkronkan ke SRS Adventure"** (default aktif) agar latihan Practice ikut mengoptimalkan jadwal review Adventure, atau dimatikan saat sekadar pemanasan bebas.
   - **Smart Distractors:** Pengecoh dipilih dari kelompok huruf/Kanji yang mirip secara visual atau se-tema/se-level agar melatih ketajaman pembedaan.

2. **Sistem SRS 4 Level Modern Berbasis `ts-fsrs` & Anti-Pengulangan:**
   - Menggunakan algoritma **FSRS** (`ts-fsrs`) yang tersimpan di tabel `srs_cards` secara terpisah per kombinasi `(characterId, cardKey)` — yaitu per `(materi/soal + arah)` seperti sistem *1 Note → Multiple Cards* di AnkiDroid.
   - **Integrasi Otomatis di Adventure (Server-Authoritative):**
     - **Level 1 — Again (Ulang Cepat):** Salah atau Timeout → jadwal pendek menit-an + jeda minimal **3 soal lain** sebelum muncul kembali.
     - **Level 2 — Hard (Ulang Sedang):** Benar lambat (sisa waktu `< 35%`) atau menggunakan item bantu (*Time Scroll* / *Furigana*).
     - **Level 3 — Good (Ulang Normal):** Benar pada sisa waktu `35% – 69%`.
     - **Level 4 — Easy (Ulang Beberapa Hari):** Benar cepat / Critical Hit (sisa waktu `≥ 70%`).
   - Tersedia tombol opsional **"Masih ragu? Ulang lebih cepat"** pada panel feedback Adventure untuk menurunkan rating kartu terakhir ke *Hard* atau *Again*.
   - **Anti-Pengulangan:** Memperluas jendela pengecualian sesi (24 kartu terakhir), menerapkan *Sibling Burying* (konsep/`lessonId` yang sama tidak muncul lagi dalam 6 soal terakhir), dan menghormati cooldown `lastAnsweredAt` lintas sesi.
   - **Grimoire FSRS (`/history`):** Menampilkan kartu SRS 4 level lengkap dengan arah soal, badge rating terakhir, dan jadwal review berikutnya.

3. **Pilihan Mode Pengerjaan Multi-Arah:**
   - 6 pilihan mode pengerjaan (`StudyMode`):
     - `mixed` (*Campuran*, default Adventure)
     - `jp_to_romaji` (*Kana/Kanji → Bacaan*)
     - `jp_to_meaning` (*Kanji → Arti*)
     - `romaji_to_jp` (*Bacaan → Kana/Kanji*)
     - `meaning_to_jp` (*Arti → Kanji*)
     - `listening` (*Audio → Kana/Kanji*)
   - Tersimpan sebagai preferensi di kolom `characters.preferredStudyMode`, dapat diganti dari Hub maupun langsung di HUD Adventure tanpa keluar dari stage.
   - Soal multi-arah dihasilkan secara dinamis di server dari ratusan materi `lessons` (Dojo) dan diverifikasi secara server-authoritative melalui `challengeToken` terenkripsi (AES-256-GCM + HMAC) agar kunci jawaban tidak pernah bocor ke client.
   - Di Adventure: mode `mixed` menyertakan seluruh soal (dinamis + Kosakata + Grammar); mode spesifik memfokuskan encounter monster biasa pada arah tersebut, sementara pertarungan Boss tetap memakai soal Boss lengkap dan Boss Rage Mode.

4. **Boss Rage Mode (`暴走モード` — High-Risk High-Reward):**
   - **Pemicu & Batas Anti-Stall:** Aktif saat HP Boss `≤ 50%`, maksimal **2× per pertarungan Boss**, dengan cooldown minimal **2 giliran** antar Rage.
   - **40 Soal Boss Rage (8 per level N5–N1):** 4 soal *Baca Kalimat/Paragraf Panjang* (`mcq`) dan 4 soal *Susun Kalimat* (`sentence_builder`, 4–6 potongan frasa) per level, bertingkat manusiawi dari N5 hingga N1, di-seed secara idempoten.
   - **Timer Dinamis Manusiawi:** `20 – 35 detik` dihitung otomatis berdasarkan panjang teks, level JLPT, dan format soal (*Time Scroll* tetap dapat dipakai).
   - **Rumus High-Risk High-Reward (`src/lib/combat.ts`):**
     - **Berhasil (*RAGE BREAK!*):** Damage `2.0×` (`2.5×` bila Critical), Player pulih `+25% Max HP`, EXP `1.5×` Boss (`60 EXP`), dan aura Rage pecah.
     - **Gagal / Timeout (*BOSS SIPHON!*):** Boss pulih `+15% Max HP` (dibatasi cap maksimal `75% Max HP` agar bebas loop abadi) dan Player menerima `1.35×` damage Boss (dibatasi cap maksimal `40% Max HP`).
   - **Polish Visual & Audio:** Aura merah membara, atmosfer langit Rage, *screen shake* intens, *hitstop* 80ms saat *Rage Break* di PixiJS v8, serta kenaikan tempo BGM Boss (`rate = 1.12`) melalui Howler.js.

---

## 2. Perubahan Skema Database (`src/db/schema.ts`)

1. **`characters`:** Tambah kolom `preferred_study_mode` (`TEXT NOT NULL DEFAULT 'mixed'`).
2. **`questions`:**
   - Perluas enum `difficulty`: `'normal' | 'shortcut' | 'boss' | 'boss_rage'`.
   - Tambah kolom `question_format` (`TEXT NOT NULL DEFAULT 'mcq'`, enum `'mcq' | 'sentence_builder'`).
3. **Tabel baru `srs_cards`:** Melacak state FSRS per `(character_id, card_key)` dengan kolom `source_type`, `source_id`, `direction`, `jlpt_level`, `srs_state`, `stability`, `difficulty`, `elapsed_days`, `scheduled_days`, `reps`, `lapses`, `last_rating`, `correct_count`, `wrong_count`, `next_review_at`, `last_answered_at`.
4. **Tabel baru `practice_decks`:** Menyimpan Custom Deck milik karakter (`id`, `character_id`, `name`, `jlpt_levels_json`, `categories_json`, `lesson_ids_json`, `study_mode`, `updated_at`).

---

## 3. Sub-Tahap Eksekusi & Daftar Task

- **Sub-Tahap 7A — Fondasi FSRS, Skema DB & Multi-Arah Soal:**
  - [x] Instalasi `ts-fsrs@6.0.1`, pembaruan `src/db/schema.ts`, `bun run db:push`, fondasi `validators.ts` + AES-256-GCM `challenge-token.ts` + formula Boss Rage di `combat.ts`, dan sinkronisasi PRD.
  - [x] Engine `src/lib/fsrs.ts` + `src/lib/question-engine.ts` (smart distractors + multi-direction projection) + `src/lib/study-modes.ts` + enkripsi payload terautentikasi di `src/lib/challenge-token.ts` + unit test.
  - [x] Pembaruan `GET /api/adventure/question`, `POST /api/adventure/answer`, `POST /api/adventure/use-item`, `PATCH /api/character`, `POST /api/adventure/srs-override`.
  - [x] Pembaruan UI Hub (selector mode + pintasan *Latihan Dulu*), Adventure HUD (switcher mode live), `QuizModal` (badge rating FSRS + tombol override *"Ulang lebih cepat"*), dan Grimoire `/history` (status 4 level FSRS + jadwal review).
- **Sub-Tahap 7B — Halaman `/practice` (Drill 4 Level Anki & Sparring Arena):**
  - [x] API privat `GET/POST/DELETE /api/practice/decks`, `POST /api/practice/session`, `POST /api/practice/rate`.
  - [x] UI `/practice` (`PracticeClient`, Custom Deck Picker dengan preset cepat, Drill Flashcard 4 tombol AnkiDroid, Sparring Arena Boneka Kayu Dojo Framer Motion + audio/timer).
- **Sub-Tahap 7C — Boss Rage Mode (40 Soal + PixiJS & Audio):**
  - [x] Bank 40 soal Boss Rage (`src/db/questions/boss-rage.ts`) terhubung ke `seed-data.ts` & `seed.ts` (idempoten).
  - [x] Logika Boss Rage server-authoritative di `src/lib/combat.ts`, `question/route.ts`, `answer/route.ts`, `useGameStore.ts` + unit test.
  - [x] UI Sentence Builder & Boss Rage Banner di `QuizModal.tsx`, efek aura/shake/hitstop di `PixiStage.tsx` / `EntitySprite.ts` / `ParallaxController.ts`, serta tempo BGM `1.12×` di `src/lib/audio.ts`.
  - [x] Verifikasi penuh (`bun run db:push`, `bun run db:seed` 2×, `bun run check`).
