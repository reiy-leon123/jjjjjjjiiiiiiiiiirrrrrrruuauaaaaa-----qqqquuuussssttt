---
description: Menjalankan gerbang kualitas `bun run check` di root repo Aruji Quest dan menulis ringkasannya ke `.agents/HASIL.md`
---

# Workflow: check

Jalankan seluruh prosedur dari skill `.agents/skills/jalankan-check/SKILL.md`:

1. Pastikan folder `.agents/logs/` tersedia, lalu jalankan `bun run check` (atau `bun run check:quick` jika diminta `quick`) dan alihkan seluruh output ke `.agents/logs/check.log`.
2. Kumpulkan metadata git (`git rev-parse --short HEAD` dan `git status --short`).
3. Analisis ringkasan gate dan galat dari `.agents/logs/check.log`.
4. Timpa `.agents/HASIL.md` sesuai template di skill `jalankan-check`.
5. Balas ke percakapan maksimal 3 baris: status, jumlah galat, dan lokasi ringkasan `.agents/HASIL.md`.
