@echo off
cd /d "%~dp0"

if not defined PORT set "PORT=47193"

set STOPPED=0
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /C:":%PORT%" ^| findstr /C:"LISTENING"') do (
  taskkill /F /T /PID %%p >nul 2>&1
  if not errorlevel 1 set STOPPED=1
)

taskkill /FI "WINDOWTITLE eq Agent Message Board*" /T /F >nul 2>&1

if %STOPPED%==1 (
  echo Message board stopped.
) else (
  echo Message board is not running.
)

pause
