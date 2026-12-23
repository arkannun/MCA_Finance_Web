@echo off
cd /d "%~dp0"
powershell -NoProfile -File "%~dp0scripts\configurar-https.ps1"
pause
