@echo off
rem Menghentikan Aruji Quest yang dijalankan Mulai.cmd atau tugas otomatis.
cd /d "%~dp0"
if not exist "data\mulai.pid" (
  echo Aruji Quest tidak sedang berjalan.
  exit /b 0
)
set /p ARUJI_PID=<"data\mulai.pid"
rem /T ikut menghentikan proses web dan proxy Caddy.
taskkill /PID %ARUJI_PID% /T /F >nul 2>&1
if errorlevel 1 (
  echo Gagal menghentikan proses %ARUJI_PID%. Bila dijalankan otomatis oleh Windows, jalankan berkas ini lewat "Run as administrator".
  exit /b 1
)
del "data\mulai.pid" >nul 2>&1
echo Aruji Quest dihentikan.
