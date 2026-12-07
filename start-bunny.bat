@echo off
title Cute Female Bunny
rem Always run from the folder this file lives in
cd /d "%~dp0"

echo.
echo   ==========================================
echo      Cute Female Bunny  -  Voice AI
echo   ==========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo   Node.js is not installed.
  echo   Download the LTS version from https://nodejs.org and run this again.
  echo.
  pause
  exit /b 1
)

if not exist "bunny-app\node_modules" (
  echo   First run: installing dependencies, this takes a minute...
  echo.
  call npm --prefix bunny-app install
  if errorlevel 1 (
    echo.
    echo   npm install failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)

echo   Starting Bunny at http://localhost:5173
echo   Your browser will open automatically. Close this window to stop her.
echo.
call npm --prefix bunny-app run dev -- --open

echo.
echo   Bunny has stopped.
pause
