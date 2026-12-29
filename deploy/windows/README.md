# Memasang Aruji Quest Standalone di Windows (Tanpa Docker)

Panduan ini untuk menjalankan **Aruji Quest** secara mandiri di komputer **Windows 64-bit** tanpa perlu memasang Docker, Node.js, maupun Bun. Semua kebutuhan sudah tersedia di dalam folder paket ini (`runtime\node.exe`, `runtime\caddy.exe`, hasil build standalone, aset game, dan template database SQLite bersih).

Server dapat berjalan **100% offline di PC sendiri atau jaringan Wi-Fi/LAN lokal**.

---

## Langkah Pemasangan

### Cara Cepat (Wizard Otomatis — Disarankan)

1. Ekstrak zip ke lokasi tetap, misalnya `C:\ArujiQuest` (jangan dijalankan dari dalam file `.zip`).
2. Klik kanan **`Siapkan.cmd`** → **Run as administrator**.
   Wizard akan mendeteksi IP LAN, CGNAT, dan port kosong, mengisi `.env` (termasuk `BETTER_AUTH_SECRET` acak 32 byte), serta opsional membuka Windows Firewall (profil *Private*) dan mendaftarkan auto-start + backup harian 02.00.
3. Klik dua kali **`Mulai.cmd`**. Pada start pertama, database awal (`data\aruji-quest.db`) disiapkan otomatis dari template bersih.
4. Buka `https://<ARUJI_SITE_ADDRESS>` di browser (pada mode sertifikat `internal`, klik **Advanced → Proceed**), lalu daftar akun pertama melalui `/register`.

### Cara Manual (Alternatif)

1. Ekstrak zip ke folder tetap, misalnya `C:\ArujiQuest`.
2. Buka Command Prompt di folder itu lalu salin contoh konfigurasi:
   ```cmd
   copy .env.example .env
   ```
3. Buat rahasia sesi `BETTER_AUTH_SECRET` (minimal 32 karakter acak):
   ```cmd
   runtime\node.exe -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```
4. Buka `.env` dengan Notepad, tempel nilai `BETTER_AUTH_SECRET`, dan atur `ARUJI_SITE_ADDRESS` (mis. `localhost` atau `192.168.1.10`, atau `192.168.1.10:9443` bila port 443 dipakai program lain).
5. Klik dua kali **`Mulai.cmd`**.

---

## Menyalakan, Mematikan, & Otomatisasi

- **Menyalakan:** klik dua kali `Mulai.cmd`.
- **Mematikan sementara (data di folder `data\` tetap aman):** klik dua kali `Hentikan.cmd`.
- **Menyala otomatis saat Windows hidup + backup harian pukul 02.00:** klik kanan `Pasang-otomatis.cmd` → **Run as administrator** (`Copot-otomatis.cmd` untuk membatalkan).
- **Backup manual:** klik dua kali `Cadangkan.cmd` (hasil di `cadangan\data-<tanggal>.zip`, maksimal 14 salinan).

---

## Akses dari Luar Jaringan (Opsional)

- **Cloudflare Tunnel (gratis, tembus CGNAT):**
  1. Pasang `cloudflared` di komputer yang sama dengan `Mulai.cmd`.
  2. Di dashboard Cloudflare Tunnel → **Routes**, arahkan domain Anda ke `http://127.0.0.1:3000` (sesuai `ARUJI_PORT_WEB` di `.env`).
  3. Di `.env`, isi `ARUJI_SITE_ADDRESS=aruji.domain-anda.id` dan `ARUJI_TLS=internal`.
- **Tailscale (VPN privat tanpa domain):**
  1. Pasang Tailscale dan catat IP `100.x.y.z`.
  2. Isi `ARUJI_SITE_ADDRESS=100.x.y.z` (atau `100.x.y.z:9443`) dan `ARUJI_TLS=internal` di `.env`.

---

## Database, R2, & Multiplayer (Opsional)

- **SQLite Lokal (bawaan):** Biarkan `TURSO_DATABASE_URL=` kosong — data tersimpan di `data\aruji-quest.db`.
- **Turso Cloud:** Isi `TURSO_DATABASE_URL=libsql://...` dan `TURSO_AUTH_TOKEN=...` di `.env`.
- **Cloudflare R2:** Biarkan `NEXT_PUBLIC_ASSET_BASE_URL=` kosong agar 100% offline memakai aset lokal bawaan paket, atau isi URL R2 bila ingin memuat aset dari R2.
- **Multiplayer Hybrid:** Isi `MULTIPLAYER_SECRET` dan `NEXT_PUBLIC_MP_WS_URL=wss://...` bila menghubungkan ke Cloudflare Worker `mp-server/`.

---

## Memperbarui ke Versi Baru

1. Jalankan `Hentikan.cmd`.
2. Ekstrak paket versi baru ke folder baru.
3. Salin folder `data\` dan berkas `.env` dari folder lama ke folder baru.
4. Jalankan `Mulai.cmd` (dan jalankan ulang `Pasang-otomatis.cmd` bila sebelumnya diaktifkan).

---

## Bila Ada yang Tidak Jalan

- **`Mulai.cmd` langsung menutup:** buka Command Prompt di folder ini lalu jalankan:
  ```cmd
  runtime\node.exe mulai.mjs --periksa
  ```
  Perintah tersebut akan menampilkan baris `.env` yang kurang atau port yang sedang bentrok.
- **Cek log proses:** buka `log\web.log` (Next.js) dan `log\proxy.log` (Caddy HTTPS).
- **Port 443 sudah dipakai program lain:** jalankan `Siapkan.cmd` atau ubah `ARUJI_SITE_ADDRESS=192.168.1.10:9443` di `.env`.
