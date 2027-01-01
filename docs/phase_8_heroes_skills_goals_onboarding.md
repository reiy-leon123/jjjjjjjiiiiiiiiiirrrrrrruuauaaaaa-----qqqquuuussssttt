# FASE 8: 4 Hero & Sprite Jurus, Skill Pertarungan + Tulis Huruf KanjiVG, Target & Misi Harian Ala Duolingo, Bubble Chat Multiplayer & Tutorial Onboarding

> **Status:** PRD Final Disepakati via sesi `/grill-me` (Siap Eksekusi Bertahap: **8A → 8B → 8C → 8D**). Belum mengubah [src/db/schema.ts](../src/db/schema.ts) maupun kode produksi.
> **Penyelarasan Roadmap:** Fase 8 memantapkan seluruh pengalaman 2D RPG & retensi belajar sebelum masuk ke [Fase 9 — Native Client Tauri v2, Offline Sandbox & Lisensi Paid App](./phase_9_native_client_tauri_offline_licensing.md). Migrasi **3D RPG** ([docs/3d-rpg/README.md](./3d-rpg/README.md)) ditunda sementara (*on hold*) agar fokus kualitas di 2D terlebih dahulu.
> **Ketergantungan:** Fase 1–4, Fase 6 (Multiplayer & Chat), dan Fase 7 (Practice Arena, FSRS 4 Level, Boss Rage) sudah selesai dan terverifikasi. Seluruh 1.117 materi Dojo telah memiliki data guratan vektor resmi **KanjiVG** (`0 0 109 109`).
> **Catatan Sinkronisasi Skema:** Saat Tahap 8A–8D mulai menambahkan kolom/tabel baru di [src/db/schema.ts](../src/db/schema.ts), wajib memperbarui [prd_master_nihongo_quest.md](./prd_master_nihongo_quest.md) pada perubahan yang sama serta menjalankan `db:push` ke SQLite lokal & Turso produksi (`db:push:prod`).

---

## 1. Visi & Ringkasan Keputusan Final

Fase 8 membawa **Aruji Quest** ke level kematangan produk penuh di sisi **interaksi sosial Multiplayer, kedalaman pertarungan RPG berbasis menulis bahasa Jepang, retensi belajar harian ala Duolingo, dan onboarding ramah pemain baru** — tanpa melanggar arsitektur *server-authoritative*, batas keamanan, maupun performa 2D PixiJS v8.

### Tabel Keputusan Final (8 Pilar Fitur)

| # | Fitur | Keputusan Final | Dampak Utama |
| :---: | :--- | :--- | :--- |
| **1** | **Bubble Chat Multiplayer** | **Semua pesan Room Chat** (teks murni maupun campuran teks + emoji) tampil sebagai *speech bubble* di atas karakter (~4,5 detik, auto-potong ~60 karakter dengan `…`, mendukung emoji WebP inline) di **Lobby & Arena PixiJS** (Co-op Raid & Versus Friendly). Floating Chat menjadi log penuh; mini-toast kanan bawah dimatikan di dalam room agar tidak dobel. | Komunikasi dengan teman saat raid/duel langsung terlihat di tengah layar tanpa harus membuka drawer chat. |
| **2** | **Menulis Huruf Saat Bertarung** | **Penilaian Toleran Berjenjang (KanjiVG, Server-Authoritative):** bobot **75% bentuk, posisi relatif & arah + 25% urutan guratan** (normalisasi ukuran/posisi + toleransi jumlah guratan ±1 untuk Kanji ≥6 guratan). Grade: `≥80%` Sempurna, `55–79%` Cukup Rapi (`0.75×`), `<55%` Meleset + animasi koreksi. Tersedia sakelar opsional **Siluet Panduan** (`0.8×`, tanpa bonus koin) & timer longgar **25–35 detik**. Aktif juga di **Dojo (`WritingCanvas`)** & **Practice Sparring**. | Melatih ingatan aktif menulis Kana/Kanji tanpa bikin frustrasi gagal terus, sekaligus anti-cheat karena skor dihitung ulang di server. |
| **3** | **Sistem Jurus (Skill) & Spirit Gauge** | **Spirit Gauge (Ki `0–100%`)** di `adventure_encounters`: jawaban benar normal mengisi **`+15%–20%`**, Critical mengisi **`+25%–45%`** (skala sisa waktu). Saat `100%`, tombol **"Aktifkan Jurus!"** menyala dan pemain bebas memilih pemicunya: **Tulis Huruf** (bonus `+15%` damage & `+5 Koin` bila tanpa panduan) atau **Jawab Soal Jurus** (MCQ cepat). Aktif di Adventure Solo & Practice Sparring (Multiplayer tetap MCQ cepat agar adil HP vs mouse PC). | Jurus terasa strategis dan bernilai tinggi; pemain tidak dipaksa menulis saat sedang tidak nyaman. |
| **4** | **2 Karakter Baru (Total 4 Hero)** | **4 Hero Unik tetap** (stat dasar HP/ATK/DEF sama rata, bebas ganti kapan saja via *Ubah Karakter* tanpa kehilangan progres), masing-masing punya **1 Jurus Khas**: **Kenji** (Male · Pendekar Pedang), **Yuki** (Female · Penjelajah/Kunoichi), **Ryuji** (Male · Fist Fighter), dan **Hana** (Female Chibi · Onmyouji). | Variasi gaya bermain & estetika tanpa menghukum pemain yang ingin berganti hero; cukup 4 set sprite 2D (bukan 8). |
| **5** | **Sprite 2D Animasi Jurus & VFX** | Folder karakter diperluas menjadi `public/character/{male,female,fist,onmyouji}/` dengan state baru **`skill`** (`<prefix>_skill1..N.webp`) & opsional **`fx`** (`<prefix>_fx1..N.webp`). **Fallback otomatis** ke frame `attack`/placeholder + VFX partikel/aura prosedural PixiJS bila sprite belum lengkap (zero 404). | Fitur langsung bisa diuji & dirilis sambil pemilik melengkapi sprite baru bertahap. |
| **6** | **Target Belajar & Grafik Ala Duolingo** | 2 mode target sinkron otomatis dari 1.115 materi riil (Kana s.d. N2): **Mode Tenggat JLPT** (hitung huruf/hari) & **Mode Kuota Harian** (hitung estimasi sisa hari). Dilengkapi **Antrean Huruf Hari Ini** (daftar huruf belum dikuasai yang langsung bisa diklik ke Dojo/Practice), penghitungan ulang jujur bila status hafal diturunkan (anti-farming), **Daily Streak**, serta **Grafik Batang Harian + Kurva Kumulatif**. | Pemain selalu tahu persis huruf apa yang harus dipelajari hari ini dan kapan target JLPT-nya tercapai. |
| **7** | **Misi Harian, Bonus Koin & Suara Sistem** | **3 Misi Harian** (reset `00:00 WIB`): (1) Target Huruf Hari Ini (`+50 Koin`), (2) Latihan Tulis/Kuis Dojo (`+25 Koin`), (3) Jawab 10 Soal / 1× Jurus (`+30 Koin`) + **Peti All-Clear (`+50 Koin`)** + **Bonus Streak 7 Hari (`+150 Koin`)**. **Klaim 1-klik** di Hub memicu animasi koin + **SFX jingle keberhasilan** (dijamin 100% berbunyi bebas blokir autoplay) plus *chime* ringan saat syarat terpenuhi di halaman aktif. | Memberi umpan balik dopamin jelas dan memacu konsistensi belajar harian. |
| **8** | **Tutorial Awal Akun Baru (Onboarding)** | **Onboarding 3 Bagian** (status tersimpan di database lintas perangkat, semua bisa di-**Skip**): (1) Wizard singkat Atur Target Belajar setelah buat karakter, (2) Tur Spotlight Interaktif di `/hub` menyorot menu utama + tombol **"Panduan"** di header untuk mengulang, dan (3) 1 kartu *Combat Quick-Tip* saat pertama masuk Pertarungan Adventure. | Pemain baru langsung paham alur Dojo → Practice → Adventure → Jurus → Misi tanpa kewalahan. |

---

## 2. Arsitektur & Alur Sistem Fase 8

```mermaid
flowchart TB
  NewUser["Akun Baru -> /create-character (Pilih 1 dari 4 Hero)"] --> GoalWiz["Onboarding 1: Wizard Target Belajar (Skip-able)"]
  GoalWiz --> HubTour["Onboarding 2: Tur Spotlight /hub (Skip-able & Bisa Diulang)"]
  HubTour --> Hub["Hub Base Camp: Widget Target, Antrean Huruf Hari Ini, Grafik & Misi Harian"]

  Hub -->|"Pelajari Huruf Hari Ini"| Dojo["Dojo: WritingCanvas + Evaluator KanjiVG"]
  Hub -->|"Latih Huruf / Sparring"| Practice["Practice Arena: Drill FSRS + Sparring Jurus Tulis"]
  Hub -->|"Petualangan N5-N1"| Adv["Adventure Solo (+ Onboarding 3: Combat Quick-Tip 1x)"]
  Hub -->|"Co-op / Versus"| MP["Multiplayer: 4 Hero + Speech Bubble Room Chat"]

  Dojo -->|"Huruf Baru Mastered / Latihan Tulis"| GoalEngine["Engine Target & Misi Harian (WIB)"]
  Practice -->|"Huruf Dikuasai / Soal Benar"| GoalEngine
  Adv -->|"Spirit Gauge 100% -> Jurus Tulis/Soal"| GoalEngine
  GoalEngine -->|"Klaim 1-Klik Atomik + SFX"| Coins["Bonus Koin & Daily Streak"]
```

---

## 3. Spesifikasi Mendalam Per Fitur

### 3.1 Bubble Chat Multiplayer di Atas Karakter (Poin #1)

#### Akar Kondisi Saat Ini
Pada [src/lib/chat-emotes.ts](../src/lib/chat-emotes.ts), `extractFirstBubbleFromChatText()` mengembalikan `null` bila pesan tidak mengandung shortcode `:emote:` atau emoji Unicode, sehingga chat teks biasa tidak diteruskan ke `activeEmotes` dan hanya tampil di `GlobalChatDrawer` + mini-toast kanan bawah.

#### Perilaku Baru
1. **Helper Baru `extractChatBubblePreview(text: string)`** di [src/lib/chat-emotes.ts](../src/lib/chat-emotes.ts):
   - Berlaku untuk **seluruh pesan `ROOM_CHAT_MESSAGE`** berjenis `kind === "text"` (Co-op Raid & Versus Friendly; bukan pesan sistem dan bukan duplikat `rc-em-*`).
   - Mempertahankan token emoji WebP (`:id:`) maupun emoji Unicode inline di dalam bubble.
   - Memotong tampilan teks panjang secara bersih pada **60 karakter** dengan akhiran `…` (pesan utuh hingga 200 karakter tetap tersimpan di Floating Chat drawer sebagai log).
2. **Durasi & Tampilan Bubble:**
   - Durasi tampil dinaikkan dari `3.500 ms` menjadi **`4.500 ms`** di [src/stores/useMultiplayerStore.ts](../src/stores/useMultiplayerStore.ts) khusus `source === "chat"` (emote cepat tetap `3.500 ms`).
   - **Di Arena PixiJS** ([MultiplayerPixiStage.tsx](../src/game/multiplayer/MultiplayerPixiStage.tsx)): bubble mendukung `max-w-[200px]` dengan `line-clamp-2`, merender inline emote WebP melalui `ChatMessageText`, dan selalu *clamped* di dalam batas lebar kanvas agar bubble karakter paling kiri/kanan tidak terpotong tepi layar.
   - **Di Lobby & HUD** ([CoopArenaClient.tsx](../src/components/multiplayer/CoopArenaClient.tsx), [VersusArenaClient.tsx](../src/components/multiplayer/VersusArenaClient.tsx), [CoopHUD.tsx](../src/components/multiplayer/CoopHUD.tsx), [VersusHUD.tsx](../src/components/multiplayer/VersusHUD.tsx)): pesan chat teks terbaru ikut tampil sebagai bubble di kartu pemain Lobby & slot HUD.
3. **Floating Chat Sebagai Log Penuh:**
   - Pada [GlobalChatDrawer.tsx](../src/components/chat/GlobalChatDrawer.tsx), ketika pemain sedang berada di dalam room multiplayer (`routeMode === "arena"` dan `roomChatBridge` aktif), **mini-toast pojok kanan bawah dinonaktifkan** agar tidak tampil dobel dengan speech bubble di atas karakter (badge angka pesan belum terbaca pada tombol *Chat* tetap dipertahankan sebagai indikator log).
   - Pesan Global Chat (`umum`, `cari-party`) tetap berjalan hanya di drawer seperti saat ini.

---

### 3.2 Roster 4 Hero Unik, Jurus Khas & Pipeline Sprite 2D (Poin #4 & #5)

#### Daftar 4 Hero Kanonik (`HeroId`)

| `heroId` | Nama Default | Tipe & Gender | Folder Aset (`public/character/...`) | Jurus Khas (Signature Skill) | Efek Mekanik Jurus (Base `1.0×` — Server-Authoritative) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`kenji`** | **Kenji** | Pendekar Pedang · Laki-laki (`male`) | `male/` *(existing)* | **Iaijutsu: Tebasan Kilat** (`居合斬り`) | Damage burst tinggi **`2.2× ATK`** (menembus pertahanan, sangat kuat untuk menghabisi Boss/Mini-Boss). |
| **`yuki`** | **Yuki** | Penjelajah / Kunoichi · Perempuan (`female`) | `female/` *(existing)* | **Shunpo: Badai Bayangan** (`瞬歩・影嵐`) | Damage cepat **`1.8× ATK`** + buff **`+4 detik`** pada timer soal giliran berikutnya. |
| **`fist`** | **Ryuji** | Petarung Tangan Kosong · Laki-laki (`male`) | `fist/` *(baru)* | **Ryuuken: Tinju Naga** (`龍拳`) | Damage berat **`1.9× ATK`** + **Guard Break** (mengurangi **`50%`** damage serangan balik monster/Boss pada 1 giliran berikutnya). |
| **`onmyouji`** | **Hana** | Ahli Jimat Yin-Yang · Perempuan Chibi (`female`) | `onmyouji/` *(baru)* | **Ofuda: Segel Roh Yin-Yang** (`陰陽霊符`) | Ledakan jimat spiritual **`1.75× ATK`** + pulihkan **`+20% Max HP`** karakter secara instan. |

> **Aturan Kesetaraan & Fleksibilitas:**
> - **Statistik dasar identik** (`maxHp = 100`, `atk = 15`, `def = 5`, pertumbuhan level sama) untuk ke-4 Hero agar pemain bebas berganti hero kapan saja lewat tombol **Ubah Karakter** di Hub tanpa merusak keseimbangan senjata/zirah maupun stage.
> - **Kompatibilitas Mundur (`gender` vs `heroId`):** Kolom `characters.gender` (`'male' | 'female'`) tetap dipertahankan sebagai pasangan suara/identitas bawaan (`kenji` & `fist` → `male`; `yuki` & `onmyouji` → `female`), sementara kolom baru `characters.heroId` (`'kenji' | 'yuki' | 'fist' | 'onmyouji'`, default diturunkan otomatis dari `gender` untuk akun lama: `male → kenji`, `female → yuki`) menjadi sumber kebenaran sprite, avatar, framing, dan jurus.
> - **Sinkronisasi Multiplayer (`mp-server/`):** Tiket JWT (`/api/multiplayer/ticket`), payload join/state room di `CoopRaidRoom` & `VersusRoom`, dan `shadow_recordings` membawa field opsional `heroId` (dengan fallback otomatis dari `gender` bila klien/rekaman lama belum menyertakannya), sehingga seluruh 4 Hero tampil penuh di Arena Co-op maupun Duel 1v1!

#### Konvensi Sprite 2D Baru & Fallback VFX PixiJS (Poin #5)
1. **Struktur File di `public/character/<folder>/`** (otomatis dipindai oleh [sprite-manifest.ts](../src/lib/sprite-manifest.ts) & dioptimasi oleh `scripts/optimize-sprites.ts`):
   - `portrait`: `<prefix>.webp` (mis. `fist.webp`, `onmyouji.webp`)
   - `idle`: `<prefix>_idle1..N.webp`
   - `run`: `<prefix>_run1..N.webp`
   - `attack`: `<prefix>_att1..N.webp`
   - `hurt`: `<prefix>_hurt1..N.webp`
   - `jump`: `<prefix>_jump1..N.webp`
   - **`skill` *(baru, opsional)*:** `<prefix>_skill1..N.webp` (gerakan ancang-ancang & pelepasan jurus!)
   - **`fx` *(baru, opsional)*:** `<prefix>_fx1..N.webp` (efek proyektil / aura / tebasan / jimat ofuda terpisah!)
2. **Normalisasi Proporsi Chibi & Multi-Hero (`PLAYER_ANIM_FRAMING`):**
   - Setiap `heroId` memiliki konfigurasi `PLAYER_ANIM_FRAMING[heroId][state]` terpisah (termasuk `scaleFactor` & `bottomGapRatio` khusus proporsi **Chibi Onmyouji** agar pijakan kaki selalu menempel rata pada `groundY` dan tidak tampak melayang).
3. **Graceful Fallback Zero-404:**
   - Bila folder `fist/` atau `onmyouji/` belum memiliki seluruh frame PNG/WebP saat awal pengembangan, `AssetLoader.ts` membangkitkan *placeholder* avatar/sprite siluet berkarakter (warna & ikat kepala / jimat berbeda) tanpa memicu 404.
   - Bila frame `skill` belum tersedia pada suatu hero, `PlayerEntity.playSkill(heroId)` otomatis memakai animasi `attack` yang diperkaya efek **VFX prosedural PixiJS** sesuai identitas hero:
     - `kenji`: kilatan tebasan emas-crimson diagonal + *hitstop* singkat `70ms`.
     - `yuki`: jejak *afterimage* bayangan cyan-indigo + pusaran kelopak.
     - `fist`: gelombang kejut cincin api-amber dari arah kepalan + *screen shake* berat.
     - `onmyouji`: lingkaran segel Yin-Yang ungu-emas berputar + jimat ofuda meluncur ke monster + kilau hijau pemulihan HP.
4. **Higiene Aset & R2:** Setiap kali pemilik menambahkan sprite baru ke `public/character/`, jalankan `bun run assets:optimize` → `bun run assets:manifest` → `bun run r2:sync -- --bucket aruji-quest` (dan Purge Cache Cloudflare bila menimpa nama berkas lama).

---

### 3.3 Spirit Gauge (Ki), Jurus Pertarungan & Mesin Penilai Menulis Huruf KanjiVG (Poin #2 & #3)

#### A. Formula Spirit Gauge (Ki `0–100%`) — Deterministik & Server-Authoritative
Disimpan pada kolom baru `adventure_encounters.spiritGauge` (`INTEGER DEFAULT 0`, range `0..100`) dan `adventure_encounters.activeSkillBuffJson` (`TEXT nullable`):

- **Pengisian Ki per Jawaban Benar (Non-Skill):**
  - **Normal (sisa waktu `< 70%`):**
    $$\Delta \text{Ki}_{\text{normal}} = 15 + \text{round}\!\left(5 \times \frac{\text{timeRatio}}{0.7}\right) \in [15, 20]$$
  - **Critical (sisa waktu `>= 70%`):**
    $$\Delta \text{Ki}_{\text{crit}} = 25 + \text{round}\!\left(20 \times \frac{\text{timeRatio} - 0.7}{0.3}\right) \in [25, 45]$$
  - Jawaban salah / timeout: `ΔKi = 0` (gauge tidak berkurang, supaya tidak bikin pemain kecewa!).
  - Saat berpindah segmen/checkpoint: `spiritGauge` **dipertahankan** agar pemain bisa menabung Jurus untuk Mini-Boss, Captain, atau Mega-Boss! Saat Game Over atau Restart Stage, `spiritGauge` di-reset ke `0`.
- **Saat `spiritGauge === 100`:**
  - Di HUD & bagian atas `QuizModal` muncul tombol menyala **"⚡ Aktifkan Jurus: [Nama Jurus Hero]"**.
  - Pemain bebas **langsung memakai** atau **menyimpannya** untuk giliran berikutnya (termasuk saat melawan Boss — namun saat giliran **Boss Rage** aktif, wajib menyelesaikan tantangan Boss Rage lebih dulu agar mekanik Rage tidak dilewati).
  - Saat ditekan, pemain memilih 1 dari 2 pemicu:
    1. **✍️ Tulis Huruf (Kaligrafi Jurus):** Muncul kanvas tulis 1 huruf Kana/Kanji (timer longgar `25–35 detik`). Bonus **`+15%` damage** & **`+5 Koin`** bila selesai `Sempurna` tanpa siluet panduan!
    2. **⚡ Jawab Soal Jurus (MCQ Cepat):** Muncul 1 soal tantangan cepat (timer standar). Bila benar → Jurus Khas keluar **`1.0×`** kekuatan penuh (tanpa bonus tulis `+15%` / `+5 Koin`). Bila salah → Jurus gagal (`0` damage, terkena serangan balik normal), dan `spiritGauge` terkonsumsi (`→ 0`).

#### B. Algoritma Penilaian Menulis Huruf Anti-Frustrasi (`src/lib/stroke-evaluator.ts`)
Fungsi murni deterministik (berjalan di **server** untuk anti-cheat pada `/api/adventure/skill/resolve`, dan dipakai langsung di **client** untuk umpan balik instan di Dojo `WritingCanvas` & Practice Sparring):

1. **Ekstraksi & Sampling Referensi KanjiVG:**
   - Parse seluruh path SVG KanjiVG (`0 0 109 109`) dari `lessons.strokeDataJson` menjadi kurva ter-sampling **`N = 16` titik seragam per guratan** (*arc-length resampling* terhadap perintah `M/L/C/S/Q/T/H/V` SVG).
   - Lakukan *arc-length resampling* yang sama (`N = 16` titik) pada setiap coretan tangan pengguna (`0..100`).
2. **Normalisasi Posisi & Skala (Anti-Geser & Anti-Ukuran):**
   - Hitung *bounding box* keseluruhan huruf dari seluruh titik referensi dan seluruh titik tulisan pengguna (dengan *padding* aspek rasio terjaga agar huruf tipis seperti `一`, `丨`, `り`, `し` tidak terdistorsi!).
   - Petakan keduanya ke ruang satuan `[0, 1] × [0, 1]` yang terpusat — sehingga menulis agak ke pojok, lebih kecil, atau lebih besar tetap terbaca akurat!
3. **Pencocokan Guratan Toleran (75% Bentuk & Arah + 25% Urutan):**
   - **Toleransi Jumlah Guratan:**
     - Huruf `1–5` guratan: toleransi tepat atau beda `±1` dengan penalti ringan (`-18` poin per selisih) jika bentuk keseluruhan masih mirip.
     - Huruf `≥ 6` guratan: toleransi **`±1` guratan tanpa penalti keras** (penalti kecil `-6` poin) agar dua garis yang tidak sengaja menyambung saat menulis cepat di mouse/layar sentuh tidak menjatuhkan skor drastis.
   - **Skor Bentuk & Arah (`shapeScore`, bobot `75%`):**
     - Cocokkan setiap guratan pengguna ke guratan referensi terbaik (*bipartite greedy / Hungarian matching* untuk jumlah guratan kecil) berdasarkan:
       - Jarak rata-rata titik searah (*forward point-to-point distance*) dan arah vektor awal→akhir (*cosine similarity*).
       - Jika guratan ditarik terbalik arahnya (*reverse*), cek jarak terbalik dengan penalti moderat (`×0.72` pada guratan tersebut — **tidak langsung 0!**) sambil mencatat saran edukatif (mis. *"Guratan ke-2 idealnya ditarik dari kiri ke kanan"*).
   - **Skor Urutan Guratan (`orderScore`, bobot `25%`):**
     - Hitung proporsi pasangan guratan yang urutan pencocokannya monoton meningkat (*longest increasing / Kendall-tau order ratio*).
     - Implikasi nyata: **jika bentuk seluruh guratan benar rapi tetapi 1–2 urutan guratan tertukar, skor tetap ~80–88% (LULUS!)**, bukan gagal!
   - **Anti-Coret Asal (Sanity Guard):**
     - Tolak langsung (`score = 0`) bila panjang total goresan terlalu pendek (sekadar klik/titik), jumlah guratan > `2× target + 4`, atau kotak coretan memenuhi seluruh kanvas seperti coretan acak (cek cakupan berlebih terhadap *ink density* referensi).
4. **3 Tier Hasil & Efek Pertarungan:**

| Skor Akhir | Grade | Efek Jurus (Tulis Huruf) | Efek Khas Hero | Bonus Tulis (`usedGuide = false`) |
| :---: | :--- | :--- | :---: | :--- |
| **`≥ 80`** | **Sempurna (`perfect`)** | **`1.0×`** kekuatan Jurus (× `1.15` tanpa panduan; × `0.80` jika pakai Siluet Panduan) | **Aktif Penuh** | **`+5 Koin`** + Efek Critical VFX |
| **`55–79`** | **Cukup Rapi (`good`)** | **`0.75×`** kekuatan Jurus (× `0.80` cap jika pakai Siluet) | **Aktif Penuh** | Tanpa bonus koin; tampil tips guratan yang bisa diperbaiki |
| **`< 55`** | **Meleset (`miss`)** | **`0.30×`** damage percikan + terkena serangan balik ringan (`0.7×` ATK monster) | Tidak aktif | **Otomatis memutar animasi urutan guratan KanjiVG yang benar** |

5. **Sakelar Bantuan "Siluet Panduan" & Timer Longgar:**
   - Saat panel Tulis Jurus terbuka, tersedia tombol **"Tampilkan Siluet Panduan"** (default: **Mati**). Jika pemain menyalakannya, klien mengambil path panduan siluet (via endpoint `/api/dojo/lessons/[lessonId]/stroke`) dan mengirim flag `usedGuide: true` ke server; hasil maksimal disesuaikan ke `0.8×` tanpa bonus `+5 Koin` agar tetap ramah pemula namun menghargai pemain yang hafal murni.
   - **Timer Dinamis Manusiawi:** `clamp(25, 35, 22 + strokeCount * 1.2)` detik (`25 detik` untuk Kana/Kanji sederhana 1–3 guratan, hingga `35 detik` untuk Kanji 10+ guratan).
   - **Kurasi Huruf Tulis di Pertarungan:** Memilih huruf sesuai zona JLPT (`N5`: Hiragana, Katakana, & Kanji N5; `N4–N2`: Kanji zona terkait yang sedang `learning`/FSRS jatuh tempo atau maksimal `12` guratan; `N1`: pool Kanji N2+starter N1 sampai ekspansi N1 penuh tersedia).

#### C. Integrasi ke Dojo (`WritingCanvas.tsx`) & Practice Arena (`/practice`)
- **Dojo (`WritingCanvas.tsx`):** Menambahkan tombol **"Cek Nilai Tulisan"** (atau evaluasi otomatis saat menekan *"Selesai Latihan"*) yang menampilkan skor `0–100%`, badge grade (`Sempurna` / `Cukup Rapi` / `Perlu Latihan`), dan sorotan guratan mana yang paling melenceng. Latihan dengan skor `≥ 55%` otomatis dihitung sebagai progres Misi Harian Dojo!
- **Practice Sparring (`PracticeSparringPanel.tsx`):** Menambahkan bar **Spirit Gauge (Ki)** dan tombol **Latih Jurus (Tulis Huruf / Soal)** melawan Boneka Kayu Dojo tanpa risiko HP habis / Game Over.

---

### 3.4 Target Belajar Ala Duolingo, Antrean Huruf Hari Ini, Grafik Progres & Misi Harian (Poin #6 & #7)

#### A. Kalkulator Target Belajar & Sumber Materi Riil
Menggunakan hitungan dinamis dari tabel `lessons` (saat ini **1.115 huruf lengkap** dari Kana sampai JLPT N2):

| Target Kurikulum (`targetJlpt`) | Cakupan Materi Dojo | Jumlah Huruf Saat Ini |
| :--- | :--- | :---: |
| **`KANA`** | Hiragana (46) + Katakana (46) | **92 huruf** |
| **`N5`** | Kana + Kanji N5 (103) | **195 huruf** |
| **`N4`** | Kana + N5 + Kanji N4 (200) | **395 huruf** |
| **`N3`** | Kana + N5–N4 + Kanji N3 (360) | **755 huruf** |
| **`N2`** | Kana + N5–N3 + Kanji N2 (360) | **1.115 huruf** |

*(Catatan: jika kelak kurikulum Kanji N1 penuh ditambahkan, opsi `N1` dapat langsung diaktifkan otomatis tanpa perubahan struktur tabel.)*

**Dua Mode Target yang Saling Menghitung Otomatis (`src/lib/study-goal.ts`):**
1. **Mode Tenggat Waktu (`deadline`):**
   - Pemain memilih `targetJlpt` (mis. `N2`) + durasi preset (`1 Bulan / 30 hari`, `3 Bulan / 90 hari`, `6 Bulan / 180 hari`, `12 Bulan / 365 hari`, atau jumlah hari kustom `7..730`).
   - Hitung huruf yang **belum `mastered`**: $\text{remaining} = \max(0, \text{totalInScope} - \text{masteredInScope})$.
   - Hitung kuota wajib per hari: $\text{dailyTarget} = \text{clamp}(1, 50, \lceil \text{remaining} / \text{daysLeft} \rceil)$.
   - Tampilkan lencana intensitas: **Santai** (`1–5/hari`), **Ideal** (`6–12/hari`), **Intensif** (`13–25/hari`), atau **Super Intensif** (`>25/hari` disertai saran memperpanjang durasi agar tidak kewalahan).
2. **Mode Kuota Harian (`daily_quota`):**
   - Pemain memilih `targetJlpt` + kuota tetap harian (`3 / 5 / 10 / 15 / 20` atau kustom `1..50` huruf/hari).
   - Sistem langsung menghitung estimasi selesai: $\text{estimatedDays} = \lceil \text{remaining} / \text{dailyTarget} \rceil$ + tanggal perkiraan selesai (format WIB).

#### B. "Antrean Huruf Hari Ini" & Aturan Pengurangan Jujur (Anti-Farming)
Sesuai masukan inti dari sesi desain:
1. **Daftar Konkret Huruf Hari Ini (`todayQueue`):**
   - Setiap hari (`dateWib`, reset `00:00 WIB`), server menyusun daftar `dailyTargetCount` huruf yang terdiri dari:
     - Huruf yang **sudah berhasil dicapai hari ini** (status `✓ Selesai Hari Ini`), ditambah
     - Huruf **berikutnya yang BELUM `mastered`** di dalam cakupan `targetJlpt` (diurutkan berdasarkan `orderIndex`: Hiragana → Katakana → N5 → N4 → N3 → N2, dengan prioritas huruf yang sudah berstatus `learning` lebih dulu agar cepat tuntas!).
   - Di kartu Target Hub, pemain langsung melihat chip huruf nyata, contoh:
     `Target Hari Ini (2/5): [✓ あ] [✓ い] [う] [え] [お]`
   - Tersedia 2 tombol pintas langsung: **"Pelajari di Dojo"** (membuka `/dojo?focus=today` dengan filter langsung ke antrean hari ini) dan **"Latih di Practice"** (membuka sesi drill kilat untuk huruf-huruf hari ini!).
2. **Definisi "1 Huruf Baru Tercapai Hari Ini" & Aturan Pengurangan:**
   - Sebuah huruf terhitung sebagai **capaian baru hari ini** apabila sebelumnya **belum `mastered`** lalu pada hari ini (`dateWib`):
     - Ditandai **Hafal (`mastered`)** di Dojo setelah minimal 1× latihan tulis/kuis, **ATAU**
     - Lulus soal terkait `lessonId` tersebut di Adventure / Practice / Kuis Dojo hingga status `lesson_progress` naik menjadi `mastered` (atau `learning` → tercapai pada kriteria penguasaan FSRS/kuis; untuk kejelasan metrik tunggal di grafik: `lesson_progress.status === 'mastered'` menjadi sumber tunggal *"Sudah Dikuasai"*, dan lulus kuis/drill huruf tsb di Adventure/Practice/Dojo otomatis menaikkan statusnya saat mencapai syarat konsisten!).
   - **Sinkronisasi Penurunan Status (Jujur & Transparan):**
     - Bila pemain menurunkan kembali status suatu huruf dari `mastered` ke `learning`/`new` di Dojo, maka **jumlah "Sudah Dikuasai" berkurang -1**, **"Sisa Harus Dipelajari" bertambah +1**, estimasi sisa hari otomatis dihitung ulang, dan jika huruf tersebut baru saja ditandai `mastered` hari ini (`firstMasteredDateWib === todayWib`), hitungan capaian hari ini ikut berkurang `-1`.
   - **Anti-Farming Koin:**
     - Setiap `lesson_progress` menyimpan `firstMasteredDateWib` (diisi hanya saat pertama kali dikuasai, atau hanya di-reset jika dikuasai & dibatalkan pada hari yang sama *sebelum* misi diklaim).
     - `daily_mission_claims` memiliki `UNIQUE(characterId, dateWib, missionKey)` sehingga setiap misi harian hanya dapat diklaim **maksimal 1× per hari** secara atomik di server.

#### C. Dashboard Grafik Progres (Ringan, SVG Murni Tanpa Dependensi Baru)
Tampil di kartu **Target & Progres Belajar** di `/hub` (dengan modal/panel detail grafik yang rapi untuk mobile & desktop):
1. **4 Metrik Utama:**
   - **Sudah Dikuasai:** `X / Total Target` (`%` progress bar)
   - **Sisa Harus Dipelajari:** `Y huruf`
   - **Estimasi Sisa Hari:** dihitung dari kuota harian & pembanding **kecepatan rata-rata 7 hari terakhir** (*"Di kecepatan saat ini: ~29 hari lagi · perkiraan selesai 29 Jan"*)
   - **Daily Streak:** jumlah hari berturut-turut memenuhi Target Huruf Harian (ikon api + rekor terpanjang).
2. **2 Grafik Visual SVG Ringan:**
   - **Grafik Batang Harian (7 Hari / 30 Hari):** jumlah huruf baru dikuasai per hari + garis putus-putus horizontal *Target Harian* (batang berwarna hijau emas bila mencapai target, slate/amber bila di bawah target).
   - **Grafik Kurva Kumulatif:** total huruf dikuasai dari waktu ke waktu dibandingkan garis proyeksi menuju target JLPT.

#### D. Misi Harian (Reset `00:00 WIB`), Bonus Koin & Suara Sistem (Poin #7)

| `missionKey` | Nama Misi | Syarat Penyelesaian | Hadiah Koin |
| :--- | :--- | :--- | :---: |
| **`daily_target`** | **Target Huruf Harian** | Capai `dailyTargetCount` huruf baru hari ini (sesuai target belajar) | **`+50 Koin`** |
| **`dojo_practice`** | **Latihan Kaligrafi / Dojo** | Selesaikan `3×` latihan tulis ber-skor (`≥ 55%`) atau `1×` sesi Kuis Dojo hari ini | **`+25 Koin`** |
| **`combat_skill`** | **Aksi Pendekar** | Jawab benar `10` soal (Adventure/Practice) **atau** keluarkan `1×` Jurus hari ini | **`+30 Koin`** |
| **`all_clear`** | **Peti All-Clear Harian** | Selesaikan seluruh `3/3` misi harian di atas pada hari yang sama | **`+50 Koin`** |
| **`streak_7`** | **Bonus Streak 7 Hari** | Raih kelipatan `7` hari Streak berturut-turut (`7, 14, 21, ...`) | **`+150 Koin`** |

**Alur Klaim & Suara Sistem (`src/lib/audio.ts`):**
- **Saat syarat terpenuhi di halaman aktif (Dojo/Practice/Adventure):** tampilkan toast lembut *"Misi Selesai! Klaim hadiahmu di Hub"* + putar SFX baru **`mission_complete`** (chime harmonis).
- **Saat tombol "Klaim +X Koin" diklik di Hub:** transaksi atomik `POST /api/missions/claim` mencatat klaim di `daily_mission_claims` + menambah `characters.coins`, memicu animasi koin masuk + putar SFX baru **`mission_claim`** (jingle keberhasilan + suara koin; mendukung berkas opsional `public/assets/audio/sfx-mission-complete.mp3` & `sfx-mission-claim.mp3` dengan fallback Howler/Web Audio pentatonik yang selalu berbunyi tanpa 404!).

---

### 3.5 Tutorial Awal Akun Baru / Onboarding 3 Bagian (Poin #8)

Status onboarding disimpan di tabel `characters` agar konsisten di semua perangkat (HP maupun PC) dan **selalu menyediakan tombol "Lewati (Skip)"**:

1. **Bagian 1 — Wizard Target Belajar Singkat (`onboardingGoalDone`):**
   - Muncul otomatis 1× saat akun baru pertama kali masuk `/hub` pasca-pembuatan karakter (atau langsung setelah klik *Mulai Petualangan*).
   - 1 layar modal bersih (`<Modal>`): pilih *Mode Tenggat JLPT* atau *Mode Kuota Harian*, lihat pratinjau hasil kalkulasi langsung (*"Kamu cukup hafal 7 huruf/hari untuk sampai N2 dalam 6 bulan!"*), lalu klik **"Simpan Target & Mulai"** atau **"Atur Nanti (Lewati)"**.
2. **Bagian 2 — Tur Spotlight Interaktif di `/hub` (`onboardingHubTourDone`):**
   - Berjalan otomatis setelah Bagian 1 selesai/dilewati (untuk akun baru), menyorot 7 bagian utama `/hub` menggunakan atribut `data-tour-id` dengan overlay gelap, kotak sorotan bercahaya, indikator langkah `1/7`, tombol **Kembali**, **Lanjut**, dan **Lewati Tutorial (Skip)**:
     1. **Kartu Hero & Ubah Karakter:** Status Level/HP/ATK/DEF, Koin, dan kebebasan berganti antara 4 Hero (Kenji, Yuki, Ryuji, Hana) kapan saja.
     2. **Target Belajar & Misi Harian:** Antrean huruf hari ini, grafik progres, Daily Streak, dan tombol klaim bonus koin.
     3. **Pembelajaran (Dojo):** Tempat belajar 1.117 Hiragana/Katakana/Kanji, trik hafal, audio 3 paket suara, & kanvas latihan tulis ber-skor.
     4. **Practice Arena:** Latihan custom deck, flashcard FSRS 4 tombol Anki, dan sparring Jurus tanpa risiko Game Over.
     5. **Petualangan (Adventure N5–N1) & Mode Soal:** Jelajahi 5 zona JLPT dengan checkpoint terpisah, atur arah soal, dan aktifkan Jurus saat Spirit Gauge penuh.
     6. **Toko & Riwayat/Grimoire:** Belanjakan koin untuk senjata, zirah, & item bantu; kelola slot simpan dan daftar soal lemah.
     7. **Arena Multiplayer & Chat:** Co-op Boss Raid 2–4 pemain, Duel 1v1, Live Voice, dan Speech Bubble Chat.
   - **Tombol "Panduan" (Ikon `?`) di Header `/hub`:** Memungkinkan pemain kapan saja mengulang Tur Spotlight Hub atau membuka ulang pengaturan Target Belajar.
3. **Bagian 3 — Combat Quick-Tip 1× di Adventure (`onboardingCombatTipDone`):**
   - Muncul 1× saat pemain pertama kali memasuki `/adventure/[jlptLevel]` dalam bentuk `<Modal>` ringkas 1 layar yang menjelaskan: (a) Jawab cepat = Critical & isi Spirit Gauge lebih deras, (b) Saat Spirit Gauge 100%, pilih Jurus Tulis Huruf atau Soal Jurus, dan (c) Pakai Onigiri / Gulungan Waktu / Kacamata Furigana di pertarungan Boss. Dilengkapi tombol **"Siap Bertarung!"** / **"Lewati"**.

> **Perilaku untuk Akun Lama (Migrasi Mulus):** Akun yang sudah pernah bermain sebelum Fase 8 (sudah punya `adventure_logs` atau `lesson_progress`) tidak dipaksa mengikuti tur panjang — hanya menampilkan banner opsional *"Baru! Atur Target Belajar Harian & Kenali 4 Hero"* di Hub, sementara akun baru otomatis mendapatkan Onboarding 3 Bagian penuh.

---

## 4. Perubahan Skema Database & Kontrak API

> **Catatan:** Seluruh tambahan skema di bawah akan diterapkan bertahap ke [src/db/schema.ts](../src/db/schema.ts) dan disinkronkan ke [prd_master_nihongo_quest.md](./prd_master_nihongo_quest.md) saat eksekusi dimulai.

### 4.1 Perubahan Tabel Existing
1. **`characters`** (+4 kolom baru, 100% *backward-compatible* dengan default):
   - `heroId`: `TEXT NOT NULL DEFAULT 'kenji'` (`'kenji' | 'yuki' | 'fist' | 'onmyouji'`; backfill awal untuk akun lama: `gender === 'female' ? 'yuki' : 'kenji'`)
   - `onboardingGoalDone`: `INTEGER(boolean) NOT NULL DEFAULT 0`
   - `onboardingHubTourDone`: `INTEGER(boolean) NOT NULL DEFAULT 0`
   - `onboardingCombatTipDone`: `INTEGER(boolean) NOT NULL DEFAULT 0`
2. **`adventure_encounters`** (+2 kolom baru):
   - `spiritGauge`: `INTEGER NOT NULL DEFAULT 0` (`0..100`)
   - `activeSkillBuffJson`: `TEXT` (nullable — menyimpan buff aktif 1 giliran dari Jurus Yuki `+4s` atau Ryuji `-50% incoming dmg`)
3. **`lesson_progress`** (+2 kolom baru):
   - `firstMasteredDateWib`: `TEXT` (nullable, `YYYY-MM-DD` WIB — pelacak anti-farming & akurasi huruf baru harian)
   - `bestStrokeScore`: `INTEGER NOT NULL DEFAULT 0` (`0..100`, rekor nilai tulis terbaik per huruf di Dojo)

### 4.2 Tiga Tabel Baru (Target Belajar, Log Grafik & Klaim Misi)
1. **`study_goals`** (1-to-1 `characters`):
   - `characterId` (`TEXT PK FK -> characters.id cascade`)
   - `goalMode` (`TEXT NOT NULL DEFAULT 'daily_quota'` — `'deadline' | 'daily_quota'`)
   - `targetJlpt` (`TEXT NOT NULL DEFAULT 'N5'` — `'KANA' | 'N5' | 'N4' | 'N3' | 'N2'`)
   - `targetDays` (`INTEGER` nullable — durasi hari bila mode `deadline`)
   - `targetDeadlineDate` (`TEXT` nullable — `YYYY-MM-DD` WIB)
   - `dailyTargetCount` (`INTEGER NOT NULL DEFAULT 5` — `1..50`)
   - `currentStreak` (`INTEGER NOT NULL DEFAULT 0`)
   - `longestStreak` (`INTEGER NOT NULL DEFAULT 0`)
   - `lastStreakDate` (`TEXT` nullable — `YYYY-MM-DD` WIB)
   - `updatedAt` (`INTEGER NOT NULL`)
2. **`daily_study_logs`** (Agregat harian untuk grafik 7/30 hari & evaluasi misi — `UNIQUE(characterId, dateWib)`):
   - `id` (`TEXT PK`)
   - `characterId` (`TEXT NOT NULL FK -> characters.id cascade`)
   - `dateWib` (`TEXT NOT NULL` — `YYYY-MM-DD`)
   - `newMasteredCount` (`INTEGER NOT NULL DEFAULT 0`)
   - `dojoPracticesCount` (`INTEGER NOT NULL DEFAULT 0`)
   - `dojoQuizzesCount` (`INTEGER NOT NULL DEFAULT 0`)
   - `questionsCorrectCount` (`INTEGER NOT NULL DEFAULT 0`)
   - `skillsCastCount` (`INTEGER NOT NULL DEFAULT 0`)
   - `targetSnapshotCount` (`INTEGER NOT NULL DEFAULT 5`)
   - `targetMet` (`INTEGER(boolean) NOT NULL DEFAULT 0`)
   - `updatedAt` (`INTEGER NOT NULL`)
   - Indeks: `INDEX(characterId, dateWib)`
3. **`daily_mission_claims`** (Anti-double-claim & riwayat bonus koin — `UNIQUE(characterId, dateWib, missionKey)`):
   - `id` (`TEXT PK`)
   - `characterId` (`TEXT NOT NULL FK -> characters.id cascade`)
   - `dateWib` (`TEXT NOT NULL` — `YYYY-MM-DD`)
   - `missionKey` (`TEXT NOT NULL` — `'daily_target' | 'dojo_practice' | 'combat_skill' | 'all_clear' | 'streak_7'`)
   - `rewardCoins` (`INTEGER NOT NULL`)
   - `claimedAt` (`INTEGER NOT NULL`)

### 4.3 Kontrak API Baru & Perubahan Endpoint Existing
Seluruh route privat & mutasi wajib mematuhi aturan `AGENTS.md`: `requireOwnedCharacter(request)`, `assertSameOriginMutation(request)`, `parseJsonBodySafe` (`src/lib/http-body.ts`), Zod `.strict()`, `noStoreJson`/`apiError`, transaksi atomik `db.transaction(...)`, dan rate limit persisten (`src/lib/rate-limit.ts`).

| Endpoint | Metode | Guard & Otorisasi | Ringkasan Kontrak |
| :--- | :---: | :--- | :--- |
| `/api/character` *(diperbarui)* | `POST`, `PATCH` | `requireSession` / `requireOwnedCharacter` + Origin Guard | Menerima `heroId` (`kenji \| yuki \| fist \| onmyouji`), menurunkan `gender` otomatis, dan mengizinkan update status `onboarding*Done` (boolean). |
| `/api/adventure/skill/challenge` *(baru)* | `POST` | `requireOwnedCharacter` + Origin Guard + Rate Limit | Memverifikasi `adventure_encounters.spiritGauge === 100` (dan bukan giliran Boss Rage), menerima `triggerMode: "writing" \| "mcq"`, menerbitkan tantangan tulis huruf (tanpa mengirim skor) atau soal MCQ jurus dengan `challengeToken` sekali pakai AES-256-GCM. |
| `/api/adventure/skill/resolve` *(baru)* | `POST` | `requireOwnedCharacter` + Origin Guard + Rate Limit | Transaksi atomik: klaim `activeChallengeId`, jalankan `evaluateHandwritingStrokes` (bila `writing`) atau cek jawaban (bila `mcq`) di server, konsumsi `spiritGauge -> 0`, hitung damage Jurus Khas 4 Hero + efek buff/heal + bonus `+5 Koin` (jika Sempurna tanpa panduan), perbarui `daily_study_logs.skillsCastCount`, dan kembalikan skor, tips koreksi, & status monster. |
| `/api/dojo/progress` *(diperbarui)* | `POST` | `requireOwnedCharacter` + Origin Guard | Opsional menerima `strokePoints` untuk dinilai di server (`bestStrokeScore`), memperbarui `firstMasteredDateWib` & `daily_study_logs` secara atomik (termasuk pengurangan jujur saat status `mastered` diturunkan), dan mengembalikan sinyal `newlyCompletedMissions`. |
| `/api/goals` *(baru)* | `GET`, `PUT` | `requireOwnedCharacter` (+ Origin Guard pada `PUT`) | `GET`: mengembalikan pengaturan target, **Antrean Huruf Hari Ini (`todayQueue`)**, statistik `mastered`/`remaining`/`estimatedDaysLeft`, data grafik 30 hari, status `dailyMissions`, & streak. `PUT`: menyimpan/mengubah target belajar (`deadline` atau `daily_quota`) & menandai `onboardingGoalDone = true`. |
| `/api/missions/claim` *(baru)* | `POST` | `requireOwnedCharacter` + Origin Guard + Rate Limit | Transaksi atomik: verifikasi syarat misi pada `dateWib` hari ini terpenuhi, sisipkan `daily_mission_claims` (idempoten, tolak `409` bila sudah diklaim), tambah `characters.coins`, dan kembalikan saldo koin baru + status misi terbaru. |

---

## 5. Standar Keamanan, Anti-Cheat & Performa Wajib

1. **Zero Client Trust pada Penilaian Tulisan & Jurus:** Skor tulisan `0–100%`, kelayakan `spiritGauge === 100`, damage Jurus Khas, heal Onmyouji, pengurangan serangan balik Fist Fighter, dan bonus `+5 Koin` seluruhnya dihitung di server.
2. **Batas Ukuran Payload Coretan (`parseJsonBodySafe` + Zod `.strict()`):** Array coretan dibatasi ketat (maks `32` guratan, maks `64` titik `[x, y]` berhingga per guratan dalam rentang `0..100`) agar bebas risiko DoS CPU/memori.
3. **Anti-Farming Koin & Streak:** Status `firstMasteredDateWib` mencegah pola curang *Hafal → Batal → Hafal*, sementara `UNIQUE(characterId, dateWib, missionKey)` menjamin setiap hadiah misi harian hanya bisa diklaim satu kali per hari WIB.
4. **Performa PixiJS v8 & WebGL Single Context:** Tetap menjaga maksimal 1 konteks WebGPU/WebGL aktif; VFX prosedural Jurus dibersihkan ketat pada `app.destroy` dan ikut menghentikan *ticker* saat idle (`resolveMultiplayerTickerPolicy` / `PixiStage`).
5. **UI, Aksesibilitas & Anti Double-Submit:** Seluruh modal baru (Goal Wizard, Combat Quick-Tip, Grafik Detail) wajib memakai `<Modal>` bersama (`src/components/ui/Modal.tsx`); seluruh input form berlabel aksesibel; seluruh aksi mutasi (klaim misi, simpan target, ubah hero, kirim tulisan jurus) dilindungi `isSubmittingRef = useRef(false)` sebelum *early return*.

---

## 6. Rencana Eksekusi Bertahap (Tahap 8A → 8B → 8C → 8D) & Kriteria Penerimaan (DoD)

### Tahap 8A — Bubble Chat Multiplayer & Fondasi 4 Hero + Sprite/VFX PixiJS (Poin #1, #4, #5)
- [x] **8A.1 Bubble Chat Multiplayer:** Perluas `src/lib/chat-emotes.ts` (`extractChatBubblePreview`), perbarui `CoopArenaClient.tsx`, `VersusArenaClient.tsx`, `CoopHUD.tsx`, `VersusHUD.tsx`, `MultiplayerPixiStage.tsx` (bubble teks 60 karakter + inline emoji WebP + durasi 4,5 detik + *clamp* tepi kanvas), dan nonaktifkan mini-toast kanan bawah di `GlobalChatDrawer.tsx` saat berada dalam room. Tambah unit test `chat-emotes.test.ts`.
- [x] **8A.2 Skema `heroId` & Roster 4 Hero:** Tambah kolom `heroId` pada `characters` di [src/db/schema.ts](../src/db/schema.ts) (plus backfill aman & sinkronisasi [prd_master_nihongo_quest.md](./prd_master_nihongo_quest.md)), definisikan profil 4 Hero (`kenji`, `yuki`, `fist`, `onmyouji`) beserta framing Chibi & Jurus Khas di `src/lib/assets.ts` dan `src/lib/validators.ts`.
- [x] **8A.3 Pipeline Sprite 2D Baru & VFX PixiJS:** Perluas `src/lib/sprite-manifest.ts`, `scripts/optimize-sprites.ts`, `scripts/generate-asset-manifest.ts`, `src/game/AssetLoader.ts`, dan `src/game/EntitySprite.ts` untuk folder `fist/` & `onmyouji/`, state animasi `skill` & `fx`, serta fallback VFX prosedural PixiJS untuk 4 Jurus Khas.
- [x] **8A.4 UI Pilihan 4 Hero & Sinkron Multiplayer:** Perbarui `CreateCharacterForm.tsx`, modal *Ubah Karakter* di `HubClient.tsx`, `CharacterAvatar.tsx`, serta dukung `heroId` opsional di `/api/multiplayer/ticket`, `mp-server/`, dan `MultiplayerPixiStage.tsx`. Jalankan uji `bun test` + `mp-server` typecheck/test + `bun run check:quick`.

### Tahap 8B — Mesin Penilai Tulis Huruf KanjiVG, Spirit Gauge (Ki) & Jurus Pertarungan (Poin #2, #3)
- [x] **8B.1 Engine Evaluator Guratan KanjiVG:** Implementasi fungsi murni `src/lib/stroke-evaluator.ts` (SVG path parser + resampling `N=16`, normalisasi bounding-box rasio terjaga, bobot 75% bentuk/arah + 25% urutan, toleransi ±1 guratan untuk Kanji ≥6 guratan, anti-coret asal, & grade `perfect`/`good`/`miss`) + unit test komprehensif `src/lib/stroke-evaluator.test.ts`.
- [x] **8B.2 Spirit Gauge & Formula Jurus Server-Authoritative:** Tambah kolom `spiritGauge` & `activeSkillBuffJson` pada `adventure_encounters` (`src/db/schema.ts`), rumus pengisian Ki (`15–20%` normal / `25–45%` Critical) & damage/buff 4 Jurus Khas di `src/lib/combat.ts` + unit test `combat.test.ts`.
- [x] **8B.3 API Jurus & UI Pertarungan:** Buat `POST /api/adventure/skill/challenge` dan `POST /api/adventure/skill/resolve` (anti-cheat, Zod `.strict()`, rate limit, transaksi atomik), perbarui `POST /api/adventure/answer` (isi Ki + terapkan buff Yuki `+4d` / Ryuji `-50% DMG`), dan tambahkan **Bar Spirit Gauge**, modal pemilih pemicu Jurus (**Tulis Huruf** vs **Soal Jurus**), kanvas tulis bertimer `25–35d` dengan sakelar *Siluet Panduan* & animasi koreksi guratan pada `AdventureHUD.tsx`, `QuizModal.tsx`, `AdventureClient.tsx`, dan `PixiStage.tsx`.
- [x] **8B.4 Integrasi Dojo & Practice Sparring:** Pasang umpan balik skor & tips koreksi guratan pada `WritingCanvas.tsx` (Dojo) + simpan `bestStrokeScore` di `/api/dojo/progress`, serta tambahkan Spirit Gauge + latihan Jurus Tulis Huruf pada `PracticeSparringPanel.tsx` (`/practice`). Verifikasi dengan `bun run check:quick`.

### Tahap 8C — Target Belajar Ala Duolingo, Antrean Huruf, Grafik Progres & Misi Harian + SFX (Poin #6, #7)
- [x] **8C.1 Skema & Engine Target + Misi WIB:** Tambah tabel `study_goals`, `daily_study_logs`, `daily_mission_claims` dan kolom `firstMasteredDateWib` / `bestStrokeScore` di `src/db/schema.ts` (+ sinkronisasi [prd_master_nihongo_quest.md](./prd_master_nihongo_quest.md)). Implementasi modul murni `src/lib/study-goal.ts` (kalkulator 2 mode, antrean huruf hari ini, perhitungan estimasi selesai, streak WIB, & definisi 5 misi/bonus) + unit test `study-goal.test.ts`.
- [x] **8C.2 API Goals, Klaim Misi & Hook Progres Lintas Mode:** Implementasi `GET/PUT /api/goals`, `POST /api/missions/claim` (transaksi atomik + anti-double-claim), dan hubungkan pencatatan otomatis ke `/api/dojo/progress`, `/api/dojo/quiz-complete`, `/api/adventure/answer`, `/api/adventure/skill/resolve`, dan `/api/practice/rate`.
- [x] **8C.3 Suara Sistem & UI Dashboard Hub + Filter Dojo:** Tambah SFX `mission_complete` & `mission_claim` (plus fallback Web Audio) di `src/lib/audio.ts` (`audio.test.ts`). Bangun kartu **Target Belajar, Antrean Huruf Hari Ini, Grafik SVG 7/30 Hari & Kurva Kumulatif, dan Panel Klaim Misi Harian** di `HubClient.tsx`, serta dukungan filter `?focus=today` di `DojoClient.tsx` & `/practice`. Verifikasi dengan `bun run check:quick`.

### Tahap 8D — Tutorial Onboarding 3 Bagian & Verifikasi Final Fase 8 (Poin #8)
- [x] **8D.1 Onboarding 3 Bagian (Persisten DB & Skip-able):** Tambah kolom `onboardingGoalDone`, `onboardingHubTourDone`, `onboardingCombatTipDone` di `characters`, bangun komponen `GoalSetupWizardModal.tsx`, `HubSpotlightTour.tsx` (7 langkah `data-tour-id` + tombol *Panduan* di header Hub + kontrol keyboard/Escape), dan `CombatQuickTipModal.tsx` (1× di Adventure). Pastikan akun lama tidak terganggu tur paksa.
- [x] **8D.2 Verifikasi Penuh & Sinkronisasi Produksi:** Jalankan `bun run db:push`, `bun run db:seed` 2× idempoten, `bun run assets:manifest`, `bun run --cwd mp-server typecheck && bun test mp-server/src`, dan `bun run check` penuh (`lint`, `typecheck`, seluruh `bun test`, `audit:all`, `next build`). Perbarui status di [project_progress_tracker.md](./project_progress_tracker.md).
