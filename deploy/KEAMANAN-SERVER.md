# Panduan Hardening Server & Infrastruktur Aruji Quest

Panduan ini melengkapi pertahanan di lapisan aplikasi (Next.js CSP/HSTS, rate limit persisten IP + akun, bounded JSON body, anti-cheat server-authoritative, dan WAF ringan Caddy) dengan pengamanan sistem operasi, jaringan, serta layanan cloud.

---

## 1. Ringkasan Jalur Deployment & Lapisan Keamanan

| Lapisan | Cloud Produksi (Vercel + Turso + Cloudflare) | Windows Standalone (`Mulai.cmd`) | Linux / WSL 2 (Docker Compose) |
| :--- | :--- | :--- | :--- |
| **TLS & HSTS** | Otomatis HTTPS + HSTS (`next.config.ts`) | Caddy HTTPS + `ARUJI_HSTS` (domain publik) | Caddy HTTPS + `ARUJI_HSTS` (domain publik) |
| **WAF & Edge** | Vercel Firewall + Cloudflare R2/Worker | Caddy WAF ringan (`site-waf.caddy`) | Caddy WAF ringan (`site-waf.caddy`) |
| **Firewall Host** | Terkelola platform | Windows Defender Firewall (hanya port Caddy) | `ufw` + `iptables DOCKER-USER` |
| **Database** | Turso libSQL (TLS + Auth Token rahasia) | SQLite lokal (WAL + `busy_timeout`) | SQLite lokal (WAL + `busy_timeout`, UID 1000) |
| **Multiplayer** | Cloudflare Worker `mp-server` (JWT + S2S HMAC) | Opsional (set `MULTIPLAYER_SECRET` identik) | Opsional (set `MULTIPLAYER_SECRET` identik) |
| **Enkripsi Disk** | Terkelola platform | BitLocker / Device Encryption | LUKS |
| **Cadangan** | Turso point-in-time + export berkala | `Cadangkan.cmd` + strategi 3-2-1 | `cadangkan.sh` + strategi 3-2-1 |

---

## 2. Hardening Cloud Produksi (Vercel + Turso + Cloudflare)

1. **Rotasi & Kekuatan Rahasia (Fail-Closed):**
   - `BETTER_AUTH_SECRET`: wajib minimal **32 karakter acak** (`openssl rand -base64 36`). Aplikasi akan menolak berjalan di mode produksi jika kosong atau kurang dari 32 karakter.
   - `MULTIPLAYER_SECRET`: wajib minimal **32 karakter acak** dan **identik** antara Vercel Environment Variables dan `wrangler secret put MULTIPLAYER_SECRET` di `mp-server/`.
   - `TURSO_AUTH_TOKEN`: simpan hanya di Environment Variables Vercel dan `.env.turso` lokal (tidak pernah di-commit dan tidak pernah diprefiks `NEXT_PUBLIC_*`).
2. **Cloudflare Worker (`mp-server/`):**
   - Pastikan `APP_ORIGIN` hanya berisi domain produksi resmi (`https://aruji-quest.web.id,https://www.aruji-quest.web.id`) — **jangan** menyertakan `http://localhost:3000` di produksi.
   - Pastikan `VERCEL_APP_URL` menunjuk ke domain HTTPS produksi resmi.
3. **Cloudflare R2 (`assets.aruji-quest.web.id`):**
   - Bucket hanya melayani aset publik statis (`audio/`, `backgrounds/`, `character/`, `items/`, `monsters/`). Jangan pernah menyimpan database, cadangan `.db`, atau berkas `.env` di bucket R2.
   - CORS bucket (`deploy/r2/cors.json`) hanya mengizinkan `GET`/`HEAD` dari origin aplikasi resmi.
4. **Proxy Hops untuk Rate Limit (`ARUJI_TRUSTED_PROXY_HOPS`):**
   - Di Vercel (1 lapisan reverse proxy), bawaan `ARUJI_TRUSTED_PROXY_HOPS=1` sudah tepat karena Vercel menimpa `X-Forwarded-For`.
   - Jika menambahkan proxy tambahan di depan Vercel/Caddy (misalnya Cloudflare Proxy oranye di depan VPS Caddy), set `ARUJI_TRUSTED_PROXY_HOPS=2` agar entri IP yang dibaca adalah IP klien nyata, bukan IP proxy.
5. **Cloudflare Turnstile Anti-Bot (`/login`, `/register`, & `/forgot-password`):**
   - Di Vercel (`VERCEL=1`), Turnstile bersifat **wajib & fail-closed**: set `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET`, dan `TURNSTILE_HOSTNAMES=aruji-quest.web.id,www.aruji-quest.web.id` (jangan sertakan `localhost`/`127.0.0.1` di produksi).
   - Pada Standalone Offline / LAN (`VERCEL` tidak disetel), kosongkan keempat variabel `TURNSTILE_*` agar login/daftar offline tetap berfungsi bersih tanpa dependensi internet. Set `TURNSTILE_REQUIRED=1` jika ingin memaksa Turnstile di server publik non-Vercel.
6. **Lupa Kata Sandi (Resend HTTP API) & Google OAuth 2.0:**
   - Di produksi Vercel, set `RESEND_API_KEY` (domain-scoped *Sending access* pada `aruji-quest.web.id`) dan `EMAIL_FROM="Aruji Quest <noreply@aruji-quest.web.id>"`. Opsional set `EMAIL_RESET_REQUIRED=1` bila ingin menandai mode *misconfigured* saat key kosong.
   - Untuk login Google 1-klik, set `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` (keduanya server-only, tanpa prefiks `NEXT_PUBLIC_`). Redirect URI resmi: `https://aruji-quest.web.id/api/auth/callback/google` dan `https://www.aruji-quest.web.id/api/auth/callback/google`.
   - Pada Standalone Offline / LAN, kosongkan kelima variabel tersebut agar tombol Google & form email reset disembunyikan bersih. Operator lokal dapat mengatur ulang kata sandi pengguna secara offline memakai:
     ```bash
     bun run auth:reset-password -- --email pengguna@domain.local
     ```

---

## 3. Hardening Host Windows Standalone (`Mulai.cmd`)

1. **Windows Defender Firewall (Inbound Hanya Port Caddy):**
   - Ubah profil jaringan menjadi **Private** (Settings → Network & internet).
   - Buka PowerShell (*Run as administrator*), sesuaikan port Caddy di `.env`:
     ```powershell
     New-NetFirewallRule -DisplayName "Aruji Quest (Caddy HTTPS)" -Direction Inbound -Protocol TCP -LocalPort 443,8443 -Action Allow -Profile Private
     ```
   - **Jangan** membuka port internal Next.js (`3000`) ke jaringan luar.
2. **Matikan Remote Desktop (RDP):**
   - Settings → System → Remote Desktop → **Off**. Jika perlu akses remote, gunakan VPN privat (Tailscale / WireGuard).
3. **Aktifkan BitLocker & Jadwalkan Backup:**
   - Aktifkan BitLocker pada drive tempat folder `data\aruji-quest.db` berada dan simpan Recovery Key terpisah.
   - Jalankan `Pasang-otomatis.cmd` (*Run as administrator*) atau jadwalkan `Cadangkan.cmd` harian pukul `02.00`.

---

## 4. Hardening Host Linux / VPS (Docker Compose)

1. **SSH Hardening (Kerjakan SEBELUM Mengaktifkan Firewall):**
   - Gunakan kunci `ed25519` (`ssh-keygen -t ed25519`) lalu buat `/etc/ssh/sshd_config.d/99-aruji-hardening.conf`:
     ```sshconfig
     PermitRootLogin no
     PasswordAuthentication no
     KbdInteractiveAuthentication no
     PubkeyAuthentication yes
     X11Forwarding no
     AllowTcpForwarding no
     MaxAuthTries 3
     ```
   - Uji dengan `sudo sshd -t && sudo systemctl reload ssh` di terminal baru sebelum menutup sesi lama.
2. **Firewall `ufw` + Chain `DOCKER-USER`:**
   - Docker dapat melewati `ufw` jika port dipetakan ke `0.0.0.0`. Di `deploy/docker-compose.yml`, layanan `web` sengaja tidak memetakan port `3000` ke host (hanya `proxy` Caddy pada `80`/`443`).
   - Aktifkan firewall host:
     ```bash
     sudo ufw default deny incoming
     sudo ufw default allow outgoing
     sudo ufw allow OpenSSH
     sudo ufw allow 80/tcp
     sudo ufw allow 443/tcp
     sudo ufw enable
     ```
   - Tambahkan jaring pengaman `DOCKER-USER` pada antarmuka publik (mis. `eth0`):
     ```bash
     sudo iptables -I DOCKER-USER -i eth0 -p tcp --dport 3000 -j DROP
     ```
3. **Izin Berkas `.env` & Database:**
   - Pastikan berkas `.env` hanya dapat dibaca root/pemilik (`chmod 600 .env`) dan folder `./data/db` dimiliki UID `1000:1000` (`chmod 700 data/db`).
4. **Enkripsi Disk & Strategi Backup 3-2-1 (Anti-Ransomware):**
   - Aktifkan enkripsi disk **LUKS** saat instalasi VPS/server.
   - Jadwalkan `cadangkan.sh` via cron harian pukul `02.00`:
     ```cron
     0 2 * * * cd /opt/aruji-quest && sh cadangkan.sh >> cadangan.log 2>&1
     ```
   - Terapkan **3-2-1**: 3 salinan (aktif + backup lokal + salinan luar server/cloud ber-Object Lock atau disk eksternal offline) dan uji restore minimal 1× per bulan.

---

## 5. Akses Aman di Balik CGNAT (Tanpa Port Forwarding)

- **Akses internal / komunitas terbatas:** gunakan **Tailscale** atau **WireGuard** agar server tidak terbuka ke internet publik.
- **Akses publik memakai domain sendiri:** gunakan **Cloudflare Tunnel (`cloudflared`)** mengarah ke `https://127.0.0.1:443` (Docker) atau `http://127.0.0.1:<port-web>` (Windows Standalone) sambil menyetel `ARUJI_TRUSTED_PROXY_HOPS` yang sesuai.
