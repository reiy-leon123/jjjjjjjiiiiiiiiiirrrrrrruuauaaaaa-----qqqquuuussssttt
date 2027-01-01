# Arsitektur & PRD Migrasi 3D RPG — Aruji Quest (主クエスト)

Folder ini merangkum rencana teknis migrasi **Aruji Quest** dari 2D Side-Scrolling Runner (PixiJS v8) menuju **3D RPG Adventure bergaya Final Fantasy** (eksplorasi 3D + kamera combat dinamis berbasis kuis bahasa Jepang) tanpa merusak backend *server-authoritative* maupun rencana distribusi native **Fase 9 (Tauri v2 Rust)**.

> **Status Saat Ini (2026-12-31):** Migrasi 3D **ditunda sementara (*on hold*)** agar fokus menyelesaikan [Fase 8 (4 Hero 2D, Skill Tulis Huruf KanjiVG, Target & Misi Harian, Bubble Chat, & Tutorial Onboarding)](../phase_8_heroes_skills_goals_onboarding.md) terlebih dahulu.

---

## Peta Dokumen

| Dokumen | Fokus Utama |
| :--- | :--- |
| [01-arsitektur-3d-engine.md](./01-arsitektur-3d-engine.md) | Pemilihan renderer Three.js vanilla, SSR-safe wrapper, FSM eksplorasi & combat FF-style, preset grafis Low/Medium/High, dan cleanup WebGL2. |
| [02-pipeline-aset-dan-rigging.md](./02-pipeline-aset-dan-rigging.md) | Konvensi folder `public/3D/raw/`, script `bun run assets:3d`, standar rig `SmartRigArmature`, daftar 13 klip kanonik, budget poly/tekstur, & sinkronisasi Cloudflare R2. |
| [03-integrasi-backend-dan-fase-8-tauri.md](./03-integrasi-backend-dan-fase-8-tauri.md) | Kontrak backend *server-authoritative* tetap utuh, penyelarasan *Offline Resource Pack* 3D, `src-offline/`, dan checklist WebGL2 lintas OS (Windows/Android/Linux). |
| [phase_9_native_client_tauri_offline_licensing.md](../phase_9_native_client_tauri_offline_licensing.md) | PRD Native Client Tauri v2 (Rust), Mode Offline Sandbox, lisensi Paid App, & distribusi store (digeser ke Fase 9). |

---

## Keputusan Urutan Eksekusi (Anti-Bentrok)

### mana duluan: **3D dulu atau Fase 9 (Tauri Rust) dulu?**

> **Keputusan:** Saat ini 3D ditunda (*on hold*) sampai [Fase 8 (2D polish)](../phase_8_heroes_skills_goals_onboarding.md) selesai. Bila 3D dilanjutkan lagi, selesaikan **Core 3D Web lebih dulu** sebelum masuk ke build final **Fase 9 (Tahap 9B–9D)**. Sementara **Tahap 9A (Backend Lisensi, OAuth Handoff, & Webhook)** boleh berjalan paralel kapan saja.

**Alasan teknis utama:**
1. **Tidak kerja dua kali di `src-offline/` Tauri:** Jika Tahap 8B (`src-offline/`) dibangun lebih dulu dengan PixiJS 2D, maka begitu migrasi 3D selesai kita harus menulis ulang UI offline sandbox untuk Three.js.
2. **Satu format *Offline Resource Pack*:** Paket aset offline (`resource_pack.rs` di Rust) langsung menyertakan berkas `.glb` terkompresi hasil `bun run assets:3d` (`model/gltf-binary`) tanpa migrasi format ulang di tengah jalan.
3. **Uji WebGL2 langsung dengan engine nyata:** Masalah GPU/driver di Windows WebView2, Android WebView, dan Linux WebKitGTK (termasuk DMABUF/NVIDIA/Wayland) terdeteksi langsung pada scene Three.js asli.
4. **Kesiapan rilis komersial Paid App:** Microsoft Store (MSIX), Google Play (`.aab`), dan `kofcs.my.id` (Linux) langsung meluncurkan versi 3D RPG yang dijanjikan sejak hari pertama.

---

## Roadmap Bertahap

| Tahap | Cakupan | Status |
| :--- | :--- | :--- |
| **3D-1** | Pipeline `bun run assets:3d`, kompresi `fist.glb` (478,82 MB → 1,51 MB), halaman lab `/3d-preview`, & penyelarasan PRD Fase 8. | **Aktif / Selesai di sesi ini** |
| **3D-2** | Engine Three.js reusable (`src/game3d/`), eksplorasi zona N5, encounter transition & kamera combat FF-style terhubung API `/api/adventure/*` existing. | Berikutnya |
| **3D-3** | Ekspansi aset 3D monster/boss/map N5–N1, karakter tambahan, preset kualitas `Low`/`Medium`/`High`, & sinkronisasi Cloudflare R2. | Rencana |
| **Fase 9A** | Backend DB `user_licenses`, `oauth_handoff_codes`, webhook HMAC `kofcs.my.id`, & tiket offline Ed25519 (independen dari renderer, boleh paralel). | Rencana |
| **Fase 9B–9E** | UI Offline Sandbox (`src-offline/`), repo `aruji-quest-client` (Tauri v2 Rust), CI/CD GitHub Actions, & rilis store. | Setelah Fase 8 (dan opsional 3D) |
