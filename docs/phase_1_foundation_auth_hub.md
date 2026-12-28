# PHASE-1-CORE: Foundation, Auth, Character & Hub Utama

> **Konteks Wajib:** Baca `AGENTS.md`, `docs/prd_master_nihongo_quest.md`, dan `docs/project_progress_tracker.md` sebelum memulai. Fokus hanya pada cakupan Fase 1 ini agar implementasi presisi dan hemat token.

## 1. Tujuan Fase 1
Membangun fondasi aplikasi fullstack Next.js + Drizzle ORM + SQLite/Turso, sistem autentikasi aman, alur pembuatan karakter (gender & nama), skema database penuh beserta data *seed* awal, dan **Hub Utama (Base Camp)** tempat pemain bisa memilih menu **Pembelajaran (Dojo)**, **Petualangan (N5–N1)**, atau **Riwayat & Save**.

---

## 2. Daftar Tugas Teknis (Task Breakdown)

### Task 1.1: Inisialisasi Proyek & Dependencies
- Inisialisasi Next.js 16 (App Router, React 19, TypeScript, Tailwind CSS v4, `src/` directory) menggunakan **Bun 1.5** dan **Biome**.
- Install dependencies inti:
  - Database: `drizzle-orm`, `@libsql/client`, `drizzle-kit` (dev)
  - Validasi, UI & State: `zod`, `zustand`, `motion` (Framer Motion), `lucide-react`
  - Auth: `better-auth` (Drizzle Adapter + `nextCookies`)
- Buat file `.env.example` dan `.env.local` (pastikan `.env.local` ada di `.gitignore`):
  ```env
  TURSO_DATABASE_URL="file:./aruji-quest.db"
  TURSO_AUTH_TOKEN=""
  BETTER_AUTH_SECRET="replace-with-secure-32-char-random-string"
  BETTER_AUTH_URL="http://localhost:3000"
  ```

### Task 1.2: Skema Database & Migrasi (`src/db/`)
- Buat `src/db/index.ts` menggunakan `@libsql/client` yang otomatis mendukung `file:./aruji-quest.db` saat dev dan Turso URL saat produksi.
- Buat `src/db/schema.ts` berisi seluruh 4 tabel Better Auth (`user`, `session`, `account`, `verification`) + 10 tabel domain Aruji Quest yang didefinisikan di `docs/prd_master_nihongo_quest.md` Bagian 7:
  `characters`, `stage_progress`, `save_slots`, `lessons`, `lesson_progress`, `questions`, `learning_history`, `adventure_logs`, `shop_items`, `character_inventory`.
- Tambahkan *unique index* pada:
  - `characters(userId)`
  - `stage_progress(characterId, jlptLevel)`
  - `learning_history(characterId, questionId)`
  - `lesson_progress(characterId, lessonId)`
  - `character_inventory(characterId, itemId)`
- Jalankan `bun run db:push` untuk memastikan `aruji-quest.db` terbentuk tanpa error.

### Task 1.3: Database Seeding Awal (`src/db/seed.ts`)
Buat skrip seed yang *idempotent* (aman dijalankan berulang tanpa duplikasi) berisi:
- **Lessons (Dojo):** Minimal 15 contoh Hiragana dasar (`あ`–`そ`), 10 Katakana dasar (`ア`–`コ`), dan 10 Kanji N5 dasar (`日`, `月`, `火`, `水`, `木`, `金`, `土`, `山`, `川`, `人`) lengkap dengan `mnemonicTrick` (bahasa Indonesia) dan `visualHint`.
- **Questions (Bank Soal):** Minimal 25 soal pilihan ganda 4 opsi untuk **N5** (campuran `normal` & `shortcut`), serta minimal 5 soal sampel per tingkatan untuk **N4, N3, N2, N1** agar semua tombol tingkatan bisa diuji sejak awal.
- Tambahkan script `"db:seed": "bun src/db/seed.ts"` di `package.json`.

### Task 1.4: Autentikasi (Better Auth) & Proteksi Route
- Konfigurasi Better Auth di `src/lib/auth.ts` (`drizzleAdapter` + `nextCookies()`) dan client di `src/lib/auth-client.ts`, serta route bridge `src/app/api/auth/[...all]/route.ts`.
- Buat halaman `/login` dan `/register` dengan UI Dark Theme RPG Jepang yang bersih dan responsif.
- Buat helper `getCurrentSession()`, `requireSession()`, `requireOwnedCharacter()` di server (`src/lib/auth-guard.ts`) dan `assertSameOriginMutation()` di `src/lib/origin-guard.ts`.
- Proteksi route `/hub`, `/create-character`, `/dojo`, `/adventure/**`, `/history` agar otomatis redirect ke `/login` jika belum login.

### Task 1.5: Pembuatan Karakter (`/create-character`)
- Jika user baru login dan belum punya baris di tabel `characters`, arahkan otomatis ke `/create-character`.
- UI Pemilihan:
  - Pilih Gender: **Laki-laki (`male`)** atau **Perempuan (`female`)** dengan *preview* avatar placeholder RPG.
  - Input Nama Karakter (validasi Zod: 2–20 karakter, alfanumerik/spasi).
- Endpoint `POST /api/character`:
  - Ambil `userId` dari server session (Anti-IDOR).
  - Buat record `characters` dengan stats awal (`level: 1, exp: 0, maxHp: 100, atk: 15, def: 5, coins: 0, lastPlayedJlpt: 'N5'`).
  - Otomatis inisialisasi 5 baris di `stage_progress` untuk `N5`, `N4`, `N3`, `N2`, `N1` (`currentStage: 1, lastCheckpoint: 0, currentHp: 100`).
  - Redirect ke `/hub`.

### Task 1.6: Hub Utama / Base Camp (`/hub`)
- Tampilkan **Character Status Card** di bagian atas: Avatar (sesuai gender), Nama, Level, EXP Bar, HP, ATK, DEF, Koin.
- Tampilkan **Banner "Lanjutkan Terakhir"**: Menampilkan `lastPlayedJlpt` dan `lastCheckpoint` terakhir (tombol menuju `/adventure/[jlpt]` — halaman placeholder dulu sebelum Fase 2).
- Tampilkan **3 Menu Utama**:
  1. **Pembelajaran (Dojo)** -> `/dojo` (Tampilkan jumlah huruf dikuasai vs total).
  2. **Petualangan (Adventure)** -> Membuka selector tingkatan **N5, N4, N3, N2, N1**. Setiap kartu tingkatan menampilkan progres *checkpoint* masing-masing sehingga pemain bisa bebas berpindah tingkatan.
  3. **Riwayat & Save/Load** -> `/history` (Placeholder siap pakai untuk Fase 2 & 3).
- Sediakan tombol **Logout**.

---

## 3. Spesifikasi API Route Fase 1
| Method | Endpoint | Deskripsi | Validasi & Keamanan |
| :--- | :--- | :--- | :--- |
| `GET/POST` | `/api/auth/[...all]` | Better Auth handler (register, login, logout, session) | Better Auth scrypt hash, HttpOnly cookie, `trustedOrigins` |
| `GET` | `/api/character` | Ambil data karakter + 5 `stage_progress` + ringkasan progres Dojo | `requireSession` |
| `POST` | `/api/character` | Buat karakter baru (1x per user) + 5 `stage_progress` atomik | `requireSession` + `assertSameOriginMutation` + Zod `.strict()` |

---

## 4. Kriteria Selesai (Definition of Done)
- [ ] `bun run db:push` dan `bun run db:seed` berjalan sukses tanpa error (idempotent).
- [ ] User bisa Register -> Login -> Buat Karakter (Kenji/Yuki + Nama) -> Masuk ke `/hub`.
- [ ] Di `/hub`, user melihat stats awal (Lv.1, HP 100, ATK 15, DEF 5) dan 3 menu utama (**Pembelajaran**, **Petualangan N5–N1**, **Riwayat**).
- [ ] User bisa melihat 5 kartu tingkatan (N5–N1) dengan progres terpisah.
- [ ] Akses langsung ke `/hub` tanpa login otomatis redirect ke `/login`.
- [ ] `bun run check` (Biome lint, `tsc --noEmit`, `bun test`, `audit:all`, `next build`) lulus tanpa error.