# FASE 9: Native Client Lintas Platform (Tauri v2 Rust), Mode Offline Sandbox, Lisensi Paid App & Distribusi Store

> **Status:** PRD Final Disepakati (Siap Eksekusi Bertahap setelah Fase 8 selesai). Belum mengubah [src/db/schema.ts](../src/db/schema.ts) maupun kode produksi.
> **Penyelarasan Roadmap:** Fase ini sebelumnya bernomor Fase 8, digeser menjadi **Fase 9** setelah penyisipan [Fase 8 (4 Hero, Skill Tulis Huruf KanjiVG, Target & Misi Harian, Bubble Chat, & Tutorial Onboarding)](./phase_8_heroes_skills_goals_onboarding.md). Migrasi **3D RPG** ([docs/3d-rpg/README.md](./3d-rpg/README.md)) saat ini ditunda sementara (*on hold*); bila suatu saat diaktifkan kembali sebelum Tahap 9B–9D, *Offline Resource Pack* dan `src-offline/` dapat menyertakan aset `.glb` 3D. **Tahap 9A** (backend lisensi, OAuth handoff, webhook HMAC) independen dari renderer dan boleh berjalan paralel kapan saja.
> **Ketergantungan:** Fase 1–8 selesai, aset produksi tersinkron di Cloudflare R2 (`assets.aruji-quest.web.id` — lihat [panduan_migrasi_r2.md](./panduan_migrasi_r2.md)), database Turso libSQL, Cloudflare Worker `mp-server/`, serta repositori client terpisah (`aruji-quest-client`).
> **Catatan Sinkronisasi Skema:** Saat Tahap 9A mulai menambahkan tabel baru di [src/db/schema.ts](../src/db/schema.ts), wajib memperbarui [prd_master_nihongo_quest.md](./prd_master_nihongo_quest.md) pada perubahan yang sama sesuai aturan repositori.

---

## 1. Visi & Ringkasan Keputusan Arsitektur

Fase 9 membawa **Aruji Quest** dari aplikasi web penuh menjadi **aplikasi native berbayar (*Paid App*) lintas platform** untuk **Windows, Android, dan Linux** menggunakan **Tauri v2 (Rust)** tanpa menduplikasi 34 API routes backend dan tanpa merusak integritas anti-cheat maupun ekonomi online.

### Tabel Keputusan Final

| Aspek | Keputusan Final | Alasan & Dampak Utama |
| :--- | :--- | :--- |
| **Framework Client** | **Tauri v2 (Rust)** di repositori Git terpisah (`aruji-quest-client`) | 1 proyek Rust menghasilkan paket Windows, Android, dan Linux dengan ukuran sangat ringan (~10–15 MB installer awal); repo Next.js ini tetap bersih dari toolchain Rust/Android. |
| **Model Operasi** | **Hybrid: Online Utama + Mode Offline Sandbox (ala Mobile Legends)** | Saat online memakai *Remote WebView* ke `https://aruji-quest.web.id` (semua fitur server-authoritative utuh); saat tanpa sinyal / server maintenance tetap bisa latihan offline tanpa menulis EXP/Koin/Leaderboard ke akun online. |
| **Target Server** | Dipatok ke **1 URL produksi utama** (`https://aruji-quest.web.id`) | Menutup permukaan serangan IPC/capabilities Tauri (`remote.urls`) dan menghilangkan kebutuhan layar setup bagi pemain. |
| **Model Monetisasi** | **Paid App (bayar di depan)** dengan **verifikasi kepemilikan di server (`user_licenses`)** | Mencegah pembajakan/crack file binary Linux maupun modifikasi APK karena seluruh API game produksi & unduhan materi offline memeriksa entitlement sah di database server. |
| **Distribusi Windows** | **Microsoft Store (format `MSIX`)** | Microsoft Store menandatangani paket MSIX otomatis (**Rp 0** biaya sertifikat, **0 Windows SmartScreen**) & menangani auto-update. `tauri-plugin-updater` **wajib dimatikan** pada build ini. |
| **Distribusi Android** | **Google Play Store (format `.aab`)** | Upload Key lokal + **Google Play App Signing** (HSM Google) + **Play Integrity API**. `tauri-plugin-updater` **wajib dimatikan** pada build ini. |
| **Distribusi Linux** | **Situs studio `kofcs.my.id` (bayar di depan) → `.deb` + `.AppImage`** *(opsional Flathub terverifikasi)* | Bebas biaya daftar toko, mendukung QRIS/VA lokal maupun pembayaran global; kepemilikan disinkronkan via webhook HMAC ke server game. `tauri-plugin-updater` aktif khusus profil build Linux. |
| **Mode Offline Sandbox** | **Adventure Latihan (PixiJS 2D / Three.js 3D) + Dojo + Flashcard**, masa berlaku **30 hari** | Memakai ulang [combat.ts](../src/lib/combat.ts), [fsrs.ts](../src/lib/fsrs.ts), dan engine `src/game/` (serta `src/game3d/` setelah migrasi 3D — lihat [docs/3d-rpg/README.md](./3d-rpg/README.md)); dilindungi tiket lisensi **Ed25519** + *clock rollback guard*. |
| **Data & Aset Offline** | **Download Resource Pack pasca-login (~22–25 MB 2D / ~45–60 MB dengan paket 3D `.glb`)** ala Mobile Legends | File installer awal **kosong** dari bank soal/kurikulum (anti-crack jauh lebih kuat); pembaruan soal/Dojo/model 3D baru tidak memerlukan rilis ulang binary ke Store. |
| **Google OAuth di WebView** | **Browser Sistem / Chrome Custom Tabs + App Links / Deep Link + PKCE + One-Time Code** | Menghindari blokir resmi Google `403 disallowed_useragent` di embedded WebView tanpa pernah menaruh cookie/token sesi mentah di URL. |
| **Hosting Produksi Komersial** | Migrasi dari Vercel Hobby ke **VPS + Docker Standalone** ([deploy/README.md](../deploy/README.md)) atau **Vercel Pro** saat mulai berbayar | **Vercel Hobby melarang penggunaan komersial** dan punya *hard cap* 4 jam Active CPU/bln yang dapat auto-pause; VPS Docker (~Rp 70–120rb/bln) berbiaya flat & sah komersial. |
| **Akses Browser Web Publik** | Server `aruji-quest.web.id` **tetap hidup**; penutupan akses publik dikendalikan lewat sakelar env **`ARUJI_REQUIRE_LICENSE=1`** | Karena klien Tauri memuat *Remote WebView*, domain/server tidak boleh dimatikan. Sakelar lisensi memblokir browser tanpa akun berlisensi saat peluncuran komersial tiba. |
| **Build Pipeline** | **GitHub Actions CI/CD** (Windows runner untuk MSIX, Ubuntu runner untuk `.aab` & `.deb`/`.AppImage`) | Menghindari kebutuhan 20–30 GB storage di drive sistem lokal dan menyelesaikan batasan *cross-compile* Tauri Linux dari Windows. |

---

## 2. Arsitektur Sistem & Diagram Alur

### 2.1 Arsitektur End-to-End Lintas Platform

```mermaid
flowchart LR
  subgraph Clients["Repo Terpisah: aruji-quest-client (Tauri v2 Rust)"]
    Win["Windows Client (MSIX - Microsoft Store)"]
    And["Android Client (.aab - Google Play)"]
    Lin["Linux Client (.deb / .AppImage - kofcs.my.id)"]
  end

  subgraph Stores["Toko & Portal Pembelian"]
    MS["Microsoft Store Services API"]
    GP["Google Play Integrity & Developer API"]
    Kofcs["Studio Store (kofcs.my.id)"]
  end

  subgraph Core["Repo Utama: aruji-quest (VPS Docker / Vercel Pro)"]
    Next["Next.js 16 App & API (https://aruji-quest.web.id)"]
    DB["Turso libSQL (user_licenses, oauth_handoff_codes, domain tables)"]
    R2["Cloudflare R2 (assets.aruji-quest.web.id + Offline Resource Pack)"]
    MP["Cloudflare Worker mp-server (Co-op, Versus, Chat, Live Voice)"]
  end

  Win -->|"Remote WebView / API + MS Store ID Key"| Next
  And -->|"Remote WebView / API + Play Integrity Token"| Next
  Lin -->|"Remote WebView / API + Akun Berlisensi"| Next

  Next <-->|"S2S Verify License"| MS
  Next <-->|"S2S Verify Play Integrity / Purchase"| GP
  Kofcs -->|"S2S HMAC Webhook (grant / revoke / refund)"| Next

  Next <--> DB
  Clients -->|"Unduh Aset & Offline Resource Pack (SHA-256)"| R2
  Clients <-->|"WebSocket & WebRTC Voice (Online Only)"| MP
```

### 2.2 Alur Google OAuth Native (Anti-Hijack Deep Link)

```mermaid
sequenceDiagram
  autonumber
  participant App as Tauri App (WebView + Rust)
  participant Sys as Browser Sistem / Chrome Custom Tabs
  participant Web as Server aruji-quest.web.id
  participant Google as Google OAuth

  App->>App: Generate code_verifier (PKCE), code_challenge (S256), state nonce
  App->>Sys: Buka /api/auth/native-handoff/start?code_challenge=...&state=...&platform=...
  Sys->>Web: Validasi parameter & simpan state sementara (HttpOnly cookie)
  Web->>Google: Redirect Better Auth Google OAuth
  Google-->>Web: Callback OAuth sukses (userId terautentikasi)
  Web->>Web: Terbitkan one-time code acak, simpan SHA-256 hash di oauth_handoff_codes (TTL <= 60 detik)
  Web-->>Sys: Redirect ke App Link (https://aruji-quest.web.id/app-auth/callback?code=...&state=...) atau aruji-quest://auth/callback
  Sys-->>App: OS meneruskan Deep Link ke instance aktif Tauri
  App->>App: Validasi state cocok dengan nonce sesi lokal
  App->>Web: POST /api/auth/native-handoff/exchange { code, codeVerifier }
  Web->>Web: Transaksi atomik: klaim codeHash (consumedAt IS NULL & belum kadaluarsa) + verifikasi PKCE S256
  Web-->>App: Set-Cookie sesi Better Auth HttpOnly + redirect ke /hub
```

### 2.3 Alur Aktivasi Lisensi, Tiket Offline Ed25519 (30 Hari), & Resource Pack

```mermaid
sequenceDiagram
  autonumber
  participant App as Tauri App (Rust + Storage Lokal)
  participant Web as Server aruji-quest.web.id
  participant R2 as Cloudflare R2

  App->>Web: Login akun + verifikasi Store/Lisensi (jika belum aktif di user_licenses)
  Web-->>App: Status lisensi: active
  App->>Web: POST /api/client/offline-ticket { deviceFingerprintHash, platform }
  Web->>Web: Cek user_licenses.status === "active" lalu tandatangani payload Ed25519 (expiresAt = +30 hari)
  Web-->>App: { ticketJson, signatureEd25519 }
  App->>App: Verifikasi tanda tangan via Ed25519 Public Key tertanam + simpan tiket & last_seen_utc
  App->>Web: GET /api/client/offline-pack/manifest
  Web-->>App: { packVersion, sha256, sizeBytes, downloadUrl }
  App->>R2: Unduh Offline Resource Pack (~22-25 MB) ke direktori staging
  App->>App: Verifikasi SHA-256 cocok -> atomic swap ke app_local_data_dir/offline-pack/
  Note over App: Saat offline / server down: cek Ed25519 + clock rollback guard + expiresAt <= 30 hari -> buka Mode Offline Sandbox
```

---

## 3. Desain Lisensi Paid App, Anti-Crack, & Akses Web

### 3.1 Sakelar Gerbang Akses Server (`ARUJI_REQUIRE_LICENSE`)
- **Selama fase pengembangan / pra-komersial:** `ARUJI_REQUIRE_LICENSE=0` (default) agar alur web saat ini tidak terganggu.
- **Saat mulai berbayar (Paid App live):** setel `ARUJI_REQUIRE_LICENSE=1`.
  - **Server `aruji-quest.web.id` tetap menyala penuh** karena klien Tauri memuat *Remote WebView* darinya.
  - Pengunjung browser atau akun yang **belum** memiliki baris `user_licenses.status = 'active'` diarahkan ke halaman info/unduh resmi (atau ditolak `403 LICENSE_REQUIRED` pada endpoint `/api/adventure/*`, `/api/dojo/*`, `/api/practice/*`, `/api/shop/*`, `/api/multiplayer/*`, dan `/api/client/offline-*`).
  - Route publik (`/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/privacy`, `/terms`, `/credits`), route autentikasi (`/api/auth/*`), dan endpoint verifikasi lisensi (`/api/license/*`) tetap dapat diakses untuk login & aktivasi pembelian.

### 3.2 Usulan Perubahan Skema Database (Drizzle — Tahap 9A)

> **Catatan:** Skema di bawah adalah spesifikasi yang akan ditambahkan ke [src/db/schema.ts](../src/db/schema.ts) dan didokumentasikan ulang di [prd_master_nihongo_quest.md](./prd_master_nihongo_quest.md) pada saat Tahap 9A dieksekusi.

1. **`user_licenses`** (kepemilikan resmi Paid App per akun):
   - `id`: `TEXT PRIMARY KEY`
   - `userId`: `TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE`
   - `platform`: `TEXT NOT NULL` — enum `'microsoft_store' | 'google_play' | 'kofcs_linux' | 'kofcs_web' | 'manual_grant'`
   - `status`: `TEXT NOT NULL DEFAULT 'active'` — enum `'active' | 'revoked' | 'refunded'`
   - `externalOrderId`: `TEXT NOT NULL` — ID transaksi/order dari Store atau `kofcs.my.id`
   - `externalProductId`: `TEXT NOT NULL` — SKU produk (mis. `aruji_quest_full_win`, `aruji_quest_full_android`, `aruji_quest_linux`)
   - `receiptHash`: `TEXT` — hash SHA-256 token/receipt verifikasi (untuk audit & cegah klaim ulang receipt ke akun lain)
   - `grantedAt`: `INTEGER NOT NULL` (epoch ms)
   - `revokedAt`: `INTEGER` (epoch ms, nullable)
   - `metadataJson`: `TEXT` — ringkasan non-sensitif hasil verifikasi server-to-server
   - **Indeks unik wajib:** `UNIQUE(platform, externalOrderId)` dan `UNIQUE(platform, receiptHash)` (saat non-null) untuk idempotensi webhook dan mencegah 1 pembelian diklaim ke 2 akun berbeda.

2. **`license_activation_codes`** (opsional untuk pembeli `kofcs.my.id` yang belum punya akun saat checkout):
   - `id`: `TEXT PRIMARY KEY`
   - `codeHash`: `TEXT NOT NULL UNIQUE` — SHA-256 kode aktivasi (plaintext hanya tampil 1× di email/dashboard `kofcs.my.id`)
   - `platform`: `TEXT NOT NULL` (`'kofcs_linux' | 'kofcs_web'`)
   - `externalOrderId`: `TEXT NOT NULL UNIQUE`
   - `buyerEmail`: `TEXT` — email referensi pembelian (untuk auto-claim opsional bila cocok & `emailVerified`)
   - `status`: `TEXT NOT NULL DEFAULT 'unused'` — enum `'unused' | 'redeemed' | 'revoked'`
   - `redeemedByUserId`: `TEXT REFERENCES user(id) ON DELETE SET NULL`
   - `redeemedAt`: `INTEGER`
   - `createdAt`: `INTEGER NOT NULL`

3. **`oauth_handoff_codes`** (pertukaran sesi Google OAuth native sekali pakai):
   - `id`: `TEXT PRIMARY KEY`
   - `codeHash`: `TEXT NOT NULL UNIQUE` — SHA-256 *one-time code* acak 32 byte
   - `userId`: `TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE`
   - `codeChallenge`: `TEXT NOT NULL` — PKCE `S256` challenge dari klien Tauri
   - `state`: `TEXT NOT NULL` — anti-CSRF state nonce
   - `platform`: `TEXT NOT NULL` (`'windows' | 'android' | 'linux'`)
   - `expiresAt`: `INTEGER NOT NULL` (maksimal `createdAt + 60_000` ms)
   - `consumedAt`: `INTEGER` (nullable; diklaim atomik `WHERE consumed_at IS NULL`)
   - `createdAt`: `INTEGER NOT NULL`

### 3.3 Verifikasi Kepemilikan Per Kanal (Zero Client Trust)
1. **Microsoft Store (MSIX):**
   - Klien MSIX mengambil *Microsoft Store ID Key* melalui WinRT `StoreContext` (dengan Azure AD token milik publisher).
   - Server `aruji-quest.web.id` memverifikasi kepemilikan produk langsung ke **Microsoft Store Collections API** (server-to-server) sebelum menulis `user_licenses`.
2. **Google Play Store (`.aab`):**
   - Klien Android meminta token **Google Play Integrity API** (memeriksa keaslian aplikasi, integritas perangkat, dan `appLicensingVerdict === "LICENSED"` untuk anti-Lucky Patcher).
   - Server mendekripsi & memverifikasi token langsung ke **Google Play Integrity API** server-side sebelum mengaktifkan `user_licenses`.
3. **Linux / Web via `kofcs.my.id`:**
   - Pembayaran diproses di `kofcs.my.id` (mis. Midtrans/Xendit untuk QRIS/VA Indonesia atau Lemon Squeezy/Paddle untuk global).
   - Setelah pembayaran sah, backend `kofcs.my.id` mengirim request `POST /api/internal/store/kofcs-webhook` bertanda tangan **HMAC-SHA256** (`X-Kofcs-Timestamp`, `X-Kofcs-Nonce`, `X-Kofcs-Signature`) — mengikuti pola kriptografi `requireInternalMultiplayerHmac` di repo ini.
   - Jika email pembeli sudah terdaftar & terverifikasi di `aruji-quest.web.id`, lisensi langsung aktif di `user_licenses`; bila belum, diterbitkan `license_activation_codes` sekali pakai.
   - Bila terjadi *refund* / *chargeback*, webhook `event: "refund"` menandai `status = 'refunded'`, memutus akses online, dan menghentikan pembaruan tiket offline.

---

## 4. Desain Mode Offline Sandbox (Ala Mobile Legends) & Resource Pack

### 4.1 Matriks Fitur Online vs Offline Sandbox

| Fitur | Mode Online | Mode Offline Sandbox (≤ 30 Hari) | Keterangan |
| :--- | :---: | :---: | :--- |
| **Adventure (PixiJS Side-Scrolling Combat N5–N1)** | Penuh | **Latihan (Sandbox)** | Memakai ulang [combat.ts](../src/lib/combat.ts) & `src/game/`; pemain bebas pilih level N5–N1 untuk latihan lawan monster/boss. |
| **Dojo Belajar (Hiragana, Katakana, Kanji + Stroke + Audio)** | Penuh | **Penuh (Baca & Latihan Tulis)** | Materi, urutan guratan, & audio pelafalan lokal `.mp3` diambil dari *Offline Resource Pack*. |
| **Flashcard / Practice Cepat** | Penuh (FSRS tersimpan di DB) | **Latihan Lokal Sementara** | Memakai ulang [fsrs.ts](../src/lib/fsrs.ts) lokal sementara untuk sesi latihan tanpa internet. |
| **Simpan EXP, Koin, Level, Stage Clear, & Save Slots ke Akun** | **Ya (Server-Authoritative)** | **Tidak** | Progres sandbox terisolasi total — mencegah cheat koin/EXP/level offline merusak akun online. |
| **Shop, Equipment, & Consumables** | **Ya** | **Tidak** | Pembelian & pemakaian item tetap 100% server-authoritative. |
| **Leaderboard, Co-op Raid, 1v1 Versus, Global Chat, Live Voice** | **Ya** | **Tidak** | Membutuhkan koneksi real-time `mp-server/`. |

> **Aturan UI Wajib Mode Offline:** Saat masuk Mode Offline Sandbox, HUD menampilkan banner/lencana yang jelas: **"Mode Offline (Latihan) — Progres, EXP, & Koin tidak disinkronkan ke akun online"** beserta tombol 1-klik **"Coba Sambung Online"**.

### 4.2 Tiket Lisensi Offline Ed25519 (30 Hari) & Anti-Clock-Rollback
- **Kunci Kriptografi:**
  - Private key `OFFLINE_TICKET_ED25519_PRIVATE_KEY` hanya disimpan sebagai secret server (tidak pernah keluar ke client atau `NEXT_PUBLIC_*`).
  - Public key `OFFLINE_TICKET_ED25519_PUBLIC_KEY` ditanamkan di kode Rust `aruji-quest-client`.
- **Struktur Payload Tiket:**
  ```json
  {
    "v": 1,
    "sub": "<userId>",
    "licId": "<licenseId>",
    "platform": "windows|android|linux",
    "deviceHash": "<sha256-device-binding>",
    "issuedAt": 1798700000000,
    "expiresAt": 1801292000000,
    "packMinVersion": "1.0.0"
  }
  ```
- **Validasi Offline di Rust sebelum membuka Sandbox:**
  1. Verifikasi tanda tangan Ed25519 terhadap payload tiket menggunakan public key tertanam.
  2. Verifikasi `deviceHash` cocok dengan perangkat aktif (mencegah file tiket disalin mentah ke komputer lain).
  3. **Clock Rollback Guard:** Bandingkan waktu sistem saat ini (`now_utc`) dengan `last_seen_utc` yang tersimpan di state lokal Rust. Jika `now_utc + 300_000 ms < last_seen_utc` (jam sistem dimundurkan > 5 menit), tolak Mode Offline dan minta verifikasi online singkat. Jika valid dan `now_utc > last_seen_utc`, perbarui `last_seen_utc = now_utc`.
  4. Verifikasi `now_utc < expiresAt` (batas **30 hari** sejak login online terakhir).
  5. Setiap kali aplikasi berhasil terhubung online, aplikasi diam-diam menyegarkan tiket (`POST /api/client/offline-ticket`) sehingga pemain aktif tidak pernah kehabisan masa 30 hari.

### 4.3 Pipeline *Offline Resource Pack* (~22–25 MB 2D / ~45–60 MB dengan paket 3D)
- **Isi Pack:**
  - Aset produksi (`public/assets/audio/`, `public/backgrounds/`, `public/character/`, `public/items/`, `public/monsters/` — ~20,7 MB) serta aset 3D terkompresi (`public/3D/**/*.glb` hasil `bun run assets:3d`, **tanpa** `public/3D/raw/`) yang sudah dikurasi oleh [scripts/lib/production-assets.ts](../scripts/lib/production-assets.ts).
  - Snapshot statis terkompresi katalog Dojo (lessons + strokes) & bank soal latihan N5–N1 (untuk keperluan latihan lokal; **tidak** memuat akun, rahasia, atau data user lain).
- **Mekanisme Unduh & Pembaruan:**
  1. Installer awal hanya berisi shell Tauri + UI minimal Offline Sandbox (~10–15 MB); **tidak** berisi bank soal/materi.
  2. Setelah login online pertama pada akun berlisensi, klien memeriksa `GET /api/client/offline-pack/manifest`.
  3. Bila belum terpasang atau `packVersion` lebih baru, klien menampilkan progress bar unduhan ala Mobile Legends (~22–25 MB, mendukung *resume* bila koneksi putus).
  4. Setelah selesai unduh ke folder sementara, Rust memverifikasi **SHA-256** terhadap manifest; hanya jika cocok, direktori `app_local_data_dir/offline-pack/` ditukar secara atomik.
  5. Untuk menghindari pemborosan penyimpanan di perangkat, versi pack lama dihapus otomatis setelah swap berhasil.

---

## 5. Kontrak API & Perubahan di Repo Web (`aruji-quest`)

Seluruh endpoint baru wajib mematuhi seluruh standar keamanan di `AGENTS.md`: `requireSession(request)` (untuk route privat), `assertSameOriginMutation(request)` atau `requireInternalStoreHmac(request)` (untuk S2S), `parseJsonBodySafe` (`src/lib/http-body.ts`), validasi Zod `.strict()`, `noStoreJson` / `apiError`, transaksi atomik `db.transaction(...)`, dan rate limit persisten (`src/lib/rate-limit.ts`).

| Endpoint | Metode | Guard & Otorisasi | Ringkasan Tugas |
| :--- | :---: | :--- | :--- |
| `/api/auth/native-handoff/start` | `GET` | `aksesPublik` + Rate Limit | Validasi `code_challenge` (PKCE S256), `state`, & `platform`; simpan konteks di cookie HttpOnly lalu arahkan ke alur Google OAuth Better Auth. |
| `/api/auth/native-handoff/callback` | `GET` | Sesi OAuth valid | Terbitkan *one-time code* (32 byte acak), simpan hash SHA-256 ke `oauth_handoff_codes` (TTL 60 dtk), lalu redirect ke App Link (`https://aruji-quest.web.id/app-auth/callback`) / deep link fallback. |
| `/api/auth/native-handoff/exchange` | `POST` | `assertSameOriginMutation` + Rate Limit | Validasi `code` + `codeVerifier` (PKCE S256) secara atomik (`consumedAt IS NULL`, belum kadaluarsa), buat sesi Better Auth HttpOnly untuk WebView, lalu kembalikan status siap masuk `/hub`. |
| `/api/license/status` | `GET` | `requireSession` | Mengembalikan status lisensi aktif akun (`licensed`, `platforms`, `requireLicenseGate`). |
| `/api/license/verify/microsoft` | `POST` | `requireSession` + `assertSameOriginMutation` + Rate Limit | Memverifikasi *Microsoft Store ID Key* server-to-server ke Microsoft Collections API dan mencatat `user_licenses` dalam transaksi atomik. |
| `/api/license/verify/google-play` | `POST` | `requireSession` + `assertSameOriginMutation` + Rate Limit | Memverifikasi *Play Integrity token* (`appLicensingVerdict === "LICENSED"`) server-to-server dan mencatat `user_licenses` dalam transaksi atomik. |
| `/api/license/redeem` | `POST` | `requireSession` + `assertSameOriginMutation` + Rate Limit | Menukar kode aktivasi sekali pakai dari `kofcs.my.id` (`license_activation_codes`) menjadi `user_licenses` aktif dalam transaksi atomik. |
| `/api/internal/store/kofcs-webhook` | `POST` | `requireInternalKofcsHmac` (HMAC-SHA256 + timestamp + nonce) | Menerima event `purchase.completed`, `purchase.refunded`, `purchase.revoked` dari `kofcs.my.id` secara idempoten. |
| `/api/client/offline-ticket` | `POST` | `requireSession` + `assertSameOriginMutation` + Rate Limit + Cek Lisensi Aktif | Menerbitkan payload tiket offline bertanda tangan Ed25519 (berlaku 30 hari) terikat `deviceHash`. |
| `/api/client/offline-pack/manifest` | `GET` | `requireSession` + Cek Lisensi Aktif | Mengembalikan `packVersion`, `sha256`, `sizeBytes`, dan URL unduhan terotorisasi (presigned R2 / asset manifest). |
| `/.well-known/assetlinks.json` | `GET` | Publik statis (`public/.well-known/assetlinks.json`) | Deklarasi Android App Links (package name + SHA-256 fingerprint *Google Play App Signing*) agar callback OAuth Android tidak bisa dibajak aplikasi lain. |

### Penyesuaian Kecil di UI Web Existing
1. **[AuthForm.tsx](../src/components/auth/AuthForm.tsx):** Deteksi ringan lingkungan klien Tauri (via marker/bridge aman) agar klik tombol *"Masuk dengan Google"* memicu alur Browser Sistem + Deep Link alih-alih navigasi Google OAuth di dalam embedded WebView.
2. **[voice-client.ts](../src/lib/voice-client.ts):** Tambah deteksi ramah bila WebRTC/mikrofon tidak didukung di lingkungan Linux WebKitGTK tertentu (tampilkan notifikasi informatif, tanpa crash, sementara audio `.mp3` Howler.js tetap jalan normal).
3. **Bundle UI Offline Sandbox:** Menyiapkan build frontend statis khusus Mode Offline Sandbox yang memakai ulang [combat.ts](../src/lib/combat.ts), [fsrs.ts](../src/lib/fsrs.ts), serta komponen PixiJS/Dojo/Flashcard tanpa ketergantungan API server.

---

## 6. Spesifikasi Shell Native Tauri v2 (Repo Terpisah: `aruji-quest-client`)

### 6.1 Struktur Repositori Terpisah
```text
aruji-quest-client/
├── .github/workflows/
│   └── release.yml                  # CI/CD lintas OS: MSIX (Win), .aab (Android), .deb/.AppImage (Linux)
├── src-offline/                     # UI Splash, Layar Offline Fallback, Downloader Resource Pack, & Offline Sandbox
├── src-tauri/
│   ├── Cargo.toml                   # Feature flags: `store-build` (tanpa updater) vs `direct-linux` (dengan updater)
│   ├── tauri.conf.json              # Konfigurasi dasar + overlay per target (windows-msix / android / linux)
│   ├── capabilities/
│   │   └── default.json             # Kunci ketat remote.urls hanya ke https://aruji-quest.web.id/*
│   ├── src/
│   │   ├── main.rs / lib.rs         # Bootstrap window, single-instance, F11 fullscreen, deep-link, navigasi guard
│   │   ├── offline_license.rs       # Verifikasi tiket Ed25519 + clock rollback guard + device binding
│   │   ├── resource_pack.rs         # Unduh, resume, verifikasi SHA-256, & atomic swap Offline Resource Pack
│   │   ├── store_bridge.rs          # Bridge verifikasi lisensi MS Store / Play Integrity
│   │   └── linux_compat.rs          # Workaround WebKitGTK (DMABUF/NVIDIA/Wayland)
│   └── gen/android/                 # AndroidManifest.xml (RECORD_AUDIO, App Links, usesCleartextTraffic=false)
└── packaging/
    └── msix/                        # AppxManifest.xml & skrip pengemasan MSIX untuk Microsoft Store
```

### 6.2 Fitur Native Wajib v1
1. **Splash & Offline Fallback Screen:** Menyambut pemain dengan layar loading mulus; bila server tidak terjangkau / tidak ada internet, menampilkan pilihan **Coba Sambung Ulang** atau **Masuk Mode Offline Sandbox** (jika tiket 30 hari & Offline Pack valid).
2. **Single-Instance Desktop (`tauri-plugin-single-instance`):** Klik ikon dua kali memfokuskan jendela yang sudah terbuka sekaligus meneruskan argumen deep-link OAuth Windows/Linux ke instance aktif.
3. **Pengalaman Game Desktop:** Ukuran jendela default proporsional 16:9 (min. 1024×640), pintasan **F11 Fullscreen / Borderless**, dan mematikan *context menu* / DevTools pada build `release`.
4. **Deep Link & Browser Sistem (`tauri-plugin-deep-link` + `tauri-plugin-opener`):** Membuka Google OAuth dan tautan eksternal di browser sistem / Chrome Custom Tabs lalu menangkap callback kembali ke jendela game.
5. **Integrasi Android Native:**
   - Izin `RECORD_AUDIO` dan `MODIFY_AUDIO_SETTINGS` di `AndroidManifest.xml` + override `WebChromeClient.onPermissionRequest` yang **hanya** meluluskan permintaan mikrofon dari origin `https://aruji-quest.web.id`.
   - Penanganan tombol **Back Android**: navigasi riwayat halaman terlebih dahulu, lalu konfirmasi sebelum keluar dari aplikasi.
   - Dukungan *safe-area* notch/navigation bar & orientasi layar nyaman untuk PixiJS dan Dojo kanvas tulis.
6. **Kompatibilitas Linux (WebKitGTK):**
   - Menangani isu umum WebGL/WebGL2 pada PixiJS & Three.js 3D di driver NVIDIA/Wayland lewat fallback env `WEBKIT_DISABLE_DMABUF_RENDERER=1` (dapat dikonfigurasi melalui launch wrapper / pengaturan).
   - Graceful fallback bila distro pengguna belum memasang plugin GStreamer WebRTC untuk Live Voice.
7. **Auto-Updater Bersyarat (Compile-Time Feature Flag):**
   - Build **Microsoft Store (MSIX)** dan **Google Play (`.aab`)**: `tauri-plugin-updater` **tidak dikompilasi masuk** agar 100% patuh kebijakan Store.
   - Build **Linux (`direct-linux`)**: `tauri-plugin-updater` aktif membaca manifest `latest.json` dengan verifikasi kunci kriptografi **minisign (Ed25519)** gratis.

---

## 7. Matriks Keamanan & Kepatuhan Kebijakan Store

| Area Risiko | Ancaman Konkret | Mitigasi Wajib |
| :--- | :--- | :--- |
| **OAuth Deep Link Hijacking** | Aplikasi jahat mendaftarkan skema `aruji-quest://` yang sama untuk mencuri callback login. | Wajib **Android App Links** (`https://` + `/.well-known/assetlinks.json`), **PKCE S256 + `state` nonce**, *one-time code* hash TTL ≤ 60 dtk; **dilarang** kirim cookie/token sesi mentah di URL. |
| **Remote WebView IPC Abuse** | Halaman/XSS tak terduga memanggil command Rust berbahaya. | Kunci Tauri `capabilities` `remote.urls` **hanya** `https://aruji-quest.web.id/*` (HTTPS only); **jangan** ekspos `shell`, `fs`, atau `http` bebas ke WebView; ekspos hanya command spesifik berparameter ketat. |
| **WebView Navigation Escape** | User mengklik tautan eksternal lalu situs luar terbuka di dalam WebView ber-privilege. | Pasang `on_navigation` interceptor di Rust: izinkan hanya `https://aruji-quest.web.id/*` (dan halaman lokal sandbox `tauri://localhost`); seluruh URL eksternal otomatis dilempar ke browser sistem via `opener`. |
| **Android Release Tampering** | Debugging WebView aktif, downgrade HTTP, atau penyalahgunaan izin mikrofon oleh domain luar. | Set `android:debuggable="false"`, `android:usesCleartextTraffic="false"`, matikan `setWebContentsDebuggingEnabled` di release, dan validasi `request.origin` pada `onPermissionRequest` mikrofon khusus `https://aruji-quest.web.id`. |
| **Crack Paid App & Account Sharing** | Penyalinan binary Linux, Lucky Patcher di Android root, atau 1 akun dipakai offline permanen di banyak perangkat. | Entitlement di database server (`user_licenses`), verifikasi server-to-server (MS Collections / Play Integrity / HMAC `kofcs.my.id`), *Offline Pack* baru diunduh pasca-login, tiket Ed25519 30 hari terikat `deviceHash`, dan *clock rollback guard*. |
| **Penolakan Review Store** | Ditolak sebagai *"pure web wrapper"*, melanggar aturan *self-updater*, atau melanggar *anti-steering*. | Matikan `tauri-plugin-updater` di build Store; **jangan** tampilkan tautan/ajakan beli di `kofcs.my.id` pada build Microsoft Store / Play Store; hadirkan Mode Offline Sandbox, Splash, Resource Pack manager, & navigasi native agar bernilai tambah nyata. |
| **Integritas Distribusi Linux** | Pihak ketiga mengunggah ulang `.AppImage`/`.deb` disisipi malware. | Publikasikan checksum **SHA-256** & tanda tangan **GPG** resmi di `kofcs.my.id`, aktifkan *minisign* untuk updater Linux, dan (opsional) verifikasi domain pada **Flathub**. |

---

## 8. Pipeline CI/CD, Hosting Produksi, & Persiapan Toko

### 8.1 Strategi Build GitHub Actions (Hemat Drive Sistem Lokal)
Seluruh perakitan berat dijalankan di cloud runner GitHub Actions setiap kali tag rilis (mis. `v1.0.0`) didorong ke repo `aruji-quest-client`:
- **Job 1 (`windows-latest`):** Build Tauri (profil `store-windows`, tanpa updater) → kemas paket **MSIX** siap unggah ke Microsoft Partner Center.
- **Job 2 (`ubuntu-latest` — Android):** Pasang Android SDK + NDK + Rust Android targets (`aarch64-linux-android`, `armv7-linux-androideabi`, `x86_64-linux-android`) → build **`.aab`** ditandatangani *Upload Keystore* dari GitHub Secrets.
- **Job 3 (`ubuntu-latest` — Linux):** Build Tauri (profil `direct-linux`, dengan updater) → hasilkan **`.deb`** + **`.AppImage`** + checksum **SHA-256** + tanda tangan **minisign** + `latest.json`.

> **Tips jika suatu saat perlu build lokal di PC dengan drive sistem terbatas:** arahkan seluruh cache toolchain ke drive data sekunder sebelum memasang Rustup/Android SDK melalui environment variable `RUSTUP_HOME`, `CARGO_HOME`, `CARGO_TARGET_DIR`, dan `ANDROID_HOME` (mis. ke `<DRIVE_DATA>/dev/...`).

### 8.2 Transisi Hosting Server Saat Komersialisasi
1. **Tahap Dev / Pra-Rilis Gratis:** Vercel Hobby + Turso + Cloudflare R2 + `mp-server` tetap memadai.
2. **Wajib Sebelum Paid App Dibuka ke Publik:**
   - **Opsi Utama (Biaya Flat Paling Hemat):** Pindahkan `aruji-quest.web.id` ke **VPS Linux + Docker Standalone** yang sudah siap pakai di [deploy/README.md](../deploy/README.md) (~Rp 70–120rb/bln, bebas auto-pause CPU, 100% sah komersial, tetap terhubung ke Turso + R2 + `mp-server` + Cloudflare Proxy).
   - **Opsi Alternatif 1 (Zero-Ops):** Upgrade ke **Vercel Pro** ($20/bln dengan *Spend Management* cap).
   - **Opsi Alternatif 2 (Pay-per-Use Container, jika mengaktifkan GCP Billing):** Deploy image [Dockerfile](../Dockerfile) yang sudah ada ke **Google Cloud Run** (*scale-to-zero*, stateless dengan Turso + Cloudflare R2, wajib pasang *Budget Alert* & batas `max-instances` — lihat rinciannya di [arsitektur_google_cloud_dan_colab.md](./arsitektur_google_cloud_dan_colab.md)).
3. **Monitoring Downtime:** Pasang *uptime monitor* (mis. UptimeRobot / BetterStack) dengan notifikasi instan (Telegram/email) jika endpoint kesehatan gagal merespons.

### 8.3 Checklist Operasional Akun Toko, GCP, & Signing
- **Microsoft Store (Windows MSIX):**
  - Daftar akun **Microsoft Store Individual Developer** (gratis, tanpa kartu kredit, verifikasi ID + selfie di `storedeveloper.microsoft.com`).
  - Microsoft menandatangani MSIX secara otomatis saat sertifikasi (**0 SmartScreen**, tanpa sertifikat berbayar).
  - *(Catatan masa depan: jika suatu saat juga ingin merilis `.msi` lepas di luar Microsoft Store, opsi paling realistis dari Indonesia adalah **Certum Code Signing in the Cloud / SimplySign**, ~USD 140–210/tahun.)*
- **Google Play Console & Google Cloud Project (Android `.aab` — Organisasi `kemalofficestudio@gmail.com`):**
  - Follow-up percepatan **D-U-N-S Number** ke PT Dun & Bradstreet Indonesia (`drs@dnb.co.id` & `https://service.dnb.com/home`) dengan melampirkan NIB/Akta & memastikan nama legal serta alamat **identik karakter-per-karakter** antara NIB, D&B, dan Google Payments Profile.
  - Setelah D-U-N-S terbit, **tunggu 5–7 hari kerja** agar tersinkron ke sistem Google sebelum dimasukkan ke Play Console.
  - Tautkan **1 Google Cloud Project** khusus Aruji Quest ke Google Play Console, lalu aktifkan **Google Play Integrity API** dan **Google Play Android Developer API**.
  - Buat **Service Account** dengan hak akses minimum (*least privilege*) untuk verifikasi server-to-server di `POST /api/license/verify/google-play`; simpan kredensialnya hanya di environment secret server produksi (tidak pernah di Git atau binary klien).
  - Ambil fingerprint SHA-256 *Google Play App Signing* untuk mengisi `public/.well-known/assetlinks.json` (verifikasi Android App Links OAuth Native Handoff).
  - Simpan cadangan *Upload Keystore* Android + kata sandinya di tempat aman terenkripsi (dan di GitHub Secrets untuk CI).
  - *(Opsional pasca-v1)* Aktifkan Firebase Cloud Messaging (FCM) pada GCP Project yang sama bila membutuhkan notifikasi *push* pengingat Daily Streak Android.
- **Portal Studio `kofcs.my.id` (Linux):**
  - Siapkan payment gateway + secret HMAC bersama (`KOFCS_STORE_WEBHOOK_SECRET`, minimal 32 karakter acak, fail-closed tanpa fallback hardcoded).

---

## 9. Rencana Eksekusi Bertahap & Kriteria Penerimaan (DoD)

### Tahap 9A — Fondasi Backend Web (`aruji-quest`): OAuth Handoff & Entitlement Lisensi
- [ ] Tambah tabel `user_licenses`, `license_activation_codes`, dan `oauth_handoff_codes` di [src/db/schema.ts](../src/db/schema.ts), sinkronkan ke [prd_master_nihongo_quest.md](./prd_master_nihongo_quest.md), lalu push ke SQLite lokal & Turso produksi.
- [ ] Implementasi endpoint OAuth Native Handoff (`/api/auth/native-handoff/{start,callback,exchange}`) + `public/.well-known/assetlinks.json` + unit test anti-replay & PKCE S256.
- [ ] Implementasi sakelar `ARUJI_REQUIRE_LICENSE` (default `0`), endpoint `/api/license/{status,redeem,verify/microsoft,verify/google-play}`, serta webhook HMAC `/api/internal/store/kofcs-webhook` + unit test idempotensi & refund.
- [ ] Implementasi endpoint `/api/client/offline-ticket` (penandatangan Ed25519 30 hari) dan `/api/client/offline-pack/manifest` + skrip generator *Offline Resource Pack* ke Cloudflare R2.
- [ ] Lulus penuh `bun run check` (`lint`, `typecheck`, `test`, `audit:all`, `next build`).

### Tahap 9B — Bundle UI Mode Offline Sandbox (`aruji-quest`)
- [ ] Siapkan entry/build lokal **Mode Offline Sandbox** (Adventure Latihan PixiJS + Dojo + Flashcard) yang memakai ulang [combat.ts](../src/lib/combat.ts), [fsrs.ts](../src/lib/fsrs.ts), dan modul `src/game/` dengan sumber data dari *Offline Resource Pack* lokal.
- [ ] Tampilkan lencana eksplisit Mode Offline Sandbox (tanpa tulis EXP/Koin/Leaderboard ke server) + tombol *"Coba Sambung Online"*.
- [ ] Tambah penyesuaian deteksi WebView Tauri pada [AuthForm.tsx](../src/components/auth/AuthForm.tsx) (Google OAuth via browser sistem) dan fallback ramah Linux WebKitGTK pada [voice-client.ts](../src/lib/voice-client.ts).

### Tahap 9C — Inisialisasi Repo Client & Shell Tauri v2 (`aruji-quest-client`)
- [ ] Buat repositori baru `aruji-quest-client` dengan Tauri v2 (Rust), kunci `capabilities` ketat ke `https://aruji-quest.web.id/*`, navigation interceptor, Single-Instance, F11 Fullscreen, Splash & Offline Fallback Screen.
- [ ] Implementasi modul Rust: `offline_license.rs` (verifikasi Ed25519 + `deviceHash` + *clock rollback guard* 30 hari) dan `resource_pack.rs` (download + resume + SHA-256 + atomic swap).
- [ ] Implementasi konfigurasi Android (`RECORD_AUDIO`, `onPermissionRequest` khusus origin sendiri, Back button, App Links, release hardening) dan Linux WebKitGTK compat.

### Tahap 9D — CI/CD GitHub Actions, Pengemasan Store, & Uji Lintas Platform
- [ ] Setup `.github/workflows/release.yml` untuk 3 profil build: **Windows MSIX** (`store-windows`, tanpa updater), **Android `.aab`** (`store-android`, tanpa updater, Upload Key signed), dan **Linux `.deb` + `.AppImage`** (`direct-linux`, dengan updater *minisign* + SHA-256).
- [ ] Uji nyata end-to-end pada 3 platform: Login Google OAuth Deep Link, Live Voice (Windows/Android + fallback Linux), unduh *Offline Resource Pack*, matikan internet → main Adventure/Dojo/Flashcard Offline, uji mundur jam sistem (*clock guard*), dan uji verifikasi lisensi.

### Tahap 9E — Migrasi Hosting Komersial & Peluncuran Store
- [ ] Migrasikan server produksi `aruji-quest.web.id` ke **VPS Docker** ([deploy/README.md](../deploy/README.md)) atau **Vercel Pro** + aktifkan *uptime monitoring*.
- [ ] Hubungkan webhook pembayaran `kofcs.my.id` ke `/api/internal/store/kofcs-webhook` (uji *purchase* & *refund* di sandbox).
- [ ] Submit **MSIX** ke Microsoft Store Partner Center, submit **`.aab`** ke Google Play Console (setelah D-U-N-S aktif & tersinkron 5–7 hari kerja), rilis paket Linux di `kofcs.my.id`, lalu aktifkan `ARUJI_REQUIRE_LICENSE=1`.
