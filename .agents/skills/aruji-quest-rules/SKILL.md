---
name: aruji-quest-rules
description: >-
  Indeks standar arsitektur, keamanan, anti-cheat, skema database Drizzle, PixiJS v8, UI/a11y,
  dan gerbang kualitas proyek Aruji Quest. Muat HANYA berkas references/*.md milik domain yang sedang disentuh.
---

# Aruji Quest — Indeks Aturan & Referensi Domain

Aturan inti ringkas berada di `AGENTS.md` (selalu aktif). **Jangan membaca seluruh `references/*.md` sekaligus** — buka hanya berkas referensi yang relevan dengan domain tugas saat ini agar konteks tetap hemat.

## 1. Pilar Wajib

1. **Zero Guesswork:** Jangan menebak nama tabel, kolom, path API, atau bentuk state Zustand. Verifikasi langsung ke `src/db/schema.ts`, `docs/prd_master_nihongo_quest.md`, dan kode terkait.
2. **Konservasi Struktur & Aset User:** Dilarang mengubah skema DB tanpa memperbarui PRD Master, dan dilarang menimpa/menghapus aset gambar milik pemilik di `public/`.
3. **Reuse First:** Cek helper yang sudah ada di `src/lib/*`, `src/components/ui/*`, dan `src/stores/*` sebelum menulis yang baru.
4. **Anti Baca 2x:** Baca potongan baris yang dibutuhkan secara utuh sekali saja; jangan membaca ulang berkas yang sudah ada di konteks.
5. **Delta Verification:** Saat mengerjakan fitur, jalankan tes terarah (`bun test <berkas>`). Jalankan `bun run check` penuh sekali di akhir melalui skill `jalankan-check`.

## 2. Peta Referensi Domain (`references/`)

| Domain | Berkas |
|---|---|
| Better Auth, `requireSession`, Anti-IDOR, Origin Guard, Anti-Cheat Game | [references/01-keamanan-dan-anti-cheat.md](references/01-keamanan-dan-anti-cheat.md) |
| Skema 11 Tabel Domain + 4 Tabel Better Auth, Index, Transaksi, Kontrak API | [references/02-skema-db-dan-api.md](references/02-skema-db-dan-api.md) |
| PixiJS v8 Lifecycle, Zustand FSM, AssetLoader, Rumus `combat.ts`, Audio | [references/03-pixi-engine-dan-combat.md](references/03-pixi-engine-dan-combat.md) |
| Dark Theme RPG Jepang, `<Modal>`, A11y, `isSubmittingRef`, Rasional Audit Gate | [references/04-ui-a11y-dan-audit-gate.md](references/04-ui-a11y-dan-audit-gate.md) |

## 3. Gaya Komunikasi

- Gunakan bahasa Indonesia yang ringkas, jelas, dan profesional dengan markdown standar tanpa emoji berlebihan.
