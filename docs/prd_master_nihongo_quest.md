# PRD-MASTER: Aruji Quest (主クエスト)

> **Identitas Produk:**
> - **Nama Resmi:** Aruji Quest (主クエスト — *Master's Quest*, membawa inisial **A-R-J**)
> - **Tagline:** *"Langkah demi Langkah Menuju Master Nihongo."*
> - **Studio / Creator:** Built by Arjunior (ARJ Studio)
> - **Repo / DB Slug:** `aruji-quest` / `aruji-quest.db`

---

## 1. Visi & Ringkasan Produk
**Aruji Quest** adalah game web app bergenre *2D Side-Scrolling Runner RPG* untuk belajar bahasa Jepang dari tingkat dasar (Hiragana/Katakana) hingga JLPT N5–N1. Pemain dapat belajar huruf dan trik hafal cepat di **Menu Pembelajaran (Dojo)**, lalu menguji pemahamannya di **Mode Petualangan (Adventure)** bersama 4 karakter Hero (**Kenji** · Pendekar Pedang, **Yuki** · Penjelajah/Kunoichi, **Ryuji** · Petarung Tangan Kosong, dan **Hana** · Onmyouji Chibi) dengan mengalahkan monster dan melewati jalan pintas melalui kuis pilihan ganda berbatas waktu.

### Prinsip Desain Utama
- **Tidak Langsung Masuk Pertarungan:** Setelah login & membuat karakter, pemain selalu masuk ke **Hub Utama (Base Camp)** dengan pilihan jelas: *Pembelajaran (Dojo)*, *Petualangan (Adventure)*, dan *Riwayat / Save-Load*.
- **Satu Karakter, Bebas Pindah Tingkatan:** 1 karakter milik user dapat berpindah bebas antar tingkatan **N5, N4, N3, N2, N1**. Level/EXP/Stats bersifat global milik karakter, sedangkan posisi *Stage* dan *Checkpoint* tersimpan terpisah per tingkatan JLPT.
- **Modern, Ringan & Modular:** Menggunakan **PixiJS v8** (WebGPU/WebGL) untuk rendering 2D super cepat tanpa beban engine fisika berat, serta dipecah menjadi 4 fase implementasi independen agar eksekusi di Antigravity presisi dan hemat token.

---

## 2. Tech Stack & Dependencies
| Layer | Teknologi | Keterangan |
| :--- | :--- | :--- |
| **Runtime & Tooling** | Bun 1.5 + Biome + `bun:test` | Package manager, formatter/linter (`biome.json`), dan test runner cepat. |
| **Framework** | Next.js 16 (App Router) + React 19 + TypeScript | Fullstack monorepo (UI + API Route Handlers). |
| **Styling & Animasi UI** | Tailwind CSS v4 + Framer Motion (`motion`) | Dark Theme RPG Jepang, modal kuis, efek *shake/hit*, halaman Dojo. |
| **2D Game Renderer** | **PixiJS v8 (`pixi.js`)** | Kanvas 2D WebGPU/WebGL (`Application`, `TilingSprite` untuk parallax, `AnimatedSprite`, `Assets.load()`). Dibungkus `"use client"` + `next/dynamic(..., { ssr: false })`. |
| **State Bridge** | Zustand | Sinkronisasi state real-time antara React UI (kuis, HP, timer) dan PixiJS v8 via `useGameStore.subscribe()`. |
| **Database** | SQLite (dev) / Turso libSQL (prod) | Driver `@libsql/client`. Lokal: `file:./aruji-quest.db`, Produksi: Turso URL + Auth Token. |
| **ORM** | Drizzle ORM (`drizzle-kit`) | Type-safe schema, migrasi, dan seeding. |
| **Autentikasi** | Better Auth + Drizzle Adapter (`nextCookies`) | Email + Password (`/api/auth/[...all]`), siap Google OAuth di fase akhir. |
| **Audio (Fase 4)** | Howler.js + Web Speech API | SFX pertarungan, BGM (termasuk tempo Boss Rage `1.12×`), dan pelafalan audio bahasa Jepang (`ja-JP`). |
| **SRS Engine (Fase 7)** | `ts-fsrs` (FSRS) | Penjadwalan ulang 4 level ala AnkiDroid (*Again / Hard / Good / Easy*) per kombinasi materi dan arah soal. |
| **Multiplayer Server (Fase 6)** | Cloudflare Workers + Durable Objects | Server WebSocket real-time *server-authoritative* (`mp-server/`) dengan WebSocket Hibernation & autentikasi JWT/HMAC S2S. |

---

## 3. Struktur Folder Proyek
```text
/
├── docs/
│   ├── prd_master_nihongo_quest.md                  # Dokumen ini (Single Source of Truth)
│   ├── phase_1_foundation_auth_hub.md               # Auth, Karakter (Kenji/Yuki), Hub, DB Schema & Seed
│   ├── phase_2_core_game_loop_combat.md             # PixiJS v8, Combat, Shortcut, Checkpoint, Save/Load
│   ├── phase_3_learning_dojo_smart_history.md       # Pembelajaran Kana/Kanji, Trik Hafal, Kanvas Tulis, Riwayat
│   ├── phase_4_rpg_polish_audio_content_scaling.md  # Boss Battle, Shop/Item, Audio, Bulk Question Importer
│   ├── phase_6_multiplayer_specification.md         # Final PRD Multiplayer (Co-op Raid, 1v1 Versus, Ranked, Honor Shop)
│   ├── phase_7_practice_fsrs_modes_boss_rage.md     # Practice Arena, SRS 4 Level FSRS, Multi-Arah & Boss Rage
│   ├── phase_8_heroes_skills_goals_onboarding.md    # 4 Hero & Sprite Jurus, Skill Tulis Huruf KanjiVG, Target/Misi Duolingo, Bubble Chat & Onboarding
│   ├── phase_9_native_client_tauri_offline_licensing.md # Native Client Tauri v2, Mode Offline Sandbox & Lisensi Paid App
│   └── project_progress_tracker.md                  # Checklist progres antar fase
├── mp-server/               # Cloudflare Workers + Durable Objects (Fase 6, deploy terpisah)
├── public/assets/
│   ├── avatars/             # kenji.png, yuki.png (PNG/WebP transparan untuk UI)
│   ├── sprites/             # Texture Atlas (.png + .json) untuk Kenji, Yuki, Monster, Boss
│   ├── backgrounds/         # Layered Parallax PNG transparan (langit, gunung, desa, tanah)
│   └── audio/               # SFX & BGM (.mp3 / .ogg) untuk Fase 4
├── src/
│   ├── app/                 # Next.js App Router pages & /api/* route handlers
│   ├── components/          # Komponen UI React (HUD, QuizModal, DojoCard, HubMenu, PixiCanvas)
│   ├── game/                # PixiJS v8 Engine: PixiStage.ts, ParallaxLayer.ts, SpriteController.ts
│   ├── stores/              # Zustand stores (useGameStore, useCharacterStore)
│   ├── db/                  # schema.ts, index.ts (libSQL client), seed.ts
│   └── lib/                 # Rumus combat, SRS helper, auth config, audio, validators (zod)
```

---

## 4. Alur Pengguna Utama (Core User Flow)
1. **Auth:** Register / Login -> Cek apakah user sudah punya karakter.
2. **Character Creation (First-time):** Pilih karakter Hero (**Kenji / `kenji`**, **Yuki / `yuki`**, **Ryuji / `fist`**, atau **Hana / `onmyouji`**; gender diturunkan otomatis) -> Input nama karakter -> Generate stats awal -> Masuk ke **Hub Utama**.
3. **Hub Utama (Base Camp):**
   - **Banner "Lanjutkan Terakhir":** Shortcut 1-klik untuk langsung melanjutkan dari *checkpoint* dan tingkatan JLPT terakhir dimainkan.
   - **Menu Pembelajaran (Dojo):** Pilih kategori (Hiragana / Katakana / Kanji N5–N1) -> Baca kartu mnemonik (trik hafal cepat) -> Latihan coretan (*stroke order*) -> Tandai "Sudah Dipelajari".
   - **Menu Petualangan (Adventure):** Pilih tingkatan (N5–N1) -> Lihat progres checkpoint di tingkatan tersebut -> Klik **Lanjut dari Checkpoint** atau **Mulai Ulang Stage**.
   - **Menu Riwayat & Save/Load:** Lihat histori perjalanan, kelola *save state* manual/otomatis, dan ulas daftar soal yang sering salah.
   - **Menu Shop & Equipment (Fase 4):** Beli senjata/zirah/item pakai koin.

---

## 5. Finite State Machine (Mode Petualangan)
Seluruh logika gameplay PixiJS v8 + React HUD harus tunduk pada *state* berikut:
1. `EXPLORING`: Karakter berjalan lurus ke kanan (`TilingSprite` parallax bergulir di `app.ticker`). Progress bar jarak menuju checkpoint/monster berjalan.
2. `ENCOUNTER`: Monster masuk dari kanan, karakter berhenti (`Idle`), transisi masuk ke `COMBAT_TURN`.
3. `COMBAT_TURN`: UI menampilkan soal **Pilihan Ganda (4 Opsi)** + Countdown Timer.
   - **Jawaban Benar:** Animasi `Attack` karakter -> kurangi HP monster -> tambah EXP langsung -> cek naik level -> jika HP monster <= 0 masuk `VICTORY_ENCOUNTER`, jika > 0 muncul soal berikutnya.
   - **Jawaban Salah / Timeout:** Animasi `Attack` monster & `Hurt` karakter -> kurangi HP karakter -> jika HP karakter <= 0 masuk `GAME_OVER`, jika > 0 muncul soal berikutnya.
4. `SHORTCUT_GATE`: Muncul di titik tertentu di tengah jalur. Pemain memilih:
   - *Ambil Jalan Pintas:* Muncul 1 soal tingkat `shortcut` (timer 8 detik). Jika benar -> karakter melompat maju melewati 2 monster + bonus EXP. Jika salah -> kena damage ringan & lanjut jalur normal.
   - *Jalur Normal:* Kembali ke `EXPLORING`.
5. `CHECKPOINT_REACHED`: HP pulih 50% (atau 100% jika naik level), sistem memicu **Auto-Save** ke SQLite. Muncul modal: *"Lanjut Jalan"*, *"Simpan Manual"*, atau *"Kembali ke Hub Utama"*.
6. `GAME_OVER`: Tampilkan ringkasan soal yang salah dijawab di sesi ini. Riwayat belajar & EXP tetap tersimpan. Opsi: *"Respawn di Checkpoint Terakhir"* atau *"Belajar di Dojo"*.

---

## 6. Formula Matematika Game (Combat & Progresi)
Semua kalkulasi wajib memiliki fungsi deterministik di `src/lib/combat.ts`:

### A. Stats Awal Karakter (Level 1)
- `maxHp = 100` | `atk = 15` | `def = 5` | `level = 1` | `exp = 0` | `coins = 0`

### B. Kenaikan Level (Naik Level Cepat per Jawaban)
- **EXP per Jawaban Benar:** `baseExp = 15` (Monster normal), `25` (Jalan Pintas), `40` (Boss). Bonus kalahkan monster: `+20 EXP`.
- **Target EXP ke Level Berikutnya:** `expToNextLevel(level) = level * 50`
- **Bonus Setiap Naik Level:**
  - `maxHp += 10`
  - `atk += 3`
  - `def += 1`
  - `currentHp = maxHp` (Full Heal saat Level Up)

### C. Perhitungan Damage & Timer
- **Timer Soal:** Default `10 detik` (Normal), `8 detik` (Shortcut), `12 detik` (Kanji/N2-N1).
- **Damage Pemain ke Monster:**
  - Normal: `damage = character.atk`
  - **Fast Answer / Critical Hit** (dijawab benar saat sisa waktu >= 70%): `damage = Math.round(character.atk * 1.5)`
- **Damage Monster ke Pemain (Salah / Waktu Habis):**
  - `damageTaken = Math.max(2, monster.atk - character.def)`
- **Scaling Monster per Tingkatan JLPT:**
  - N5: HP 30–45, ATK 12–16 | N4: HP 45–60, ATK 18–22 | N3: HP 60–80, ATK 24–30 | N2: HP 80–100, ATK 32–38 | N1: HP 100–130, ATK 40–50.

### D. Boss Rage Mode (Fase 7)
- **Pemicu:** Aktif saat HP Boss `<= 50%`, maksimal `2×` per pertarungan Boss dengan cooldown `2` giliran antar Rage.
- **Timer Manusiawi:** `20–35 detik` dinamis mengikuti panjang kalimat/paragraf, level JLPT, dan format (`mcq` / `sentence_builder`).
- **Berhasil (*Rage Break*):** Damage `2.0×` (`2.5×` bila Critical), Player pulih `+25% Max HP`, EXP `1.5×` Boss (`60 EXP`).
- **Gagal / Timeout (*Boss Siphon*):** Boss pulih `+15% Max HP` (cap maksimal `75% Max HP`), Player menerima `1.35×` damage Boss (cap maksimal `40% Max HP`).

---

## 7. Skema Database (Drizzle ORM + SQLite/Turso)
Skema ini terdiri dari **4 tabel autentikasi bawaan Better Auth** + **12 tabel domain aktif (Fase 1–4 & Fase 7)** + **6 tabel domain Multiplayer (Fase 6)** + **2 tabel keamanan & state combat server-authoritative** + **2 tabel moderasi chat** + **3 tabel target belajar, log harian & klaim misi (Fase 8C)** (total 25 tabel domain).

0. **Tabel Better Auth (`user`, `session`, `account`, `verification`)**
   - Mengikuti skema resmi Drizzle Adapter (`provider: "sqlite"`): `user` (`id` PK, `name`, `email` UNIQUE, `emailVerified`, `image`, `createdAt`, `updatedAt`), `session` (`id`, `expiresAt` terindeks, `token` UNIQUE, `userId` FK -> `user.id`), `account` (`id`, `accountId`, `providerId`, `userId` FK -> `user.id`, `password`, token OAuth), dan `verification`.
1. **`characters`** (1 user = 1 karakter aktif pada MVP — Unique: `userId`)
   - `id` (TEXT PK), `userId` (TEXT UNIQUE FK -> `user.id` cascade)
   - `name` (TEXT), `heroId` (TEXT default `'kenji'`: `'kenji' | 'yuki' | 'fist' | 'onmyouji'`), `gender` (TEXT: `'male' | 'female'`)
   - `level` (INTEGER default 1), `exp` (INTEGER default 0)
   - `maxHp` (INTEGER default 100), `atk` (INTEGER default 15), `def` (INTEGER default 5)
   - `coins` (INTEGER default 0), `lastPlayedJlpt` (TEXT default `'N5'`)
   - `preferredStudyMode` (TEXT default `'mixed'`: `'mixed' | 'jp_to_romaji' | 'jp_to_meaning' | 'romaji_to_jp' | 'meaning_to_jp' | 'listening'`)
   - `onboardingGoalDone` (INTEGER boolean default 0), `onboardingHubTourDone` (INTEGER boolean default 0), `onboardingCombatTipDone` (INTEGER boolean default 0)
   - `createdAt` (INTEGER), `updatedAt` (INTEGER)
3. **`stage_progress`** (Progres & Checkpoint terpisah per level JLPT — Unique: `characterId + jlptLevel`)
   - `id` (TEXT PK), `characterId` (TEXT FK -> characters.id)
   - `jlptLevel` (TEXT: `'N5' | 'N4' | 'N3' | 'N2' | 'N1'`)
   - `currentStage` (INTEGER default 1)
   - `lastCheckpoint` (INTEGER default 0)
   - `currentHp` (INTEGER default 100)
   - `highestCheckpoint` (INTEGER default 0)
   - `updatedAt` (INTEGER)
4. **`save_slots`** (Manual Save / Load & Auto-Save Snapshot)
   - `id` (TEXT PK), `characterId` (TEXT FK -> characters.id)
   - `slotName` (TEXT), `isAutoSave` (INTEGER boolean)
   - `jlptLevel` (TEXT), `stageNumber` (INTEGER), `checkpointNumber` (INTEGER)
   - `savedHp` (INTEGER), `snapshotMetaJson` (TEXT: level, exp, lokasi label)
   - `savedAt` (INTEGER)
5. **`lessons`** (Materi Pembelajaran Hiragana, Katakana, Kanji & Trik Hafal)
   - `id` (TEXT PK), `category` (TEXT: `'hiragana' | 'katakana' | 'kanji'`)
   - `jlptLevel` (TEXT: `'BASIC' | 'N5' | 'N4' | 'N3' | 'N2' | 'N1'`)
   - `symbol` (TEXT: e.g. `'あ'`, `'山'`), `reading` (TEXT: e.g. `'a'`, `'yama / san'`)
   - `meaning` (TEXT), `mnemonicTrick` (TEXT: trik cara hafal cepat bahasa Indonesia)
   - `visualHint` (TEXT), `strokeDataJson` (TEXT nullable), `orderIndex` (INTEGER)
6. **`lesson_progress`** (Pelacakan huruf yang sudah dipelajari di Dojo)
   - `id` (TEXT PK), `characterId` (TEXT FK), `lessonId` (TEXT FK)
   - `status` (TEXT: `'new' | 'learning' | 'mastered'`), `practiceCount` (INTEGER), `bestStrokeScore` (INTEGER default 0), `firstMasteredDateWib` (TEXT nullable — `YYYY-MM-DD` WIB), `updatedAt` (INTEGER)
7. **`questions`** (Bank Soal Pilihan Ganda 4 Opsi & Boss Rage Susun Kalimat)
   - `id` (TEXT PK), `jlptLevel` (TEXT: `'N5'..'N1'`)
   - `category` (TEXT: `'hiragana' | 'katakana' | 'kanji' | 'vocab' | 'grammar'`)
   - `difficulty` (TEXT: `'normal' | 'shortcut' | 'boss' | 'boss_rage'`)
   - `questionFormat` (TEXT default `'mcq'`: `'mcq' | 'sentence_builder'`)
   - `prompt` (TEXT), `subPrompt` (TEXT nullable)
   - `optionsJson` (TEXT — JSON array 4 string untuk `mcq`, atau 4–6 potongan frasa urutan benar untuk `sentence_builder`), `correctIndex` (INTEGER: 0–3)
   - `explanation` (TEXT), `lessonId` (TEXT nullable FK -> lessons.id), `audioUrl` (TEXT nullable)
8. **`learning_history`** (Riwayat Soal & SRS Ringan — Unique: `characterId + questionId`)
   - `id` (TEXT PK), `characterId` (TEXT FK), `questionId` (TEXT FK)
   - `correctCount` (INTEGER default 0), `wrongCount` (INTEGER default 0)
   - `masteryScore` (INTEGER default 0 — range 0..5)
   - `nextReviewAt` (INTEGER), `lastAnsweredAt` (INTEGER)
9. **`adventure_logs`** (Riwayat Sesi Bermain untuk tampilan "Terakhir Mulai/Berhenti")
   - `id` (TEXT PK), `characterId` (TEXT FK), `jlptLevel` (TEXT)
   - `startedFromCheckpoint` (INTEGER), `endedAtCheckpoint` (INTEGER)
   - `monstersDefeated` (INTEGER), `questionsCorrect` (INTEGER), `questionsWrong` (INTEGER)
   - `outcome` (TEXT: `'saved' | 'checkpoint' | 'game_over' | 'stage_clear'`)
   - `createdAt` (INTEGER)
10. **`shop_items` & `character_inventory`** *(Disiapkan untuk Fase 4)*
    - `shop_items`: `id`, `name`, `type` (`'weapon' | 'armor' | 'consumable'`), `price`, `effectJson`
    - `character_inventory`: `id`, `characterId`, `itemId`, `quantity`, `isEquipped`
11. **`srs_cards`** *(Fase 7 — SRS 4 Level FSRS per Kombinasi Materi & Arah; Unique: `characterId + cardKey`)*
    - `id` (TEXT PK), `characterId` (TEXT FK -> characters.id cascade), `cardKey` (TEXT)
    - `sourceType` (TEXT: `'question' | 'lesson'`), `sourceId` (TEXT), `direction` (TEXT), `jlptLevel` (TEXT: `'BASIC' | 'N5'..'N1'`)
    - `srsState` (TEXT: `'new' | 'learning' | 'review' | 'relearning'`), `stability` (REAL), `difficulty` (REAL)
    - `elapsedDays` (INTEGER), `scheduledDays` (INTEGER), `reps` (INTEGER), `lapses` (INTEGER), `lastRating` (INTEGER: `0..4`)
    - `correctCount` (INTEGER), `wrongCount` (INTEGER), `nextReviewAt` (INTEGER), `lastAnsweredAt` (INTEGER)
12. **`practice_decks`** *(Fase 7 — Preset Custom Deck Latihan di `/practice`)*
    - `id` (TEXT PK), `characterId` (TEXT FK -> characters.id cascade), `name` (TEXT)
    - `jlptLevelsJson` (TEXT), `categoriesJson` (TEXT), `lessonIdsJson` (TEXT), `studyMode` (TEXT), `updatedAt` (INTEGER)
13. **`multiplayer_ranks`** *(Fase 6 — Pangkat & MMR Ranked per JLPT + Lazy Reset WIB; Unique: `characterId + jlptLevel`)*
    - `id` (TEXT PK), `characterId` (TEXT FK -> characters.id cascade), `jlptLevel` (TEXT: `'N5'..'N1'`)
    - `mmr` (INTEGER), `peakMmr` (INTEGER), `weeklyMmrGain` (INTEGER), `weeklyPeriodKey` (TEXT), `monthlyPeriodKey` (TEXT)
    - `wins` (INTEGER), `losses` (INTEGER), `winStreak` (INTEGER), `demotionShieldLeft` (INTEGER), `updatedAt` (INTEGER)
14. **`character_mp_meta`** *(Fase 6 — Honor Tokens, Kosmetik Terpasang & Batas Harian WIB; 1-to-1 `characters`)*
    - `characterId` (TEXT PK FK -> characters.id cascade), `honorTokens` (INTEGER)
    - `equippedTitleId` (TEXT nullable), `equippedFrameId` (TEXT nullable), `equippedAuraId` (TEXT nullable)
    - `dailyRaidFirstClearAt` (INTEGER nullable), `dailyRaidFirstClearDate` (TEXT nullable), `dailyFriendlyRewardCount` (INTEGER), `dailyResetDate` (TEXT), `updatedAt` (INTEGER)
15. **`multiplayer_matches`** *(Fase 6 — Idempotency `/finalize`, Riwayat & Validasi `save-mistakes`)*
    - `id` (TEXT PK — `matchId`), `mode` (TEXT: `'coop_raid' | 'versus_ranked' | 'versus_friendly'`), `jlptLevel` (TEXT), `resultSummaryJson` (TEXT), `createdAt` (INTEGER)
16. **`shadow_recordings`** *(Fase 6 — Rekaman Ghost Opponent Ranked; retensi maks 200/JLPT)*
    - `id` (TEXT PK), `characterId` (TEXT FK -> characters.id cascade), `characterName` (TEXT), `heroId` (TEXT nullable: `'kenji' | 'yuki' | 'fist' | 'onmyouji'`), `gender` (TEXT)
    - `jlptLevel` (TEXT), `mmrSnapshot` (INTEGER), `equippedCosmeticsJson` (TEXT), `roundTimingsJson` (TEXT), `createdAt` (INTEGER)
17. **`honor_shop_items` & `character_cosmetics`** *(Fase 6 — Kosmetik Non-Pay-to-Win: Title, Frame, Slash Aura, Emote Pack)*
    - `honor_shop_items`: `id`, `name`, `type` (`'title' | 'frame' | 'aura' | 'emote_pack'`), `priceTokens`, `assetMetaJson`
    - `character_cosmetics`: `id`, `characterId` (FK -> characters.id cascade), `itemId` (FK -> honor_shop_items.id cascade), `unlockedAt` (Unique: `characterId + itemId`)
18. **`rate_limits`** *(Keamanan — Pembatas Laju Persisten Lintas Serverless & Standalone)*
    - `key` (TEXT PK — hash kunci IP rightmost XFF / email / karakter + ruang lingkup endpoint), `count` (INTEGER), `resetAt` (INTEGER terindeks), `updatedAt` (INTEGER)
19. **`adventure_encounters`** *(Anti-Cheat — State Pertempuran & Token Sekali-Pakai Server-Authoritative; Unique: `characterId + jlptLevel`)*
    - `id` (TEXT PK), `characterId` (TEXT FK -> characters.id cascade), `jlptLevel` (TEXT: `'N5'..'N1'`), `checkpointNumber` (INTEGER)
    - `activeChallengeId` (TEXT nullable — nonce single-use anti-replay `challengeToken`), `activeEncounterKey` (TEXT nullable), `monsterHp` (INTEGER nullable), `monsterMaxHp` (INTEGER nullable)
    - `defeatedSlotsMask` (INTEGER), `shortcutAttempted` (INTEGER boolean), `shortcutCleared` (INTEGER boolean), `ambushPending` (INTEGER boolean), `bossDefeated` (INTEGER boolean)
    - `bossRageCountUsed` (INTEGER), `turnsSinceLastRage` (INTEGER), `monstersDefeatedInSegment` (INTEGER), `questionsCorrectInSegment` (INTEGER), `questionsWrongInSegment` (INTEGER), `spiritGauge` (INTEGER default 0), `activeSkillBuffJson` (TEXT nullable), `updatedAt` (INTEGER)
20. **`chat_user_blocks`** *(Chat — Daftar Blokir Pribadi Antar Pemain; Unique: `blockerCharacterId + blockedCharacterId`)*
    - `id` (TEXT PK), `blockerCharacterId` (TEXT FK -> characters.id cascade), `blockedCharacterId` (TEXT FK -> characters.id cascade), `createdAt` (INTEGER)
21. **`chat_sanctions`** *(Chat — Sanksi Auto-Mute Eskalatif, Report Komunitas & Moderasi Global Chat; 1-to-1 `characters`)*
    - `characterId` (TEXT PK FK -> characters.id cascade), `strikeCount` (INTEGER), `mutedUntil` (INTEGER nullable), `isPermanentBan` (INTEGER boolean), `lastReason` (TEXT nullable), `updatedByEmail` (TEXT nullable), `updatedAt` (INTEGER)
22. **`study_goals`** *(Fase 8C — Target Belajar 2 Mode ala Duolingo & Streak WIB; 1-to-1 `characters`)*
    - `characterId` (TEXT PK FK -> characters.id cascade), `goalMode` (TEXT default `'daily_quota'`: `'deadline' | 'daily_quota'`), `targetJlpt` (TEXT default `'N5'`: `'KANA' | 'N5' | 'N4' | 'N3' | 'N2'`), `targetDays` (INTEGER nullable), `targetDeadlineDate` (TEXT nullable), `dailyTargetCount` (INTEGER default 5), `currentStreak` (INTEGER default 0), `longestStreak` (INTEGER default 0), `lastStreakDate` (TEXT nullable), `updatedAt` (INTEGER)
23. **`daily_study_logs`** *(Fase 8C — Agregat Harian Grafik 7/30 Hari & Evaluasi Misi; Unique: `characterId + dateWib`)*
    - `id` (TEXT PK), `characterId` (TEXT FK -> characters.id cascade), `dateWib` (TEXT — `YYYY-MM-DD`), `newMasteredCount` (INTEGER default 0), `dojoPracticesCount` (INTEGER default 0), `dojoQuizzesCount` (INTEGER default 0), `questionsCorrectCount` (INTEGER default 0), `skillsCastCount` (INTEGER default 0), `targetSnapshotCount` (INTEGER default 5), `targetMet` (INTEGER boolean default 0), `updatedAt` (INTEGER)
24. **`daily_mission_claims`** *(Fase 8C — Anti-Double-Claim & Riwayat Bonus Koin; Unique: `characterId + dateWib + missionKey`)*
    - `id` (TEXT PK), `characterId` (TEXT FK -> characters.id cascade), `dateWib` (TEXT — `YYYY-MM-DD`), `missionKey` (TEXT: `'daily_target' | 'dojo_practice' | 'combat_skill' | 'all_clear' | 'streak_7'`), `rewardCoins` (INTEGER), `claimedAt` (INTEGER)

---

## 8. Standar Keamanan & Anti-Cheat (Security Guidelines)
Seluruh implementasi backend dan frontend wajib mematuhi aturan keamanan berikut:
1. **Autentikasi, Password & Session:** Password di-hash menggunakan **scrypt/Argon2** bawaan Better Auth; pendaftaran baru mensyaratkan minimal 10 karakter kombinasi huruf + angka (menolak password umum/identik email). Session token disimpan di cookie `HttpOnly`, `Secure` (produksi), dan `SameSite=Lax`, dengan kebijakan single-session aktif (`revokeOtherUserSessions`).
2. **Rate Limiting Persisten & Bounded Body:** Login, registrasi, dan endpoint sensitif dibatasi lajunya lewat tabel `rate_limits` (per IP dari entri paling kanan `X-Forwarded-For` dan per akun/karakter). Seluruh API route mutasi wajib membaca payload lewat helper berbatas byte (`readBoundedJsonBody` / `readBoundedTextBody`) dan membalas dengan `Cache-Control: no-store`.
3. **Otorisasi Kepemilikan Data (Anti-IDOR) & Origin Guard:** Setiap API Route privat wajib mengambil `userId` dari server session (`requireSession`/`requireOwnedCharacter`), memverifikasi `character.userId === session.user.id`, serta memanggil `assertSameOriginMutation(request)` untuk semua mutasi.
4. **Validasi Input, Penyamaran Galat & Proteksi SQL Injection:** Semua payload API divalidasi dengan **Zod `.strict()`**. Semua query wajib memakai *parameterized query* Drizzle ORM dan `.limit(...)` pada tabel bertumbuh; galat SQLite/sistem disamarkan ke respons 500 generik (`toApiErrorResponse`).
5. **Anti-Cheat Game Web Server-Authoritative:** Jangan kirim `correctIndex` ke client sebelum soal dijawab; setiap jawaban wajib membawa `challengeToken` sekali-pakai (`activeChallengeId`), HP monster/boss, status ambush, Boss Rage, kemenangan segmen checkpoint, damage, EXP, Level Up, dan transaksi koin dikalkulasi serta disimpan penuh di server (`adventure_encounters` + transaksi atomik DB).
6. **Manajemen Rahasia (Fail-Closed):** `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, dan `MULTIPLAYER_SECRET` hanya disimpan di `.env.local`/Environment Variables deploy (tidak pernah fallback hardcoded di produksi maupun `NEXT_PUBLIC_*`).

---

## 9. Rencana Eksekusi 4 Fase (Roadmap)
- **Fase 1 (`docs/phase_1_foundation_auth_hub.md`):** Inisialisasi Next.js 16 + Drizzle/SQLite + Better Auth, skema DB lengkap + seed awal, Login/Register, Character Creator (Kenji/Yuki & nama), dan **Hub Utama**.
- **Fase 2 (`docs/phase_2_core_game_loop_combat.md`):** Integrasi **PixiJS v8 + Zustand**, karakter jalan lurus (*TilingSprite*), encounter monster, kuis pilihan ganda 4 opsi + timer, rumus ATK/DEF/HP & Level Up, Jalan Pintas (*Shortcut Gate*), Checkpoint, Auto-Save & Manual Save/Load.
- **Fase 3 (`docs/phase_3_learning_dojo_smart_history.md`):** Halaman **Pembelajaran (Dojo)** lengkap untuk Hiragana, Katakana, Kanji + Trik Hafal Cepat, Kanvas Latihan Tulis (*Drawing Pad*), halaman **Riwayat Belajar & Grimoire**, serta algoritma seleksi soal prioritas (SRS ringan).
- **Fase 4 (`docs/phase_4_rpg_polish_audio_content_scaling.md`):** Boss Battle di akhir zona (efek visual PixiJS v8), Koin & Shop (Weapon/Armor/Consumables), Audio SFX/BGM (Howler.js) + pelafalan Jepang, dan skrip *Bulk Importer* JSON/CSV untuk ribuan soal N5–N1.
- **Fase 6 (`docs/phase_6_multiplayer_specification.md`):** Final PRD Multiplayer Hybrid Rp0 (Vercel + Cloudflare Workers & Durable Objects di `mp-server/`): Co-op Boss Raid 2–4 pemain, Versus 1v1 (*Speed Clash*, Ranked MMR & Shadow Opponent + NPC cold-start), Leaderboard Lazy Reset WIB, Honor Shop kosmetik lintas aplikasi, serta sinkronisasi soal salah ke FSRS (`srs_cards`). *(Siap eksekusi 6A → 6B → 6C.)*
- **Fase 7 (`docs/phase_7_practice_fsrs_modes_boss_rage.md`):** Halaman `/practice` (Custom Deck, Drill 4 Level Anki & Sparring Arena Boneka Kayu), SRS 4 level berbasis `ts-fsrs` per-arah & anti-pengulangan, Pilihan Mode Pengerjaan Multi-Arah (Hub & HUD Adventure), serta **Boss Rage Mode** (40 soal Baca Panjang & Susun Kalimat N5–N1 dengan mekanik High-Risk High-Reward).
- **Fase 8 (`docs/phase_8_heroes_skills_goals_onboarding.md`):** Penyempurnaan 2D RPG & retensi belajar (Tahap 8A–8D): Speech Bubble Room Chat Multiplayer, 4 Hero unik (`Kenji`, `Yuki`, `Ryuji` Fist Fighter, `Hana` Onmyouji Chibi) + pipeline sprite `skill`/`fx` & VFX PixiJS, Spirit Gauge (Ki `0–100%`) + Jurus Khas via Menulis Huruf KanjiVG (toleran berjenjang server-authoritative) atau Soal Jurus, Target Belajar & Grafik Progres ala Duolingo + Antrean Huruf Hari Ini + Misi Harian & SFX, serta Tutorial Onboarding 3 Bagian.
- **Fase 9 (`docs/phase_9_native_client_tauri_offline_licensing.md`):** Native Client lintas platform (Tauri v2 Rust untuk Windows MSIX, Android `.aab`, Linux `.deb`/`.AppImage`), Mode Offline Sandbox 30 hari bertanda tangan Ed25519, *Offline Resource Pack*, dan lisensi *Paid App* (`user_licenses`). *(Sebelumnya bernomor Fase 8; migrasi 3D RPG ditunda sementara hingga fokus 2D selesai.)*

---

## 10. Aturan Kerja untuk AI Agent (Antigravity Rules)
1. Selalu baca `AGENTS.md`, `docs/prd_master_nihongo_quest.md`, `docs/project_progress_tracker.md`, dan **hanya 1 file fase aktif** sebelum menulis kode.
2. Jangan ubah nama kolom di `src/db/schema.ts` tanpa memperbarui `docs/prd_master_nihongo_quest.md`.
3. Untuk aset visual di Fase 1–2 yang belum memiliki Texture Atlas final, gunakan *placeholder* bersih (`PIXI.Graphics` / fallback avatar) yang terisolasi di `src/lib/assets.ts` dan `src/game/` agar aset buatan pemilik di `public/` dapat langsung dipasang tanpa mengubah logika game.
4. Setelah menyelesaikan setiap task di file fase, wajib perbarui status di `docs/project_progress_tracker.md` dan pastikan `bun run check` (lint, typecheck, test, audit, build) bebas error.