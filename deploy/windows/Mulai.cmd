@echo off
rem Menjalankan Aruji Quest (Next.js standalone) dan proxy HTTPS Caddy.
cd /d "%~dp0"
if not exist ".env" (
  echo Berkas .env belum ada. Jalankan Siapkan.cmd atau salin .env.example menjadi .env.
  pause
  exit /b 1
)
"runtime\node.exe" mulai.mjs
if errorlevel 1 pause
