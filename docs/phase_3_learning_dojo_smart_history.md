# PHASE-3-DOJO: Pembelajaran Tulisan (Dojo), Trik Hafal & Riwayat Cerdas

> **Konteks Wajib:** Baca `AGENTS.md`, `docs/prd_master_nihongo_quest.md`, dan `docs/project_progress_tracker.md` sebelum memulai. Pastikan Fase 1 dan Fase 2 sudah `[x]`.

## 1. Tujuan Fase 3
Membangun **Menu Pembelajaran (Dojo)** untuk belajar Hiragana, Katakana, dan Kanji lengkap dengan **trik cara menghafal cepat (mnemonik)** serta **kanvas latihan tulis**, membangun halaman **Riwayat Belajar & Grimoire**, dan menghubungkan data Dojo/Riwayat ke algoritma pemilihan soal monster (SRS ringan) agar belajar di Dojo berdampak langsung di Mode Petualangan.

---

## 2. Daftar Tugas Teknis (Task Breakdown)

### Task 3.1: Halaman Dojo Pembelajaran (`/dojo`)
- Buat navigasi tab kategori: **Hiragana**, **Katakana**, dan **Kanji (Filter N5–N1)**.
- Tampilkan grid kartu huruf/kanji dengan indikator status warna:
  - Abu-abu: `new` (Belum dipelajari)
  - Kuning: `learning` (Sedang dipelajari)
  - Hijau: `mastered` (Sudah dikuasai)
- Saat kartu diklik, buka **Modal/Panel Detail Pembelajaran**:
  - Huruf besar (`symbol`), cara baca (`reading`), dan arti (`meaning`).
  - **Box Trik Hafal Cepat (`mnemonicTrick`):** Penjelasan jembatan keledai bahasa Indonesia + petunjuk visual (`visualHint`).
  - Tombol **"Tandai Sedang Dipelajari"** / **"Tandai Sudah Hafal"** yang menyimpan ke tabel `lesson_progress`.

### Task 3.2: Kanvas Latihan Tulis Interaktif (*Drawing Pad*)
- Buat komponen `src/components/dojo/WritingCanvas.tsx` berbasis HTML5 Canvas (mendukung mouse & touch/HP):
  - Tampilkan *watermark* huruf tipis di belakang kanvas sebagai panduan menjiplak (*tracing*).
  - Jika `strokeDataJson` tersedia, tampilkan tombol **"Putar Urutan Guratan"** (animasi arah garis).
  - Kontrol kanvas: **Hapus (Clear)**, **Undo**, **Toggle Panduan Huruf** (untuk latihan hafalan tanpa contekan), dan tombol **"Selesai Latihan"** (menambah `practiceCount` di `lesson_progress`).

### Task 3.3: Halaman Riwayat Belajar & Grimoire (`/history`)
- Buat 3 tab di halaman `/history`:
  1. **Riwayat Petualangan (`adventure_logs`):** Daftar sesi bermain terakhir (Tanggal, Level JLPT, Mulai dari Checkpoint X -> Berhenti di Checkpoint Y, Monster dikalahkan, Akurasi). Dilengkapi tombol cepat **"Lanjut dari Sini"**.
  2. **Save & Load Slots (`save_slots`):** Daftar Auto-Save & Manual Save dengan tombol **Muat (Load)** dan **Hapus**.
  3. **Buku Catatan / Grimoire (`learning_history`):** Daftar semua soal/kata yang pernah ditemui di pertarungan, dikelompokkan berdasarkan filter: **Perlu Diulang (Lemah)**, **Sedang Dipelajari**, dan **Dikuasai**. Menampilkan jumlah benar/salah dan penjelasan jawaban.

### Task 3.4: Algoritma Prioritas Soal Monster (Smart SRS + Sinkronisasi Dojo)
- Perbarui endpoint `GET /api/adventure/question` (dari Fase 2) dengan logika seleksi berbobot:
  1. **Prioritas 1 (50% peluang):** Soal dari `learning_history` yang memiliki `wrongCount > correctCount` atau `nextReviewAt <= now` (soal lemah yang butuh diulang).
  2. **Prioritas 2 (30% peluang):** Soal yang terhubung (`lessonId`) dengan huruf yang statusnya `'learning'` di `lesson_progress` (materi yang baru dipelajari pemain di Dojo).
  3. **Prioritas 3 (20% peluang):** Soal baru yang belum pernah dijawab di tingkatan JLPT tersebut.
- Perbarui `POST /api/adventure/answer` untuk menghitung `masteryScore` (0–5) dan `nextReviewAt` sederhana:
  - Benar: `masteryScore = Math.min(5, masteryScore + 1)`, `nextReviewAt = now + (masteryScore * 12 jam)`.
  - Salah: `masteryScore = Math.max(0, masteryScore - 1)`, `nextReviewAt = now + 10 menit` (segera muncul lagi).

---

## 3. Spesifikasi API Route Fase 3
| Method | Endpoint | Deskripsi | Keamanan |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/dojo/lessons?category=hiragana&jlpt=BASIC` | Ambil daftar materi + status `lesson_progress` user | Session aktif |
| `POST` | `/api/dojo/progress` | Update status (`learning`/`mastered`) & `practiceCount` | Zod + Ownership check |
| `GET` | `/api/history/summary` | Ambil `adventure_logs`, `save_slots`, dan `learning_history` | Ownership check |

---

## 4. Kriteria Selesai (Definition of Done)
- [ ] Halaman `/dojo` menampilkan tab Hiragana, Katakana, dan Kanji lengkap dengan trik hafal cepat.
- [ ] Kanvas latihan tulis berfungsi lancar di desktop (mouse) dan mobile (touch) dengan tombol Clear, Undo, dan Toggle Panduan.
- [ ] Halaman `/history` menampilkan riwayat sesi petualangan, manajemen Save/Load, dan daftar kata lemah/hafal.
- [ ] Soal yang salah dijawab di pertarungan lebih sering muncul kembali pada encounter berikutnya.
- [ ] `bun run check` (lint, typecheck, test, audit, build) lulus tanpa error.