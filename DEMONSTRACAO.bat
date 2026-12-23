@echo off
cd /d "%~dp0"
echo DEMONSTRACAO - dados ficticios, separados dos dados reais.
echo Abra http://localhost:8787 apos a mensagem de inicializacao.
echo Na primeira execucao, anote a senha exibida nesta janela.
node src/server.ts --demo
pause
