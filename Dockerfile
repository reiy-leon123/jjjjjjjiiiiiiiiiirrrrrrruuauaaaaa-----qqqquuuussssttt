# ==============================================================================
# Aruji Quest — Image Docker Web (Next.js 16 Standalone) untuk Linux / WSL 2.
#
# Hasilnya hanya memuat build `standalone`, aset produksi `public/` (~20,7 MB),
# dan template SQLite bersih (`seed/aruji-quest-template.db`) tanpa `src/`,
# tanpa source map, dan tanpa `.env` pengembang.
#
# Bangun paket rilis lengkap (image .tar + compose + Caddy + wizard):
#   bun run image:build --versi <versi>
# ==============================================================================

# Tahap 1: dependensi
FROM oven/bun:1.5-alpine AS deps
WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# Tahap 2: build standalone + template DB bersih
FROM oven/bun:1.5-alpine AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV ARUJI_BUILD_STANDALONE=1

RUN bun run assets:manifest \
  && bun run build \
  && bun scripts/build-standalone-db.ts --out /app/seed/aruji-quest-template.db

# Penjaga keamanan: pastikan tidak ada `.env*`, source `.ts/.tsx`, atau `.map`
# di luar `node_modules` yang lolos ke image rilis.
RUN rm -f .next/standalone/.env* \
  && find .next/standalone -name "*.map" -not -path "*/node_modules/*" -delete \
  && bocor="$(find .next/standalone -not -path '*/node_modules/*' \
       \( -name '.env*' -o -name '*.ts' -o -name '*.tsx' -o -name '*.map' \) -print)" \
  && if [ -n "$bocor" ]; then echo "Berkas terlarang ditemukan di standalone:"; echo "$bocor"; exit 1; fi

# Tahap 3: runner minimal non-root (UID 1000)
FROM node:26-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/seed/aruji-quest-template.db ./seed/aruji-quest-template.db
COPY --chown=node:node deploy/docker-entrypoint.sh /usr/local/bin/aruji-entrypoint.sh

RUN chmod +x /usr/local/bin/aruji-entrypoint.sh \
  && mkdir -p /var/lib/aruji/db \
  && chown -R node:node /var/lib/aruji

USER node
EXPOSE 3000

ENTRYPOINT ["/usr/local/bin/aruji-entrypoint.sh"]
