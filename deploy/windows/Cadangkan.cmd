@echo off
rem Cadangan folder data Aruji Quest (menghentikan aplikasi sebentar agar SQLite utuh).
rem Hanya 14 salinan terbaru yang disimpan di folder cadangan\.
cd /d "%~dp0"
set ARUJI_JALAN=0
if exist "data\mulai.pid" set ARUJI_JALAN=1
if "%ARUJI_JALAN%"=="1" call Hentikan.cmd
if not exist "cadangan" mkdir "cadangan"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; $nama='cadangan\data-'+(Get-Date -Format 'yyyyMMdd-HHmm')+'.zip'; Compress-Archive -Path 'data\*' -DestinationPath $nama -Force; Get-ChildItem 'cadangan\data-*.zip' | Sort-Object Name -Descending | Select-Object -Skip 14 | Remove-Item; Write-Output ('Tersimpan: '+$nama)"
set ARUJI_HASIL=%errorlevel%
if "%ARUJI_JALAN%"=="1" (
  schtasks /Query /TN "Aruji Quest" >nul 2>&1
  if errorlevel 1 (
    start "" "%~dp0Mulai.cmd"
  ) else (
    schtasks /Run /TN "Aruji Quest" >nul
  )
)
if not "%ARUJI_HASIL%"=="0" echo Cadangan gagal dibuat.
exit /b %ARUJI_HASIL%
