# 01 — Keamanan, Autentikasi & Anti-Cheat Game

Dokumen ini menjadi kontrak wajib setiap kali menyentuh autentikasi, middleware, API Route (`src/app/api/**`), atau alur combat/ekonomi game.

---

## 1. Autentikasi (Better Auth + Drizzle SQLite)

- **Konfigurasi tunggal:** `src/lib/auth.ts` menggunakan `betterAuth` + `drizzleAdapter(db, { provider: "sqlite", schema })` + plugin `nextCookies()`.
- **Handler tunggal:** `src/app/api/auth/[...all]/route.ts` menggunakan `toNextJsHandler(auth)` dan secara eksplisit menandai rute ini sebagai publik auth (`aksesPublik("Better Auth handler")`) agar dikenali `audit:route-auth`.
- **Cookie & Secret:**
  - `BETTER_AUTH_SECRET` wajib minimal 32 karakter acak di `.env.local` (tidak pernah di-commit).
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
2. **Pembatas Asal Permintaan (`audit:route-guard`):**
   - Setiap handler mutasi (`POST`/`PUT`/`PATCH`/`DELETE`) di luar `/api/auth/[...all]` wajib memanggil `assertSameOriginMutation(request)` di awal fungsi untuk mencegah CSRF lintas origin.
   - `assertSameOriginMutation` membandingkan header `Origin` (atau fallback `Referer` jika sama-origin) terhadap host permintaan / `BETTER_AUTH_URL`.
3. **Validasi Payload Ketat:**
   - Semua body JSON & query param divalidasi dengan `zod` menggunakan `.strict()` (menolak field tak dikenal yang mencoba menyisipkan `coins`, `exp`, `level`, atau `userId`).
4. **Kepemilikan Data (Anti-IDOR):**
   - Untuk resource ber-ID (`saveSlotId`, `itemId`, `lessonId`, `questionId`), setiap query/update/delete wajib menyertakan `and(eq(table.id, id), eq(table.characterId, character.id))`.

---

## 4. Standar Anti-Cheat Game Web (`audit:anti-cheat`)

1. **Larangan Bocor `correctIndex`:**
   - Endpoint pengambil soal (`GET /api/adventure/question`) wajib memakai proyeksi kolom eksplisit Drizzle (`db.select({ id, jlptLevel, category, difficulty, prompt, subPrompt, optionsJson, lessonId, audioUrl })`) — **tidak pernah** `select()` penuh pada tabel `questions` saat mengirim ke client.
   - `correctIndex` dan `explanation` hanya dikembalikan di response `POST /api/adventure/answer` **setelah** jawaban diverifikasi di server.
2. **Server-Authoritative Combat & Progresi:**
   - Client hanya mengirim `{ questionId, selectedIndex, elapsedMs, difficulty, context }` (atau `isTimeout: true`).
   - Server menghitung `remainingTimeRatio` (di-clamp `0..1`), memverifikasi `selectedIndex === question.correctIndex`, menghitung damage / Critical Hit / EXP / Level Up / koin menggunakan fungsi murni di `src/lib/combat.ts`, lalu menulis hasil ke DB dalam transaksi.
   - Client dilarang mengirim nilai `damageDealt`, `expGained`, `newLevel`, `coinsDelta`, atau `hpAfter` untuk dipercaya server.
3. **Anti Replay / Double-Reward:**
   - Validasi batas masuk akal pada `elapsedMs` (tidak menerima nilai negatif atau anomali timer di luar `timeLimit`).
   - Transaksi pembelian Shop (`POST /api/shop/buy`) wajib membaca harga dari tabel `shop_items` di DB, mengecek `characters.coins >= item.price` di dalam transaksi atomik, lalu mengurangi koin dengan syarat `WHERE id = ? AND coins >= ?` agar saldo tidak pernah negatif akibat race condition.
4. **Anti XSS & SQL Injection:**
   - Dilarang memakai `dangerouslySetInnerHTML` untuk teks soal, nama karakter, atau catatan mnemonik.
   - Semua query wajib memakai Drizzle query builder / parameterized bindings.
