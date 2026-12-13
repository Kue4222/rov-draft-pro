@echo off
chcp 65001 >nul
title RoV Draft Pro - One-Click Launcher (http://localhost:8787/)
cd /d "%~dp0"

echo ============================================================
echo   RoV Draft Pro — Stockfish Dual-Head NNUE x LLM Studio
echo ============================================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:8787/' -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }"
if %errorlevel%==0 (
  echo [OK] Server is already running on http://localhost:8787/
) else (
  echo [START] Starting local HTTP server on port 8787...
  start "RoV Draft Pro Server" /min powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1" -Port 8787
  timeout /t 2 /nobreak >nul
)

echo [OPEN] Opening http://localhost:8787/ in your browser...
start "" "http://localhost:8787/"
echo [DONE] Ready! Close the minimized PowerShell window when finished.
timeout /t 2 /nobreak >nul
