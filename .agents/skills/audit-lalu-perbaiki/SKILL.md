---
name: audit-lalu-perbaiki
description: >-
  Audit berbasis bukti atas satu area Aruji Quest (keamanan, anti-cheat, performa PixiJS, atau
  review fungsional): laporkan temuan bernomor + file:baris + fix, tunggu keputusan user, lalu
  perbaiki HANYA yang disetujui. Bukan untuk fitur baru (`eksekusi-fase`) atau bug tunggal (`debug-akar-masalah`).
---

# Audit lalu Perbaiki — Aruji Quest

## Fase A: Batasi Cakupan
1. Ulangi permintaan user dalam 1 kalimat: area apa (Auth, Combat/API, PixiJS, Dojo, Shop, DB) dan jenis audit (keamanan / anti-cheat / fungsional / performa).
2. Jika user meminta laporan dulu sebelum ubah kode, Fase B dan C mutlak baca-saja.

## Fase B: Telusuri dengan Bukti
1. Petakan jalur lengkap dari UI -> Zustand/PixiJS -> API Route (`src/app/api/**`) -> `src/lib/*` -> Drizzle (`src/db/schema.ts`).
2. Untuk audit keamanan & anti-cheat, periksa kategori satu per satu (termasuk yang bersih):
   - Better Auth & proteksi halaman privat
   - Otorisasi & Anti-IDOR (`character.userId === session.user.id`)
   - Origin Guard (`assertSameOriginMutation`) & validasi Zod `.strict()`
   - Anti-cheat game: kebocoran `correctIndex`, kalkulasi damage/EXP/Level Up/koin/harga di client, race condition transaksi Shop
   - XSS (`dangerouslySetInnerHTML`), SQL injection, kebocoran env/secret di `NEXT_PUBLIC_*`
   - Lifecycle PixiJS v8 (memory leak, double canvas di Strict Mode, per-frame React re-render)
3. Verifikasi setiap temuan ke baris kode asli dan grep seluruh pemanggil fungsi bersama sebelum mengusulkan fix. Jangan pernah mencetak secret/token/password.

## Fase C: Laporan & Berhenti
Tulis laporan ringkas:
- Tabel temuan urut severity (`Critical`, `High`, `Medium`, `Low`) dengan `file:baris` dan dampak nyata.
- Kategori yang **sudah bersih** & **belum tercakup**.
- Pisahkan bug murni vs keputusan produk berhuruf (**A, B, C** dengan rekomendasi).
- **Berhenti** dan tunggu persetujuan user sebelum menulis kode.

## Fase D: Perbaiki Hanya yang Disetujui
1. Sebutkan tafsiran keputusan user di kalimat pertama.
2. Kerjakan perbaikan dari yang paling terisolasi; tambahkan minimal 1 tes `bun:test` untuk tiap perbaikan logika/keamanan.
3. Jalankan `bunx biome check --write <berkas-diubah>`, lalu verifikasi penuh via `jalankan-check`. Jangan commit tanpa diminta.
