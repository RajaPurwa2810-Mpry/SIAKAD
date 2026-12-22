@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Pasang Node.js 24 dahulu. & pause & exit /b 1)
node -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)" || (echo Perlu Node.js 24. & pause & exit /b 1)
if not exist "node_modules\mariadb\package.json" (
  call npm ci --no-audit --no-fund
  if errorlevel 1 goto gagal
)
if not exist ".env" (
  call npm run setup
  if errorlevel 1 goto gagal
)
call npm start
if errorlevel 1 goto gagal
exit /b 0
:gagal
echo Periksa layanan MariaDB, port, .env dan koneksi internet saat instalasi pertama.
pause
exit /b 1
