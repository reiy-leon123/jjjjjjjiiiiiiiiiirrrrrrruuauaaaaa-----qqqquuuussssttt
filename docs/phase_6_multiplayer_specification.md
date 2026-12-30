# FASE 6 (FINAL PRD): Multiplayer — Co-op Boss Raid & 1v1 Versus Arena

> **Status:** Final PRD — Selesai Penuh (`6A`, `6B`, `6C`, dan `6D` selesai & terverifikasi).
> **Sinkronisasi Codebase:** Terverifikasi terhadap arsitektur aktual **Aruji Quest (`aruji-quest.web.id`)** pasca-Fase 1–4, ekspansi Dojo N5–N3 (759 materi + 713 audio `.mp3`), Fase 7 (FSRS 4-level `srs_cards`, Dynamic Question Engine, Boss Rage Mode), dan fitur *Ubah Karakter*.
> **Referensi Wajib:** Baca bersama `docs/prd_master_nihongo_quest.md`, `docs/project_progress_tracker.md`, dan `AGENTS.md` sebelum menulis kode.
> **Prinsip Utama:** 100% *Server-Authoritative*, Rp0 (*Free-Tier Friendly*), adil (*Non-Pay-to-Win*), lulus seluruh 6 gerbang audit `bun run check` tanpa *whitelist* palsu, serta terintegrasi penuh dengan FSRS (`srs_cards`), Shop/Equipment, Hub, dan PixiJS v8.

---

## 1. Arsitektur Hybrid Rp0 & Isolasi Monorepo

Hosting utama berjalan di **Vercel Free Tier** (serverless, tanpa WebSocket persisten). Sistem multiplayer menggunakan arsitektur hybrid dalam **1 repositori GitHub yang sama**:

1. **Vercel — Next.js 16 App Router + Drizzle/Turso (`src/`):**
   - Menangani UI React 19, kanvas PixiJS v8 (`ssr: false`), autentikasi Better Auth, profil karakter (termasuk fitur *Ubah Karakter*), Leaderboard, Honor Shop, penyimpanan soal salah ke FSRS (`srs_cards`), dan database permanen Turso.
   - Menerbitkan **Tiket WebSocket (Short-Lived JWT HMAC-SHA256, 60 detik)** lewat `POST /api/multiplayer/ticket`.
   - Menyediakan endpoint internal *server-to-server* (S2S) `/api/internal/multiplayer/{questions,ghost,finalize}` yang dilindungi guard kriptografis HMAC-SHA256 (`requireInternalMultiplayerHmac`), dengan **1× transaksi write per match** pada `/finalize`.
2. **Cloudflare Workers + SQLite-backed Durable Objects — Free Plan (`mp-server/`):**
   - Bertindak sebagai *Real-Time Room Server* (wasit arena) menggunakan **WebSocket Hibernation API** (`ctx.acceptWebSocket`).
   - Memegang `correctIndex` & `explanation` secara rahasia di memori Durable Object, mengatur timer ronde, validasi jawaban, kalkulasi HP/damage, *broadcast* animasi/emote, *reconnect* 15 detik, dan *matchmaking*.

```text
[Browser: aruji-quest.web.id (Next.js 16 + PixiJS v8)]
        │                                 │
        │ 1. POST /api/multiplayer/ticket │ 2. WSS + Tiket JWT (Origin check)
        ▼                                 ▼
[Vercel: Next.js + Turso DB] ◄──── [Cloudflare Workers + Durable Objects]
        ▲                                 │
        ├── POST /api/internal/multiplayer/questions (HMAC S2S) ──┤
        ├── POST /api/internal/multiplayer/ghost     (HMAC S2S) ──┤
        └── POST /api/internal/multiplayer/finalize  (HMAC S2S) ──┘
```

### Struktur Folder & Berkas Target

```text
/
├── docs/
│   ├── phase_6_multiplayer_specification.md   # Dokumen Final PRD ini
│   ├── prd_master_nihongo_quest.md            # Diperbarui selaras 6 tabel baru
│   └── project_progress_tracker.md            # Checklist 6A, 6B, 6C
├── mp-server/                                 # Cloudflare Worker + Durable Objects (Deploy terpisah)
│   ├── src/
│   │   ├── index.ts                           # Router Worker, Origin whitelist, JWT verify, single-session
│   │   ├── rooms/
│   │   │   ├── CoopRaidRoom.ts                # DO: Co-op Boss Raid (2-4 pemain asli)
│   │   │   ├── VersusRoom.ts                  # DO: 1v1 Arena Duel (Ranked & Friendly)
│   │   │   └── Matchmaker.ts                  # DO: Antrean Ranked per JLPT, anti-win-trading, Public Party
│   │   ├── lib/
│   │   │   ├── combat.ts                      # Formula Co-op & Versus deterministik (server-authoritative)
│   │   │   ├── security.ts                    # Verify JWT tiket & sign/verify HMAC S2S
│   │   │   ├── ghost.ts                       # Simulator Shadow/Ghost Opponent (rekaman asli & NPC cold-start)
│   │   │   └── room-code.ts                   # Generator kode 6 karakter crypto.getRandomValues (tanpa 0/O/1/I/L)
│   │   └── types.ts                           # Kontrak pesan WebSocket Client <-> Server
│   ├── wrangler.toml
│   ├── tsconfig.json                          # Tipe Workers terpisah dari root Next.js
│   └── package.json                           # Script dev/typecheck/test/deploy terpisah
└── src/
    ├── db/
    │   ├── schema.ts                          # +6 tabel multiplayer (total 4 Better Auth + 18 domain)
    │   ├── honor-shop-data.ts                 # Katalog seed idempoten Honor Shop (kosmetik)
    │   └── questions/
    │       ├── n5.ts .. n1.ts                 # Bank soal modular N5–N1 (Tahap 6D: 200 MCQ non-rage/level = 1.000 soal)
    │       ├── n2.ts                          # +15 soal MCQ N2 (6A; diperluas ke 200 di 6D)
    │       └── n1.ts                          # +15 soal MCQ N1 (6A; diperluas ke 200 di 6D)
    ├── lib/
    │   ├── mp-internal-guard.ts               # Guard kriptografis S2S: requireInternalMultiplayerHmac()
    │   ├── mp-ticket.ts                       # Sign & verify Short-Lived JWT tiket WS
    │   ├── mp-ranking.ts                      # 6 pangkat, kalkulasi MMR, Demotion Shield & Lazy Reset WIB
    │   ├── mp-raid-rotation.ts                # Rotasi mingguan 5 Boss asli (public/monsters/n5..n1)
    │   ├── mp-questions.ts                    # Pool MCQ statis + generator dinamis Fase 7 (tanpa listening/sentence_builder)
    │   ├── mp-cosmetics.ts                    # Helper title, frame, slash aura & emote pack lintas aplikasi
    │   └── mp-service.ts                      # Orkestrasi finalize (transaksi atomik), leaderboard, ghost & Honor Shop
    ├── app/
    │   ├── multiplayer/
    │   │   ├── page.tsx                       # Lobby utama (Co-op Party, Public Party, Ranked & Friendly Versus)
    │   │   ├── coop/[code]/page.tsx           # Ruang tunggu & Arena Co-op Boss Raid
    │   │   ├── versus/[code]/page.tsx         # Ruang tunggu & Arena 1v1 Versus Duel
    │   │   ├── leaderboard/page.tsx           # Leaderboard Mingguan (WIB) & All-Time per JLPT
    │   │   └── shop/page.tsx                  # Honor Shop 100% kosmetik
    │   └── api/
    │       ├── multiplayer/
    │       │   ├── ticket/route.ts            # POST (Session + Origin): terbitkan tiket JWT 60 detik
    │       │   ├── picker-data/route.ts       # GET (Session): materi Dojo, status hafal, leech SRS & practice_decks Host untuk Custom Picker
    │       │   ├── leaderboard/route.ts       # GET (Session): peringkat mingguan & all-time per JLPT
    │       │   ├── shop/route.ts              # GET/POST/PATCH (Session + Origin): katalog, beli & equip kosmetik
    │       │   └── save-mistakes/route.ts     # POST (Session + Origin): opt-in simpan soal salah match ke srs_cards
    │       └── internal/
    │           └── multiplayer/
    │               ├── questions/route.ts     # POST (HMAC S2S): tarik 12-15 soal MCQ unik + kunci jawaban untuk DO
    │               ├── ghost/route.ts         # POST (HMAC S2S): ambil shadow_recordings atau fallback NPC cold-start
    │               └── finalize/route.ts      # POST (HMAC S2S): simpan hasil match, EXP/Level/Koin/MMR/Item (idempoten)
    ├── components/multiplayer/                # MultiplayerHubClient, CoopArenaClient, VersusArenaClient, HUD, EmoteBar, MatchSummaryModal
    ├── game/multiplayer/                      # MultiplayerPixiStage.tsx (next/dynamic ssr: false; Co-op 2-4 & 1v1 Mirror)
    └── stores/useMultiplayerStore.ts          # Zustand state real-time WS (ZERO correctIndex)
```

### Isolasi Konfigurasi Monorepo (Wajib Agar `bun run check` & Vercel Build Bebas Konflik)

1. **`tsconfig.json` (root):** Tambahkan `"mp-server"` ke array `"exclude"` agar `@cloudflare/workers-types` tidak bentrok dengan `@types/bun`/`@types/node` Next.js. `mp-server/` memakai `mp-server/tsconfig.json` sendiri.
2. **`.vercelignore`:** Tambahkan `mp-server/` agar deploy Vercel hanya mem-build aplikasi Next.js.
3. **`.gitignore`:** Tambahkan `mp-server/.wrangler/`, `mp-server/.dev.vars`, dan `mp-server/node_modules/`.
4. **`biome.json`:** Tambahkan `!mp-server/.wrangler` dan `!mp-server/node_modules` pada `files.includes` agar Biome tetap memeriksa `mp-server/src/**/*.ts` tanpa memindai artefak build Wrangler.

### Environment Variables Wajib

- **Server-Only (Vercel & Cloudflare Worker Secrets — Nilai Identik, DILARANG prefiks `NEXT_PUBLIC_`):**
  - `MULTIPLAYER_SECRET`: Kunci rahasia acak minimal 32 byte hex untuk penandatanganan JWT tiket & HMAC-SHA256 S2S (*fail-closed* bila tidak diset di produksi).
  - `APP_ORIGIN`: Daftar origin yang diizinkan dipisah koma (mis. `https://aruji-quest.web.id,https://www.aruji-quest.web.id`, plus `http://localhost:3000` di dev — selaras dengan pasangan apex/www di `src/lib/origin-guard.ts`).
- **Khusus Cloudflare Worker (`mp-server/`):**
  - `VERCEL_APP_URL`: Base URL HTTPS ke API Next.js (mis. `https://aruji-quest.web.id` di produksi, `http://127.0.0.1:3000` di lokal).
- **Publik untuk Client (Vercel):**
  - `NEXT_PUBLIC_MP_WS_URL`: Alamat WSS Cloudflare Worker (mis. `wss://mp.aruji-quest.web.id` di produksi, `ws://127.0.0.1:8787` di lokal). Jika belum dikonfigurasi, UI `/multiplayer` menampilkan status pemeliharaan/konfigurasi secara bersih tanpa crash.

---

## 2. Skema Database Tambahan (`src/db/schema.ts`)

Tambahkan **6 tabel domain baru** ke `src/db/schema.ts` tanpa mengubah atau merusak 4 tabel Better Auth dan 12 tabel domain Fase 1–4 & Fase 7 (total menjadi **4 tabel Better Auth + 18 tabel domain**):

1. **`multiplayer_ranks`** *(Unique: `(character_id, jlpt_level)`)*
   - `id` (`TEXT` PK)
   - `characterId` (`character_id` `TEXT` FK -> `characters.id`, `onDelete: "cascade"`)
   - `jlptLevel` (`jlpt_level` `TEXT`: `'N5' | 'N4' | 'N3' | 'N2' | 'N1'`)
   - `mmr` (`INTEGER` default `0`), `peakMmr` (`peak_mmr` `INTEGER` default `0`)
   - `weeklyMmrGain` (`weekly_mmr_gain` `INTEGER` default `0`)
   - `weeklyPeriodKey` (`weekly_period_key` `TEXT` — format WIB `'YYYY-Www'`, untuk *Lazy Reset* tiap Senin 00:00 WIB)
   - `monthlyPeriodKey` (`monthly_period_key` `TEXT` — format WIB `'YYYY-MM'`, untuk *Lazy Soft Reset* `-20%` tiap tanggal 1 WIB)
   - `wins` (`INTEGER` default `0`), `losses` (`INTEGER` default `0`), `winStreak` (`win_streak` `INTEGER` default `0`)
   - `demotionShieldLeft` (`demotion_shield_left` `INTEGER` default `0`)
   - `updatedAt` (`updated_at` `INTEGER`)
   - **Indexes:** `uniqueIndex(characterId, jlptLevel)`, `index(jlptLevel, mmr)`, `index(jlptLevel, weeklyPeriodKey, weeklyMmrGain)`.

2. **`character_mp_meta`** *(1-to-1 dengan `characters`)*
   - `characterId` (`character_id` `TEXT` PK FK -> `characters.id`, `onDelete: "cascade"`)
   - `honorTokens` (`honor_tokens` `INTEGER` default `0`)
   - `equippedTitleId` (`equipped_title_id` `TEXT` nullable)
   - `equippedFrameId` (`equipped_frame_id` `TEXT` nullable)
   - `equippedAuraId` (`equipped_aura_id` `TEXT` nullable)
   - `dailyRaidFirstClearAt` (`daily_raid_first_clear_at` `INTEGER` nullable)
   - `dailyRaidFirstClearDate` (`daily_raid_first_clear_date` `TEXT` nullable — `'YYYY-MM-DD'` WIB)
   - `dailyFriendlyRewardCount` (`daily_friendly_reward_count` `INTEGER` default `0`)
   - `dailyResetDate` (`daily_reset_date` `TEXT` — `'YYYY-MM-DD'` WIB)
   - `updatedAt` (`updated_at` `INTEGER`)

3. **`multiplayer_matches`** *(Idempotency `/finalize`, Riwayat & Validasi Server-Side `save-mistakes`)*
   - `id` (`TEXT` PK — `matchId` UUID unik yang diterbitkan Cloudflare)
   - `mode` (`TEXT`: `'coop_raid' | 'versus_ranked' | 'versus_friendly'`)
   - `jlptLevel` (`jlpt_level` `TEXT`: `'N5'..'N1'`)
   - `resultSummaryJson` (`result_summary_json` `TEXT` — ringkasan hasil, flag kecepatan mencurigakan, serta daftar ringkas soal salah per `characterId` untuk validasi tombol `save-mistakes`)
   - `createdAt` (`created_at` `INTEGER`)
   - **Index:** `index(mode, createdAt)`.

4. **`shadow_recordings`** *(Data Ghost Opponent Ranked agar Arena 1v1 aktif 24 jam)*
   - `id` (`TEXT` PK)
   - `characterId` (`character_id` `TEXT` FK -> `characters.id`, `onDelete: "cascade"`)
   - `characterName` (`character_name` `TEXT`), `gender` (`TEXT`: `'male' | 'female'`)
   - `jlptLevel` (`jlpt_level` `TEXT`: `'N5'..'N1'`), `mmrSnapshot` (`mmr_snapshot` `INTEGER`)
   - `equippedCosmeticsJson` (`equipped_cosmetics_json` `TEXT`)
   - `roundTimingsJson` (`round_timings_json` `TEXT` — array `{ correct: boolean, answerMs: number }` dari match Ranked asli)
   - `createdAt` (`created_at` `INTEGER`)
   - **Index:** `index(jlptLevel, mmrSnapshot, createdAt)`.
   - **Retensi Otomatis:** Saat menyimpan rekaman baru, pangkas rekaman terlama agar per `jlptLevel` tersimpan maksimal **200 rekaman terbaru** (menjaga ukuran DB Turso tetap hemat).

5. **`honor_shop_items`** *(Di-seed idempoten lewat `bun run db:seed`)*
   - `id` (`TEXT` PK), `name` (`TEXT`)
   - `type` (`TEXT`: `'title' | 'frame' | 'aura' | 'emote_pack'`)
   - `priceTokens` (`price_tokens` `INTEGER`)
   - `assetMetaJson` (`asset_meta_json` `TEXT` — label badge, warna border/gradient, hex aura PixiJS, atau daftar stiker emote)

6. **`character_cosmetics`** *(Unique: `(character_id, item_id)`)*
   - `id` (`TEXT` PK)
   - `characterId` (`character_id` `TEXT` FK -> `characters.id`, `onDelete: "cascade"`)
   - `itemId` (`item_id` `TEXT` FK -> `honor_shop_items.id`, `onDelete: "cascade"`)
   - `unlockedAt` (`unlocked_at` `INTEGER`)
   - **Catatan *Emote Pack*:** Semua paket `emote_pack` yang sudah dimiliki di tabel ini otomatis membuka stiker tambahannya di `EmoteBar` tanpa memerlukan kolom equip terpisah di `character_mp_meta`.

---

## 3. Keamanan, Anti-Cheat, Audit Gate S2S & Proteksi Kuota

### A. Tiket WebSocket Singkat (JWT HMAC-SHA256)
- Diterbitkan oleh `POST /api/multiplayer/ticket` (`assertSameOriginMutation` + `requireOwnedCharacter` + Zod `.strict()`).
- Masa berlaku maksimal **60 detik** (`exp = iat + 60`).
- Payload hanya memuat data terverifikasi server (tanpa rahasia):
  - `{ userId, characterId, name, gender, level, weaponBonus, cosmetics: { title, frame, aura, unlockedEmotePacks }, consumables: { onigiri, timeScroll }, iat, exp }`
  - `name` dan `gender` selalu membaca nilai terbaru di `characters` (sinkron otomatis dengan fitur *Ubah Karakter*).
  - `weaponBonus` dibaca dari `getEquippedBonuses(characterId)` (`src/lib/shop-service.ts`).
  - `consumables` membaca stok terbaru `item-consumable-onigiri` dan `item-consumable-time-scroll` dari `character_inventory`.
- Cloudflare Worker memverifikasi tanda tangan & masa berlaku JWT sebelum menerima upgrade WebSocket.

### B. Penjaga Kriptografis S2S & Penyelarasan Audit Gate (`scripts/audit-*.ts`)
Endpoint `/api/internal/multiplayer/{questions,ghost,finalize}` dipanggil *server-to-server* oleh Cloudflare Worker sehingga tidak memiliki cookie sesi Better Auth maupun header `Origin` browser. Agar keamanan tetap ketat dan **tidak menggunakan *whitelist* palsu**, dilakukan penyelarasan struktural berikut:

1. **Modul Resmi `src/lib/mp-internal-guard.ts`:**
   - Fungsi `requireInternalMultiplayerHmac(request, rawBody)`:
     - Memastikan `process.env.MULTIPLAYER_SECRET` terkonfigurasi (*fail-closed* `500` bila kosong di produksi).
     - Memvalidasi header `X-MP-Timestamp` (epoch ms; tolak `401` bila selisih `> 30_000 ms` terhadap waktu server untuk mencegah *replay attack*).
     - Memvalidasi header `X-MP-Signature` memakai `crypto.timingSafeEqual` terhadap `HMAC-SHA256(timestamp + "." + rawBody, MULTIPLAYER_SECRET)`.
2. **Pembaruan Terarah pada 3 Skrip Audit:**
   - `scripts/audit-route-auth.ts`: Mengakui `requireInternalMultiplayerHmac(...)` sebagai penjaga autentikasi sah **hanya** untuk berkas di bawah `src/app/api/internal/multiplayer/**/route.ts`. Route lain tetap wajib `requireSession` / `requireOwnedCharacter` / `aksesPublik`.
   - `scripts/audit-route-guard.ts`: Mengakui `requireInternalMultiplayerHmac(...)` sebagai pengganti `assertSameOriginMutation(...)` **hanya** untuk handler mutasi di bawah `src/app/api/internal/multiplayer/**/route.ts` (HMAC kriptografis S2S lebih kuat daripada pengecekan header `Origin`).
   - `scripts/audit-anti-cheat.ts`: Diperketat untuk (a) memblokir `NEXT_PUBLIC_MULTIPLAYER_SECRET`, (b) memblokir referensi `correctIndex` pada seluruh handler di `src/app/api/multiplayer/**` (yang diakses browser), dan (c) memblokir `correctIndex` di seluruh `src/stores/**` termasuk `src/stores/useMultiplayerStore.ts`.

### C. Zero-Trust Client, Anti-Bot, Anti-Farming & Proteksi Kuota
1. **Kunci Jawaban Rahasia:** `correctIndex` dan `explanation` hanya disimpan di memori Durable Object. Klien hanya menerima `{ roundId, prompt, subPrompt, options, category, timeLimitMs }` dan mengirim `{ roundId, selectedIndex }`. Kunci jawaban & penjelasan baru dikirim pada fase `ROUND_REVEAL`.
2. **Idempotency Transaksi `/finalize`:** Dibungkus `db.transaction(...)` — langkah pertama melakukan `INSERT` ke `multiplayer_matches(id = matchId)`. Jika `matchId` sudah ada (*unique conflict*), endpoint langsung mengembalikan `{ alreadyFinalized: true }` tanpa menggandakan EXP/Koin/Token/MMR atau memotong item dua kali.
3. **Anti-Bot & Kecepatan Mustahil:**
   - Maksimal **1 jawaban per `roundId`** per pemain (kiriman duplikat diabaikan).
   - Jawaban benar `< 300 ms` secara beruntun ($\ge 3$ ronde) otomatis mencabut bonus *Critical* pada match tersebut dan mencatat `suspiciousSpeedFlag: true` pada `resultSummaryJson` (sekaligus tidak disimpan ke `shadow_recordings`).
4. **Anti-Win-Trading:**
   - *Friendly Room* tidak memberi MMR dan hadiahnya dibatasi maksimal **5×/hari** (berdasarkan `dailyResetDate` WIB).
   - Di *Ranked*, `Matchmaker` DO menyimpan riwayat pasangan dalam memori (`pairKey -> timestamps[]`, dipangkas tiap 1 jam) dan mencegah dua akun yang sama dipasangkan lebih dari **2× dalam 1 jam**.
5. **Proteksi Kuota Cloudflare Free Plan:**
   - **Origin Whitelist:** Tolak koneksi WebSocket dengan `Origin` di luar `APP_ORIGIN`.
   - **1 Koneksi Aktif per Akun:** Membuka tab/perangkat baru untuk `characterId` yang sama otomatis memutus koneksi WebSocket lama.
   - **Rate Limit & Payload Cap:** Tolak payload WS gameplay `> 2 KB` (khusus pesan konfigurasi room Host `UPDATE_CONFIG` / `UPDATE_FRIENDLY_CONFIG` yang membawa `customLessonIds` maks `400` ID diizinkan hingga `16 KB`), batas buat room maks `3 room/menit/akun`, cooldown emote `2 detik`, kode room 6 karakter acak via `crypto.getRandomValues` (alfabet bebas karakter ambigu `0/O/1/I/L`), dan *auto-destroy* room kosong/idle `> 3 menit`.

---

## 4. Sumber Soal Multiplayer, Cakupan N2/N1 & Integrasi FSRS Fase 7

### A. Kontrak Bank Soal (`POST /api/internal/multiplayer/questions`)
- Menarik `12–15` soal **unik tanpa duplikat** per match sesuai `jlptLevel` (`N5–N1`) dan `category`.
- **Sumber Gabungan (Statis + Dinamis Fase 7):**
  - Mengambil soal dari tabel `questions` dengan filter ketat `questionFormat = 'mcq'` dan `difficulty != 'boss_rage'` (mengecualikan `sentence_builder` dan paragraf bacaan panjang 20–35 detik agar cocok dengan grid 2×2 & timer 10–12 detik).
  - Menggabungkan variasi soal MCQ dinamis dari 759 materi `lessons` memakai `buildDynamicLessonQuestion` di `src/lib/question-engine.ts` dengan arah `jp_to_romaji`, `jp_to_meaning`, `romaji_to_jp`, dan `meaning_to_jp`.
  - **Tanpa soal audio-only (`listening`):** Dikecualikan dari Multiplayer agar pemain yang sedang *mute* atau tanpa headset tidak dirugikan secara kompetitif.
- **Kategori Co-op Valid per Level JLPT:**
  - `N5`: `Campuran` (`mixed`), `Kana` (`kana` — Hiragana & Katakana `BASIC`), `Kanji` (`kanji`), `Kosakata` (`vocab`), `Tata Bahasa` (`grammar`).
  - `N4–N1`: `Campuran` (`mixed`), `Kanji` (`kanji`), `Kosakata` (`vocab`), `Tata Bahasa` (`grammar`) — opsi `Kana` dinonaktifkan/disembunyikan di luar `N5` agar tidak pernah menghasilkan pool kosong.
- **Paket Seed Minimum N2 & N1:**
  - Kondisi codebase saat ini baru memiliki 8 soal MCQ non-rage untuk N2 dan 8 soal untuk N1.
  - Pada Tahap 6A, ditambahkan `src/db/questions/n2.ts` (**+15 soal MCQ N2**) dan `src/db/questions/n1.ts` (**+15 soal MCQ N1**) ke `src/db/seed-data.ts` (seed idempoten 2× via `bun run db:seed`), sehingga seluruh 5 level `N5–N1` memiliki minimal **23+ soal MCQ unik** dan siap dimainkan penuh tanpa duplikat.
- Setiap soal membawa metadata sumber `{ cardKey, sourceType: 'question' | 'lesson', sourceId, direction, jlptLevel }` agar sinkronisasi kesalahan ke FSRS presisi.

### B. Sinkronisasi Soal Salah ke FSRS (`POST /api/multiplayer/save-mistakes`)
- Di layar akhir (`MatchSummaryModal`), pemain melihat seluruh soal yang dijawab salah beserta jawaban benar & penjelasannya.
- Tersedia tombol **Opt-in 1-klik: "Masukkan ke Grimoire FSRS"** (dilindungi `isSubmittingRef`).
- Endpoint `POST /api/multiplayer/save-mistakes` (`assertSameOriginMutation` + `requireOwnedCharacter` + Zod `.strict({ matchId })`):
  - Membaca daftar kesalahan milik `auth.character.id` **langsung dari `multiplayer_matches.resultSummaryJson`** (client tidak dapat menyuntikkan kartu palsu).
  - Dalam 1 `db.transaction(...)`: melakukan upsert ke **`srs_cards`** via `scheduleFsrsCard(..., 1 /* Again */, now)` (sama persis dengan Fase 7) sekaligus memperbarui **`learning_history`** untuk item bertipe `sourceType === "question"`.
  - Setelah tersimpan, menampilkan tautan cepat ke `/history` (tab Grimoire) dan `/practice`.

### C. Custom Kana/Kanji Picker (Khusus Host Co-op Boss Raid & Friendly Duel)
- **Cakupan Mode:** Aktif pada **Co-op Boss Raid** dan **Friendly Duel**. **Ranked 1v1** tetap terkunci pada pool penuh resmi per JLPT agar MMR dan Leaderboard tetap adil.
- **Zero Perubahan Skema DB:** Memanfaatkan ulang tabel eksisting `lessons` (759 materi), `lesson_progress` (`new`/`learning`/`mastered`), `srs_cards` (kartu *leech* FSRS), dan `practice_decks` (impor deck buatan pemain dari `/practice`).
- **Preset Bantuan Otomatis (berbasis progres Host via `GET /api/multiplayer/picker-data`):**
  - *Pilih Semua*, *Sudah Hafal (`mastered`)*, *Belum Hafal (`new`/`learning`)*, *Sedang Dipelajari (`learning`)*, *Sering Salah / Leech (SRS)*, *Baris Gojūon (`あ行–わ行`)*, *8 Tema Kanji*, *Impor Deck `/practice`*, dan *Bersihkan* (kembali ke mode standar).
- **Keketatan Pool Soal (`customLessonIds`):**
  - **100% ketat** hanya dari huruf yang dipilih Host (gabungan soal statis yang bertaut `lessonId` + soal MCQ dinamis non-`listening` dengan variasi arah `jp_to_romaji`, `jp_to_meaning`, `romaji_to_jp`, `meaning_to_jp`).
  - Bila variasi unik `< count` ronde, soal diulang rapi dengan opsi teracak tanpa membocorkan huruf di luar pilihan Host.
  - Pada level `N2–N1` (saat ini Kanji Dojo baru memiliki 2 *starter* per level), UI Picker menampilkan catatan jelas agar memakai filter kategori sampai Dojo N2–N1 diekspansi.
- **Batas Minimal & Keseimbangan Hadiah Co-op:**
  - Minimal **5 huruf** agar pemula yang baru menguasai 1 baris Gojūon tetap dapat bermain bersama teman.
  - **`5–14 huruf` (Mode Latihan Co-op):** Memberi **50% EXP & 50% Koin**, **0 Honor Token**, tanpa bonus MVP, dan **tidak mengonsumsi kuota *Daily First Clear*** (sehingga pemain tetap bisa mengklaim 2× Daily First Clear di Raid standar).
  - **`>= 15 huruf` atau Mode Standar (tanpa filter):** Hadiah **100% penuh** (EXP, Koin, Honor Token, MVP, Daily First Clear 2×).
  - Status filter & jumlah huruf pilihan Host ditampilkan transparan kepada seluruh anggota party/duel di Lobby sebelum menekan *Siap*.
- **Sinkronisasi SRS Pasca-Match:** Tetap memakai tombol opt-in 1-klik *"Masukkan ke Grimoire FSRS"* pada layar hasil (`POST /api/multiplayer/save-mistakes`).

### D. Target Ekspansi Bank 1.000 Soal Statis (Tahap 6D)
- **Total Target:** **200 soal MCQ non-rage per level JLPT (`N5–N1` = `1.000` soal + `40` Boss Rage)**, dipakai bersama di **Mode Petualangan** (`normal`, `shortcut`, `boss`) maupun **Multiplayer**.
- **Komposisi Seimbang per Level:**
  - **N5 (200):** `40` Kana, `55` Kanji, `55` Kosakata, `50` Tata Bahasa.
  - **N4–N1 (masing-masing 200):** `65` Kanji dalam konteks, `70` Kosakata, `65` Tata Bahasa.
- **Strategi Eksekusi:** Dikerjakan bertahap **1 level per batch (`N5 -> N4 -> N3 -> N2 -> N1`)** pada berkas modular di `src/db/questions/` agar kualitas bahasa Jepang presisi, opsi pengecoh masuk akal, dan nol duplikat.

---

## 5. Spesifikasi Mode Co-op (Boss Raid 2–4 Pemain)

- **Syarat Pemain:** Wajib **2–4 pemain asli** (tidak ada AI partner solo agar nuansa Co-op murni terjaga dan mencegah farming solo).
- **Visual PixiJS v8:** 2–4 karakter (Kenji/Yuki dengan framing `PLAYER_ANIM_FRAMING` dan `Slash Aura Tint` masing-masing) berbaris di sisi kiri menghadapi 1 *Raid Boss* besar di sisi kanan pada latar parallax zona JLPT (`public/backgrounds/n5..n1/`).
- **Lobby:** Buat Party (kode 6 karakter + tombol **Salin Link Undang** ke `/multiplayer/coop/[code]`) atau gabung lewat tab **Public Party**. Host memilih level JLPT (`N5–N1`) dan kategori yang valid untuk level tersebut.
- **Normalisasi Stat (*Soft Scaling*):**
  $$\text{HP}_{\text{Raid}} = 100 + \min(40,\ \text{level} \times 2)$$
  $$\text{ATK}_{\text{Raid}} = 20 + \min(10,\ \lfloor \text{level} / 3 \rfloor) + \lfloor 0.5 \times \text{weaponBonus} \rfloor$$
- **Scaling HP Boss Dinamis:**
  $$\text{HP}_{\text{Boss}} = N_{\text{pemain}} \times 180 \times \text{Faktor}_{\text{JLPT}}$$
  Dengan $\text{Faktor}_{\text{JLPT}}$: `N5 = 1.0`, `N4 = 1.1`, `N3 = 1.2`, `N2 = 1.3`, `N1 = 1.4`. Jika ada pemain *disconnect* permanen (`> 15 detik`), sisa HP Boss otomatis dikurangi $25\%$.
- **Mekanik Pertarungan (Target 7–9 Ronde, Maks 12 Ronde):**
  - **Timer:** `10 detik` (`N5–N3`), `12 detik` (`N2–N1`).
  - **Damage:** Benar normal $= 1.0 \times \text{ATK}_{\text{Raid}}$; benar cepat (sisa waktu $\ge 70\%$) $= \text{Critical } 1.5 \times \text{ATK}_{\text{Raid}}$.
  - **Team Combo (*All-Out Slash*):** Jika semua pemain yang masih hidup menjawab benar di ronde yang sama, semua serangan ronde itu mendapat **$+35\%$ bonus damage** + animasi tebasan serempak.
  - **Boss Counter-Attack:** Salah / *timeout* langsung terkena **25 damage**.
  - **Boss Enrage ($\text{HP Boss} < 50\%$):** Boss memasang *Shield* selama 2 ronde (damage masuk $-30\%$); perisai pecah seketika jika minimal **2 pemain** mencetak *Critical Hit* di ronde yang sama.
  - **Mode Semangat (*Cheer & Revive*):** Pemain dengan HP 0 tetap menjawab soal — setiap benar memberi *buff* `+15% ATK` ke tim pada ronde tersebut, dan **2× benar** membangkitkan karakter kembali dengan **40 HP**.
- **Item Consumable Shop di Co-op (Sinkron `character_inventory`):**
  - Maksimal **2 item total per pemain per Raid**, khusus 2 consumable tim dari Toko eksisting:
    - **Onigiri Hangat (`item-consumable-onigiri`):** `+25 HP` untuk seluruh pemain yang masih hidup.
    - **Gulungan Waktu (`item-consumable-time-scroll`):** `+3 detik` pada timer ronde aktif untuk seluruh tim.
    - *(Kacamata Furigana tetap eksklusif Mode Petualangan agar UI Co-op ringkas dan tidak membocorkan petunjuk lintas pemain.)*
  - **Sinkronisasi Stok Anti-Double-Spend:** Jumlah stok awal dikirim melalui Tiket JWT (snapshot server), divalidasi di Durable Object agar tidak melebihi stok & batas 2 item/Raid, lalu seluruh pemakaian item dicatat di room dan dipotong secara atomik (`MAX(0, quantity - usedCount)`) di `POST /api/internal/multiplayer/finalize` (termasuk untuk pemain yang sempat memakai item lalu DC).
- **Rotasi Raid Boss Mingguan (Reuse 5 Aset Boss Asli):**
  - Memakai **5 sprite Boss animated asli** yang sudah teroptimasi di `public/monsters/n5..n1/` tanpa aset tambahan, dirotasi otomatis berdasarkan `weeklyPeriodKey` WIB dengan gelar Raid Mingguan & tint aura:
    1. *Minotaur Ganas · Penguasa Desa Awal* (`public/monsters/n5/boss-minotaur.webp`)
    2. *Garuda Es · Penjaga Hutan Bambu* (`public/monsters/n4/boss-garuda-es.webp`)
    3. *Phoenix Api · Roh Kuil Kabut* (`public/monsters/n3/boss-phoenix.webp`)
    4. *Panglima Bertaring · Jenderal Kastel Senja* (`public/monsters/n2/boss-panglima-bertaring.webp`)
    5. *Naga Agung Tiamat · Maharaja Puncak Aruji* (`public/monsters/n1/boss-tiamat.webp`)
  - Predikat MVP akhir match (*Top Damage*, *Tangan Kilat*, *Sensei 100%*, *Penyelamat Tim*; maks 1 bonus `+10 Honor Token` per pemain per match).

---

## 6. Spesifikasi Mode Versus (1v1 Arena Duel) & Shadow Cold Start

- **Visual PixiJS v8:** Karakter pemain di sisi kiri, karakter lawan di sisi kanan menggunakan frame sprite asli `public/character/{male,female}/*.webp` + `PLAYER_ANIM_FRAMING` dengan `scale.x = -1` (mirror horizontal) serta aura *Slash Trail* & *Overdrive*.
- **Dua Jalur Duel:**
  - **Ranked Arena:** Dipisah ketat per JLPT (`N5–N1`), *equalized stats* (**HP 100, ATK 20, DEF 0**), tanpa Item Shop.
  - **Friendly Duel (Room Kode 6 Karakter):** Bebas atur JLPT (`N5–N1`), jumlah ronde (`5 | 8 | 10`), timer (`5d | 10d | 12d`), dan *Modifier* (`normal`, `sudden_death`, `blitz_5s`, `kanji_only`).
- **Mekanik *Speed Clash* (Maks 10 Ronde + 1 *Sudden Death*):**
  - **4 Tingkat Kecepatan (*Speed Tier*, berdasarkan sisa waktu):**
    - **Kilat** ($\ge 75\%$ sisa waktu, *Critical*): Serang **30 dmg** · Parry **15 dmg** · Seri **23 dmg**.
    - **Cepat** ($50\text{–}74\%$): Serang **24 dmg** · Parry **12 dmg** · Seri **18 dmg**.
    - **Normal** ($25\text{–}49\%$): Serang **18 dmg** · Parry **9 dmg** · Seri **14 dmg**.
    - **Lambat** ($< 25\%$): Serang **12 dmg** · Parry **6 dmg** · Seri **9 dmg**.
    - *(Pengaman anti-bot: 3 jawaban benar `< 300ms` beruntun membatasi tier maksimal ke **Normal**.)*
  - **1 Benar, 1 Salah/Timeout:** Pemain benar menyerang sesuai *Speed Tier*-nya; lawan terkena *stun*.
  - **Keduanya Benar (*Speed Clash*):** Pemain lebih cepat menyerang **100%** sesuai *Speed Tier*-nya; pemain lebih lambat membalas (*Parry Counter*) **50%** dari *Speed Tier*-nya sendiri. Jika waktu tepat sama, keduanya terkena damage seri sesuai *Speed Tier* masing-masing.
  - **Keduanya Salah/Timeout:** *Double Miss* (`0 dmg`); mulai ronde 8+, keduanya terkena **-10 HP** (*Sudden Pressure*).
  - **Streak Overdrive:** Benar **3 ronde berturut-turut** menyalakan aura Overdrive di PixiJS dan memberi **`+5` bonus damage** per serangan selama rentetan aktif.
  - **Penentuan Akhir:** Jika hingga ronde 10 keduanya hidup, HP tertinggi menang. Jika seri, masuk **1 Ronde *Sudden Death*** (yang benar/lebih cepat menang; jika masih seri, dianggap *Draw* tanpa pengurangan MMR).
- **Shadow / Ghost Opponent & Cold-Start Synthetic NPC:**
  - Jika antrean Ranked tidak menemukan lawan asli dalam **15 detik**, `Matchmaker` memanggil `POST /api/internal/multiplayer/ghost` dengan `{ jlptLevel, mmr, excludeCharacterId }`.
  - **Prioritas 1 (Rekaman Asli):** Ambil 1 kandidat dari `shadow_recordings` pada `jlptLevel` yang sama di rentang `mmr ± 200` (diperluas ke `± 500` jika sempit), mengecualikan `characterId` pemain sendiri.
  - **Prioritas 2 (*Cold-Start Synthetic NPC Fallback*):** Jika `shadow_recordings` masih kosong (hari pertama rilis atau belum ada rekaman di JLPT tersebut), server otomatis menghasilkan profil **Shadow NPC deterministik** sesuai jenjang pangkat (*Kage Minarai* s.d. *Kage Aruji*, gender acak Kenji/Yuki, akurasi ~55%→90% dan kecepatan respons ~5.5d→2.2d bertingkat sesuai MMR). Arena Ranked dijamin selalu hidup 24 jam sejak menit pertama rilis.
  - Setiap match Ranked yang selesai minimal 5 ronde tanpa `suspiciousSpeedFlag` menyimpan rekaman `roundTimingsJson` milik pemain ke `shadow_recordings` (terbatas 200 rekaman terbaru per JLPT).
- **Instant Rematch:** Tombol **Tanding Ulang (1 Klik)** di layar hasil (khusus duel melawan pemain asli).

---

## 7. Sistem Pangkat Ranked, Lazy Reset WIB, Ekonomi & Honor Shop

### A. 6 Jenjang Pangkat (Terpisah per JLPT N5–N1)
| Pangkat | Kanji | Rentang MMR | Menang (Asli / Shadow) | Kalah (Asli / Shadow) |
| :--- | :---: | :---: | :---: | :---: |
| **1. Minarai** | 見習い | `0 – 299` | `+25` / `+15` | `-10` / `-10` *(min 0)* |
| **2. Genin** | 下忍 | `300 – 599` | `+25` / `+15` | `-15` / `-10` |
| **3. Chunin** | 中忍 | `600 – 999` | `+25` / `+15` | `-20` / `-10` |
| **4. Jonin** | 上忍 | `1000 – 1499` | `+25` / `+15` | `-20` / `-10` |
| **5. Shogun** | 将軍 | `1500 – 1999` | `+25` / `+15` | `-25` / `-10` |
| **6. Aruji** | 主 | `2000+` | `+25` / `+15` | `-25` / `-10` |

- **Bonus Win Streak:** `+5 MMR` tambahan jika *Win Streak* $\ge 3$ atau mengalahkan lawan berpangkat lebih tinggi.
- **Demotion Shield:** Saat naik pangkat baru, pemain mendapat pelindung **2 kekalahan pertama** di batas bawah MMR pangkat tersebut.
- **Siklus Reset Rp0 Tanpa Cron (*Lazy Period-Key Reset* WIB `UTC+7`):**
  - `src/lib/mp-ranking.ts` menghitung `weeklyPeriodKey` (ISO week dimulai **Senin 00:00 WIB**) dan `monthlyPeriodKey` (`YYYY-MM` dimulai **tanggal 1 00:00 WIB**).
  - Saat membaca Leaderboard (`GET /api/multiplayer/leaderboard`) atau memfinalisasi match (`/finalize`):
    - Jika `weeklyPeriodKey` baris berbeda dari minggu berjalan → `weeklyMmrGain` efektif = `0`.
    - Jika `monthlyPeriodKey` baris berbeda dari bulan berjalan → *Soft Reset* `mmr = Math.floor(mmr * 0.8)` diterapkan secara deterministik (nilai `peakMmr` tetap dipertahankan).
  - Tidak bergantung pada Vercel Cron atau Cloudflare Cron eksternal sehingga 100% kebal *missed cron*.

### B. Tabel Hadiah & Progresi Karakter
| Mode & Hasil | EXP | Koin | Honor Token | Syarat / Catatan |
| :--- | :---: | :---: | :---: | :--- |
| **Co-op Raid — Menang** | `60–120` | `40–80` | `25` | Skala N5→N1 (`60/75/90/105/120` EXP, `40/50/60/70/80` Koin); **2× Koin & Token** untuk *Daily First Clear* (berbasis tanggal WIB) |
| **Co-op Raid — Kalah** | `20–40` | `10–20` | `5` | Minimal 3 jawaban benar (anti-AFK) |
| **Co-op MVP Bonus** | — | — | `+10` | Maks 1 bonus MVP per pemain per match |
| **Versus Ranked — Menang** | `50–100` | `35–70` | `30` | Penuh vs pemain asli; `75%` dibulatkan vs *Shadow Opponent* |
| **Versus Ranked — Kalah** | `20–40` | `10–20` | `10` | Minimal 2 jawaban benar & tidak WO/DC |
| **Friendly Room (Kode)** | `25` | `10` | `0` | Tanpa MMR; maks **5× hadiah/hari** (berbasis `dailyResetDate` WIB) |

- **Sinkronisasi Level Up:** Penambahan EXP di `/finalize` wajib memakai fungsi murni `calculateExpAndLevelUp` dari `src/lib/combat.ts`. Bila karakter naik level dari EXP Multiplayer, `level`, `exp`, `maxHp`, `atk`, dan `def` di `characters` langsung bertambah persis seperti di Mode Petualangan.

### C. Honor Shop (100% Kosmetik) & Integrasi Lintas Aplikasi
- Katalog kosmetik (`title`, `frame`, `aura`, `emote_pack`) di-seed idempoten melalui `src/db/honor-shop-data.ts` + `src/db/seed.ts` (tidak memberi bonus ATK/DEF/HP sedikit pun).
- **Tampilan Lintas Aplikasi:**
  1. **Gelar (*Title*) & Bingkai Avatar (*Frame*):** Tampil di **seluruh layar Multiplayer** (Lobby, Arena HUD, Leaderboard, Match Summary) **dan** ikut tampil di **Hub Utama** (`src/app/hub/page.tsx` → `HubClient.tsx` + `CharacterAvatar.tsx` dengan props opsional `frameMeta`/`titleLabel`).
  2. **Warna Aura Tebasan (*Slash Aura Tint*):** Tampil di **PixiJS Multiplayer Arena** **dan** ikut mempercantik efek tebasan/kilau serangan karakter di **Adventure PixiJS** (`src/app/adventure/[jlptLevel]/page.tsx` → `AdventureClient.tsx` → `PixiStage.tsx` / `EntitySprite.ts`, props opsional `slashAuraColor`).
  3. **Paket Stiker Emote (*Emote Pack*):** Seluruh stiker dari paket yang sudah dibeli otomatis muncul di `EmoteBar` Multiplayer.
- **Sinkronisasi Fitur *Ubah Karakter*:** Leaderboard (`GET /api/multiplayer/leaderboard`) melakukan `INNER JOIN` ke `characters` + `LEFT JOIN` ke `character_mp_meta`/`honor_shop_items`, sehingga perubahan nama, gender (Kenji/Yuki), gelar, dan bingkai langsung tercermin real-time.

---

## 8. Kenyamanan UX, Audio, Koneksi & Standar Kualitas UI

- **Navigasi Hub Utama (`/hub`):** Menambahkan kartu/banner **Arena Multiplayer (Co-op Raid & 1v1 Versus)** di `HubClient.tsx` yang mengarah ke `/multiplayer`, dilengkapi ringkasan cepat Honor Token & pangkat tertinggi.
- **Grace Period Reconnect (15 Detik):** Jika WebSocket putus, slot pemain di Durable Object ditahan 15 detik agar klien dapat otomatis menyambung kembali (dengan tiket JWT segar) saat sinyal pulih atau halaman di-*refresh*.
- **Anti-Macet DC/AFK:**
  - Di Co-op: ronde tetap berjalan sesuai timer; pemain DC `> 15 detik` ditandai keluar dan sisa HP Boss turun $25\%$.
  - Di Versus: lawan yang DC `> 15 detik` atau *timeout* **2 ronde beruntun** langsung kalah WO.
- **Aba-aba & Ping:** Hitung mundur **`3 - 2 - 1 - HAJIME!`** sebelum ronde pertama + indikator ping (`ms`) di pojok HUD.
- **Quick Emotes (Tanpa Free-Text Chat):** 6 stiker bawaan (*"Yoroshiku!"*, *"Sugoi!"*, *"Gomen!"*, *"Ganbatte!"*, *"Maji ka?!"*, *"Otsukare!"*) + stiker tambahan dari *Emote Pack* Honor Shop, cooldown `2 detik`.
- **Kontrol & Audio Lokal:**
  - Grid tombol jawaban 2×2 besar di layar sentuh (*haptic feedback* opsional), shortcut keyboard **`1`–`4`** (jawab) dan **`Q/W/E`** (emote cepat) di Desktop.
  - Reuse `audioEngine` (`src/lib/audio.ts`) + `<AudioToggle />` eksisting: `bgm-boss` di Co-op Raid, `bgm-combat` di Versus, SFX (`attack`, `crit`, `hurt`, `victory`, `defeat`, `time_warning`, `buff`, `heal`), dan suara karakter Kenji/Yuki lokal tanpa aset eksternal.
- **Kepatuhan Audit UI Aruji Quest:**
  - Seluruh dialog/modal memakai `<Modal>` dari `src/components/ui/Modal.tsx` (zero `fixed inset-0` manual).
  - Seluruh komponen client yang melakukan mutasi API memakai `isSubmittingRef = useRef(false)` di atas seluruh early return.
  - Seluruh `input`/`select`/`textarea` memiliki label aksesibel (`htmlFor`/`id`, `aria-label`, atau pembungkus `<label>`).
  - Maksimal **1 konteks PixiJS aktif** per halaman, diimpor lewat `next/dynamic(..., { ssr: false })` dengan cleanup Strict Mode ketat (`app.destroy(true, { children: true, texture: false })`).

---

## 9. Rencana Eksekusi Bertahap (Tahap 6A → 6B → 6C → 6D)

### Tahap 6A — Fondasi DB, Keamanan S2S, Bank Soal N2/N1 & Co-op Boss Raid
- [x] **Task 6A.1 — Skema DB, Seed N2/N1 & Honor Shop, Isolasi Monorepo:**
  - Tambahkan 6 tabel multiplayer ke `src/db/schema.ts`, jalankan `bun run db:push`.
  - Tambahkan `src/db/questions/n2.ts` (+15 soal MCQ N2), `src/db/questions/n1.ts` (+15 soal MCQ N1), dan `src/db/honor-shop-data.ts` ke `src/db/seed-data.ts` + `src/db/seed.ts`; verifikasi `bun run db:seed` idempoten 2×.
  - Perbarui `tsconfig.json` (exclude `mp-server`), `.vercelignore`, `.gitignore`, dan `biome.json`.
- [x] **Task 6A.2 — Guard HMAC S2S, Penyelarasan Audit Gate & API Fondasi Next.js:**
  - Buat `src/lib/mp-internal-guard.ts`, `src/lib/mp-ticket.ts`, `src/lib/mp-questions.ts`, `src/lib/mp-raid-rotation.ts`, `src/lib/mp-ranking.ts`, dan `src/lib/mp-service.ts` beserta unit test `bun:test`.
  - Perbarui `scripts/audit-route-auth.ts`, `scripts/audit-route-guard.ts`, dan `scripts/audit-anti-cheat.ts` untuk mengenali `requireInternalMultiplayerHmac` khusus rute `/api/internal/multiplayer/*` serta memperketat pengecekan secret & store.
  - Buat API: `POST /api/multiplayer/ticket`, `POST /api/internal/multiplayer/questions`, `POST /api/internal/multiplayer/finalize`, dan `POST /api/multiplayer/save-mistakes` (integrasi FSRS `srs_cards`).
- [x] **Task 6A.3 — Cloudflare Worker `mp-server/` & `CoopRaidRoom`:**
  - Inisialisasi `mp-server/` (`wrangler.toml`, `tsconfig.json`, `package.json`, `src/index.ts`, `src/lib/{combat,security,room-code}.ts`, `src/types.ts`) dengan Origin whitelist, JWT verify, single-session kick, payload cap 2 KB, rate limit, dan WebSocket Hibernation.
  - Implementasi `CoopRaidRoom` DO (lobby 2–4 pemain, scaling HP/ATK & HP Boss, All-Out Slash, Enrage Shield, Cheer & Revive, Onigiri/Time Scroll tim, reconnect 15d, anti-DC `-25%` HP Boss, finalize HMAC) + unit test combat/room.
- [x] **Task 6A.4 — UI Lobby Co-op, PixiJS Multi-Player Raid Stage & Match Summary:**
  - Tambahkan pintu masuk Arena Multiplayer di `HubClient.tsx`.
  - Bangun `/multiplayer` (Lobby Buat Party 6 karakter, Link Undang, Public Party), `/multiplayer/coop/[code]`, `useMultiplayerStore.ts`, `MultiplayerPixiStage.tsx` (2–4 karakter vs Raid Boss), `CoopHUD.tsx`, `EmoteBar.tsx`, dan `MatchSummaryModal.tsx` (tombol 1-klik *"Masukkan ke Grimoire FSRS"*).

### Tahap 6B — Versus 1v1 Arena, Ranked MMR & Shadow Opponent (Cold Start)
- [x] **Task 6B.1 — `Matchmaker` DO, `VersusRoom` DO & Engine Shadow Opponent:**
  - Implementasi `Matchmaker` DO di `mp-server/` (antrean Ranked per JLPT `N5–N1`, anti-win-trading maks 2×/jam, daftar Public Party Co-op, pemicu Shadow setelah 15 detik).
  - Implementasi `VersusRoom` DO (Ranked equalized stats + Friendly Room modifiers, *Speed Clash*, *Parry Counter*, *Sudden Pressure* ronde 8+, *Streak Overdrive*, *Sudden Death*, WO DC/timeout 2×, *Instant Rematch*).
  - Implementasi `POST /api/internal/multiplayer/ghost` & `mp-server/src/lib/ghost.ts` (ambil `shadow_recordings` + *Cold-Start Synthetic NPC Fallback* + penyimpanan & pruning maks 200 rekaman/JLPT saat finalize) + unit test.
- [x] **Task 6B.2 — UI Versus 1v1 Mirror Arena & Transisi Pangkat Ranked:**
  - Perluas `MultiplayerPixiStage.tsx` untuk mode 1v1 Mirror (`scale.x = -1`, efek *Overdrive*, clash & parry).
  - Bangun tab Versus di `/multiplayer` (Antrean Ranked per JLPT + Buat/Gabung Friendly Room), `/multiplayer/versus/[code]`, `VersusHUD.tsx`, layar transisi kenaikan pangkat (*Minarai → Aruji*), dan tombol *Tanding Ulang*.

### Tahap 6C — Leaderboard WIB, Honor Shop Lintas Aplikasi & Custom Kana/Kanji Picker
- [ ] **Task 6C.1 — Leaderboard Mingguan (WIB) & All-Time:**
  - Buat `GET /api/multiplayer/leaderboard` (join `characters` + `character_mp_meta` + *Lazy Period-Key Reset* WIB, dengan batas `.limit(50)`).
  - Bangun halaman `/multiplayer/leaderboard` (filter JLPT `N5–N1`, tab Mingguan WIB & All-Time, badge pangkat, gelar & bingkai avatar).
- [ ] **Task 6C.2 — Honor Shop Kosmetik & Integrasi Lintas Aplikasi:**
  - Buat `GET/POST/PATCH /api/multiplayer/shop` (transaksi atomik potong `honorTokens` + insert `character_cosmetics`, equip/unequip `title`/`frame`/`aura`).
  - Bangun halaman `/multiplayer/shop` (`HonorShopClient.tsx`, pratinjau langsung bingkai, gelar, warna aura, dan stiker emote).
  - Integrasikan *Title* & *Frame* ke `src/app/hub/page.tsx` + `HubClient.tsx` + `CharacterAvatar.tsx`, serta *Slash Aura Tint* ke `src/app/adventure/[jlptLevel]/page.tsx` + `AdventureClient.tsx` + `PixiStage.tsx` / `EntitySprite.ts`.
- [ ] **Task 6C.3 — Custom Kana/Kanji Picker (Co-op Boss Raid & Friendly Duel):**
  - Buat `GET /api/multiplayer/picker-data` (`lessons`, `lesson_progress`, leech `srs_cards`, dan `practice_decks` milik Host; zero `correctIndex`).
  - Perluas `mp-questions.ts` & `/api/internal/multiplayer/questions` dengan `customLessonIds?: string[]` (100% ketat hanya dari huruf pilihan Host; variasi arah dinamis + soal statis tertaut `lessonId`).
  - Perbarui `mp-server/` (`CoopRaidRoom.ts`, `VersusRoom.ts`, `types.ts`, payload cap `16 KB` khusus pesan konfigurasi Host `UPDATE_CONFIG` / `UPDATE_FRIENDLY_CONFIG`) dan aturan hadiah latihan `5–14 huruf` (`50%` EXP & Koin, `0` Honor Token, tanpa konsumsi *Daily First Clear*) di `mp-ranking.ts` & `mp-service.ts`.
  - Buat komponen bersama `<MultiplayerLessonPickerModal>` memakai `<Modal>` (preset *Pilih Semua*, *Sudah Hafal*, *Belum Hafal*, *Sedang Dipelajari*, *Leech SRS*, *Baris Gojūon*, *8 Tema Kanji*, *Impor Deck `/practice`*, *Bersihkan*) dan tampilkan badge status filter secara transparan di Lobby Co-op & Friendly Duel.
- [x] **Task 6C.4 — Verifikasi Kualitas Menyeluruh Tahap 6C:**
  - Verifikasi penuh Next.js: `bun run db:push`, `bun run db:seed` (2× idempoten), `bun run check` (Biome + `tsc --noEmit` + seluruh `bun test` + `6/6 audit:all` + `next build`).
  - Verifikasi `mp-server/`: `typecheck`, unit test combat/ghost/security, dan uji lokal `wrangler dev` + `bun run dev`.

### Tahap 6D — Ekspansi Bank Soal 1.000 Soal (200 MCQ Non-Rage per JLPT N5–N1)
- [x] **Task 6D.1 — Ekspansi JLPT N5 ke 200 MCQ Non-Rage:** `40` Kana, `55` Kanji, `55` Kosakata, `50` Tata Bahasa.
- [x] **Task 6D.2 — Ekspansi JLPT N4 ke 200 MCQ Non-Rage:** `65` Kanji dalam konteks, `70` Kosakata, `65` Tata Bahasa.
- [x] **Task 6D.3 — Ekspansi JLPT N3 ke 200 MCQ Non-Rage:** `65` Kanji dalam konteks, `70` Kosakata, `65` Tata Bahasa.
- [x] **Task 6D.4 — Ekspansi JLPT N2 ke 200 MCQ Non-Rage:** `65` Kanji dalam konteks, `70` Kosakata, `65` Tata Bahasa.
- [x] **Task 6D.5 — Ekspansi JLPT N1 ke 200 MCQ Non-Rage & Verifikasi Akhir:** `65` Kanji dalam konteks, `70` Kosakata, `65` Tata Bahasa; perbarui `src/db/seed-data.test.ts` (nol duplikat & `>= 200`/level), jalankan `bun run db:seed` 2× idempoten & `bun run check`.

---

## 10. Checklist Deploy Produksi (Setelah Implementasi Selesai)

1. **Database Turso:** Jalankan `bun run db:push` dan `bun run db:seed` terhadap Turso produksi agar 6 tabel baru, +30 soal MCQ N2/N1, dan katalog Honor Shop aktif.
2. **Cloudflare Workers (`mp-server/`):**
   - Set secret: `wrangler secret put MULTIPLAYER_SECRET`, `wrangler secret put APP_ORIGIN`, `wrangler secret put VERCEL_APP_URL`.
   - Jalankan `wrangler deploy` dari direktori `mp-server/` (gunakan custom domain `mp.aruji-quest.web.id` atau subdomain `*.workers.dev`).
3. **Vercel Environment Variables:**
   - Tambahkan `MULTIPLAYER_SECRET` (identik dengan Cloudflare), `APP_ORIGIN`, dan `NEXT_PUBLIC_MP_WS_URL`, lalu redeploy.
