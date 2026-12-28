---
description: Merapikan komentar kode dan teks antarmuka pada berkas yang berubah di repo Aruji Quest (Manual Only) dan menulis ringkasannya ke `.agents/ANTISLOP.md`
---

# Workflow: antislop

Jalankan seluruh prosedur dari skill `.agents/skills/jalankan-antislop/SKILL.md`:

1. Ambil daftar berkas berubah (`git diff --name-only` + `git ls-files --others --exclude-standard`).
2. Sisihkan berkas konfigurasi, `docs/`, `.agents/`, `public/`, data JSON, dan tes.
3. Muat aturan antislop global yang sesuai jenis berkas berubah.
4. Sunting hanya komentar AI-slop dan teks UI bahasa Indonesia yang kaku tanpa menyentuh logika, enum, nama kolom, atau teks bahasa Jepang.
5. Timpa `.agents/ANTISLOP.md` (maksimal 40 baris) dan balas maksimal 3 baris dengan saran menjalankan `/check`.
