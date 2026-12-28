# PHASE-6-MULTIPLAYER: Co-op Boss Raid & 1v1 Versus Arena (Aruji Quest)

> **Konteks:** Dokumen ini adalah spesifikasi eksekusi Fase 6 untuk **Aruji Quest (`aruji-quest.web.id`)**. Baca bersama `docs/PRD-MASTER.md` dan `docs/PROGRESS.md` sebelum mulai menulis kode.
> **Prinsip Utama:** 100% *Server-Authoritative*, Rp0 (*Free-Tier Friendly*), adil (*Non-Pay-to-Win*), aman dari cheat/spam, dan terintegrasi mulus dengan progres belajar Dojo (`learning_history`).

---

## 1. Arsitektur Hybrid Rp0 (Vercel + Cloudflare + Turso)

Karena hosting utama berjalan di **Vercel Free Tier** (serverless, tidak mendukung WebSocket persisten), sistem multiplayer dibagi menjadi dua peran terpisah dalam **1 repositori GitHub yang sama**:

1. **Vercel (Next.js App Router + Drizzle/Turso):**
   - Menangani UI React, PixiJS v8, Auth, profil karakter, Leaderboard, Honor Shop, dan database permanen Turso.
   - Menerbitkan **Tiket WebSocket (Short-Lived JWT)** bagi user yang sudah login.
   - Menyediakan endpoint internal `/api/internal/multiplayer/finalize` untuk mencatat hasil akhir *match* ke Turso (cukup **1x write per match**).
2. **Cloudflare Workers + SQLite-backed Durable Objects (Free Plan):**
   - Bertindak sebagai *Real-Time Room Server* (wasit arena) yang menyimpan *state* pertandingan di memori.
   - Mengelola WebSocket (*WebSocket Hibernation*), timer ronde, validasi jawaban (`correctIndex` rahasia), kalkulasi HP/damage, *broadcast* animasi & emote, serta *matchmaking*.

```text
[Browser: aruji-quest.web.id (Next.js + PixiJS v8)]
        │                                 │
        │ 1. Minta Tiket JWT (HTTPS)      │ 2. Koneksi WebSocket (WSS + Tiket)
        ▼                                 ▼
[Vercel: Next.js + Turso DB] ◄──── [Cloudflare Workers + Durable Objects]
        ▲                                 │
        └── 3. POST /api/internal/multiplayer/finalize (HMAC + matchId) ──┘
```

### Struktur Folder Tambahan
```text
/
├── docs/
│   └── PHASE-6-MULTIPLAYER.md
├── mp-server/                    # Cloudflare Worker + Durable Objects (Deploy terpisah)
│   ├── src/
│   │   ├── index.ts              # Router Worker, Origin Check, JWT Verify
│   │   ├── rooms/
│   │   │   ├── CoopRaidRoom.ts   # Durable Object: Co-op Boss Raid (2-4 pemain)
│   │   │   ├── VersusRoom.ts     # Durable Object: 1v1 Arena Duel
│   │   │   └── Matchmaker.ts     # Durable Object: Antrean Ranked per JLPT + Public Party List
│   │   ├── lib/
│   │   │   ├── combat.ts         # Rumus damage Co-op & Versus (server-authoritative)
│   │   │   ├── security.ts       # Verifikasi JWT & penandatanganan HMAC finalize
│   │   │   └── ghost.ts          # Engine simulasi Shadow/Ghost Opponent
│   │   └── types.ts              # Kontrak event WebSocket Client <-> Server
│   ├── wrangler.toml
│   └── package.json
└── src/
    ├── app/
    │   ├── multiplayer/          # Halaman Lobby, Co-op, Versus, Leaderboard, Honor Shop
    │   └── api/
    │       ├── multiplayer/
    │       │   ├── ticket/       # POST: Generate Short-Lived JWT untuk WS
    │       │   ├── leaderboard/  # GET: Leaderboard Mingguan & All-Time per JLPT
    │       │   └── shop/         # GET/POST: Honor Shop kosmetik
    │       └── internal/
    │           └── multiplayer/
    │               ├── questions/ # POST (HMAC): Tarik 10-15 soal acak untuk Room
    │               ├── ghost/     # POST (HMAC): Ambil profil & rekaman Shadow Opponent
    │               └── finalize/  # POST (HMAC): Simpan hasil match, MMR, EXP, Koin, SRS
    ├── components/multiplayer/   # RoomLobby, CoopHUD, VersusHUD, EmoteBar, MatchSummary
    ├── game/multiplayer/         # PixiJS v8 Arena Renderer (Multi-player & 1v1 Mirror)
    └── stores/useMultiplayerStore.ts
```

### Environment Variables Wajib
- **Di Vercel & Cloudflare (Nilai Harus Identik, Tanpa `NEXT_PUBLIC_`):**
  - `MULTIPLAYER_SECRET`: Kunci rahasia acak (minimal 32 byte hex) untuk JWT & HMAC-SHA256.
  - `APP_ORIGIN`: `https://aruji-quest.web.id` (plus `http://localhost:3000` di dev).
- **Di Vercel (Publik untuk Client):**
  - `NEXT_PUBLIC_MP_WS_URL`: Alamat WSS Cloudflare Worker (misal `wss://mp.aruji-quest.web.id` atau `wss://aruji-quest-mp.<akun>.workers.dev`).

---

## 2. Skema Database Tambahan (Drizzle ORM + SQLite/Turso)

Tambahkan tabel berikut ke `src/db/schema.ts` tanpa merusak tabel Fase 1–4:

1. **`multiplayer_ranks`** *(Unique: `characterId` + `jlptLevel`)*
   - `id` (TEXT PK), `characterId` (TEXT FK -> `characters.id`), `jlptLevel` (TEXT: `'N5'..'N1'`)
   - `mmr` (INTEGER default 0), `peakMmr` (INTEGER default 0), `weeklyMmrGain` (INTEGER default 0)
   - `wins` (INTEGER default 0), `losses` (INTEGER default 0), `winStreak` (INTEGER default 0)
   - `demotionShieldLeft` (INTEGER default 0)
   - `updatedAt` (INTEGER)
2. **`character_mp_meta`** *(1-to-1 dengan `characters`)*
   - `characterId` (TEXT PK FK -> `characters.id`)
   - `honorTokens` (INTEGER default 0)
   - `equippedTitleId` (TEXT nullable), `equippedFrameId` (TEXT nullable), `equippedAuraId` (TEXT nullable)
   - `dailyRaidFirstClearAt` (INTEGER nullable), `dailyFriendlyRewardCount` (INTEGER default 0), `dailyResetDate` (TEXT: `'YYYY-MM-DD'`)
3. **`multiplayer_matches`** *(Idempotency & Riwayat Match)*
   - `id` (TEXT PK — `matchId` unik dari Cloudflare, mencegah klaim hadiah ganda)
   - `mode` (TEXT: `'coop_raid' | 'versus_ranked' | 'versus_friendly'`)
   - `jlptLevel` (TEXT), `resultSummaryJson` (TEXT), `createdAt` (INTEGER)
4. **`shadow_recordings`** *(Data Ghost Opponent agar Arena 1v1 aktif 24 jam)*
   - `id` (TEXT PK), `characterId` (TEXT FK), `characterName` (TEXT), `gender` (TEXT)
   - `jlptLevel` (TEXT), `mmrSnapshot` (INTEGER), `equippedCosmeticsJson` (TEXT)
   - `roundTimingsJson` (TEXT — array `{ correct: boolean, answerMs: number }` dari match asli)
   - `createdAt` (INTEGER)
5. **`honor_shop_items`** & **`character_cosmetics`**
   - `honor_shop_items`: `id`, `name`, `type` (`'title' | 'frame' | 'aura' | 'emote_pack'`), `priceTokens` (INTEGER), `assetMetaJson` (TEXT)
   - `character_cosmetics`: `id`, `characterId`, `itemId`, `unlockedAt` (INTEGER)

---

## 3. Keamanan, Anti-Cheat, & Proteksi Kuota

1. **Tiket WebSocket Singkat (JWT HMAC-SHA256):**
   - Berlaku maksimal **60 detik**, hanya memuat data non-sensitif: `{ userId, characterId, name, gender, level, atk, cosmetics, iat, exp }`.
   - Cloudflare memverifikasi tanda tangan dan masa berlaku tiket sebelum menerima koneksi WebSocket.
2. **Zero-Trust Client (Kunci Jawaban Rahasia):**
   - `correctIndex` dan `explanation` hanya disimpan di memori Durable Object Cloudflare.
   - Klien hanya menerima `{ roundId, prompt, subPrompt, options, timeLimitMs }` dan mengirim `{ roundId, selectedIndex }`. Jawaban benar baru dibuka pada fase `ROUND_REVEAL`.
3. **Finalisasi Skor Bertanda Tangan (Cloudflare → Vercel):**
   - Endpoint `/api/internal/multiplayer/*` wajib memverifikasi header `X-MP-Timestamp` (tolak jika selisih $> 30$ detik) dan `X-MP-Signature` (`HMAC-SHA256(timestamp + "." + rawBody, MULTIPLAYER_SECRET)`).
   - Wajib cek `matchId` di tabel `multiplayer_matches` sebelum menambah EXP/Koin/Token/MMR (*idempotency*).
4. **Anti-Bot & Anti-Farming:**
   - **1 Jawaban per `roundId`:** Kiriman duplikat dari pemain yang sama di ronde yang sama diabaikan.
   - **Deteksi Kecepatan Mustahil:** Jawaban benar di bawah `< 300 ms` secara beruntun ($\ge 3$ ronde) otomatis mencabut bonus *Critical* dan memberi *shadow flag* di log.
   - **Anti-Win-Trading:** *Friendly Room* tidak memberi MMR & dibatasi maks **5x hadiah/hari**. Di *Ranked*, cegah dua akun yang sama bertemu lebih dari 2x dalam 1 jam.
5. **Proteksi Kuota Gratisan:**
   - **Origin Whitelist:** Tolak koneksi WebSocket dengan `Origin` di luar `APP_ORIGIN`.
   - **1 Koneksi Aktif per Akun:** Membuka tab baru otomatis memutus koneksi WebSocket lama.
   - **Rate Limit & Payload Cap:** Tolak payload WS $> 2\text{ KB}$, batas buat room maks `3 room/menit/akun`, cooldown emote `2 detik`, kode room 6 karakter acak via `crypto.getRandomValues` (tanpa karakter ambigu `0/O/1/I/L`), dan *auto-destroy* room kosong/idle $> 3$ menit.

---

## 4. Spesifikasi Mode Co-op (Boss Raid 2–4 Pemain)

- **Visual PixiJS v8:** 2–4 karakter (Kenji/Yuki) berbaris di sisi kiri menghadapi 1 *Raid Boss* besar di sisi kanan.
- **Lobby:** Buat Party (Kode 6 karakter + tombol **Salin Link Undang**) atau gabung lewat tab **Public Party**. Host memilih level JLPT (`N5–N1`) dan kategori (`Campuran`, `Kana`, `Kanji`, `Kosakata`).
- **Normalisasi Stat (*Soft Scaling*):**
  $$\text{HP}_{\text{Raid}} = 100 + \min(40,\ \text{level} \times 2)$$
  $$\text{ATK}_{\text{Raid}} = 20 + \min(10,\ \lfloor \text{level} / 3 \rfloor) + \lfloor 0.5 \times \text{WeaponATK} \rfloor$$
- **Scaling HP Boss Dinamis:**
  $$\text{HP}_{\text{Boss}} = N_{\text{pemain}} \times 180 \times \text{Faktor}_{\text{JLPT}}$$
  Dengan $\text{Faktor}_{\text{JLPT}}$: `N5 = 1.0`, `N4 = 1.1`, `N3 = 1.2`, `N2 = 1.3`, `N1 = 1.4`. Jika ada pemain DC permanen, sisa HP Boss otomatis dikurangi $25\%$.
- **Mekanik Pertarungan (Target 7–9 Ronde):**
  - **Timer:** 10 detik (N5–N3), 12 detik (N2–N1).
  - **Damage:** Benar normal $= 1.0 \times \text{ATK}_{\text{Raid}}$; benar cepat (sisa waktu $\ge 70\%$) $= \text{Critical } 1.5 \times \text{ATK}_{\text{Raid}}$.
  - **Team Combo (*All-Out Slash*):** Jika semua pemain yang masih hidup menjawab benar di ronde yang sama, semua serangan ronde itu mendapat **$+35\%$ bonus damage** + animasi tebasan serempak.
  - **Boss Counter-Attack:** Salah / *timeout* langsung terkena **25 damage**.
  - **Boss Enrage ($\text{HP Boss} < 50\%$):** Boss memasang *Shield* selama 2 ronde (damage masuk $-30\%$); perisai pecah seketika jika minimal 2 pemain mencetak *Critical Hit* di ronde yang sama.
  - **Mode Semangat (*Cheer & Revive*):** Pemain dengan HP 0 tetap menjawab soal—setiap benar memberi *buff* `$+15\%$ ATK` ke tim, dan **2x benar** membangkitkan karakter kembali dengan **40 HP**.
  - **Item Shop:** Maksimal **2 item per pemain per Raid** (*Onigiri* = `+25 HP` seluruh tim; *Time Scroll* = `+3 detik` seluruh tim).
- **Retensi Co-op:** Rotasi *Raid Boss* mingguan (*Kana Slime King*, *Kanji Oni*, *Shogun N3*) dan predikat akhir match (*Top Damage*, *Tangan Kilat*, *Sensei 100%*, *Penyelamat Tim*).

---

## 5. Spesifikasi Mode Versus (1v1 Arena Duel)

- **Visual PixiJS v8:** Karakter pemain di kiri, lawan di kanan (memakai *Texture Atlas* Kenji/Yuki dengan `scale.x = -1`).
- **Dua Jalur Duel:**
  - **Ranked Arena:** Dipisah ketat per JLPT (`N5–N1`), *equalized stats* (**HP 100, ATK 20, DEF 0**), tanpa Item Shop.
  - **Friendly Duel (Room Kode):** Bebas atur JLPT, jumlah ronde, timer, dan *Modifier* (*Sudden Death*, *Blitz 5s*, *Kanji Only*).
- **Mekanik *Speed Clash* (Maks 10 Ronde + *Sudden Death*):**
  - **1 Benar, 1 Salah/Timeout:** Pemain benar menyerang **20 dmg** (**30 dmg** jika Critical $\ge 70\%$ waktu); lawan kena *stun*.
  - **Keduanya Benar (*Speed Clash*):** Pemain lebih cepat menyerang **20 dmg** (**30 dmg** Critical); pemain lebih lambat membalas (*Parry Counter*) **10 dmg**.
  - **Keduanya Salah/Timeout:** *Double Miss* (0 dmg); mulai ronde 8+, keduanya kena **-10 HP** (*Sudden Pressure*).
  - **Streak Overdrive:** Benar **3 ronde berturut-turut** menyalakan aura karakter di PixiJS dan memberi **`+5` bonus damage** per serangan selama rentetan aktif.
  - **Penentuan Akhir:** Jika hingga ronde 10 keduanya hidup, HP tertinggi menang. Jika seri, masuk **1 Ronde *Sudden Death***.
- **Shadow / Ghost Opponent (Anti-Sepi):**
  - Jika antrean Ranked tidak menemukan lawan asli dalam **15 detik**, *Matchmaker* otomatis memasangkan pemain melawan *Shadow Opponent* yang diambil dari `shadow_recordings` di rentang MMR serupa.
- **Instant Rematch:** Tombol **Tanding Ulang (1 Klik)** di layar hasil (khusus duel melawan pemain asli).

---

## 6. Sistem Pangkat Ranked & Ekonomi Hadiah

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
- **Demotion Shield:** Saat naik pangkat baru, pemain mendapat pelindung **2 kekalahan pertama** di batas bawah MMR.
- **Siklus Reset:** Leaderboard Mingguan reset tiap **Senin 00:00 WIB**; *Soft Reset* Bulanan (MMR $-20\%$) tiap tanggal 1.

### B. Tabel Hadiah & Honor Shop (Non-Pay-to-Win)
| Mode & Hasil | EXP | Koin | Honor Token | Syarat / Catatan |
| :--- | :---: | :---: | :---: | :--- |
| **Co-op Raid — Menang** | `60–120` | `40–80` | `25` | Skala N5→N1; **2x Koin & Token** untuk *Daily First Clear* |
| **Co-op Raid — Kalah** | `20–40` | `10–20` | `5` | Minimal 3 jawaban benar (anti-AFK) |
| **Co-op MVP Bonus** | — | — | `+10` | Maks 1 bonus MVP per pemain per match |
| **Versus Ranked — Menang** | `50–100` | `35–70` | `30` | Penuh vs asli; 75% vs *Shadow Opponent* |
| **Versus Ranked — Kalah** | `20–40` | `10–20` | `10` | Minimal 2 jawaban benar & tidak sengaja DC |
| **Friendly Room (Kode)** | `25` | `10` | `0` | Tanpa MMR; maks **5x hadiah/hari** |

- **Honor Shop (100% Kosmetik):** Gelar (*Title*), Bingkai Avatar (*Frame*), Warna Aura Tebasan PixiJS (*Slash Trail Tint*), dan Paket Stiker Emote.
- **Sinkronisasi Belajar (Dojo):** Layar akhir menampilkan semua soal yang salah dijawab + penjelasan + tombol 1-klik **"Masukkan ke Daftar Latihan Dojo"** (menyimpan ke `learning_history` SRS).

---

## 7. Kenyamanan UX, Koneksi, & Fair Play

- **Grace Period Reconnect (15 Detik):** Jika WebSocket putus, status pemain ditahan 15 detik agar bisa otomatis tersambung kembali saat sinyal pulih atau halaman di-*refresh*.
- **Anti-Macet DC/AFK:** Di Co-op, ronde tetap berjalan sesuai timer dan sisa HP Boss turun $25\%$ jika ada yang DC permanen. Di Versus, lawan yang DC $> 15$ detik atau *timeout* 2 ronde beruntun langsung kalah WO.
- **Aba-aba & Ping:** Hitung mundur **`3 - 2 - 1 - HAJIME!`** sebelum ronde pertama + indikator ping (`ms`) di pojok layar.
- **Quick Emotes (Tanpa Free-Text Chat):** 6–8 tombol stiker cepat (*"Yoroshiku!"*, *"Sugoi!"*, *"Gomen!"*, *"Ganbatte!"*, *"Maji ka?!"*, *"Otsukare!"*) dengan cooldown 2 detik.
- **Kontrol Nyaman:** Grid tombol jawaban 2×2 besar di HP (*haptic feedback* halus), shortcut keyboard **`1`–`4`** (jawab) dan **`Q/W/E`** (emote) di Desktop, plus tombol cepat *Mute BGM* & *Mute SFX* di arena.

---

## 8. Rencana Eksekusi Bertahap (Antigravity Tasks)

### Tahap 6A — Fondasi Server, Keamanan, & Co-op Boss Raid
- [ ] Tambah skema DB multiplayer di `src/db/schema.ts` & jalankan migrasi Drizzle ke SQLite/Turso.
- [ ] Buat API Next.js: `/api/multiplayer/ticket` (JWT) dan `/api/internal/multiplayer/{questions,finalize}` (HMAC + Idempotency).
- [ ] Inisialisasi `mp-server/` (Cloudflare Workers + Durable Objects) dengan `Origin` check, verifikasi JWT, dan `CoopRaidRoom`.
- [ ] Bangun UI Lobby Co-op (Buat Party Kode 6 Karakter, Link Undang, Public Party), PixiJS Multi-Player Raid Stage, Quick Emotes, dan layar Ringkasan + tombol *"Simpan ke Dojo"*.

### Tahap 6B — Versus 1v1 Arena, Ranked MMR, & Shadow Opponent
- [ ] Implementasi `Matchmaker` dan `VersusRoom` di `mp-server/` (Friendly Room + Ranked per JLPT, *Speed Clash*, *Streak Overdrive*, *Sudden Death*, *Instant Rematch*).
- [ ] Implementasi `/api/internal/multiplayer/ghost` dan engine `shadow_recordings` untuk *Shadow Opponent* otomatis jika antrean $> 15$ detik.
- [ ] Bangun PixiJS 1v1 Mirror Arena (`scale.x = -1`), HUD Ranked, animasi *Overdrive*, dan transisi kenaikan pangkat (*Minarai → Aruji*).

### Tahap 6C — Retensi, Leaderboard, & Honor Shop
- [ ] Bangun halaman Leaderboard Mingguan & All-Time per JLPT (`/multiplayer/leaderboard`).
- [ ] Bangun **Honor Shop** kosmetik (*Title*, *Frame*, *Slash Aura Tint*, *Emote Pack*) beserta integrasi efek aura di PixiJS v8.
- [ ] Tambahkan Rotasi Raid Boss Mingguan, *Daily First Clear Bonus*, serta pengujian *reconnect* 15 detik, *rate limit*, dan `npm run build` bebas error.