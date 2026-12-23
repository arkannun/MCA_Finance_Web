@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Instale o Node.js 24 ou superior. & pause & exit /b 1)
node src/server.ts --lan --https
pause
