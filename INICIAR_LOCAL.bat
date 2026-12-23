@echo off
cd /d "%~dp0"
echo Abra http://localhost:8787 apos o inicio do servidor.
echo Na primeira execucao anote a senha inicial exibida nesta janela.
node src/server.ts
pause
