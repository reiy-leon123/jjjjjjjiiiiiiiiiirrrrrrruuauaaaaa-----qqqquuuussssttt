@echo off
rem Mendaftarkan Aruji Quest agar menyala otomatis setiap Windows hidup.
rem Jalankan lewat "Run as administrator".
cd /d "%~dp0"
schtasks /Create /TN "Aruji Quest" /TR "\"%~dp0Mulai.cmd\"" /SC ONSTART /RU SYSTEM /RL HIGHEST /F
if errorlevel 1 (
  echo Gagal mendaftarkan. Klik kanan berkas ini, lalu pilih "Run as administrator".
  pause
  exit /b 1
)
schtasks /Create /TN "Aruji Quest - Cadangan" /TR "\"%~dp0Cadangkan.cmd\"" /SC DAILY /ST 02:00 /RU SYSTEM /RL HIGHEST /F
if errorlevel 1 echo Cadangan harian gagal dijadwalkan. Jalankan Cadangkan.cmd sendiri secara berkala.
schtasks /Run /TN "Aruji Quest"
echo Aruji Quest akan menyala otomatis setiap Windows hidup.
echo Cadangan database dibuat setiap hari pukul 02.00 di folder cadangan.
pause
