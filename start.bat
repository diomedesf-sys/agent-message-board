@echo off
title Agent Message Board
cd /d "%~dp0"

if not exist "node_modules\" (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo npm install failed.
    pause
    exit /b 1
  )
)

echo Starting on http://127.0.0.1:47193
npm start
if errorlevel 1 pause
