# Memasang Aruji Quest Standalone di Linux / WSL 2 / VPS (Docker)

Panduan ini untuk menjalankan **Aruji Quest** secara mandiri (*self-hosted*) di server Linux, VPS, atau Windows + WSL 2 menggunakan Docker tanpa perlu source code maupun koneksi Vercel.

Paket rilis `.tar` memuat dua image siap pakai:
- **`aruji-quest-web:<versi>`** — Next.js 16 *standalone* + aset produksi `public/` (~20,7 MB) + template SQLite awal bersih (seluruh 15 tabel, materi Dojo, bank soal JLPT N5–N1, Toko, & Honor Shop, 0 akun).
- **`caddy:2.11.9-alpine`** — Reverse proxy HTTPS otomatis + filter WAF ringan + pemblokir URL pemindai (`/.env`, `/.git`, `/phpmyadmin`, dll).

Untuk server **Windows tanpa Docker**, gunakan paket zip terpisah (`aruji-quest-<versi>-windows.zip`).

---

## Prasyarat

- **Linux / VPS:** Docker Engine + plugin `docker compose` (`docker compose version`).
- **Windows + WSL 2:** Ubuntu WSL 2 + Docker Desktop / Docker Engine di WSL 2.
  > **Penting (Performa WSL 2):** Salin folder paket ke disk Linux native (`/opt/aruji-quest`), jangan menjalankan Docker + SQLite dari `/mnt/c/...` (filesystem 9p sangat lambat untuk SQLite).

---

## Pemasangan Cepat (Wizard Otomatis)

1. Salin folder rilis ke lokasi tetap, misalnya `/opt/aruji-quest`:
   ```bash
   sudo mkdir -p /opt/aruji-quest
   sudo cp -r /path/ke/aruji-quest-<versi>/. /opt/aruji-quest/
   cd /opt/aruji-quest
   ```
2. Jalankan wizard:
   ```bash
   sudo bash siapkan-server.sh
   ```
   Wizard otomatis mendeteksi OS/WSL 2, IP LAN, dan CGNAT, membuat `BETTER_AUTH_SECRET` acak, mengatur `.env` (`chmod 600`), memuat berkas `.tar` bila belum dimuat, serta menjalankan `docker compose up -d`.
3. Buka `https://<ARUJI_SITE_ADDRESS>` di browser (untuk `ARUJI_TLS=internal`, klik **Advanced → Proceed** pada kunjungan pertama), lalu daftar akun baru dan mulai bermain.

---

## Pemasangan Manual (Alternatif)

```bash
docker load -i aruji-quest-<versi>.tar
cp .env.example .env
# Edit .env: isi ARUJI_SITE_ADDRESS, ARUJI_SITE_HOST, ARUJI_TLS, dan BETTER_AUTH_SECRET (openssl rand -base64 32)
mkdir -p data/db data/caddy/logs
sudo chown -R 1000:1000 data/db
docker compose up -d
```

### Contoh Isi `.env`

**Uji coba lokal (WSL 2 / PC sendiri):**
```env
ARUJI_SITE_ADDRESS=localhost
ARUJI_SITE_HOST=localhost
ARUJI_TLS=internal
```

**Jaringan lokal (LAN / Wi-Fi):**
```env
ARUJI_SITE_ADDRESS=192.168.1.10
ARUJI_SITE_HOST=192.168.1.10
ARUJI_TLS=internal
```

**Domain publik di VPS (HTTPS Let's Encrypt otomatis):**
```env
ARUJI_SITE_ADDRESS=aruji.domain-anda.id
ARUJI_SITE_HOST=aruji.domain-anda.id
ARUJI_TLS=admin@domain-anda.id
ARUJI_HSTS=header Strict-Transport-Security max-age=31536000
```

**Akses dari internet tanpa IP publik (Cloudflare Tunnel):**
- Set `ARUJI_SITE_ADDRESS=aruji.domain-anda.id`, `ARUJI_SITE_HOST=aruji.domain-anda.id`, `ARUJI_TLS=internal`.
- Di Cloudflare Tunnel → **Routes**, arahkan hostname tersebut ke **Type: `HTTPS`**, **URL: `127.0.0.1:443`**, aktifkan **No TLS Verify**, dan isi **Origin Server Name** = `aruji.domain-anda.id`.

---

## Mengelola, Backup, & Pembaruan

- **Matikan sementara (data di `data/db` aman):** `docker compose down`
- **Nyalakan kembali:** `docker compose up -d`
- **Cek status & log:** `docker compose ps` dan `docker compose logs --tail=50 web proxy`
- **Backup database manual:** `sh cadangkan.sh` (hasil di `cadangan/database-<tanggal>.tar.gz`, 14 salinan terbaru disimpan)
- **Update ke versi baru:**
  1. `docker load -i aruji-quest-<versi-baru>.tar`
  2. Ubah `ARUJI_WEB_IMAGE=aruji-quest-web:<versi-baru>` di `.env`
  3. `docker compose up -d`

---

## Fitur Opsional

- **Database Turso Cloud:** Isi `TURSO_DATABASE_URL` dan `TURSO_AUTH_TOKEN` di `.env` jika ingin menyimpan progres ke Turso alih-alih SQLite lokal `data/db/aruji-quest.db`.
- **Aset Cloudflare R2:** Isi `NEXT_PUBLIC_ASSET_BASE_URL=https://assets.domain-anda.id` di `.env` (kosongkan untuk selalu melayani aset lokal di dalam image tanpa internet).
- **Multiplayer Co-op & Versus:** Isi `MULTIPLAYER_SECRET` (identik dengan Worker Cloudflare `mp-server/`) dan `NEXT_PUBLIC_MP_WS_URL=wss://...` di `.env`.

---

## Bila Ada yang Tidak Jalan

- **Browser `refused to connect`:** Cek `docker compose ps -a` dan `docker compose logs --tail=30 web proxy`.
- **Error `SQLITE_READONLY`:** Pastikan izin folder database milik UID `1000:1000`:
  ```bash
  sudo chown -R 1000:1000 data/db
  docker compose restart web
  ```
- **Error `port is already allocated` pada port `80`/`443`:** Hentikan web server lain di host atau ubah mapping port di `docker-compose.yml`.
