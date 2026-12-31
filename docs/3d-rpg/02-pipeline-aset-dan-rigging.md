# 02 — Pipeline Aset 3D, Standar Rigging & Sinkronisasi R2

Seluruh aset 3D produksi di Aruji Quest wajib melewati pipeline terpusat `bun run assets:3d` agar repo Git tetap ramping, ukuran unduhan browser/offline pack kecil, dan memori GPU terkendali.

---

## 1. Konvensi Folder

```text
public/3D/
├── raw/                         # DI-IGNORE Git, .vercelignore, dan Cloudflare R2
│   └── <category>/              # contoh: chara, monsters, props, maps
│       └── <entity>/
│           ├── clips.json       # DI-TRACK Git (konfigurasi trim, speed, tekstur)
│           └── *.glb            # DI-IGNORE Git (file mentah export Blender)
└── <category>/
    └── <entity>.glb             # Aset produksi terkompresi (Opsi A: 1 file / entitas)
```

Contoh aktif saat ini:
- Sumber mentah: `public/3D/raw/chara/fist/` (13 klip mentah ~478,82 MB) + `clips.json`.
- Output produksi: `public/3D/chara/fist.glb` (**1,51 MB**, hemat **99,68%**).

Perintah:
```bash
bun run assets:3d                 # Proses semua entitas di public/3D/raw/
bun run assets:3d -- --only fist  # Proses 1 entitas tertentu
bun run assets:manifest           # Perbarui manifest statis
bun run r2:sync -- --bucket aruji-quest
```

---

## 2. Standar Teknis Aset 3D

| Aspek | Karakter Utama | Monster / Boss | Prop / Lingkungan |
| :--- | :---: | :---: | :---: |
| **Polycount (Tris)** | `≤ 10.000 – 15.000` | `≤ 8.000 – 12.000` | `≤ 2.000 – 8.000` / objek |
| **Material / Draw Call** | `1` material PBR | `1` material PBR | Atlas bersama sebisa mungkin |
| **Rig / Bones** | `SmartRigArmature` (`22` bones) | Rig bebas (nama node konsisten antar klip) | Statis tanpa rig |
| **Tinggi & Pivot** | `1,70 m`, kaki tepat di `Y = 0` | Proporsional, kaki di `Y = 0` | Pivot di dasar objek |
| **Tekstur WebP (`EXT_texture_webp`)** | `1024` baseColor / `1024` normal / `512` MR | `512–1024` baseColor / `512` normal | `512–1024` |
| **Budget Ukuran Akhir** | **`≤ 2,5 MB`** / `.glb` | **`≤ 1,5 MB`** / `.glb` | **`≤ 5 MB`** / zona |

### Kompresi Otomatis yang Dijalankan `scripts/lib/glb-optimizer.ts`
1. **Merge 1 File (Opsi A):** 1 mesh + 1 rig + seluruh klip animasi digabung menjadi 1 HTTP request dengan pencocokan channel berbasis nama node tulang.
2. **Konversi Tekstur ke WebP:** Resize via `ffmpeg` (`lanczos`) dengan kualitas default `85` untuk warna/MR dan `92` untuk normal map agar lekukan pencahayaan tetap halus.
3. **Trim, Speed & Centering (`clips.json`):** Mendukung `startFrame`, `endFrame`, `startSec`, `endSec`, `speed`, dan `centerHipsXZ` (menghilangkan drift XZ awal pada klip seperti `dodge`, `step_back`, `hit`, dan `victory`).
4. **Collapse Channel Konstan:** Channel tulang yang tidak bergerak selama klip diringkas menjadi 1 keyframe (`0.0s`) dan memakai timestamp accessor bersama.
5. **Validasi Struktur glTF 2.0:** Memastikan header, 4-byte alignment `bufferView`, batas accessor, referensi `EXT_texture_webp`, dan tidak ada timestamp `NaN`/`Infinity`.

---

## 3. Daftar 13 Klip Kanonik (`chara/fist.glb`)

1. `fight_stance` (`3.67s`) — pose kuda-kuda & idle combat.
2. `walking` (`1.03s`) — jalan *in-place*.
3. `running` (`0.63s`) — lari *in-place*.
4. `att_normal` (`2.47s`) — pukulan normal (`Punch_Combo`).
5. `att_crit` (`5.00s`) — kombo kritikal (`Punch_Combo_2`).
6. `att_ultimate` (`4.67s`) — jurus pamungkas (`Flying_Fist_Kick`).
7. `skill` (`3.50s`) — serangan skill (`Weapon_Combo_1`).
8. `dodge` (`0.65s`) — menghindar cepat ke samping (trim `96..130`, `1.75×`, `centerHipsXZ`).
9. `step_back` (`0.54s`) — langkah mundur cepat (`1.6×`, `centerHipsXZ`).
10. `hit` (`1.20s`) — reaksi kena serangan (trim `12..66`, `1.5×`, `centerHipsXZ`).
11. `kneel` (`2.53s`) — berlutut / HP kritis.
12. `dead` (`2.97s`) — kalah / tumbang.
13. `victory` (`2.40s`) — menyilangkan tangan menang (trim `128..200`, `centerHipsXZ`).

---

## 4. Aturan Path & Cloudflare R2

- Setiap pemuatan `.glb` di kode client wajib melewati **`resolveAssetUrl()`** (`src/lib/asset-url.ts`) agar mulus berpindah antara lokal `/3D/...` dan Cloudflare R2 (`NEXT_PUBLIC_ASSET_BASE_URL`).
- `scripts/lib/production-assets.ts` sudah mengecualikan `3D/raw/` dan mendaftarkan MIME type `.glb` → `model/gltf-binary` serta `.gltf` → `model/gltf+json`.
- Jika suatu saat menimpa nama file `.glb` yang sama di R2, wajib lakukan **Purge Cache** di Cloudflare karena `r2-sync.ts` memasang `Cache-Control: immutable`.
