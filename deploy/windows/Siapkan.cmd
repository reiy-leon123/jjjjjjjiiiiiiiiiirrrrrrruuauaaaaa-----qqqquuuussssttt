@echo off
rem Wizard persiapan otomatis Aruji Quest Standalone (Windows).
rem Disarankan: klik kanan berkas ini -> "Run as administrator"
rem agar Firewall dan jadwal cadangan otomatis ikut terpasang.
cd /d "%~dp0"
"runtime\node.exe" siapkan.mjs %*
echo.
pause
