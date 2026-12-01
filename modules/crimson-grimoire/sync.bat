@echo off
cd /d "%~dp0"
node "tools\vault-sync.mjs"
echo.
pause
