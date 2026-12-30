# 01 — Keamanan, Autentikasi & Anti-Cheat Game

Dokumen ini menjadi kontrak wajib setiap kali menyentuh autentikasi, middleware, API Route (`src/app/api/**`), atau alur combat/ekonomi game.

---

## 1. Autentikasi (Better Auth + Drizzle SQLite)

- **Konfigurasi tunggal:** `src/lib/auth.ts` menggunakan `betterAuth` + `drizzleAdapter(db, { provider: "sqlite", schema })` + plugin `nextCookies()` + single-session aktif (`revokeOtherUserSessions`).
- **Handler tunggal:** `src/app/api/auth/[...all]/route.ts` membungkus `toNextJsHandler(auth)` dengan pengecekan fail-closed `BETTER_AUTH_SECRET`, `isSameOriginMutation`, batas ukuran body (`readBoundedTextBody` 16 KB), rate limit persisten (`rate_limits`: per IP rightmost XFF + per email lintas IP, dengan pola relaksasi `-1` saat login sukses), verifikasi Cloudflare Turnstile (`src/lib/turnstile.ts` pada `/sign-in/email` & `/sign-up/email`, fail-closed di Vercel/`TURNSTILE_REQUIRED=1` dengan validasi `action` & `hostname`, nonaktif bersih di Standalone Offline saat kunci dikosongkan), validasi kekuatan password baru (`validateNewPasswordStrength`: min 10 karakter kombinasi huruf + angka, menolak email/nama/password umum), serta `Cache-Control: no-store`.
- **Cookie & Secret (Fail-Closed):**
  - `BETTER_AUTH_SECRET` wajib minimal 32 karakter acak di `.env.local` / environment produksi (tidak pernah di-commit). Pada `NODE_ENV === "production"`, `auth.ts`, `auth-guard.ts`, dan `challenge-token.ts` wajib menolak jalan bila kosong atau < 32 karakter.
  - `MULTIPLAYER_SECRET` wajib dikonfigurasi di Next.js maupun Cloudflare Worker `mp-server/` (tanpa fallback hardcoded).
  - `BETTER_AUTH_URL` disetel eksplisit (`http://localhost:3000` saat dev, URL produksi saat deploy).
  - Cookie sesi `HttpOnly`, `SameSite=Lax`, dan `Secure` otomatis di produksi.
- **Helper Sesi Server (`src/lib/auth-guard.ts`):**
  - `getCurrentSession()` — membaca sesi lewat `auth.api.getSession({ headers: await headers() })` untuk Server Component & page redirect.
  - `requireSession(request?)` — digunakan di API Route; mengembalikan `{ user, session }` atau melempar/mengembalikan `401 Unauthorized`.
  - `requireOwnedCharacter(userId)` — mengambil karakter milik `userId` dari tabel `characters` (`WHERE userId = ?`); tidak pernah mengambil `userId` dari request body.

---

## 2. Proteksi Route Halaman (Page Guard)

- Halaman privat (`/hub`, `/create-character`, `/adventure/**`, `/dojo`, `/history`, `/shop`) wajib mengecek `getCurrentSession()` di Server Component (atau layout privat):
  - Jika belum login -> `redirect("/login")`.
  - Jika sudah login tetapi belum punya karakter -> `redirect("/create-character")` (kecuali sedang berada di `/create-character`).
  - Jika sudah punya karakter dan membuka `/create-character` -> `redirect("/hub")`.
- Jangan hanya mengandalkan `middleware.ts` (Next.js proxy/cookie check); verifikasi sesi riil di Server Component & API Route wajib tetap ada.

---

## 3. Anti-IDOR & Origin Guard (API Route)

Setiap handler di `src/app/api/**/route.ts` wajib memenuhi 4 lapis:

1. **Penjaga Sesi / Publik Eksplisit (`audit:route-auth`):**
   - Route privat wajib memanggil `requireSession` atau `requireOwnedCharacter` di setiap fungsi metode yang diekspor (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`).
   - Route yang memang publik wajib memanggil `aksesPublik("alasan")` — dilarang kosong dan dilarang digabung dengan `requireSession`.
   - Tulis handler sebagai `export async function GET/POST/...` (bukan `export const POST = ...` kecuali handler Better Auth yang terdeteksi eksplisit).
2. **Pembatas Asal Permintaan, Bounded Body & `no-store` (`audit:route-guard`, `audit:body-limit`):**
   - Setiap handler mutasi (`POST`/`PUT`/`PATCH`/`DELETE`) di luar `/api/auth/[...all]` wajib memanggil `assertSameOriginMutation(request)` (atau `requireInternalMultiplayerHmac` untuk `/api/internal/multiplayer/*`) di awal fungsi. `origin-guard.ts` tidak mempercayai `x-forwarded-host` sembarangan kecuali di Vercel atau `ARUJI_TRUST_FORWARDED_HOST=1`.
   - Dilarang memanggil `request.json()` atau `request.text()` mentah di route API; wajib melalui `parseJsonBodySafe` / `readBoundedJsonBody` / `readBoundedTextBody` (`src/lib/http-body.ts`).
   - Seluruh respons JSON API wajib melalui `noStoreJson(...)` atau `apiError(...)` agar `Cache-Control: no-store` selalu terpasang, dan galat tak terduga disamarkan melalui `toApiErrorResponse`.
3. **Validasi Payload Ketat & Rate Limit Persisten:**
   - Semua body JSON & query param divalidasi dengan `zod` menggunakan `.strict()` (menolak field tak dikenal seperti `coins`, `exp`, `level`, `userId`, `monsterRemainingHp`).
   - Endpoint rawan spam/brute-force wajib memanggil `enforceRateLimit` berbasis tabel `rate_limits` (`src/lib/rate-limit.ts`).
4. **Kepemilikan Data (Anti-IDOR) & Page Guard (`audit:page-guard`):**
   - Untuk resource ber-ID (`saveSlotId`, `itemId`, `lessonId`, `questionId`), setiap query/update/delete wajib menyertakan `and(eq(table.id, id), eq(table.characterId, character.id))`.
   - Seluruh halaman privat `src/app/**/page.tsx` wajib memverifikasi sesi melalui `requireCharacterPage()` atau `requireAuthenticatedPage()`.

---

## 4. Standar Anti-Cheat Game Web (`audit:anti-cheat`)

1. **Larangan Bocor `correctIndex`:**
   - Endpoint pengambil soal (`GET /api/adventure/question`) hanya mengirim prompt, opsi, dan `challengeToken` bertanda tangan HMAC+AES-256-GCM — **tidak pernah** mengirim `correctIndex` ke client sebelum soal dijawab.
   - `correctIndex` dan `explanation` hanya dikembalikan di response `POST /api/adventure/answer` **setelah** jawaban diverifikasi di server.
2. **Server-Authoritative Combat, Single-Use Token & Checkpoint (`adventure_encounters`):**
   - `challengeToken` **WAJIB** pada `POST /api/adventure/answer` dan membawa `challengeId` sekali-pakai yang diklaim secara atomik (`WHERE active_challenge_id = ?`) di dalam transaksi DB — replay request maupun request paralel dibalas `409 CONFLICT`.
   - Server melacak `monsterHp`, `monsterMaxHp`, `defeatedSlotsMask`, `shortcutAttempted`, `shortcutCleared`, `ambushPending`, `bossDefeated`, `bossRageCountUsed`, dan `turnsSinceLastRage` penuh di tabel `adventure_encounters` (`src/lib/adventure-encounter.ts`). Client **dilarang** mengirim `monsterRemainingHp`, `isAmbush` palsu, atau melompati checkpoint/stage clear tanpa mengalahkan monster/boss di server.
   - `POST /api/adventure/checkpoint` memverifikasi segmen selesai (`canReachRegularCheckpoint`), boss dikalahkan (`canClearBossStage`), dan HP habis untuk `respawn`, serta mencatat `adventure_logs` dari penghitung server.
3. **Anti Race Condition Ekonomi:**
   - Transaksi pembelian Shop (`POST /api/shop/buy`) wajib membaca harga dari DB, memotong koin dengan syarat atomik `WHERE id = ? AND coins >= ?`, dan penambahan koin (Adventure & Multiplayer) wajib memakai ekspresi SQL atomik `sql\`${characters.coins} + ${delta}\``.
4. **Anti XSS, SQL Injection & Silent Catch (`audit:list-bound`, `audit:silent-catch`):**
   - Dilarang memakai `dangerouslySetInnerHTML`, query SQL mentah hasil interpolasi, query tabel bertumbuh tanpa `.limit(...)`, maupun blok `catch` kosong tanpa alasan tertulis >= 20 karakter.
