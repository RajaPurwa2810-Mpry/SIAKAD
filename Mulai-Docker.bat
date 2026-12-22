@echo off
cd /d "%~dp0"
docker compose up -d --build --wait
if errorlevel 1 (
 echo Periksa Docker Desktop dan baca pesan di atas.
 pause
 exit /b 1
)
start "" http://127.0.0.1:3000
