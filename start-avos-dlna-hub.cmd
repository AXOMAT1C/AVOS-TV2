@echo off
setlocal
set "APP_DIR=%~dp0"
set "NODE_EXE=%APP_DIR%..\..\node\node.exe"
if not exist "%NODE_EXE%" set "NODE_EXE=node"

powershell -NoProfile -Command "try { Invoke-WebRequest -Uri 'http://127.0.0.1:8095/api/status' -TimeoutSec 1 -UseBasicParsing | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 (
    start "AVOS TV & DLNA Hub" /min "%NODE_EXE%" "%APP_DIR%serve-avos-tv.mjs"
    timeout /t 2 /nobreak >nul
)
start "" "http://localhost:8095/dlna.html"
