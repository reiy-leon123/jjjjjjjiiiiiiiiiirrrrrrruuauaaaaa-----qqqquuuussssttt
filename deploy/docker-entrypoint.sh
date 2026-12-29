#!/bin/sh
# Entrypoint container Aruji Quest Standalone (Linux / WSL 2).
#
# Bila `TURSO_DATABASE_URL` memakai berkas SQLite lokal (`file:...`) dan berkas
# belum ada, salin template SQLite bersih (skema + kurikulum + soal + toko,
# tanpa akun pengembang) sebelum menyalakan server Next.js.
set -eu

DB_URL="${TURSO_DATABASE_URL:-file:/var/lib/aruji/db/aruji-quest.db}"
TEMPLATE_DB="/app/seed/aruji-quest-template.db"

case "$DB_URL" in
  file:*)
    DB_PATH="${DB_URL#file:}"
    DB_DIR="$(dirname "$DB_PATH")"
    mkdir -p "$DB_DIR"
    if [ ! -f "$DB_PATH" ] && [ -f "$TEMPLATE_DB" ]; then
      cp "$TEMPLATE_DB" "$DB_PATH"
      echo "[aruji-quest] Database awal disiapkan di $DB_PATH"
    fi
    ;;
esac

exec node server.js
