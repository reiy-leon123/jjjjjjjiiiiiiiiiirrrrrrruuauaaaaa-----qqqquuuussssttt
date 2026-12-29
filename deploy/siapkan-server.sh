#!/usr/bin/env bash
# Wizard persiapan otomatis server Linux / WSL 2 (Docker) untuk Aruji Quest.
# Jalankan di folder rilis/deploy:
#   sudo bash siapkan-server.sh
#
# Alur kerja:
#   1. Deteksi perangkat, OS (Linux Native vs WSL 2), hak root, IP LAN, & CGNAT
#   2. Kumpulkan konfigurasi (semua ada bawaan, tinggal tekan Enter)
#   3. Tampilkan RENCANA PERUBAHAN dan minta konfirmasi [1/2/3]
#   4. Jalankan langkah terpilih, lalu simpan laporan ke `HASIL-SIAPKAN.txt`
#      (tanpa menuliskan nilai BETTER_AUTH_SECRET ke berkas laporan).

set -u

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
ENV_FILE="$ROOT_DIR/.env"
EXAMPLE_FILE="$ROOT_DIR/.env.example"
REPORT_FILE="$ROOT_DIR/HASIL-SIAPKAN.txt"

IS_ROOT=0
[ "$(id -u)" -eq 0 ] && IS_ROOT=1

IS_WSL=0
if grep -qiE "microsoft|wsl" /proc/version 2>/dev/null; then
  IS_WSL=1
fi

HOST_NAME="$(hostname 2>/dev/null || echo unknown)"
OS_LABEL="Linux"
if [ -f /etc/os-release ]; then
  OS_PRETTY="$(grep -E '^PRETTY_NAME=' /etc/os-release | cut -d= -f2- | tr -d '"')"
  [ -n "$OS_PRETTY" ] && OS_LABEL="$OS_PRETTY"
fi
ARCH_LABEL="$(uname -m 2>/dev/null || echo unknown)"
ENV_MODE="Linux Native (Docker)"
[ "$IS_WSL" -eq 1 ] && ENV_MODE="Windows + WSL 2 (Docker)"

LAPORAN_LANGKAH=""
catat_langkah() {
  local status="$1"
  local nama="$2"
  local detail="$3"
  local label="[DILEWATI]"
  if [ "$status" = "berhasil" ]; then
    label="[BERHASIL]"
  elif [ "$status" = "gagal" ]; then
    label="[GAGAL]   "
  fi
  LAPORAN_LANGKAH="${LAPORAN_LANGKAH}${label} ${nama}\n"
  if [ -n "$detail" ]; then
    LAPORAN_LANGKAH="${LAPORAN_LANGKAH}           ${detail}\n"
  fi
}

ambil_env_lama() {
  local kunci="$1"
  if [ -f "$ENV_FILE" ]; then
    grep -E "^${kunci}=" "$ENV_FILE" | tail -n 1 | cut -d= -f2- | tr -d '\r'
  fi
}

buat_acak_b64() {
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -base64 32 | tr '+/' '-_' | tr -d '='
  else
    head -c 32 /dev/urandom | base64 | tr '+/' '-_' | tr -d '=\n'
  fi
}

perbarui_env_kunci() {
  local berkas="$1"
  local kunci="$2"
  local nilai="$3"
  local tmp="${berkas}.tmp"
  if grep -qE "^${kunci}=" "$berkas"; then
    awk -v k="$kunci" -v v="$nilai" '
      BEGIN { FS="="; OFS="=" }
      $1 == k { print k "=" v; next }
      { print }
    ' "$berkas" > "$tmp" && mv "$tmp" "$berkas"
  else
    printf '%s=%s\n' "$kunci" "$nilai" >> "$berkas"
  fi
}

echo "======================================================================"
echo "WIZARD PERSIAPAN OTOMATIS - ARUJI QUEST (LINUX / WSL 2 DOCKER)"
echo "======================================================================"

IP_LAN="$(hostname -I 2>/dev/null | awk '{print $1}')"
[ -z "$IP_LAN" ] && IP_LAN="127.0.0.1"

CGNAT_STATUS="tidak_terdeteksi"
CGNAT_RINGKASAN="Tidak dapat dipastikan (offline atau traceroute/tracepath tidak tersedia)"
TRACE_OUT=""
if command -v traceroute >/dev/null 2>&1; then
  TRACE_OUT="$(traceroute -n -m 3 -w 1 8.8.8.8 2>/dev/null || true)"
elif command -v tracepath >/dev/null 2>&1; then
  TRACE_OUT="$(tracepath -n -m 3 8.8.8.8 2>/dev/null || true)"
fi
if [ -n "$TRACE_OUT" ]; then
  HOP2_IP="$(printf '%s\n' "$TRACE_OUT" | awk '$1 ~ /^[23]:?$/ {for(i=2;i<=NF;i++) if($i ~ /^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$/) {print $i; exit}}')"
  if [ -n "$HOP2_IP" ]; then
    if printf '%s\n' "$HOP2_IP" | grep -qE '^(10\.|100\.(6[4-9]|[7-9][0-9]|1[0-1][0-9]|12[0-7])\.|172\.(1[6-9]|2[0-9]|3[0-1])\.|192\.168\.)'; then
      CGNAT_STATUS="cgnat"
      CGNAT_RINGKASAN="TERDETEKSI CGNAT / Double-NAT (hop luar: $HOP2_IP)"
    else
      CGNAT_STATUS="publik"
      CGNAT_RINGKASAN="Bukan CGNAT (hop luar sudah IP publik: $HOP2_IP)"
    fi
  fi
fi

echo ""
echo "HASIL DETEKSI PERANGKAT:"
echo "  - Nama server    : $HOST_NAME"
echo "  - Sistem OS      : $OS_LABEL ($ARCH_LABEL)"
echo "  - Mode lingkungan: $ENV_MODE"
echo "  - Hak akses      : $([ "$IS_ROOT" -eq 1 ] && echo 'root/sudo (penuh)' || echo 'user biasa (jalankan sudo bash siapkan-server.sh untuk ufw/cron)')"
echo "  - IP LAN         : $IP_LAN"
echo "  - Cek CGNAT      : $CGNAT_RINGKASAN"

if [ "$IS_WSL" -eq 1 ]; then
  case "$ROOT_DIR" in
    /mnt/*)
      echo ""
      echo "  [PERINGATAN PERFORMA WSL 2]"
      echo "  Folder ini berada di $ROOT_DIR (filesystem 9p Windows)."
      echo "  Salin paket ke disk Linux native (/opt/aruji-quest) agar SQLite cepat:"
      echo "    sudo mkdir -p /opt/aruji-quest"
      echo "    sudo cp -r \"$ROOT_DIR/.\" /opt/aruji-quest/"
      echo "    cd /opt/aruji-quest && sudo bash siapkan-server.sh"
      echo ""
      ;;
  esac
fi

LAMA_ALAMAT="$(ambil_env_lama ARUJI_SITE_ADDRESS)"
LAMA_TLS="$(ambil_env_lama ARUJI_TLS)"
LAMA_DB="$(ambil_env_lama TURSO_DATABASE_URL)"
LAMA_R2="$(ambil_env_lama NEXT_PUBLIC_ASSET_BASE_URL)"

if [ "$IS_WSL" -eq 1 ]; then
  DEF_ALAMAT="${LAMA_ALAMAT:-localhost}"
else
  DEF_ALAMAT="${LAMA_ALAMAT:-$IP_LAN}"
fi
DEF_TLS="${LAMA_TLS:-internal}"

DISETUJUI=0
while [ "$DISETUJUI" -ne 1 ]; do
  echo ""
  echo "Tekan Enter langsung untuk menerima nilai bawaan di dalam [ ]."
  echo ""

  read -r -p "1. Alamat akses Aruji Quest tanpa https:// [$DEF_ALAMAT]: " INPUT_ALAMAT
  ARUJI_SITE_ADDRESS="${INPUT_ALAMAT:-$DEF_ALAMAT}"
  ARUJI_SITE_ADDRESS="${ARUJI_SITE_ADDRESS#https://}"
  ARUJI_SITE_ADDRESS="${ARUJI_SITE_ADDRESS#http://}"
  ARUJI_SITE_ADDRESS="${ARUJI_SITE_ADDRESS%%/*}"
  ARUJI_SITE_HOST="${ARUJI_SITE_ADDRESS%%:*}"

  read -r -p "2. Sertifikat HTTPS ('internal' untuk LAN/Tunnel, atau email untuk domain publik) [$DEF_TLS]: " INPUT_TLS
  ARUJI_TLS="${INPUT_TLS:-$DEF_TLS}"

  ARUJI_HSTS=""
  case "$ARUJI_TLS" in
    *@*) ARUJI_HSTS="header Strict-Transport-Security max-age=31536000" ;;
  esac

  read -r -p "3. URL aset Cloudflare R2 (kosongkan untuk memakai aset lokal bawaan) [${LAMA_R2}]: " INPUT_R2
  NEXT_PUBLIC_ASSET_BASE_URL="${INPUT_R2:-$LAMA_R2}"

  MAU_UFW=0
  MAU_CRON=0
  MAU_UP=0
  if [ "$IS_ROOT" -eq 1 ] && [ "$IS_WSL" -ne 1 ]; then
    read -r -p "4. Atur Firewall ufw (izinkan OpenSSH, 80, 443)? [Y/t]: " JAWAB_FW
    case "${JAWAB_FW:-y}" in [tTnN]*) MAU_UFW=0 ;; *) MAU_UFW=1 ;; esac
  fi
  if [ "$IS_ROOT" -eq 1 ]; then
    read -r -p "5. Pasang jadwal backup harian cadangkan.sh pukul 02.00 (cron)? [Y/t]: " JAWAB_CRON
    case "${JAWAB_CRON:-y}" in [tTnN]*) MAU_CRON=0 ;; *) MAU_CRON=1 ;; esac
  fi
  read -r -p "6. Muat image (.tar bila ada) dan jalankan docker compose up -d sekarang? [Y/t]: " JAWAB_UP
  case "${JAWAB_UP:-y}" in [tTnN]*) MAU_UP=0 ;; *) MAU_UP=1 ;; esac

  echo ""
  echo "======================================================================"
  echo "RENCANA PERUBAHAN YANG AKAN DIJALANKAN"
  echo "======================================================================"
  echo "Perangkat : $HOST_NAME ($OS_LABEL / $ARCH_LABEL | $ENV_MODE)"
  echo "Jaringan  : $CGNAT_RINGKASAN"
  echo ""
  echo "1. Buat/perbarui berkas .env:"
  echo "   - Alamat aplikasi  : https://${ARUJI_SITE_ADDRESS}"
  echo "   - Mode TLS         : ${ARUJI_TLS}"
  echo "   - Database         : ${LAMA_DB:-SQLite lokal ./data/db/aruji-quest.db}"
  echo "   - Aset R2          : ${NEXT_PUBLIC_ASSET_BASE_URL:-lokal bawaan image}"
  echo "   - BETTER_AUTH_SECRET: otomatis minimal 32 karakter acak"
  echo "2. Firewall ufw       : $([ "$MAU_UFW" -eq 1 ] && echo 'AKTIFKAN (OpenSSH, 80, 443)' || echo 'DILEWATI')"
  echo "3. Jadwal cron 02.00  : $([ "$MAU_CRON" -eq 1 ] && echo 'PASANG cadangkan.sh harian' || echo 'DILEWATI')"
  echo "4. Docker Compose     : $([ "$MAU_UP" -eq 1 ] && echo 'YA (docker load + up -d)' || echo 'TIDAK (manual nanti)')"
  echo "======================================================================"
  echo ""
  echo "  [1] Ya, jalankan semua sekarang"
  echo "  [2] Ulangi pengaturan dari awal"
  echo "  [3] Keluar (batal, tidak ada yang diubah)"
  read -r -p "Pilihan [1/2/3] [1]: " PILIHAN_KONFIRM
  PILIHAN_KONFIRM="${PILIHAN_KONFIRM:-1}"

  if [ "$PILIHAN_KONFIRM" = "1" ]; then
    DISETUJUI=1
  elif [ "$PILIHAN_KONFIRM" = "3" ]; then
    echo "Dibatalkan. Tidak ada yang diubah."
    exit 0
  fi
done

AUTH_SECRET="$(ambil_env_lama BETTER_AUTH_SECRET)"
if [ -z "$AUTH_SECRET" ] || [ "${#AUTH_SECRET}" -lt 32 ] || echo "$AUTH_SECRET" | grep -q "ganti-dengan"; then
  AUTH_SECRET="$(buat_acak_b64)"
fi

CADANGAN_ENV=""
if [ -f "$ENV_FILE" ]; then
  CADANGAN_ENV="${ROOT_DIR}/.env.bak-$(date +%Y%m%d-%H%M%S)"
  cp "$ENV_FILE" "$CADANGAN_ENV"
elif [ -f "$EXAMPLE_FILE" ]; then
  cp "$EXAMPLE_FILE" "$ENV_FILE"
else
  touch "$ENV_FILE"
fi

if perbarui_env_kunci "$ENV_FILE" "ARUJI_SITE_ADDRESS" "$ARUJI_SITE_ADDRESS" \
  && perbarui_env_kunci "$ENV_FILE" "ARUJI_SITE_HOST" "$ARUJI_SITE_HOST" \
  && perbarui_env_kunci "$ENV_FILE" "ARUJI_TLS" "$ARUJI_TLS" \
  && perbarui_env_kunci "$ENV_FILE" "ARUJI_HSTS" "$ARUJI_HSTS" \
  && perbarui_env_kunci "$ENV_FILE" "BETTER_AUTH_SECRET" "$AUTH_SECRET" \
  && perbarui_env_kunci "$ENV_FILE" "BETTER_AUTH_URL" "https://${ARUJI_SITE_ADDRESS}" \
  && perbarui_env_kunci "$ENV_FILE" "NEXT_PUBLIC_ASSET_BASE_URL" "$NEXT_PUBLIC_ASSET_BASE_URL"; then
  chmod 600 "$ENV_FILE" 2>/dev/null || true
  catat_langkah "berhasil" "Membuat & memperbarui berkas .env" "Izin berkas diset 600; BETTER_AUTH_URL=https://${ARUJI_SITE_ADDRESS}."
else
  catat_langkah "gagal" "Membuat & memperbarui berkas .env" "Gagal menulis ke $ENV_FILE."
fi

mkdir -p "$ROOT_DIR/data/db" "$ROOT_DIR/data/caddy/logs" 2>/dev/null || true
if [ "$IS_ROOT" -eq 1 ]; then
  chown -R 1000:1000 "$ROOT_DIR/data/db" 2>/dev/null || true
fi

STATUS_FW="Dilewati"
if [ "$MAU_UFW" -eq 1 ]; then
  if command -v ufw >/dev/null 2>&1; then
    ufw default deny incoming >/dev/null 2>&1 || true
    ufw default allow outgoing >/dev/null 2>&1 || true
    ufw allow OpenSSH >/dev/null 2>&1 || true
    ufw allow 80/tcp >/dev/null 2>&1 || true
    ufw allow 443/tcp >/dev/null 2>&1 || true
    ufw --force enable >/dev/null 2>&1 || true
    STATUS_FW="Aktif (OpenSSH, 80, 443)"
    catat_langkah "berhasil" "Mengatur Firewall ufw" "$STATUS_FW"
  else
    STATUS_FW="Gagal (ufw tidak terpasang)"
    catat_langkah "gagal" "Mengatur Firewall ufw" "Pasang dulu dengan: sudo apt install -y ufw"
  fi
else
  catat_langkah "dilewati" "Mengatur Firewall ufw" "Dipilih dilewati atau lingkungan WSL 2."
fi

STATUS_CRON="Dilewati"
if [ "$MAU_CRON" -eq 1 ]; then
  if command -v crontab >/dev/null 2>&1; then
    CRON_LINE="0 2 * * * cd ${ROOT_DIR} && sh cadangkan.sh >> cadangan.log 2>&1"
    CURRENT_CRON="$(crontab -l 2>/dev/null || true)"
    if printf '%s\n' "$CURRENT_CRON" | grep -Fq "cadangkan.sh"; then
      STATUS_CRON="Sudah terdaftar"
      catat_langkah "berhasil" "Menjadwalkan backup harian (02.00)" "Jadwal sudah ada di crontab."
    elif (printf '%s\n%s\n' "$CURRENT_CRON" "$CRON_LINE" | sed '/^$/d' | crontab -); then
      STATUS_CRON="Aktif pukul 02.00"
      catat_langkah "berhasil" "Menjadwalkan backup harian (02.00)" "$CRON_LINE"
    else
      STATUS_CRON="Gagal ditulis"
      catat_langkah "gagal" "Menjadwalkan backup harian (02.00)" "Gagal menulis crontab."
    fi
  else
    STATUS_CRON="Gagal (crontab tidak tersedia)"
    catat_langkah "gagal" "Menjadwalkan backup harian (02.00)" "Pasang paket cron terlebih dahulu."
  fi
else
  catat_langkah "dilewati" "Menjadwalkan backup harian (02.00)" "Dipilih untuk dilewati."
fi

STATUS_DOCKER="Belum dijalankan"
if [ "$MAU_UP" -eq 1 ]; then
  if ! command -v docker >/dev/null 2>&1; then
    STATUS_DOCKER="Gagal (docker belum terpasang)"
    catat_langkah "gagal" "Menjalankan Docker Compose" "Pasang Docker & plugin docker compose terlebih dahulu."
  else
    IMG_VAL="$(ambil_env_lama ARUJI_WEB_IMAGE)"
    if [ -n "$IMG_VAL" ] && ! docker image inspect "$IMG_VAL" >/dev/null 2>&1; then
      TAR_ARSIP="$(ls -1 "$ROOT_DIR"/aruji-quest-*.tar 2>/dev/null | head -n 1 || true)"
      if [ -n "$TAR_ARSIP" ] && [ -f "$TAR_ARSIP" ]; then
        echo "  [INFO] Memuat image Docker dari $(basename "$TAR_ARSIP")..."
        if docker load -i "$TAR_ARSIP"; then
          catat_langkah "berhasil" "Memuat image Docker (.tar)" "Dimuat dari $(basename "$TAR_ARSIP")."
        else
          catat_langkah "gagal" "Memuat image Docker (.tar)" "Gagal menjalankan docker load."
        fi
      fi
    fi

    if (cd "$ROOT_DIR" && docker compose up -d); then
      STATUS_DOCKER="Berjalan (docker compose up -d)"
      catat_langkah "berhasil" "Menjalankan Docker Compose" "$STATUS_DOCKER"
    else
      STATUS_DOCKER="Gagal dijalankan"
      catat_langkah "gagal" "Menjalankan Docker Compose" "Cek log dengan: docker compose ps -a && docker compose logs --tail=30"
    fi
  fi
else
  catat_langkah "dilewati" "Menjalankan Docker Compose" "Dipilih untuk dijalankan manual nanti."
fi

cetak_laporan() {
  echo "======================================================================"
  echo "LAPORAN PERSIAPAN OTOMATIS - ARUJI QUEST (LINUX / WSL 2 DOCKER)"
  echo "======================================================================"
  echo "Perangkat : $HOST_NAME ($OS_LABEL / $ARCH_LABEL | $ENV_MODE)"
  echo "Jaringan  : $CGNAT_RINGKASAN"
  echo ""
  echo "1. RINGKASAN STATUS"
  echo "----------------------------------------------------------------------"
  printf '%b' "$LAPORAN_LANGKAH"
  echo ""
  echo "2. KONFIGURASI AKTIF"
  echo "----------------------------------------------------------------------"
  echo "- Berkas konfigurasi : $ENV_FILE"
  [ -n "$CADANGAN_ENV" ] && echo "- Cadangan .env lama : $CADANGAN_ENV"
  echo "- Alamat aplikasi    : https://${ARUJI_SITE_ADDRESS}"
  echo "- Mode TLS           : ${ARUJI_TLS}"
  echo "- BETTER_AUTH_SECRET : (tersimpan di .env - tidak ditulis ke laporan)"
  echo "- Firewall           : ${STATUS_FW}"
  echo "- Jadwal backup cron : ${STATUS_CRON}"
  echo "- Status Docker      : ${STATUS_DOCKER}"
  echo ""
  echo "3. LANGKAH BERIKUTNYA"
  echo "----------------------------------------------------------------------"
  echo "1. Buka https://${ARUJI_SITE_ADDRESS} di browser."
  echo "   (Pada mode TLS internal, lanjutkan peringatan sertifikat lokal.)"
  echo "2. Daftar akun pertama melalui halaman /register dan buat karakter."
  if [ "$CGNAT_STATUS" != "publik" ]; then
    echo "3. KONEKSI CGNAT / TANPA IP PUBLIK:"
    echo "   - Akses LAN tetap normal. Untuk akses internet tanpa port forwarding,"
    echo "     gunakan Cloudflare Tunnel (arah ke https://127.0.0.1:443, No TLS Verify)"
    echo "     atau Tailscale (lihat README.md)."
  fi
  echo "======================================================================"
}

cetak_laporan | tee "$REPORT_FILE"
echo ""
echo "Laporan disimpan ke: $REPORT_FILE"
