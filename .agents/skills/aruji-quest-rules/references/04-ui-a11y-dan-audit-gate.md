# 04 — Tema UI Dark RPG, Aksesibilitas & Rasional Audit Gate

Dokumen ini mengatur standar antarmuka React/Tailwind/Motion dan menjelaskan rasional setiap skrip audit di `scripts/audit-*.ts`.

---

## 1. Arahan Visual & Tema (Dark Mode RPG Jepang)

- **Palet Utama:** Latar malam berbasis `slate-950` / `indigo-950` dengan permukaan kartu `slate-900/90` ber-border halus, aksen utama **crimson/vermilion** (merah torii/katana) dan **amber/gold** (EXP, level up, koin, lencana), serta status semantik yang kontras (emerald untuk HP/mastered, amber untuk learning, rose untuk damage/peringatan).
- **Tipografi & Keterbacaan Jepang:** Pastikan karakter Hiragana, Katakana, dan Kanji tampil lega, tajam, dan mudah dibedakan (ukuran besar pada kartu Dojo & prompt kuis; jangan memotong huruf Jepang dengan `truncate` sempit).
- **Bahasa UI:** Bahasa Indonesia yang ringkas, alami, dan konsisten (mis. "Petualangan", "Dojo Pembelajaran", "Riwayat & Simpan", "Lanjutkan Terakhir"). Hindari istilah teknis bocor ke pengguna.
- **Responsif Desktop & Mobile:**
  - `QuizModal` mendukung klik/tap nyaman (target sentuh `>=44px`) serta shortcut keyboard `1`–`4` di desktop.
  - `WritingCanvas` (Fase 3) wajib menangani Pointer Events (`onPointerDown/Move/Up`, `touch-action: none`) agar mulus di mouse maupun layar sentuh HP.

---

## 2. Standar Komponen UI & Aksesibilitas

1. **Modal Bersama (`src/components/ui/Modal.tsx`):**
   - Semua dialog (kuis non-HUD, checkpoint, manual save, detail kartu Dojo, konfirmasi hapus slot, game over) wajib memakai `<Modal>` atau `<dialog>` native.
   - `<Modal>` wajib menyediakan `role="dialog"`, `aria-modal="true"`, judul terhubung `aria-labelledby`, penutup tombol `Escape` (kecuali dikunci eksplisit untuk `QuizModal` yang sedang berjalan), kunci gulir body, serta pemulihan fokus saat ditutup.
   - Callback di dalam `<Modal>` disimpan via `useRef` agar fokus tidak dicuri ulang saat parent re-render.
2. **Label Kontrol Formulir:**
   - Setiap `<input>`, `<select>`, dan `<textarea>` (selain `type="hidden"`) wajib memiliki salah satu: `<label htmlFor>` + `id`, `aria-label` / `aria-labelledby`, atau dibungkus `<label>`.
   - `placeholder` bukan pengganti label. Label harus menyebut **fungsi** kontrol (mis. `"Filter tingkatan JLPT"`), bukan nilai terpilih.
3. **Anti Double-Submit (`isSubmittingRef`):**
   - Setiap halaman/komponen yang memicu mutasi ke API (daftar, login, buat karakter, simpan slot, beli item, jawab soal, update progres Dojo) wajib melindungi handler-nya dengan `const isSubmittingRef = useRef(false);` yang dideklarasikan **di atas semua early return**.
   - Pola standar: `if (isSubmittingRef.current) return; isSubmittingRef.current = true; try { ... } finally { isSubmittingRef.current = false; }`.

---

## 3. Rasional Audit Gate (`scripts/audit-*.ts`)

DILARANG melonggarkan, mematikan, atau menambah daftar pengecualian palsu pada skrip berikut:

- **`audit:route-auth` (`scripts/audit-route-auth.ts`):** Memeriksa setiap handler HTTP (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`) di `src/app/api/**/route.ts` **per handler**, bukan per berkas. Setiap handler wajib memanggil `requireSession` / `requireOwnedCharacter` (atau helper lokal yang memanggilnya) atau secara eksplisit menandai `aksesPublik("alasan")`. Rute `api/auth/[...all]/route.ts` yang mengekspor `toNextJsHandler(auth)` dikenali secara eksplisit sebagai gerbang Better Auth.
- **`audit:route-guard` (`scripts/audit-route-guard.ts`):** Memastikan setiap handler mutasi (`POST`/`PUT`/`PATCH`/`DELETE`) di luar `/api/auth/[...all]` memanggil `assertSameOriginMutation(request)` atau `isSameOriginMutation(request)` untuk mencegah CSRF.
- **`audit:anti-cheat` (`scripts/audit-anti-cheat.ts`):** Memastikan tidak ada `dangerouslySetInnerHTML` di `src/`, tidak ada `correctIndex` yang bocor dari endpoint `GET /api/adventure/question`, dan tidak ada `correctIndex` yang dikirim ke store sebelum jawaban diverifikasi server.
- **`audit:ui-guard` (`scripts/audit-ui-guard.ts`):** Memastikan setiap komponen/halaman di `src/` yang menjalankan mutasi `fetch` (`POST`/`PUT`/`PATCH`/`DELETE`) atau mutasi auth memakai `isSubmittingRef` di dalam handler-nya dan tidak mendeklarasikan ref setelah early return.
- **`audit:dialog` (`scripts/audit-dialog.ts`):** Mencegah kemunculan overlay `fixed inset-0` buatan tangan yang melewati `<Modal>` atau `<dialog>`.
- **`audit:a11y` (`scripts/audit-a11y.ts`):** Memastikan setiap kontrol formulir di `src/app/` dan `src/components/` memiliki label yang dapat dibaca screen reader.
