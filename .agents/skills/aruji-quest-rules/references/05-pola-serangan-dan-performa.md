# 05 — Pola Serangan & Checklist Performa Aruji Quest

Checklist ini dibuka oleh skill `audit-lalu-perbaiki` setiap kali melakukan audit keamanan, anti-cheat, atau performa Aruji Quest. Register temuan tercatat di `docs/audit-keamanan-performa.md`.

## 1. Database, Kredensial & Penyimpanan

| Kelas | Lokasi Utama | Celah yang Dicari | Invarian Wajib |
| :--- | :--- | :--- | :--- |
| SQL injection | `src/lib/**`, `src/app/api/**` | SQL mentah hasil interpolasi string | Seluruh query memakai Drizzle query builder / parameterized bindings |
| Unbounded query | `src/lib/**`, `src/app/api/**` | Query tabel bertumbuh tanpa `.limit(...)` | Ditegakkan mekanis oleh `scripts/audit-list-bound.ts` |
| Secret fallback & bocor | `src/lib/auth.ts`, `challenge-token.ts`, `mp-internal-guard.ts`, `mp-server/src/lib/security.ts`, `NEXT_PUBLIC_*` | Fallback secret hardcoded aktif di produksi atau token di variabel publik | Fail-closed di produksi (`>= 32` karakter); dicek `audit-anti-cheat.ts` |
| SQLite concurrency | `src/db/index.ts` | Mode `file:` tanpa WAL / `busy_timeout` menyebabkan `SQLITE_BUSY` | `PRAGMA foreign_keys = ON`, `journal_mode = WAL`, `busy_timeout = 5000`, `synchronous = NORMAL` |
| Cadangan & izin berkas | `deploy/cadangkan.sh`, `deploy/KEAMANAN-SERVER.md`, `Dockerfile` | `.env` terbaca publik atau image menyertakan `.env`/`.map` | `chmod 600 .env`, image non-root UID 1000, backup 3-2-1 |

## 2. Autentikasi, Sesi & Pembatasan Laju

| Kelas | Lokasi Utama | Celah yang Dicari | Invarian Wajib |
| :--- | :--- | :--- | :--- |
| Route/Page tanpa penjaga | `src/app/api/**/route.ts`, `src/app/**/page.tsx` | Endpoint privat tanpa `requireSession`/`requireOwnedCharacter`, halaman privat tanpa `requireCharacterPage` | Ditegakkan `audit-route-auth.ts` dan `audit-page-guard.ts` |
| Brute-force login & register | `src/app/api/auth/[...all]/route.ts`, `src/lib/rate-limit.ts` | Batas hanya in-memory, hanya per IP, IP diambil dari entri XFF paling kiri, atau sukses mereset penuh kuota IP | Tabel `rate_limits` atomik, IP dari XFF paling kanan minus `ARUJI_TRUSTED_PROXY_HOPS`, batas IP + per email, sukses hanya kurangi 1 |
| Password lemah | `src/lib/password-policy.ts`, `AuthForm.tsx`, `api/auth/[...all]` | Pendaftaran memakai password 8 karakter lemah/identik email | Min 10 karakter huruf + angka, tolak password umum/nama/email (akun lama tetap bisa login) |
| Multi-login paralel | `src/lib/auth.ts`, `src/lib/session-revocation.ts` | Sesi lama tetap hidup setelah login dari perangkat lain | `revokeOtherUserSessions` mencabut sesi lama otomatis + `session_expires_at_idx` |

## 3. Anti-Cheat Game Engine & Multiplayer

| Kelas | Lokasi Utama | Celah yang Dicari | Invarian Wajib |
| :--- | :--- | :--- | :--- |
| Bocor kunci jawaban | `src/app/api/adventure/question`, `src/stores/**` | `correctIndex` terkirim sebelum jawaban diverifikasi | Ditegakkan `audit-anti-cheat.ts` + enkripsi AES-256-GCM pada `sealedAnswer` |
| Replay / bypass token | `src/app/api/adventure/answer`, `src/lib/validators.ts`, `adventure-encounter.ts` | `challengeToken` opsional atau dapat diputar ulang berkali-kali | `challengeToken` wajib + klaim atomik `active_challenge_id` sekali-pakai (`409` pada replay) |
| Manipulasi HP monster / Boss Rage / Ambush | `src/app/api/adventure/answer`, `question` | Server menerima `monsterRemainingHp` / `isAmbush` / `rageCountUsed` dari klien | Seluruh state tersimpan & dibaca dari tabel `adventure_encounters` |
| Lompat checkpoint / heal gratis | `src/app/api/adventure/checkpoint` | `reach`/`stage_clear` tanpa kalahkan monster/boss atau `respawn` saat HP > 0 | Wajib lulus `canReachRegularCheckpoint`, `canClearBossStage`, dan `currentHp <= 0` untuk respawn |
| Race condition koin/stok | `shop/buy`, `use-item`, `mp-service.ts` | Read-modify-write non-atomik menyebabkan saldo negatif atau lost update | Pemotongan `WHERE coins >= totalPrice` + penambahan `sql\`coins + delta\`` |
| Multiplayer Worker | `mp-server/src/index.ts`, `mp-server/src/lib/security.ts` | Fallback secret hardcoded, `/public-rooms` terbuka ke origin asing, body JSON tanpa batas | Fail-closed secret, whitelist `APP_ORIGIN`, bounded JSON 16 KB, S2S HMAC anti-replay <= 30 detik, idempotent `multiplayerMatches.id` |

## 4. HTTP, Header, Error & Client Hygiene

| Kelas | Lokasi Utama | Celah yang Dicari | Invarian Wajib |
| :--- | :--- | :--- | :--- |
| CSRF & Host spoof | `src/lib/origin-guard.ts` | Mutasi tanpa cek Origin, atau percaya `x-forwarded-host` di luar Vercel | `audit-route-guard.ts`; `x-forwarded-host` hanya dipercaya saat `VERCEL=1` atau `ARUJI_TRUST_FORWARDED_HOST=1` |
| Body DoS & Cache | `src/app/api/**/route.ts`, `src/lib/http-body.ts` | `request.json()`/`request.text()` tanpa batas byte atau respons privat ter-cache | Ditegakkan `audit-body-limit.ts` (`parseJsonBodySafe`/`readBoundedTextBody` + `noStoreJson`/`apiError`) |
| Bocoran galat | `src/lib/api-response.ts`, `AuthForm.tsx` | Pesan `SQLITE_*`/`LibsqlError`/`TypeError` atau pesan mentah bocor ke klien | `toApiErrorResponse` menyamarkan galat DB/sistem menjadi 500 generik |
| Security Headers | `next.config.ts`, `deploy/Caddyfile`, `deploy/snippets/site-waf.caddy` | Hilang CSP/HSTS/X-Frame-Options/nosniff atau batas body Caddy terlalu longgar | CSP `frame-ancestors 'none'; object-src 'none'; base-uri 'none'`, HSTS produksi HTTPS, Caddy `max_size 2MB` |
| Silent catch | `src/**`, `mp-server/src/**` | Blok `catch {}` kosong menelan kegagalan tanpa alasan | Ditegakkan `audit-silent-catch.ts` (wajib komentar alasan >= 20 karakter) |

## 5. Performa Database, Payload & Client

| Area | Target Invarian |
| :--- | :--- |
| Katalog statis Turso | `lessons` ringan, `questions` per JLPT, `shop_items`, dan `honor_shop_items` diakses lewat `src/lib/static-catalog-cache.ts` (memangkas >90% row reads) |
| Filter SRS Adventure | `GET /api/adventure/question` memfilter `srs_cards` hanya untuk `jlptLevel` aktif (`BASIC`+`N5` untuk N5) |
| Payload SSR Dojo | `getDojoLessonsForCharacter` tidak memuat `strokeDataJson` massal; stroke dimuat malas via `GET /api/dojo/lessons/[lessonId]/stroke` + `WritingCanvas` dimuat lewat `next/dynamic` |
| Query halaman Adventure | Warna Slash Aura diambil lewat `getEquippedAuraColorHex` (1 query + cache) bukan `getCharacterMultiplayerSummary` (5 query) |
| Aset statis | Header `Cache-Control` pada direktori aset `next.config.ts` & R2 CDN |
