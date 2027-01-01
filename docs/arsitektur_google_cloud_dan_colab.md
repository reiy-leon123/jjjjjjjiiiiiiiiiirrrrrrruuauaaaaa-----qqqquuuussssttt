# Arsitektur & Panduan Integrasi Google Colab Pro dan Google Cloud — Aruji Quest

Dokumen ini menjadi panduan arsitektur, pembagian tanggung jawab, batas biaya, dan alur otomatisasi pemanfaatan **Google Colab Pro** dan **Google Cloud (GCP)** di proyek **Aruji Quest (主クエスト)** tanpa mengganggu kestabilan stack produksi maupun jadwal [Fase 8](./project_progress_tracker.md).

> **Status:** **Pipeline 1 (Audio TTS Colab Pro)** sudah diimplementasikan dan terverifikasi ([01-audio-tts-batch.ipynb](../colab/01-audio-tts-batch.ipynb), [colab/README.md](../colab/README.md), [export-audio-jobs.ts](../scripts/export-audio-jobs.ts), [colab-import.ts](../scripts/colab-import.ts), [colab-bundle.ts](../scripts/lib/colab-bundle.ts), serta hook suara 4 Hero di [audio.ts](../src/lib/audio.ts)). **Pipeline 2** (`02-assets-2d-3d-batch.ipynb`) dan **Pipeline 3** (`03-lab-kanjivg-fsrs.ipynb`) masih dalam tahap blueprint dan akan dieksekusi sesuai kebutuhan fase.
> **Profil Akun Acuan:** **Google AI Pro / Colab Pro aktif** (GPU T4/L4/A100, runtime lebih panjang) • **Google Cloud Billing belum aktif** (nol tagihan kartu GCP).

---

## 1. Prinsip Arsitektur & Batas Tegas

Stack produksi Aruji Quest saat ini sudah sangat efisien biaya dan saling terintegrasi:
- **Web & API:** Next.js 16 + Bun di **Vercel** (dan siap pindah ke **VPS Linux + Docker Standalone** via [Dockerfile](../Dockerfile) / [deploy/docker-compose.yml](../deploy/docker-compose.yml) saat komersialisasi).
- **Database:** **Turso libSQL** (produksi) / SQLite lokal (`aruji-quest.db`).
- **Multiplayer & Live Voice:** **Cloudflare Workers + Durable Objects** (`mp-server/`) + **Cloudflare Realtime SFU/TURN** ([live_voice_specification.md](./live_voice_specification.md)).
- **CDN Aset Statis:** **Cloudflare R2** (`assets.aruji-quest.web.id`, nol biaya egress) disinkronkan lewat [r2-sync.ts](../scripts/r2-sync.ts).

Aturan dasarnya: **Google Colab Pro dipakai sebagai pabrik produksi konten & laboratorium GPU offline**, sedangkan **Google Cloud (GCP) dipakai khusus untuk layanan ekosistem Google (OAuth, Play Console Fase 9) dan jalur cadangan hosting opsional**.

### Peta Alur Sistem

```mermaid
flowchart LR
  subgraph Colab["Google Colab Pro (GPU Offline / Batch)"]
    TTS["Pipeline Audio TTS Open-Source\n(AivisSpeech / VOICEVOX / Style-Bert-VITS2)"]
    VIS["Pipeline Aset Visual\n(2D Sprite Fase 8 + 3D AI & Blender Headless)"]
    LAB["Lab Simulasi Algoritma\n(KanjiVG Stroke & FSRS Tuning)"]
  end

  subgraph Local["Workstation & Repo Lokal (Single Source of Truth)"]
    ZIP["Paket Output\n(colab-bundle.zip + bundle-manifest.json)"]
    IMP["1-Klik Otomatis Lokal\n(bun run colab:import)"]
    PUB["public/ + asset-manifest.generated.json\n+ .r2-sync-cache.json"]
  end

  subgraph Prod["Infrastruktur Produksi 24/7"]
    R2["Cloudflare R2\n(assets.aruji-quest.web.id)"]
    WEB["Next.js App\n(Vercel / VPS Docker / Cadangan: Cloud Run)"]
    DB["Turso libSQL"]
    MP["Cloudflare Worker mp-server\n(Co-op, Versus, Chat, Live Voice)"]
  end

  subgraph GCP["Google Cloud Platform (GCP)"]
    OAUTH["Google OAuth 2.0\n(Aktif Sekarang)"]
    PLAY["Play Integrity & Developer API\n(Fase 9 Android Paid App)"]
  end

  TTS --> ZIP
  VIS --> ZIP
  ZIP --> IMP
  IMP --> PUB
  PUB -->|"bun run r2:sync"| R2
  PUB -.->|"Docker / Windows / Offline Pack"| WEB
  WEB <--> DB
  WEB <--> MP
  WEB <--> OAUTH
  WEB <--> PLAY
```

### Matriks Pembagian Peran (Apa yang Pakai vs Jangan Dipindah)

| Komponen | Lokasi | Alasan Teknis & Biaya |
| :--- | :--- | :--- |
| **Generate Audio & Voice Jepang** (Battle Hero, 3 Pack Dojo, N1, Soal Baru) | **Google Colab Pro (GPU)** | Gratis di atas langganan Colab Pro, bebas rate-limit API cloud, jauh lebih cepat daripada CPU lokal, kualitas suara anime/RPG lebih ekspresif. |
| **Olah Batch Aset 2D (Fase 8) & 3D (Pasca-Fase 8)** | **Google Colab Pro (GPU)** | Berat di PC lokal (`rembg`, AI Image-to-3D, Blender headless decimate/bake); output tetap masuk `public/` lalu dipoles skrip repo (`assets:optimize`, `assets:3d`). |
| **Lab Pengujian KanjiVG & FSRS** | **Google Colab Pro** | Ideal untuk menguji ribuan sampel kurva guratan dan simulasi kurva retensi FSRS sebelum ambang batasnya ditanam ke TypeScript. |
| **Login Google OAuth 2.0** | **Google Cloud Console** | Sudah aktif via Better Auth (`GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`), tidak membutuhkan kartu billing. |
| **Verifikasi Lisensi Android (Fase 9)** | **Google Cloud + Play Console** | Wajib untuk *Google Play Integrity API* & *Android Developer API* pada rilis Paid App `.aab` ([phase_9_native_client_tauri_offline_licensing.md](./phase_9_native_client_tauri_offline_licensing.md)). |
| **Hosting Web Cadangan (Opsional)** | **Google Cloud Run** *(diparkir)* | Kompatibel langsung dengan [Dockerfile](../Dockerfile), **namun baru dipertimbangkan bila GCP Billing aktif** dan Vercel/VPS tidak lagi memadai. |
| **Multiplayer WebSocket & Live Voice** | **Tetap Cloudflare (`mp-server/`)** | **Jangan pindah ke GCP:** Durable Objects + Realtime SFU jauh lebih murah & sederhana untuk room stateful dan audio WebRTC. |
| **Storage & CDN Aset Produksi** | **Tetap Cloudflare R2** | **Jangan pindah ke GCS:** R2 bebas biaya egress/bandwidth keluar; Google Cloud Storage menagih biaya egress per GB. |
| **Database Produksi** | **Tetap Turso libSQL** | **Jangan pindah ke Cloud SQL:** Turso 100% kompatibel dengan SQLite lokal/Standalone dan punya skema biaya ramah indie. |
| **Server API Live 24/7** | **DILARANG di Google Colab** | Sesi Colab sementara/idle-timeout, cold start lama, dan melanggar ketentuan penggunaan Colab untuk hosting server publik. |

---

## 2. Alur Sinkronisasi Otomatis & Aman (`Colab → public/ → R2`)

Seluruh pipeline aset di Aruji Quest ([r2-sync.ts](../scripts/r2-sync.ts), [generate-asset-manifest.ts](../scripts/generate-asset-manifest.ts), [Dockerfile](../Dockerfile), `paket:build`, dan *Offline Resource Pack* Fase 9) menjadikan folder `public/` lokal sebagai **satu-satunya sumber kebenaran (*Single Source of Truth*)**.

### 2.1 Aturan Keamanan Wajib
1. **Nol kredensial produksi di Colab:** Jangan pernah menaruh token Cloudflare R2, `TURSO_AUTH_TOKEN`, `BETTER_AUTH_SECRET`, atau `MULTIPLAYER_SECRET` ke dalam notebook `.ipynb` maupun Colab Secrets.
2. **Satu arah berbasis paket terverifikasi:** Colab hanya menghasilkan berkas arsip (`colab-bundle.zip`) atau menyimpannya ke folder staging Google Drive, lalu workstation lokal menarik dan memvalidasinya lewat 1 perintah otomatis.

### 2.2 Kontrak Paket Output (`bundle-manifest.json`)
Setiap notebook Colab yang menghasilkan aset produksi wajib menyertakan berkas `bundle-manifest.json` di akar `.zip` / folder output:

```json
{
  "schemaVersion": 1,
  "kind": "audio-dojo | audio-voice | sprite-2d | raw-3d",
  "generatedAt": "2026-12-31T12:00:00Z",
  "engine": "aivisspeech | voicevox | style-bert-vits2 | rembg | blender-headless",
  "license": {
    "speakerOrModel": "Nama Model / Speaker",
    "commercialAllowed": true,
    "attributionText": "Kredit wajib untuk halaman Credits game (atau null)"
  },
  "files": [
    {
      "targetRel": "assets/audio/ja/chibi/lesson-kanji-n1-contoh.mp3",
      "sha256": "<hex-64>",
      "bytes": 14820
    }
  ]
}
```

### 2.3 Rancangan Perintah Otomatis Lokal (`bun run colab:import`)
Saat tahap implementasi dimulai, cukup sediakan 1 skrip lokal (`scripts/colab-import.ts`) yang dipanggil lewat:

```bash
bun run colab:import <path-ke-colab-bundle.zip-atau-folder> [--sync] [--dry-run]
```

Alur otomatis yang dijalankan oleh skrip tersebut:
1. **Validasi ketat manifest & keamanan path:** Tolak path traversal (`..`, path absolut), verifikasi ekstensi yang diizinkan (`.mp3`, `.webp`, `.png`, `.glb`, `.json`), cocokkan `sha256`, dan tolak berkas audio korup (`< 500 byte`, selaras dengan `MIN_VALID_BYTES` di [generate-dojo-audio.ts](../scripts/generate-dojo-audio.ts)).
2. **Deteksi penimpaan file (*overwrite detection*):** Bandingkan setiap `targetRel` dengan isi `public/` lokal sebelum menyalin, lalu catat daftar berkas lama yang tertimpa.
3. **Salin aman ke `public/`:** Tempatkan seluruh berkas ke jalur kanonik di `public/` tanpa menyentuh berkas di luar manifest.
4. **Regenerasi manifest otomatis:** Jalankan `bun run assets:manifest` untuk memperbarui `src/lib/asset-manifest.generated.json`.
5. **Sinkronisasi R2 terkendali:** Jalankan `bun run r2:dry-run` secara default (atau langsung `bun run r2:sync -- --bucket aruji-quest` bila flag `--sync` diberikan).
6. **Peringatan & daftar Purge Cache Cloudflare:** Karena [r2-sync.ts](../scripts/r2-sync.ts) memasang header `Cache-Control: public, max-age=31536000, immutable`, setiap kali ada file lama yang tertimpa, skrip otomatis mencetak daftar exact URL `https://assets.aruji-quest.web.id/<targetRel>` yang wajib di-**Purge Cache** di dashboard Cloudflare.

---

## 3. Pipeline 1 (Prioritas Utama): Produksi Audio & Voice Jepang di Colab Pro

### 3.1 Baseline Audio di Repo Saat Ini
Hasil pemindaian langsung repositori saat ini:
- **Audio Dojo & Bacaan (`public/assets/audio/ja/{female,male,chibi}/`):**
  - `1.071` audio lesson + `4.613` audio bacaan kosakata/kalimat (`rg/`) × 3 voice pack = **17.052 berkas `.mp3`**.
  - Cakupan materi: Hiragana (`46`), Katakana (`46`), Kanji N5 (`103`), N4 (`200`), N3 (`360`), N2 (`360`), dan **N1 baru `2` kanji**.
- **Voice Battle Karakter (`public/assets/audio/voice-*.mp3`):**
  - Saat ini baru tersedia `voice-male-*` (14 berkas — Kenji) dan `voice-female-*` (16 berkas — Yuki).
  - **2 hero baru Fase 8** (Ryuji `fist` & Hana `onmyouji`) belum memiliki voice battle.

### 3.2 Strategi Engine Open-Source Seragam (Bebas Kuota Azure/GCP)
Sesuai keputusan arsitektur, **seluruh 3 voice pack (`female`, `male`, `chibi`), voice battle hero, ekspansi JLPT N1, dan tambahan soal/kalimat baru** diseragamkan secara bertahap ke **engine TTS neural open-source di GPU Colab Pro** (seperti **AivisSpeech**, **VOICEVOX**, dan/atau **Style-Bert-VITS2**).

| Peran Suara | Target Jalur di `public/` | Karakteristik yang Dibutuhkan |
| :--- | :--- | :--- |
| **Voice Pack `female`** | `assets/audio/ja/female/` (+ `rg/`) | Suara wanita dewasa jernih, pelafalan standar (*hyōjungo*), tempo tenang (~0,94×). |
| **Voice Pack `male`** | `assets/audio/ja/male/` (+ `rg/`) | Suara pria dewasa tegas & jelas untuk bacaan kanji/kosakata. |
| **Voice Pack `chibi`** | `assets/audio/ja/chibi/` (+ `rg/`) | Suara anime ceria (melanjutkan gaya AivisSpeech `まお`). |
| **Voice Battle Hero** | `assets/audio/voice-<hero>-<event>.mp3` | Ekspresif per emosi (*greeting, start, attack, crit/skill, hurt, block, boss, victory, defeat*) untuk Kenji, Yuki, Ryuji (`fist`), Hana (`onmyouji`). |

### 3.3 Standar Pemrosesan di Colab (Selaras Skrip Existing)
Agar kualitas volume & penamaan file 100% menyatu dengan [dojo-audio.ts](../src/lib/dojo-audio.ts), [generate-dojo-audio.ts](../scripts/generate-dojo-audio.ts), dan [build-game-audio.ts](../scripts/build-game-audio.ts):
1. **Penamaan file deterministik:** Ekspor daftar job JSON dari skrip lokal (menggunakan fungsi `buildLessonSpeechText`, `getLessonAudioPath`, dan `getReadingAudioFilename` berbasis hash FNV-1a di [dojo-audio.ts](../src/lib/dojo-audio.ts)), lalu unggah JSON job ringan tersebut ke Colab agar Colab tidak perlu menduplikasi logika hashing TypeScript.
2. **Normalisasi & encoding langsung di Colab (`ffmpeg`):**
   - Trim hening awal/akhir (`silenceremove`), normalisasi loudness sesuai target pack (`male -14.0 dB`, `female/chibi -15.5 dB`), dan limiter `-1.0 dBTP`.
   - Encode `.mp3` mono `24 kHz`: `48 kbps` untuk lesson, `32 kbps` untuk `rg/`, dan preset battle voice sesuai [build-game-audio.ts](../scripts/build-game-audio.ts).
3. **Checkpoint inkremental di Google Drive:** Untuk batch besar (ribuan file N1 / re-generate N5–N2), simpan progres per 100–250 file ke Drive agar aman jika sesi Colab terputus di tengah jalan dan bisa dilanjutkan (*resume*) tanpa mengulang dari nol.

### 3.4 Tahapan Eksekusi Audio (3 Gelombang)
1. **Gelombang 1 (Mendukung Fase 8):** Generate voice battle untuk hero baru (**Ryuji `fist`** & **Hana `onmyouji`**), termasuk teriakan jurus/skill.
2. **Gelombang 2 (Ekspansi Konten N1 & Soal Baru):** Generate penuh audio Kanji N1, reading guides `rg/`, dan tambahan audio kosakata/kalimat/listening untuk ke-3 voice pack.
3. **Gelombang 3 (Penyeragaman N5–N2):** Re-generate bertahap N5 → N4 → N3 → N2 pada pack `female` & `male` (dan penyesuaian `chibi` jika perlu) agar seluruh kurikulum 100% seragam open-source. **Wajib** lakukan Purge Cache Cloudflare untuk setiap batch file yang ditimpa di R2.

### 3.5 Gerbang Wajib Lisensi Komersial (Persiapan Paid App Fase 9)
Karena Aruji Quest akan dirilis sebagai **Paid App komersial** di Microsoft Store, Google Play, dan `kofcs.my.id`:
- Setiap speaker/model AivisSpeech, VOICEVOX, atau Style-Bert-VITS2 yang digunakan **wajib diverifikasi izin komersialnya** sebelum masuk produksi (termasuk izin redistribusi audio dalam *Offline Resource Pack* dan *game binary*).
- Wajib mencatat teks atribusi resmi (mis. `VOICEVOX: <Nama Karakter>` atau lisensi model AivisSpeech terkait) di `bundle-manifest.json` dan menampilkannya pada halaman **Credits / Lisensi** di dalam aplikasi.

---

## 4. Pipeline 2 (Dua Tahap): Aset Visual 2D (Fase 8) & 3D (Pasca-Fase 8)

### 4.1 Tahap A — Batch Sprite & VFX 2D (Aktif di Fase 8)
Mendukung ekspansi 4 Hero (`kenji`, `yuki`, `fist` Ryuji, `onmyouji` Hana) beserta animasi `skill` dan efek `fx`:
- **Pekerjaan di Colab Pro GPU:**
  1. Penghapusan latar belakang presisi secara massal (`rembg` / model segmentasi alpha tepi halus untuk anime sprite).
  2. Auto-trim, penyelarasan *bounding box* / *foot anchor* agar karakter tidak melompat-lompat antar frame `idle`/`run`/`att`/`skill`.
  3. Upscale selektif (Real-ESRGAN anime) jika ada frame sumber beresolusi rendah.
- **Serah terima ke pipeline lokal:** Hasil diimpor ke `public/character/` (atau folder mentah) lalu tetap melewati [optimize-sprites.ts](../scripts/optimize-sprites.ts) (`bun run assets:optimize`) / [build-backgrounds.ts](../scripts/build-backgrounds.ts) untuk konversi `.webp` produksi, manifest, dan `r2:sync`.

### 4.2 Tahap B — Ekspansi Aset 3D RPG (Saat Migrasi 3D Dibuka Kembali)
Menyambung langsung ke standar [02-pipeline-aset-dan-rigging.md](./3d-rpg/02-pipeline-aset-dan-rigging.md) dan `bun run assets:3d` ([build-3d-assets.ts](../scripts/build-3d-assets.ts)):
- **AI Image-to-3D (GPU Colab Pro):** Mengubah gambar konsep monster/properti menjadi draft mesh 3D awal (mis. Hunyuan3D / TRELLIS / TripoSR) jauh lebih cepat daripada membuat semua blok dasar dari nol.
- **Blender Headless Batch (Colab):** Menjalankan skrip Python Blender tanpa GUI untuk:
  - Decimate polygon agar masuk budget (karakter `≤ 15k` tris, monster `≤ 10k` tris).
  - Bake tekstur PBR ke resolusi target (`≤ 1024px`) dan normalisasi orientasi sumbu/skala.
  - Ekspor `.glb` mentah ke staging `public/3D/raw/<category>/<entity>/` (di-ignore Git).
- **Kompresi final tetap lokal:** Seluruh file mentah `.glb` dan `clips.json` tetap digabung & dikompresi menjadi 1 file produksi `public/3D/<category>/<entity>.glb` (`≤ 2,5 MB`) melalui `bun run assets:3d`. *(Karakter utama tetap dirapikan rig-nya sesuai standar `SmartRigArmature` 22 tulang.)*

---

## 5. Pipeline 3: Lab Simulasi Algoritma di Colab Pro

Lab ini tidak menghasilkan aset untuk `public/`, melainkan menghasilkan **parameter kalibrasi terukur** sebelum kode ditulis ke `src/lib/`:

1. **Lab Kalibrasi Penilai Guratan KanjiVG (Mendukung Tahap 8B `src/lib/stroke-evaluator.ts`):**
   - Memuat data guratan ternormalisasi `0..100` dari `src/db/strokes/`.
   - Menyuntikkan variasi realistis pengguna (tangan gemetar, miring ±15°, skala mengecil/membesar, offset posisi di layar HP & mouse, urutan guratan terbalik/salah arah).
   - Mengukur *false-positive* dan *false-negative* berbagai metrik jarak kurva (resampling titik + *Frechet / DTW / cosine direction*) untuk menetapkan ambang batas toleran berjenjang (*Lulus Sempurna*, *Lulus Toleran*, *Perbaiki Guratan*).
2. **Lab Simulasi Kurva FSRS (`ts-fsrs`) & Target Harian (Mendukung Tahap 8C):**
   - Menjalankan simulasi 30–180 hari untuk profil pembelajar kasual (5–10 kartu/hari) vs intensif (target tenggat JLPT) guna memastikan beban review harian tidak meledak (*review avalanche*) dan grafik kumulatif akurat.

---

## 6. Peran & Roadmap Google Cloud (GCP)

### 6.1 Aktif Sekarang (Rp 0, Tanpa Billing)
- **Google OAuth 2.0:** Dikelola lewat *Google Cloud Console → APIs & Services → Credentials* untuk tombol *"Masuk dengan Google"* di Better Auth.
- **Higiene rahasia:** `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` hanya disimpan di `.env.local` (lokal) dan Environment Variables produksi (Vercel/VPS), **dilarang keras** masuk ke `.env.example` atau Git.

### 6.2 Wajib di Fase 9 — Integrasi Google Play Console ↔ GCP Project
Saat masuk [Fase 9 (Android `.aab` Paid App)](./phase_9_native_client_tauri_offline_licensing.md), 1 **Google Cloud Project** khusus Aruji Quest ditautkan ke Google Play Console organisasi (`kemalofficestudio@gmail.com`) untuk:
1. **Google Play Integrity API:** Verifikasi token anti-tamper & `appLicensingVerdict === "LICENSED"` di endpoint `POST /api/license/verify/google-play` (kuota standar hingga 10.000 request/hari).
2. **Google Play Android Developer API:** Verifikasi status pembelian/refund server-to-server.
3. **Service Account Least-Privilege:** Membuat akun layanan khusus backend dengan izin minimum, disimpan hanya di secret server produksi.
4. **Android App Links:** Mengambil SHA-256 *Google Play App Signing* untuk `public/.well-known/assetlinks.json` agar alur Google OAuth Native Handoff aman dari pembajakan deep link.
5. **Opsional Pasca-v1:** Firebase Cloud Messaging (FCM) jika ingin menambahkan notifikasi *push* pengingat Daily Streak di Android.

### 6.3 Jalur Cadangan Opsional — Google Cloud Run *(Diparkir)*
Image [Dockerfile](../Dockerfile) (`ARUJI_BUILD_STANDALONE=1`, listen di `0.0.0.0:3000`, non-root `node`, tanpa ketergantungan disk lokal bila memakai Turso + R2) **sudah kompatibel langsung dengan Google Cloud Run**.
- **Kapan dipertimbangkan:** Hanya jika nanti GCP Billing sudah diaktifkan dan kamu ingin opsi *scale-to-zero* berbasis container sebagai alternatif selain **VPS Docker** (flat fee) atau **Vercel Pro**.
- **Syarat wajib sebelum mengaktifkan Cloud Run:** Pasang **GCP Billing Budget Alert** dan batas **`--max-instances`** (serta tetap arahkan semua aset statis ke **Cloudflare R2** agar egress Cloud Run mendekati nol).

---

## 7. Struktur Implementasi Saat Siap Dieksekusi

Saat mulai masuk eksekusi (setelah menyetujui implementasi per bagian), tata letak yang direkomendasikan di repo agar tetap rapi dan lolos seluruh audit gate:

```text
aruji-quest/
├── colab/                               # Notebook siap-pakai (tanpa output binary besar)
│   ├── README.md                        # Panduan singkat buka di Colab Pro + aturan keamanan
│   ├── 01-audio-tts-batch.ipynb         # Generator voice battle & batch 3 pack Dojo/N1
│   ├── 02-assets-2d-3d-batch.ipynb      # Tahap A: sprite 2D; Tahap B: AI 3D + Blender headless
│   └── 03-lab-kanjivg-fsrs.ipynb        # Kalibrasi stroke evaluator & simulasi FSRS
└── scripts/
    ├── export-audio-jobs.ts             # Ekspor daftar teks + filename deterministik untuk Colab
    └── colab-import.ts                  # `bun run colab:import` (validasi, copy, manifest, r2:sync)
```

> **Catatan `.gitignore` saat membuat folder `colab/`:** Tambahkan aturan abaikan untuk folder staging sementara (mis. `colab/.staging/`, `colab/*.zip`) sebelum menjalankan unduhan atau ekstraksi apa pun.
