@echo off
setlocal
cd /d "%~dp0"
echo Feche o MCA Finance antigo e todos os servidores MCA Finance Web.
echo O banco original sera lido e copiado, sem substituicao.
echo O destino data\financeiro.db NAO deve existir.
echo Se ja houver banco web, faca backup e mova-o manualmente antes.
set /p "DB=Informe o caminho completo do arquivo financeiro.db (sem aspas): "
if not defined DB exit /b 1
node scripts/import.ts "%DB%"
pause
