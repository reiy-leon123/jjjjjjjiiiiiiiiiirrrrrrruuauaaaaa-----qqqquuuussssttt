#!/bin/sh
# Cadangan database harian untuk paket Docker Aruji Quest.
#
# Menghentikan container `web` sebentar (beberapa detik) agar berkas SQLite
# tertutup utuh, mengemas `./data/db` ke `cadangan/`, lalu menyalakan kembali.
# Hanya ARUJI_SIMPAN_CADANGAN salinan terbaru yang disimpan (bawaan 14).
#
# Jadwal cron harian pukul 02.00:
#   0 2 * * * cd /opt/aruji-quest && sh cadangkan.sh >> cadangan.log 2>&1
set -eu
cd "$(dirname "$0")"

SIMPAN="${ARUJI_SIMPAN_CADANGAN:-14}"
NAMA="cadangan/database-$(date +%Y%m%d-%H%M).tar.gz"
mkdir -p cadangan

if [ ! -d data/db ]; then
  echo "Folder database (data/db) tidak ditemukan." >&2
  exit 1
fi

docker compose stop web
trap 'docker compose start web' EXIT
tar -czf "$NAMA" -C data db
echo "Tersimpan: $NAMA"

ls -1t cadangan/database-*.tar.gz | tail -n +"$((SIMPAN + 1))" | while read -r lama; do
  rm -f "$lama"
done
