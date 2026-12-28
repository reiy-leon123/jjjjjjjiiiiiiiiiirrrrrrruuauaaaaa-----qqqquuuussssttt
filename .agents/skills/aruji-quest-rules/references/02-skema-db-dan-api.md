# 02 — Skema Database (Drizzle + libSQL) & Kontrak API

Dokumen ini mengunci struktur database dan kontrak endpoint agar konsisten dari Fase 1 hingga Fase 4 tanpa migrasi destruktif.

---

## 1. Koneksi Database (`src/db/index.ts`)

- Menggunakan `@libsql/client` + `drizzle-orm/libsql`.
- Environment variables:
  - `TURSO_DATABASE_URL`: dev `file:./aruji-quest.db`, prod `libsql://<db>.turso.io`
  - `TURSO_AUTH_TOKEN`: kosong saat dev lokal, wajib saat prod Turso.
- Aktifkan `PRAGMA foreign_keys = ON;` untuk menjaga integritas relasi SQLite.
- Jangan membuat koneksi client baru per request; gunakan singleton instance di `src/db/index.ts` (aman terhadap HMR Next.js via `globalThis`).

---

## 2. Daftar Tabel Lengkap (`src/db/schema.ts`)

### A. Tabel Autentikasi Better Auth (4 tabel)
Didefinisikan sesuai spesifikasi Drizzle Adapter Better Auth (`provider: "sqlite"`):
1. `user` (`id`, `name`, `email` unique, `emailVerified`, `image`, `createdAt`, `updatedAt`)
2. `session` (`id`, `expiresAt`, `token` unique, `createdAt`, `updatedAt`, `ipAddress`, `userAgent`, `userId` FK -> `user.id` cascade)
3. `account` (`id`, `accountId`, `providerId`, `userId` FK -> `user.id` cascade, `accessToken`, `refreshToken`, `idToken`, `accessTokenExpiresAt`, `refreshTokenExpiresAt`, `scope`, `password`, `createdAt`, `updatedAt`)
4. `verification` (`id`, `identifier`, `value`, `expiresAt`, `createdAt`, `updatedAt`)

### B. Tabel Domain Aruji Quest (11 tabel)
Seluruh `characters.userId` merujuk ke `user.id` (Better Auth) dengan `onDelete: "cascade"`:
1. `characters`: 1 user = 1 karakter aktif pada MVP (`userId` unique index), `name`, `gender` (`'male' | 'female'`), `level` (1), `exp` (0), `maxHp` (100), `atk` (15), `def` (5), `coins` (0), `lastPlayedJlpt` (`'N5'`), `createdAt`, `updatedAt`.
2. `stage_progress`: Unique index `(characterId, jlptLevel)`. Kolom: `jlptLevel` (`N5`..`N1`), `currentStage` (1), `lastCheckpoint` (0), `currentHp` (100), `highestCheckpoint` (0), `updatedAt`.
3. `save_slots`: Index `(characterId, savedAt)`. Kolom: `slotName`, `isAutoSave` (boolean integer), `jlptLevel`, `stageNumber`, `checkpointNumber`, `savedHp`, `snapshotMetaJson`, `savedAt`. Batas maksimal: 1 auto-save + 3 manual slot per karakter.
4. `lessons`: Index `(category, jlptLevel, orderIndex)`. Kolom: `category` (`'hiragana' | 'katakana' | 'kanji'`), `jlptLevel` (`'BASIC' | 'N5'..'N1'`), `symbol`, `reading`, `meaning`, `mnemonicTrick`, `visualHint`, `strokeDataJson`, `orderIndex`.
5. `lesson_progress`: Unique index `(characterId, lessonId)`. Kolom: `status` (`'new' | 'learning' | 'mastered'`), `practiceCount` (0), `updatedAt`.
6. `questions`: Index `(jlptLevel, difficulty, category)`. Kolom: `jlptLevel`, `category` (`'hiragana' | 'katakana' | 'kanji' | 'vocab' | 'grammar'`), `difficulty` (`'normal' | 'shortcut' | 'boss'`), `prompt`, `subPrompt`, `optionsJson` (JSON array tepat 4 string), `correctIndex` (0..3), `explanation`, `lessonId` (nullable FK -> `lessons.id`), `audioUrl`.
7. `learning_history`: Unique index `(characterId, questionId)`, index `(characterId, nextReviewAt)`. Kolom: `correctCount`, `wrongCount`, `masteryScore` (0..5), `nextReviewAt`, `lastAnsweredAt`.
8. `adventure_logs`: Index `(characterId, createdAt)`. Kolom: `jlptLevel`, `startedFromCheckpoint`, `endedAtCheckpoint`, `monstersDefeated`, `questionsCorrect`, `questionsWrong`, `outcome` (`'saved' | 'checkpoint' | 'game_over' | 'stage_clear'`), `createdAt`.
9. `shop_items`: `id`, `name`, `type` (`'weapon' | 'armor' | 'consumable'`), `price`, `effectJson`.
10. `character_inventory`: Unique index `(characterId, itemId)`. Kolom: `quantity`, `isEquipped` (boolean integer).

> Catatan: Total skema di `src/db/schema.ts` terdiri dari **4 tabel Better Auth + 10 tabel domain Aruji Quest** (`characters` s.d. `character_inventory`, karena `users` di PRD digantikan langsung oleh tabel `user` Better Auth).

---

## 3. Aturan Transaksi, Seeding & Batas Query

- **Seeding Idempotent (`src/db/seed.ts`):** Gunakan ID deterministik (mis. `lesson-hira-a`, `q-n5-001`, `item-onigiri`) dengan `onConflictDoUpdate` / `onConflictDoNothing` sehingga `bun run db:seed` aman dijalankan berkali-kali tanpa menduplikasi baris.
- **Pengayaan Data Modular Non-Skema:** Metadata statis seperti `strokeData`, pemetaan 8 tema Kanji (`src/db/lessons/kanji-themes.ts`), dan contoh *Jukugo* (`src/db/lessons/kanji-jukugo.ts`) digabungkan di layer service (`src/lib/dojo-service.ts`) tanpa menambah kolom di `src/db/schema.ts`, sehingga deploy konten baru ke Turso cukup `bun run db:seed` (upsert idempoten, tanpa reset database).
- **Batas Query (List Bound):** Semua query yang membaca tabel bertumbuh (`adventure_logs`, `learning_history`, `questions`, `lessons`, `lesson_progress`) wajib menyertakan `.limit(...)` eksplisit (`50–200` untuk log/soal/riwayat per level, `500–1000+` untuk daftar seluruh materi Dojo & `lesson_progress` seiring ekspansi kurikulum N5–N1) agar tidak membebani memori/render.
- **Konvensi Error Response JSON:**
  ```ts
  { error: { code: "VALIDATION_ERROR" | "UNAUTHORIZED" | "FORBIDDEN" | "NOT_FOUND" | "CONFLICT" | "INSUFFICIENT_COINS", message: string } }
  ```
- **Kontrak API Kanonik Lintas Fase:**
  - Fase 1: `/api/auth/[...all]` (Better Auth), `GET/POST /api/character`
  - Fase 2: `GET /api/adventure/question`, `POST /api/adventure/answer`, `POST /api/adventure/checkpoint`, `GET/POST/DELETE /api/saves`
  - Fase 3: `GET /api/dojo/lessons`, `POST /api/dojo/progress`, `POST /api/dojo/quiz-complete`, `GET /api/history/summary`
  - Fase 4: `GET /api/shop`, `POST /api/shop/buy`, `POST /api/shop/equip`, `POST /api/adventure/use-item`
