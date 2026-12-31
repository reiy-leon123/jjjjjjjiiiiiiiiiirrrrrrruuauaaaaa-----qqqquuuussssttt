# 01 — Arsitektur Engine 3D (Three.js Vanilla & FSM Combat FF-Style)

Dokumen ini menetapkan arsitektur *renderer* 3D untuk **Aruji Quest** yang menggantikan lapisan visual PixiJS secara bertahap tanpa mengubah backend maupun aliran state utama.

---

## 1. Pilihan Teknologi Renderer

- **Library inti:** **`three` (Three.js vanilla)** + modul resmi `OrbitControls` dan `GLTFLoader` dari `three/examples/jsm/...` (tanpa wrapper React Three Fiber agar terhindar dari konflik *peer dependency* React 19 / Next.js 16 dan menjaga kontrol penuh atas siklus hidup WebGL2).
- **Pembungkusan SSR-Safe:**
  - Komponen kanvas wajib `"use client"` dan dimuat melalui `next/dynamic(..., { ssr: false })`.
  - Dilarang mengimpor `three` di Server Component.
- **Jembatan State:**
  - Seluruh perubahan HP, turn, soal aktif, combo, dan hasil serangan tetap dikelola Zustand (`useGameStore.subscribe()`).
  - Animasi frame-by-frame (`AnimationMixer.update(delta)`, pergerakan karakter, orbit kamera) berjalan murni di `requestAnimationFrame` tanpa memicu React re-render per frame.
- **Satu Konteks WebGL2 Aktif:**
  - Maksimal 1 `WebGLRenderer` aktif per halaman.
  - Setiap cleanup `useEffect` wajib membatalkan RAF, memutus `ResizeObserver`, melepas listener `webglcontextlost`, memanggil `controls.dispose()`, `mixer.stopAllAction()`, men-*traverse* scene untuk `dispose()` seluruh geometry/material/texture, dan `renderer.dispose()`.

---

## 2. State Machine (FSM) Scene 3D Final Fantasy-Style

```mermaid
stateDiagram-v2
  [*] --> EXPLORE
  EXPLORE --> ENCOUNTER_TRANSITION: Menyentuh musuh / masuk zona Boss
  ENCOUNTER_TRANSITION --> BATTLE_STANCE: Kamera mengunci arena (~0.6s)
  BATTLE_STANCE --> PLAYER_ACTION: Jawaban benar (server-verified)
  BATTLE_STANCE --> ENEMY_ACTION: Jawaban salah / timeout
  PLAYER_ACTION --> BATTLE_STANCE: Monster masih hidup
  PLAYER_ACTION --> VICTORY: Monster/Boss HP = 0
  ENEMY_ACTION --> BATTLE_STANCE: Pemain masih hidup
  ENEMY_ACTION --> DEFEAT: Pemain HP = 0
  VICTORY --> EXPLORE: Lanjut eksplorasi / Checkpoint
  DEFEAT --> EXPLORE: Respawn di Checkpoint
```

### Pemetaan State → Klip Animasi Kanonik (`fist.glb`)

| State FSM | Klip Utama | Mode Putar | Transisi |
| :--- | :--- | :--- | :--- |
| `EXPLORE` (diam) | `fight_stance` *(atau `idle` jika nanti ditambah)* | `LoopRepeat` | Cross-fade `0.2s` |
| `EXPLORE` (gerak) | `walking` / `running` | `LoopRepeat` | Cross-fade `0.15–0.2s` |
| `BATTLE_STANCE` | `fight_stance` | `LoopRepeat` | Cross-fade `0.2s` |
| `PLAYER_ACTION` (normal) | `att_normal` | `LoopOnce` | Selesai → `fight_stance` |
| `PLAYER_ACTION` (critical) | `att_crit` | `LoopOnce` | Selesai → `fight_stance` |
| `PLAYER_ACTION` (skill) | `skill` | `LoopOnce` | Selesai → `fight_stance` |
| `PLAYER_ACTION` (ultimate/rage) | `att_ultimate` | `LoopOnce` | Selesai → `fight_stance` |
| `ENEMY_ACTION` (kena hit) | `hit` | `LoopOnce` | Selesai → `fight_stance` |
| `ENEMY_ACTION` (hindar) | `dodge` | `LoopOnce` | Selesai → `fight_stance` |
| `ENEMY_ACTION` (mundur) | `step_back` | `LoopOnce` | Selesai → `fight_stance` |
| `VICTORY` | `victory` | `LoopOnce` + `clampWhenFinished` | Tahan pose silang tangan |
| `DEFEAT` (HP kritis / jatuh) | `kneel` / `dead` | `LoopOnce` + `clampWhenFinished` | Tahan pose akhir |

---

## 3. Preset Kualitas Grafis & Stabilitas Lintas Perangkat

Untuk memastikan gameplay tetap mulus di HP mid-range, laptop tanpa GPU diskrit, dan Linux WebKitGTK:

| Preset | DPR Maks | Bayangan (*Shadow Map*) | Anti-Aliasing | Target Perangkat |
| :--- | :---: | :---: | :---: | :--- |
| **Low** | `1.0` | Nonaktif (blob shadow lingkaran) | Off | HP entry/mid-range, Linux WebKitGTK fallback |
| **Medium** *(default)* | `1.5` | `PCFSoftShadowMap` `1024px` | On | Laptop & HP modern |
| **High** | `2.0` | `PCFSoftShadowMap` `2048px` | On | Desktop GPU diskrit |

- **Penanganan `webglcontextlost`:** Pasang event listener pada `<canvas>` untuk memanggil `event.preventDefault()`, menghentikan loop sementara, dan menampilkan pesan ramah dengan tombol muat ulang / turun ke preset `Low`.
- **Fallback Mode 2D:** Selama masa transisi migrasi 3D-2/3D-3, route 2D PixiJS tetap dipertahankan hingga seluruh zona N5–N1 stabil di 3D.
