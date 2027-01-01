# Spesifikasi & Panduan Setup Fitur Live Voice — Aruji Quest

Dokumen ini menjadi sumber kebenaran arsitektur, keamanan, performa, UI/UX, dan panduan penyiapan kredensial untuk fitur **Live Voice** di Aruji Quest.

> **Status:** Blueprint final disepakati (siap implementasi). Belum mengubah skema database Drizzle (`chat_user_blocks` dan `chat_sanctions` yang sudah ada di [src/db/schema.ts](../src/db/schema.ts) digunakan kembali tanpa migrasi tabel baru).

---

## 1. Ringkasan Keputusan Desain

| Aspek | Keputusan Final |
| :--- | :--- |
| **Ruang Lingkup Mode** | Hanya **Co-op Raid** (maks 4 pemain) dan **Versus Friendly** (2 pemain). Versus Ranked dan Global Chat tetap tanpa voice (selaras dengan batas `chatEnabled`). |
| **Transport & Vendor** | **Cloudflare Realtime SFU + TURN** memakai WebRTC native browser (`RTCPeerConnection`, tanpa library client berat). |
| **Aktivasi & Mode Mic** | **Opt-in** (klik *Gabung Voice*, mic default **mati**). Mendukung **Toggle Mute** (klik / shortcut `M`), **Push-to-Talk** (tahan `V` di desktop / tombol tahan di HP), dan **Deafen** 1-klik. |
| **Lifecycle Koneksi** | Tetap terhubung mulus lintas fase di room yang sama (`LOBBY → COUNTDOWN → ROUND_ACTIVE → MATCH_ENDED → RETURN_TO_LOBBY`). |
| **Interaksi Audio Game** | **Auto-ducking berlapis:** saat gabung voice BGM/Ambience mengecil ~50%; saat audio soal **Listening** diputar, suara teman mengecil ~80% lalu pulih otomatis setelah klip selesai. |
| **Blokir & Sanksi** | **Terpadu + Anti-Tuyul Pintar:** `chat_user_blocks` berlaku **2 arah** untuk voice (saling tidak mendengar); `chat_sanctions` (mute/ban) menolak mic di server; `MUTE_ROOM_PLAYER` / `KICK_PLAYER` / `VOTE_KICK` memutus track di **server** (`force: true`); syarat `canGlobalChat` berlaku khusus untuk mic di **Co-op Publik** (Co-op Privat & Versus Friendly bebas). |
| **Pengaman Biaya** | **Hard Cap Rp 0 otomatis** di SQLite `Matchmaker` Durable Object (plafon aman default **800 GB/bulan** dari 1.000 GB gratis Cloudflare Realtime, dapat dikonfigurasi via `VOICE_MONTHLY_EGRESS_CAP_GB`). |
| **Penempatan UI** | Bar Voice ringkas (`VoiceBar`) sejajar/di atas [EmoteBar.tsx](../src/components/multiplayer/EmoteBar.tsx), cincin indikator bicara di kartu pemain, serta popover anggota untuk slider volume & mute lokal per pemain. |
| **Deployment & Standalone** | Seluruh rahasia Cloudflare Realtime disimpan **hanya sebagai Wrangler secret di `mp-server/`**. Tanpa secret baru di Vercel ataupun `.env` Standalone; bila secret belum disetel, `voiceEnabled: false` dan UI otomatis tersembunyi. |

---

## 2. Arsitektur Teknis

Seluruh jalur kontrol (otorisasi, signaling SDP, penegakan mute/blokir, dan pengaman kuota) berjalan di Cloudflare Worker `mp-server/`. Jalur media audio berjalan langsung antara browser dan edge Cloudflare Realtime SFU/TURN (tidak pernah melewati Vercel Serverless Functions).

```mermaid
flowchart LR
  Browser["Browser Pemain (WebRTC Native + Web Audio API)"]
  NextApp["Next.js App (Vercel / Standalone)"]
  Worker["mp-server Worker + Durable Objects (CoopRaidRoom / VersusRoom / Matchmaker)"]
  SFU["Cloudflare Realtime SFU (rtc.live.cloudflare.com)"]
  TURN["Cloudflare Managed TURN (turn.cloudflare.com)"]

  Browser -->|"1. POST /api/multiplayer/ticket (JWT + chatClaims + blockedIds)"| NextApp
  Browser <-->|"2. WebSocket Room + Voice Signaling (WS)"| Worker
  Worker -->|"3. Cek Plafon 800 GB & 1 Sesi/Akun"| Worker
  Worker <-->|"4. REST API (Bearer CF_REALTIME_API_TOKEN / TURN_API_TOKEN)"| SFU
  Worker <-->|"5. Generate ICE/TURN Credentials"| TURN
  Browser <-->|"6. DTLS-SRTP Audio Opus <=24 kbps (IP Asli Tersembunyi)"| SFU
  Browser -.->|"Fallback NAT Ketat (4G CGNAT / Wi-Fi Kampus)"| TURN
  TURN -.-> SFU
```

### Mengapa Cocok dengan Fondasi Aruji Quest Saat Ini
1. **Header Izin Mikrofon Siap:** [next.config.ts](../next.config.ts) sudah menyetel `Permissions-Policy: camera=(), geolocation=(), microphone=(self)`.
2. **Otorisasi Room Sudah Ada:** [mp-server/src/index.ts](../mp-server/src/index.ts) dan [mp-server/src/lib/security.ts](../mp-server/src/lib/security.ts) sudah memverifikasi `Origin`, JWT HMAC-SHA256 (`MULTIPLAYER_SECRET`), dan batas ukuran payload.
3. **Ekosistem Tunggal:** Proyek sudah memakai Cloudflare Workers (`mp-server/`) dan Cloudflare R2 (`assets.aruji-quest.web.id`).
4. **Zero-Bloat Client:** Tidak menambah SDK WebRTC besar di bundle Next.js; cukup modul tipis `src/lib/voice-client.ts` berbasis WebRTC + Web Audio API standar browser.

---

## 3. Kontrak Protokol & Alur Signaling

### 3.1 Endpoint Cloudflare Realtime yang Dipanggil `mp-server` (Server-Only)
Semua panggilan keluar ke Cloudflare memakai header `Authorization: Bearer <SECRET>` di dalam Worker (dilarang keras diekspos ke client):

1. **Buat ICE/TURN sementara per sesi:**
   - `POST https://rtc.live.cloudflare.com/v1/turn/keys/{CF_TURN_KEY_ID}/credentials/generate-ice-servers`
   - Body: `{ "ttl": 3600, "customIdentifier": "<characterId>" }`
   - Menghasilkan kredensial STUN + TURN sementara (`iceServers`) yang diteruskan ke `RTCPeerConnection` client.
2. **Buat Sesi SFU baru:**
   - `POST https://rtc.live.cloudflare.com/v1/apps/{CF_REALTIME_APP_ID}/sessions/new` (body kosong)
   - Mengembalikan `sessionId` milik peserta tersebut di dalam room.
3. **Publish Track Lokal / Subscribe Track Teman:**
   - `POST https://rtc.live.cloudflare.com/v1/apps/{CF_REALTIME_APP_ID}/sessions/{sessionId}/tracks/new`
   - **Publish (`location: "local"`):** `trackName` deterministik per room & karakter (mis. `voice-<roomCode>-<characterId>`).
   - **Subscribe (`location: "remote"`):** `mp-server` memverifikasi bahwa target adalah anggota aktif room yang **tidak saling memblokir** dengan subscriber sebelum meneruskan permintaan ke SFU.
4. **Finalisasi Renegosiasi SDP:**
   - `PUT https://rtc.live.cloudflare.com/v1/apps/{CF_REALTIME_APP_ID}/sessions/{sessionId}/renegotiate`
   - Wajib dipanggil bila respons SFU menyertakan `requiresImmediateRenegotiation: true`.
5. **Tutup Track (Normal & Force-Close Server-Side):**
   - `PUT https://rtc.live.cloudflare.com/v1/apps/{CF_REALTIME_APP_ID}/sessions/{sessionId}/tracks/close`
   - Saat **Host Mute**, **Kick**, **Vote-Kick**, **Blokir Tengah Sesi**, **Sanksi Global**, **AFK Timeout**, atau **Disconnect Mendadak**, `mp-server` langsung mengirim `{ "tracks": [{ "mid": "<mid>" }], "force": true }` tanpa menunggu respons dari browser target.

> **Aturan Serialisasi Wajib (SFU):** Semua mutasi pada satu `sessionId` (`tracks/new`, `renegotiate`, `tracks/close`) wajib diserialisasi lewat antrean berurutan (*mutex/queue* per sesi) di client dan Durable Object agar tidak terjadi *race condition* state SDP (`have-local-offer` / `have-remote-offer`).

### 3.2 Penambahan Kontrak WebSocket (`mp-server/src/types.ts`)
Tambahan field pada `ROOM_STATE` (Co-op) & `VERSUS_ROOM_STATE` (Versus Friendly):
- `voiceEnabled: boolean` — `false` jika secret Cloudflare Realtime belum diisi atau mode adalah `versus_ranked`.
- `voiceCapReached: boolean` — `true` jika plafon bulanan Rp 0 (800 GB) sudah tercapai.
- `voiceParticipants: VoiceParticipantView[]` — berisi `characterId`, `joined`, `publishing`, `mutedByHost`, `canSpeak`, `trackId` (opaque, tanpa `sessionId` mentah bila tidak dibutuhkan client).

Pesan Client → Server (hanya diterima di `CoopRaidRoom` dan `VersusRoom` mode `versus_friendly`):
- `VOICE_JOIN` — meminta gabung sesi voice (server mengecek kuota, 1 sesi aktif per akun, lalu mengembalikan `iceServers` & status izin bicara).
- `VOICE_LEAVE` — keluar voice & server menutup seluruh track sesi.
- `VOICE_PUBLISH_OFFER` — mengirim SDP offer + `mid` untuk mulai mengirim suara (server mengecek `canSpeak`: tidak kena sanksi global, tidak di-mute Host, dan lolos gate `canGlobalChat` bila Co-op Publik).
- `VOICE_UNPUBLISH` — menghentikan publish mic saat pemain mute / lepas tombol Push-to-Talk (atau cukup hentikan pengiriman / close track sesuai mode).
- `VOICE_PULL_TRACKS` — meminta subscribe ke daftar `characterId` aktif di room (server otomatis memfilter pasangan yang saling memblokir).
- `VOICE_RENEGOTIATE_ANSWER` — mengirim SDP answer hasil negosiasi `tracks/new` remote.
- `VOICE_BLOCK_SYNC` — memberi tahu room saat pemain baru saja memblokir/unblock seseorang lewat `/api/chat/blocks` (diverifikasi ulang ke server / tiket) agar track langsung diputus dua arah.

Pesan Server → Client:
- `VOICE_JOINED` — `{ iceServers, canSpeak, speakBlockedReason?, participants }`
- `VOICE_SDP_ANSWER` / `VOICE_SDP_OFFER` — payload negosiasi SDP + flag `requiresImmediateRenegotiation`
- `VOICE_STATE_UPDATE` — daftar `voiceParticipants` terbaru (siapa yang gabung, sedang publish, atau di-mute Host)
- `VOICE_FORCED_MUTE` — notifikasi eksplisit saat Host/Moderator memutus mic target
- `VOICE_ERROR` — pesan ramah berbahasa Indonesia (mis. kuota bulanan penuh, rate limit, izin ditolak)

### 3.3 Sinkronisasi Daftar Blokir Tanpa Kebocoran
- Saat memanggil `POST /api/multiplayer/ticket` ([src/app/api/multiplayer/ticket/route.ts](../src/app/api/multiplayer/ticket/route.ts)), tiket JWT atau payload internal membawa daftar `blockedCharacterIds` (maks 100 ID sesuai `MAX_BLOCKED_USERS_PER_CHARACTER` di [src/lib/chat-service.ts](../src/lib/chat-service.ts)).
- Alternatif paling aman agar ukuran JWT tetap kecil: `mp-server` mengambil daftar blokir karakter lewat endpoint internal S2S terautentikasi HMAC (`/api/internal/multiplayer/voice-policy`) saat `VOICE_JOIN` atau saat blokir diubah, sehingga daftar blokir selalu segar dari database Turso/SQLite dan tidak memperbesar URL query WebSocket.

---

## 4. Performa, Kualitas Audio & Penanganan Lag

### 4.1 Profil Audio Hemat Kuota & CPU
- **Constraint `getUserMedia`:**
  ```ts
  {
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
    video: false,
  }
  ```
- **Batas Bitrate Opus (SDP Munging / `RTCRtpSender.setParameters`):**
  - `maxBitrate: 24_000` (24 kbps mono), aktifkan `usedtx=1` (Discontinuous Transmission — hampir 0 byte saat diam) dan `useinbandfec=1` (Forward Error Correction — tahan *packet loss* ringan hingga ~10–15% tanpa suara patah-patah).
  - Estimasi konsumsi data: ~10,8 MB/jam per jalur dengar (saat bicara penuh), atau ~3–5 MB/jam pada percakapan wajar dengan DTX.
- **Zero Impact ke PixiJS & Kuis:**
  - Media WebRTC diproses oleh thread native browser (UDP/SRTP), terpisah dari main thread React/PixiJS dan terpisah dari WebSocket game state.
  - Deteksi indikator *"sedang bicara"* memakai `AnalyserNode` (FFT kecil 256) dengan polling terpusat ~10 Hz (setiap 100 ms) — **dilarang** memicu React re-render 60 fps.

### 4.2 Auto-Ducking Berlapis (Terintegrasi dengan `audioEngine`)
Perluas [src/lib/audio.ts](../src/lib/audio.ts) agar `audioEngine` dan `voiceClient` saling terkoordinasi:
1. **Lapis 1 — Voice Aktif → Duck BGM/Ambience:** Selama pemain terhubung ke Live Voice (dan tidak Deafen), target volume BGM & Ambience otomatis dikalikan faktor `0.5` (~-50%).
2. **Lapis 2 — Soal Listening Aktif → Duck Suara Teman:** `voiceClient` berlangganan `audioEngine.subscribeSpeechFeedback(...)` (sudah tersedia di [src/lib/audio.ts](../src/lib/audio.ts)). Ketika `feedback.state === "playing"` (audio pelafalan Jepang sedang berbunyi pada ronde `listening`), master `GainNode` suara teman meluncur halus (`linearRampToValueAtTime`, 120 ms) ke `0.2` (mengecil ~80%), lalu kembali ke `1.0` saat `feedback.state` kembali `"idle"` (dengan pengaman timeout maks 8 detik agar tidak pernah macet pelan).

### 4.3 Penanganan Pemain yang Lag / Putus Sinyal
- **Isolasi SFU:** Karena setiap klien hanya mengunggah 1 stream ke SFU, pemain yang jaringannya buruk **tidak** membebani upload atau frame rate pemain lain.
- **Monitoring Kualitas Ringan (`pc.getStats()` tiap 3 detik):**
  - Deteksi `packetsLost` / `jitter` / `roundTripTime` tinggi → tampilkan ikon sinyal lemah (kuning/merah) pada `VoiceBar` (bukan toast berulang yang mengganggu).
- **Auto-Reconnect Terisolasi:**
  - Jika `iceConnectionState` menjadi `"disconnected"` (> 4 detik) atau `"failed"`, lakukan ICE restart / re-join voice dengan *exponential backoff* (maks 3 percobaan, mis. 2 dtk → 5 dtk → 10 dtk).
  - Kegagalan voice **tidak pernah** memutus koneksi WebSocket kuis Co-op/Versus maupun mereset stage PixiJS.

---

## 5. Keamanan, Privasi, Moderasi & Pengaman Biaya Rp 0

### 5.1 Matriks Ancaman & Mitigasi

| Ancaman / Risiko | Mitigasi Teknis yang Diterapkan |
| :--- | :--- |
| **IP Leak / Doxxing / DDoS ke IP Pemain** | Semua media lewat **Cloudflare Realtime SFU + TURN** (bukan P2P langsung antar browser). Opsi `iceTransportPolicy` mendukung relay TURN fallback; IP asli pemain tidak pernah terekspos ke lawan main. |
| **Penyadapan di Wi-Fi Publik** | Enkripsi wajib WebRTC **DTLS-SRTP** bawaan browser dari perangkat ke edge Cloudflare. |
| **Penyusup Room ("Voice Bombing")** | Tidak ada kredensial Cloudflare di client. Sesi SFU hanya dibuatkan oleh `mp-server` setelah memverifikasi JWT HMAC + `Origin` + status anggota aktif di Durable Object room. |
| **Hacker Bypass Mute di DevTools** | **Server-side enforcement:** `MUTE_ROOM_PLAYER`, `KICK_PLAYER`, `VOTE_KICK`, dan `chat_sanctions` memanggil `PUT .../tracks/close` dengan `"force": true` di Cloudflare SFU dan menolak `VOICE_PUBLISH_OFFER` baru. |
| **Blokir Pemain Toxic** | `chat_user_blocks` ditegakkan **2 arah** di server: saat A memblokir B, A tidak bisa menarik track B dan B tidak bisa menarik track A. Bila diblokir di tengah sesi, kedua track langsung di-`force: true` close. |
| **Akun Tuyul Spam Suara di Co-op Publik** | Untuk `isPublic === true` di Co-op Raid, izin bicara (`canSpeak`) mensyaratkan `canGlobalChat === true` (level ≥ 2 atau minimal 1 aktivitas belajar). Co-op Privat & Versus Friendly tetap bebas agar teman baru langsung bisa mabar. |
| **Serangan "Earrape" / Screamer (Virtual Mic)** | Setiap stream suara masuk wajib melewati rantai Web Audio `MediaStreamAudioSourceNode → DynamicsCompressorNode (hard limiter: threshold -12 dB, ratio 12:1, attack 2 ms) → GainNode (volume per pemain 0–150%) → MasterVoiceGainNode → destination`. |
| **Kebocoran Mic (Hot Mic / Lupa Mati)** | Opt-in + default mic mati. Saat pindah tab/aplikasi, **Open Mic (`Toggle Mic`) & suara teman tetap aktif** (dengan `MediaSession` keep-alive) sementara polling visual dijeda dan **Push-to-Talk** otomatis dilepas agar tidak nyangkut. Jeda singkat `track.onmute < 10 detik` (mis. mulai rekam layar HP / pindah headset Bluetooth) pulih otomatis saat `track.onunmute`; pencabutan penuh `track.onended` atau jeda `≥ 10 detik` (telepon/WA/Discord) melakukan auto-mute rapi tanpa memutus koneksi mendengar. `MediaStreamTrack.stop()` tetap dipanggil penuh saat mute manual, keluar room, atau menutup tab (`beforeunload` / `pagehide` dengan `!event.persisted`). |
| **Perekaman / Privasi Suara** | **Zero recording** — Cloudflare SFU hanya meneruskan paket realtime tanpa menyimpan audio apa pun. |
| **Serangan Kuras Kuota / Tagihan Kejutan** | **Hard Cap Rp 0** di `Matchmaker` DO SQLite + batas bitrate 24 kbps + maks 1 sesi voice per `characterId` + rate limit `VOICE_JOIN`/renegotiate + auto-disconnect AFK (10 menit idle di lobby / saat room kosong). |

### 5.2 Mekanisme Hard Cap Rp 0 di `Matchmaker` Durable Object
Cloudflare Realtime memberikan **1.000 GB egress gratis/bulan** (gabungan SFU + TURN; ingress gratis), lalu \$0,05/GB setelahnya. Agar aplikasi 100% aman dari tagihan kejutan:

1. `Matchmaker` menyimpan tabel SQLite sederhana `voice_monthly_usage (month_key TEXT PRIMARY KEY, estimated_bytes INTEGER NOT NULL, active_sessions_json TEXT)` (diperbarui periodik saat sesi voice bertambah/berkurang/selesai).
2. **Rumus Estimasi Konservatif (Margin Aman):**
   - Hitung egress sebagai `durasiDetik × jumlahPendengarAktif × 3_500 byte/detik` (~28 kbps, sengaja sedikit lebih tinggi dari cap 24 kbps sebagai bantalan overhead SRTP/DTLS & TURN).
3. **Batas Plafon Default:** `VOICE_MONTHLY_EGRESS_CAP_GB = 800` (80% dari 1.000 GB gratis; dapat dinaikkan/diturunkan lewat env Wrangler tanpa ubah kode).
4. **Saat Plafon Tercapai:**
   - `Matchmaker` mengembalikan `{ allowed: false, reason: "monthly_cap_reached" }`.
   - `CoopRaidRoom` / `VersusRoom` memutus pendaftaran voice baru dan menampilkan pesan ramah: *"Kuota Live Voice bulan ini sedang penuh. Gunakan Chat Room sementara sampai bulan depan."*
   - Chat teks, Emote, dan seluruh gameplay tetap berjalan 100% normal.

---

## 6. Desain UI/UX & Aksesibilitas

### 6.1 Tata Letak `VoiceBar`
- Ditempatkan sebagai strip ringkas tepat di atas/sebelah [EmoteBar.tsx](../src/components/multiplayer/EmoteBar.tsx) di [CoopArenaClient.tsx](../src/components/multiplayer/CoopArenaClient.tsx) dan [VersusArenaClient.tsx](../src/components/multiplayer/VersusArenaClient.tsx) (hanya tampil saat `voiceEnabled === true` dan pada Versus hanya untuk mode `versus_friendly`).
- Tidak pernah melayang menutupi kanvas `MultiplayerPixiStage` maupun 4 tombol pilihan jawaban di HP.

### 6.2 Kontrol Utama pada `VoiceBar`
1. **Belum Gabung:** Tombol tunggal **`Gabung Voice`** (+ jumlah peserta yang sudah di voice, mis. `Voice (2/4)`).
2. **Sudah Gabung:**
   - **Tombol Mic (`M`):** Toggle Nyala/Mati (ikon jelas + warna aksen crimson saat mati, emerald saat aktif; *disabled* dengan tooltip alasan jika kena Host Mute / Sanksi / belum lolos syarat Co-op Publik).
   - **Tombol Tahan Bicara / Push-to-Talk (`V`):** Bisa ditahan dengan tombol `V` di desktop (diabaikan otomatis saat fokus di input chat via `isEditableShortcutTarget` di [src/lib/quiz-shortcuts.ts](../src/lib/quiz-shortcuts.ts)) atau disentuh-tahan (`onPointerDown` / `onPointerUp` / `onPointerCancel`) di HP.
   - **Tombol Deafen:** 1-klik menyenyapkan semua suara masuk + otomatis mute mic sendiri.
   - **Badge Sinyal & Popover Anggota:** Membuka daftar peserta voice dengan:
     - **Slider Volume per pemain** (`0%–150%`) berlabel aksesibel (`aria-label`)
     - **Mute Lokal** (hanya untuk diri sendiri di sesi ini)
     - **Host Force-Mute** (khusus Host room, memanggil `MUTE_ROOM_PLAYER`)
     - **Blokir Pemain** (tersambung ke `/api/chat/blocks`, otomatis menyenyapkan chat & voice 2 arah)
   - **Tombol Keluar Voice:** Memutus sesi SFU dan melepas track mikrofon seketika.
3. **Indikator Bicara di Kartu Pemain:** Cincin/aura hijau lembut berkedip pelan di sekitar avatar pemain yang sedang bersuara (`CoopHUD` & `VersusHUD`).
4. **Standar A11y Aruji Quest:** Popover/dialog pengaturan memakai komponen `<Modal>` bersama ([src/components/ui/Modal.tsx](../src/components/ui/Modal.tsx)) bila berbentuk modal, setiap kontrol berlabel lengkap (`aria-label` / `aria-pressed`), serta seluruh tombol aksi mutasi dilindungi `isSubmittingRef = useRef(false)`.

---

## 7. Panduan Setup Cloudflare Realtime (SFU + TURN)

> **Catatan Keamanan:** Semua kredensial di bawah ini **HANYA** ditaruh di `mp-server/.dev.vars` (untuk lokal, sudah masuk `.gitignore`) dan Wrangler Secrets (`wrangler secret put`) untuk produksi. **Jangan pernah** menaruhnya di `NEXT_PUBLIC_*`, file `.env.example`, atau meng-commit ke Git.

### Langkah 1 — Buat Aplikasi Cloudflare Realtime SFU
1. Buka **Dashboard Cloudflare** → menu sidebar **Realtime** (atau **Calls** pada tampilan lama) → tab **Realtime SFU**.
2. Klik **Create** → beri nama aplikasi, misalnya `aruji-quest-voice`.
3. Setelah dibuat, catat dua nilai berikut (API Token biasanya hanya tampil sekali — simpan di password manager):
   - **`CF_REALTIME_APP_ID`** (App ID)
   - **`CF_REALTIME_API_TOKEN`** (App Secret / API Token)

### Langkah 2 — Buat Kunci Cloudflare Managed TURN
1. Masih di menu **Realtime** → tab **TURN Server** (atau **TURN Keys**).
2. Klik **Create** → beri nama kunci, misalnya `aruji-quest-turn`.
3. Catat dua nilai berikut:
   - **`CF_TURN_KEY_ID`** (TURN Token ID / Key ID)
   - **`CF_TURN_API_TOKEN`** (TURN API Token)

*(Tips: Saat memakai TURN Cloudflare bersama SFU Cloudflare, trafik antara TURN dan SFU tidak dihitung ganda — tetap berbagi 1 pool 1.000 GB gratis/bulan.)*

### Langkah 3 — Pasang Pengingat Tagihan di Cloudflare (Lapisan Pengaman Tambahan)
Selain Hard Cap Rp 0 otomatis di `mp-server`, aktifkan juga notifikasi resmi Cloudflare:
1. Dashboard Cloudflare → **Notifications** → **Add** → pilih **Usage Based Billing**.
2. Pasang peringatan untuk produk **Realtime / Calls** di ambang batas awal (misalnya peringatan saat mencapai 500 GB / 750 GB) agar kamu selalu mendapat email jauh sebelum batas gratis 1.000 GB.

### Langkah 4 — Konfigurasi Pengembangan Lokal (`mp-server/.dev.vars`)
Tambahkan variabel berikut ke `mp-server/.dev.vars` (file ini tidak boleh di-commit):

```ini
CF_REALTIME_APP_ID="isi-app-id-sfu-anda"
CF_REALTIME_API_TOKEN="isi-api-token-sfu-anda"
CF_TURN_KEY_ID="isi-turn-key-id-anda"
CF_TURN_API_TOKEN="isi-turn-api-token-anda"
VOICE_MONTHLY_EGRESS_CAP_GB="800"
```

*(Jika 4 nilai Cloudflare di atas dikosongkan saat dev lokal atau pada build Standalone tanpa internet, `mp-server` tetap berjalan normal dengan `voiceEnabled: false`.)*

### Langkah 5 — Pasang Secret Produksi di Cloudflare Worker (`mp-server/`)
Jalankan dari folder `mp-server/`:

```bash
cd mp-server
bunx wrangler secret put CF_REALTIME_APP_ID
bunx wrangler secret put CF_REALTIME_API_TOKEN
bunx wrangler secret put CF_TURN_KEY_ID
bunx wrangler secret put CF_TURN_API_TOKEN
```

Untuk plafon bulanan (bukan rahasia, boleh ditaruh di `[vars]` pada [mp-server/wrangler.toml](../mp-server/wrangler.toml) atau sebagai secret):
```toml
[vars]
VOICE_MONTHLY_EGRESS_CAP_GB = "800"
```

Lalu deploy ulang Worker:
```bash
cd mp-server && bun run deploy
```

### Langkah 6 — Verifikasi Tidak Perlu Perubahan di Vercel / Standalone
- **Vercel:** Tidak ada variabel env baru yang wajib ditambahkan (cukup pastikan `NEXT_PUBLIC_MP_WS_URL` sudah menunjuk ke Worker `mp-server` produksi dan `MULTIPLAYER_SECRET` identik).
- **Standalone Windows `.zip` / Docker `.tar`:** Tetap berjalan identik — bila dihubungkan ke Worker produksi (Multiplayer Hybrid), fitur voice otomatis aktif; bila berjalan lokal tanpa Worker voice, UI voice otomatis tidak muncul.

---

## 8. Rencana Tahapan Implementasi & Verifikasi

Saat mulai implementasi nanti, pekerjaan dibagi menjadi 4 batch kecil yang mudah diverifikasi:

1. **Batch 1 — Fondasi Server Voice (`mp-server/` & Internal Policy):**
   - Tambah modul `mp-server/src/lib/voice-sfu.ts` (client REST Cloudflare Realtime SFU + TURN dengan timeout & error handling bersih) dan `mp-server/src/lib/voice-policy.ts` (logika murni izin bicara, filter blokir 2 arah, perhitungan estimasi egress & Hard Cap Rp 0).
   - Tambah endpoint internal S2S terautentikasi HMAC di Next.js (`src/app/api/internal/multiplayer/voice-policy/route.ts`) untuk membaca daftar blokir (`chat_user_blocks`) terbaru secara aman.
   - Tambah pelacakan kuota bulanan + batas 1 sesi/akun di `Matchmaker.ts`.
   - Unit test `bun:test` di `mp-server/src/lib/voice-policy.test.ts` (cakup: Co-op publik vs privat, sanksi global, Host mute, blokir 2 arah, Hard Cap 800 GB, batas 1 sesi/akun).
2. **Batch 2 — Integrasi Room Durable Objects (`CoopRaidRoom.ts` & `VersusRoom.ts`):**
   - Tambah kontrak pesan voice di `mp-server/src/types.ts`.
   - Integrasikan `VOICE_JOIN`, `VOICE_LEAVE`, `VOICE_PUBLISH_OFFER`, `VOICE_PULL_TRACKS`, `VOICE_RENEGOTIATE_ANSWER`, dan `VOICE_BLOCK_SYNC`.
   - Sambungkan `MUTE_ROOM_PLAYER`, `KICK_PLAYER`, `VOTE_KICK`, dan disconnect handler ke `tracks/close` (`force: true`).
   - Pastikan Versus Ranked selalu menolak seluruh pesan voice (`voiceEnabled: false`).
3. **Batch 3 — Mesin WebRTC & Web Audio Client (`src/lib/`):**
   - Tambah `src/lib/voice-client.ts` (manajemen `RTCPeerConnection`, antrean serialisasi SDP, batas bitrate Opus 24 kbps, `DynamicsCompressorNode` anti-earrape, per-peer `GainNode`, `AnalyserNode` 10 Hz speaking detector, auto-reconnect, dan pembersihan penuh `track.stop()`).
   - Integrasikan auto-ducking berlapis dengan [src/lib/audio.ts](../src/lib/audio.ts) (BGM -50% saat voice aktif; suara teman -80% saat `speechFeedback.state === "playing"`).
   - Unit test untuk state machine voice, SDP bitrate clamp, dan ducking logic.
4. **Batch 4 — UI `VoiceBar`, Integrasi Arena & Quality Gate:**
   - Buat `src/components/multiplayer/VoiceBar.tsx` (Toggle Mute `M`, Push-to-Talk `V`/tahan jari HP, Deafen, popover volume & mute lokal per pemain, badge sinyal).
   - Pasang di [CoopArenaClient.tsx](../src/components/multiplayer/CoopArenaClient.tsx), [VersusArenaClient.tsx](../src/components/multiplayer/VersusArenaClient.tsx), serta indikator bicara di [CoopHUD.tsx](../src/components/multiplayer/CoopHUD.tsx) & [VersusHUD.tsx](../src/components/multiplayer/VersusHUD.tsx).
   - Jalankan `bunx biome check --write`, `cd mp-server && bun run typecheck && bun test`, dan gerbang penuh `bun run check` di root repo.
