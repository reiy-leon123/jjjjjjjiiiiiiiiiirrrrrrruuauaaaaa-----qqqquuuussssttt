# 03 — Integrasi Backend & Penyelarasan dengan Fase 8 (Tauri v2 Rust)

Dokumen ini memastikan migrasi visual 3D RPG tidak melanggar aturan keamanan *server-authoritative* maupun memicu konflik dengan PRD [Fase 8 (Native Client Tauri v2 & Offline Sandbox)](../phase_8_native_client_tauri_offline_licensing.md).

---

## 1. Batas Tanggung Jawab (Zero Client Trust)

Seluruh sistem gameplay inti **tidak berubah** saat berpindah dari 2D PixiJS ke 3D Three.js:

| Lapisan | Tetap di Server (`src/app/api/**`, `src/lib/**`) | Berubah ke 3D (`src/game3d/**`) |
| :--- | :--- | :--- |
| **Bank Soal & Anti-Cheat** | Proyeksi kolom tanpa `correctIndex`, `challengeToken` sekali pakai AES-GCM, validasi Zod `.strict()`. | Hanya menampilkan UI soal & memicu animasi setelah respons server. |
| **Combat & Boss Rage** | `src/lib/combat.ts`, `adventure_encounters`, damage, Critical Hit, HP, EXP, koin. | Memutar `att_normal` / `att_crit` / `skill` / `att_ultimate` / `hit` / `dodge` / `victory`. |
| **SRS & FSRS** | `src/lib/fsrs.ts`, `srs_cards`, Dojo progress, History. | Tidak menyimpan state belajar di scene 3D. |
| **Shop, Equipment & Multiplayer** | Saldo koin atomik, `mp-server/` Durable Objects, Live Voice. | Visual model/aura/emote & sinkronisasi posisi opsional di fase berikutnya. |

> Posisi karakter 3D, pergerakan kamera, dan trigger visual encounter bersifat **kosmetik / klien**; server selalu menjadi satu-satunya penentu kebenaran jawaban, HP, hadiah, dan progres stage.

---

## 2. Penyelarasan dengan PRD Fase 8 (Tauri v2 Rust)

### 2.1 *Offline Resource Pack* (Mendukung Aset 3D)
- Pada [Fase 8](../phase_8_native_client_tauri_offline_licensing.md), `resource_pack.rs` mengunduh paket aset pasca-login, memverifikasi SHA-256, dan melakukan *atomic swap* ke `app_local_data_dir/offline-pack/`.
- Setelah migrasi 3D, daftar isi pack mencakup:
  - Aset audio & UI produksi existing (`public/assets/audio/`, `public/items/`, dll.).
  - Snapshot statis terkompresi katalog Dojo & soal latihan N5–N1.
  - Aset 3D produksi terkompresi: **`public/3D/**/*.glb`** (tanpa `public/3D/raw/`).
- **Estimasi ukuran paket:** ~22–25 MB (2D awal) → **~45–60 MB** (termasuk paket karakter/monster/map 3D terkompresi via `bun run assets:3d`).

### 2.2 Renderer `src-offline/` Tunggal
- Karena **3D-2** dikerjakan sebelum **Tahap 8B**, bundle `src-offline/` di `aruji-quest-client` langsung memakai engine Three.js yang sama dengan web produksi (dengan mode sandbox terisolasi: tanpa menulis EXP/koin/leaderboard ke akun online).
- Untuk perangkat lama yang tidak mendukung WebGL2 atau driver bermasalah, sediakan opsi kualitas **`Low`** (dan pertahankan jalur fallback 2D selama masa transisi).

### 2.3 Checklist Uji WebGL2 Lintas Platform (Tahap 8D)
Sebelum rilis berbayar di ketiga platform:
1. **Windows (MSIX — WebView2):** Verifikasi hardware acceleration, bayangan `PCFSoftShadowMap`, transisi kamera `EXPLORE → BATTLE_STANCE`, dan tidak ada leak VRAM saat berganti zona 10×.
2. **Android (`.aab` — WebView):** Verifikasi performa `Low`/`Medium` ≥ 30–60 FPS, tekstur `EXT_texture_webp` tampil normal, dan tombol **Back Android** tidak merusak konteks WebGL2.
3. **Linux (`.deb`/`.AppImage` — WebKitGTK):** Uji dengan GPU AMD/Intel/NVIDIA serta env fallback `WEBKIT_DISABLE_DMABUF_RENDERER=1` untuk memastikan `GLTFLoader` + `EXT_texture_webp` stabil tanpa layar blank/freeze.

---

## 3. Halaman Lab Pengujian (`/3d-preview`)

Selama pengembangan aset 3D, gunakan halaman privat `/3d-preview` (terlindungi `requireAuthenticatedPage()`) untuk:
- Menguji hasil `bun run assets:3d` langsung di browser nyata.
- Menguji transisi antar klip gaya Final Fantasy (`fight_stance → victory`, `att_normal → fight_stance`, `dodge → fight_stance`, `hit → fight_stance`, dll.).
- Memeriksa `skeleton`, `wireframe`, *bounding height*, dan jumlah *triangles* sebelum aset masuk ke scene game utama.
