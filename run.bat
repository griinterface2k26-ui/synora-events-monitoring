@echo off
setlocal enabledelayedexpansion
title SYNORA - Inter-College Meet 2026

cd /d "%~dp0"

echo ==================================================
echo   SYNORA - Inter-College Meet 2026 Launcher
echo ==================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in PATH.
    echo Please install Node.js LTS from https://nodejs.org/ and try again.
    pause
    exit /b 1
)

where npm >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] npm was not found in PATH.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [INFO] node_modules not found. Installing dependencies...
    call npm install
    if !errorlevel! neq 0 (
        echo [ERROR] Failed to install dependencies.
        pause
        exit /b 1
    )
    echo.
)

if not exist ".env" (
    if exist ".env.example" (
        copy ".env.example" ".env" >nul
        echo [NOTICE] Created .env from .env.example.
        echo.
    )
)

set "USE_EMULATOR=false"
if exist ".env" (
    findstr /i /c:"VITE_USE_FIREBASE_EMULATOR=true" ".env" >nul
    if !errorlevel! equ 0 set "USE_EMULATOR=true"
)

if "!USE_EMULATOR!"=="true" (
    echo [INFO] Local Firebase Emulator mode is enabled.
    powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8080/' -TimeoutSec 2 | Out-Null; Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:9099/' -TimeoutSec 2 | Out-Null; exit 0 } catch { exit 1 }" >nul 2>nul
    if !errorlevel! neq 0 (
        set "EMU_ARGS=--only auth,firestore --export-on-exit=./.emulator-data"
        if exist ".emulator-data\firebase-export-metadata.json" (
            set "EMU_ARGS=--only auth,firestore --import=./.emulator-data --export-on-exit=./.emulator-data"
        )
        echo [INFO] Starting Firebase Auth + Firestore Emulators in a new window...
        start "EventSync Firebase Emulators" cmd /k "cd /d ""%~dp0"" && npx firebase emulators:start !EMU_ARGS!"
        echo [INFO] Waiting for Auth ^(127.0.0.1:9099^) and Firestore ^(127.0.0.1:8080^)...
        powershell -NoProfile -Command "$ready=$false; for($i=0; $i -lt 60; $i++){ try { Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8080/' -TimeoutSec 1 | Out-Null; Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:9099/' -TimeoutSec 1 | Out-Null; $ready=$true; break } catch { Start-Sleep -Seconds 1 } }; if(-not $ready){ exit 1 }"
        if !errorlevel! neq 0 (
            echo [ERROR] Firebase Emulators did not start in time. Check the Emulator window.
            pause
            exit /b 1
        )
    ) else (
        echo [INFO] Firebase Auth & Firestore Emulators are already running.
    )

    echo [INFO] Seeding local Firebase Auth & Firestore data...
    call node scripts/seed-emulator.mjs
    if !errorlevel! neq 0 (
        echo [ERROR] Failed to seed local Firebase Emulator.
        pause
        exit /b 1
    )
    echo.
)

echo [INFO] Starting SYNORA web server at http://localhost:5173 ...
echo [INFO] Press Ctrl+C in this window to stop the web server.
echo.

call npm run dev -- --open
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] SYNORA exited with an error.
    pause
    exit /b 1
)

endlocal
