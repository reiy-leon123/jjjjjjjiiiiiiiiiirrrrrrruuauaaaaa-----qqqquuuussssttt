# AGENTS.md

Panduan utama dan sumber kebenaran aturan rekayasa untuk proyek **Aruji Quest (主クエスト)** — game web app *2D Side-Scrolling Runner RPG* belajar bahasa Jepang (Hiragana/Katakana hingga JLPT N5–N1).

Detail domain mendalam berada di `.agents/skills/aruji-quest-rules/references/*.md`. **Buka hanya berkas referensi milik domain yang sedang disentuh**, jangan dibaca sekaligus.

---

## 1. Stack & Batas Kanonik

- **Runtime & Tooling:** Bun (`>=1.5`), Next.js 16 (App Router, `src/`), React 19, TypeScript (strict), Tailwind CSS v4, Framer Motion (`motion`), Biome (`biome.json`), `bun:test`.
- **Game Engine & State:** PixiJS v8 (`pixi.js`) dibungkus `"use client"` + `next/dynamic(..., { ssr: false })`, terhubung ke React HUD melalui Zustand (`useGameStore.subscribe()`).
- **Database & ORM:** Drizzle ORM (`drizzle-kit`) + `@libsql/client`. Lokal: `file:./aruji-quest.db`, Produksi: Turso libSQL (`TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN`).
- **Autentikasi:** Better Auth (`better-auth`) + Drizzle Adapter (`provider: "sqlite"`) + plugin `nextCookies()`, endpoint `/api/auth/[...all]`, tabel auth bawaan (`user`, `session`, `account`, `verification`).
- **Validasi:** Zod v4 dengan `.strict()` pada seluruh batas input API.
- **Audio (Fase 4):** Howler.js + Web Speech API (`ja-JP`) sebagai fallback.
- **Tema & Bahasa UI:** Base **Dark Mode RPG Jepang** (palet slate/indigo malam + aksen crimson/emas), antarmuka berbahasa Indonesia alami dengan teks Jepang asli untuk materi/soal.
- **Aset Visual (`public/`):** Gambar/sprite/background disediakan langsung oleh pemilik proyek di `public/`. Seluruh path aset terpusat di `src/lib/assets.ts` & `src/game/AssetLoader.ts` dengan fallback placeholder bersih.

---

## 2. Alur Kerja Per Fase & Sumber Kebenaran PRD

1. Sebelum menulis kode pada fase mana pun, WAJIB baca:
   - `docs/prd_master_nihongo_quest.md` (master spesifikasi)
   - `docs/project_progress_tracker.md` (checkpoint & catatan sesi)
   - **Hanya 1 berkas fase aktif** (`docs/phase_1_foundation_auth_hub.md` .. `docs/phase_4_rpg_polish_audio_content_scaling.md`).
2. Susun rencana implementasi singkat sebelum mengeksekusi fase baru; minta konfirmasi pemilik jika ada perubahan skema/kontrak di luar PRD.
3. Segera perbarui `[ ]` menjadi `[x]` di `docs/project_progress_tracker.md` setelah setiap task selesai dan terverifikasi.

---

## 3. Perintah Utama

```bash
bunx biome format --write .                 # format seluruh repo
bunx biome check --write <berkas-diubah>    # wajib setelah edit import (organizeImports + lint)
bun run lint                                # biome check .
bun run typecheck                           # tsc --noEmit
bun run test                                # bun test (semua *.test.ts)
bun test <path/to/file.test.ts>             # tes terarah 1 berkas
bun run db:push                             # push skema Drizzle ke SQLite lokal (.env.local)
bun run db:seed                             # seed idempotent ke SQLite lokal (Dojo + Soal + Shop)
bun run db:push:prod                        # push skema Drizzle ke Turso produksi (.env.turso)
bun run db:seed:prod                        # seed idempotent ke Turso produksi (.env.turso)
bun run assets:manifest                     # perbarui src/lib/asset-manifest.generated.json dari public/
bun run r2:sync -- --bucket aruji-quest     # unggah aset produksi baru/berubah ke Cloudflare R2
bun run paket:build --versi 0.1.0           # rakit paket standalone Windows (.zip tanpa Docker)
bun run image:build --versi 0.1.0           # rakit paket standalone Linux/WSL 2 (Docker .tar)
bun run audit:all                           # jalankan seluruh gerbang audit scripts/audit-*.ts
bun run check:quick                         # lint + typecheck + test + audit:all
bun run check                               # check:quick + next build
```

---

## 4. Disiplin Hemat Konteks & Anti Baca 2x

- **Jangan membaca utuh berkas besar (>800 baris / >100 KB):** cari lokasi simbol dulu lalu baca potongan baris secukupnya.
- **Anti baca 2x:** baca blok yang akan disunting sekali secara utuh; satu berkas satu alat (jangan `sed` lalu `edit_file`).
- **Tes terarah selama coding:** jalankan hanya `bun test <berkas-terkait>.test.ts` saat mengerjakan task. Jalankan `bun run check` penuh **hanya sekali di akhir** (atau gunakan skill `jalankan-check` yang menyimpan log ke `.agents/logs/check.log` dan ringkasan ke `.agents/HASIL.md` agar tidak membanjiri konteks).
- **Wajib Biome (format + import):** jalankan `bunx biome check --write <berkas-TS/TSX-diubah>` sebelum verifikasi akhir agar `organizeImports` lolos.
- **Higiene `.gitignore`:** perbarui `.gitignore` SEBELUM menambah tooling atau folder output build baru.
- **Prinsip Ponytail (YAGNI):** tulis perubahan terkecil yang tuntas, reuse helper yang sudah ada, hindari abstraksi/dependensi yang tidak diminta (lihat `.agents/rules/ponytail.md`).
- **antislop (Manual Only):** JANGAN jalankan otomatis. Aktifkan hanya saat user memanggil `/antislop` atau skill `jalankan-antislop`.
- **Jangan menjalankan `graphify`:** gunakan pencarian kode/grep dan pembacaan berkas langsung.

---

## 5. Hal yang WAJIB Dilakukan (DOs)

1. **Server-Authoritative Game Engine:** Verifikasi jawaban soal, state HP monster/Boss (`adventure_encounters`), token sekali-pakai (`activeChallengeId`), validasi segmen checkpoint/stage clear, perhitungan damage, Critical Hit, EXP, Level Up, saldo koin (atomik SQL), pembelian Shop, equip item, dan pemakaian consumable wajib dieksekusi di server (API Route + fungsi murni deterministik di `src/lib/combat.ts` & `src/lib/adventure-encounter.ts`).
2. **Auth Guard, Fail-Closed Secret & Anti-IDOR:** Setiap API Route privat wajib memanggil `requireSession(request)` / `requireOwnedCharacter(request)` dari `src/lib/auth-guard.ts` dan mengambil `userId` dari sesi server — tidak pernah dari body/query client. Secret produksi (`BETTER_AUTH_SECRET` >= 32 karakter, `MULTIPLAYER_SECRET`) wajib fail-closed tanpa fallback hardcoded di `src/` maupun `mp-server/src/`. Endpoint publik wajib memanggil `aksesPublik("alasan jelas")`.
3. **Origin Guard, Bounded Body, Rate Limit & `no-store`:** Setiap route mutasi (`POST`/`PUT`/`PATCH`/`DELETE`) wajib memanggil `assertSameOriginMutation(request)` (atau `requireInternalMultiplayerHmac` untuk `/api/internal/multiplayer/*`), membaca body lewat `parseJsonBodySafe` / `readBoundedTextBody` (`src/lib/http-body.ts`, tidak pernah `request.json()`/`request.text()` mentah), memvalidasi payload dengan Zod `.strict()`, membalas memakai `noStoreJson`/`apiError` (`Cache-Control: no-store`), dan memasang rate limit persisten (`src/lib/rate-limit.ts`) pada login, registrasi, combat, shop, dan tiket multiplayer.
4. **Transaksi Atomik DB & Katalog Cache:** Mutasi multi-tabel (buat karakter + 5 `stage_progress`, klaim token sekali-pakai + update `adventure_encounters` + karakter + SRS, beli item Shop potong koin + tambah inventory, simpan checkpoint + auto-save + `adventure_logs`) wajib dibungkus `db.transaction(...)`. Pembacaan katalog statis (`lessons`, `questions`, `shop_items`, `honor_shop_items`) wajib memakai `src/lib/static-catalog-cache.ts` (dan stroke Dojo dimuat malas via `/api/dojo/lessons/[lessonId]/stroke`), serta SQLite lokal/standalone wajib menyetel `PRAGMA WAL` + `busy_timeout`.
5. **PixiJS v8 SSR-Safe & Strict Cleanup:** Komponen kanvas wajib `"use client"`, diimpor lewat `next/dynamic(..., { ssr: false })`, dibersihkan ketat pada cleanup `useEffect` (`app.destroy(true, { children: true, texture: false })`) agar tahan React Strict Mode, berlangganan Zustand via `useGameStore.subscribe()` tanpa React re-render per frame, dan menjaga maksimal 1 konteks WebGPU/WebGL aktif.
6. **UI, Aksesibilitas & Anti Double-Submit:** Semua modal/overlay dialog wajib memakai `<Modal>` bersama (`src/components/ui/Modal.tsx`) atau `<dialog>` native (membawa `role="dialog"`, `aria-modal`, Escape, focus trap); setiap kontrol form (`input`, `select`, `textarea`) wajib berlabel fungsi (`htmlFor`/`id`, `aria-label`, atau pembungkus `<label>`); setiap aksi mutasi di halaman/komponen form wajib dilindungi `isSubmittingRef = useRef(false)` yang dideklarasikan di atas seluruh early return.
7. **Kualitas & Uji Otomatis:** Logika domain non-trivial (`combat.ts`, seleksi soal SRS, importer, validasi) wajib disertai minimal 1 unit test `bun:test`.
8. **Sinkronisasi Aset R2 & Manifest:** Setiap path gambar/sprite/background/ikon/audio baru di `src/` wajib melewati `resolveAssetUrl()` (`src/lib/asset-url.ts`). Setiap penambahan/perubahan berkas di `public/` wajib diikuti `bun run assets:manifest` dan `bun run r2:sync -- --bucket aruji-quest` (karena 5 folder aset produksi dikecualikan di `.vercelignore`); bila menimpa nama berkas yang sama, lakukan Purge Cache di Cloudflare.
9. **Sinkronisasi DB Lokal, Turso Produksi, & Standalone:** Setiap perubahan `src/db/schema.ts` atau tambahan data seed (`src/db/seed*.ts`, `src/db/questions/*`) wajib dijalankan ke lokal (`db:push` + `db:seed`) dan ke Turso produksi (`db:push:prod` + `db:seed:prod` memakai `.env.turso`). Untuk `mp-server/`, perubahan kode wajib di-deploy terpisah (`cd mp-server && bun run deploy`).
10. **Invarian Build Dual-Mode (Vercel vs Standalone):** Sakelar `output: "standalone"` di `next.config.ts` wajib tetap berada di balik `ARUJI_BUILD_STANDALONE === "1"` (jangan aktifkan permanen); seluruh `deploy/*.sh` wajib LF murni; `Dockerfile`/`docker-compose.yml` dilarang memakai `:latest`; `deploy/.env.example` & `deploy/windows/.env.example` wajib 100% placeholder tanpa kredensial.

---

## 6. Larangan Keras (DON'Ts / Hard Invariants)

1. **DILARANG mengirim `correctIndex` ke client sebelum soal dijawab** (di JSON API, props Server Component, store Zustand, maupun atribut DOM).
2. **DILARANG memercayai hasil kalkulasi game dari client** (`isCorrect`, `damage`, `exp`, `level`, `coins`, `price`, `userId`).
3. **DILARANG mengimpor `pixi.js` di Server Component** atau tanpa `{ ssr: false }`.
4. **DILARANG mengubah nama tabel/kolom di `src/db/schema.ts`** tanpa memperbarui `docs/prd_master_nihongo_quest.md` di perubahan yang sama.
5. **DILARANG menaruh rahasia/kredensial** (`TURSO_AUTH_TOKEN`, `BETTER_AUTH_SECRET`, OAuth secret) di kode sumber atau variabel `NEXT_PUBLIC_*`, serta dilarang meng-commit `.env*` atau `*.db`.
6. **DILARANG memakai `dangerouslySetInnerHTML`** untuk input user atau konten soal mentah, dan dilarang merakit SQL mentah via interpolasi string (wajib Drizzle parameterized query).
7. **DILARANG melonggarkan atau menambahkan whitelist palsu di `scripts/audit-*.ts`** agar audit lulus. Perbaiki kode yang melanggar.
8. **DILARANG membuat modal `fixed inset-0` buatan tangan** melewati `<Modal>` / `<dialog>`, atau mendeklarasikan React hook (`useRef`, `useState`, `useEffect`) setelah early return.
9. **DILARANG menimpa atau menghapus aset visual buatan user di `public/`** tanpa izin eksplisit.
10. **DILARANG memuat aset game inti (sprite, audio, font wajib) dari CDN pihak ketiga acak**; seluruh aset game wajib disimpan lokal di `public/` (dan bila dimigrasikan ke bucket Cloudflare R2 milik proyek sendiri via `NEXT_PUBLIC_ASSET_BASE_URL`, wajib melalui helper terpusat `src/lib/asset-url.ts` + manifest `src/lib/asset-manifest.generated.json`).
11. **DILARANG menuliskan tautan path absolut lokal** (`E:\...`, `C:\...`, `file:///...`) ke dalam berkas Markdown repositori — gunakan tautan relatif.
12. **DILARANG membiarkan query tabel bertumbuh (`adventure_logs`, `learning_history`, `questions`) tanpa batas `limit`** pada endpoint daftar.

---

## 7. Peta Referensi Domain & Skill Proyek

Buka **hanya** referensi yang sesuai dengan tugas saat ini:

| Domain / Kebutuhan | Lokasi |
|---|---|
| Keamanan, Better Auth, Anti-IDOR, Anti-Cheat | `.agents/skills/aruji-quest-rules/references/01-keamanan-dan-anti-cheat.md` |
| Checklist Pola Serangan & Optimasi Performa | `.agents/skills/aruji-quest-rules/references/05-pola-serangan-dan-performa.md` |
| Register Temuan Audit Keamanan & Performa | `docs/audit-keamanan-performa.md` |
| Hardening Server Standalone & Cloud | `deploy/KEAMANAN-SERVER.md` |
| Skema Drizzle (11 tabel + 4 Better Auth), Transaksi, Kontrak API | `.agents/skills/aruji-quest-rules/references/02-skema-db-dan-api.md` |
| PixiJS v8 Engine, Zustand FSM, Formula Combat, Audio | `.agents/skills/aruji-quest-rules/references/03-pixi-engine-dan-combat.md` |
| Tema Dark RPG, `<Modal>`, A11y, Rasional Audit Gate | `.agents/skills/aruji-quest-rules/references/04-ui-a11y-dan-audit-gate.md` |
| SOP Pengerjaan Per Fase | `.agents/skills/eksekusi-fase/SKILL.md` |
| Jalankan Quality Gate (hemat konteks -> `.agents/HASIL.md`) | `.agents/skills/jalankan-check/SKILL.md` |
| Rapikan komentar & teks UI (Manual Only) | `.agents/skills/jalankan-antislop/SKILL.md` |
| Audit keamanan/fitur berbasis bukti lalu perbaiki | `.agents/skills/audit-lalu-perbaiki/SKILL.md` |
| Investigasi bug sampai akar masalah | `.agents/skills/debug-akar-masalah/SKILL.md` |
| Sinkronisasi R2, DNS/Cache, Turso prod, & Build Standalone | `.agents/skills/deploy-r2-dan-standalone/SKILL.md` |

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
