@echo off
title HVAC English Pro - Modo App Laptop
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Necesitas instalar Node.js LTS desde https://nodejs.org/
  pause
  exit /b 1
)

if not exist ".env" (
  copy ".env.example" ".env" >nul
  echo [AVISO] Se creo el archivo .env. Abrelo y coloca tu GEMINI_API_KEY para activar el tutor IA.
)

if not exist "node_modules" (
  echo Instalando dependencias por primera vez...
  call npm install
)

start "" /B cmd /c "timeout /t 3 >nul && (start msedge --app=http://localhost:3000 2>nul || start http://localhost:3000)"
call npm run dev
