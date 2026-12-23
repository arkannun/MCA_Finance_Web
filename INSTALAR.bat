@echo off
setlocal
cd /d "%~dp0"
echo ==========================================
echo MCA Finance Web - verificacao do ambiente
echo ==========================================
node -e "if(!(Number(process.versions.node.split('.')[0])>=24))process.exit(1)" >nul 2>&1
if not errorlevel 1 goto ready
echo Necessario Node.js versao 24 ou superior.
where winget >nul 2>&1
if errorlevel 1 (
 echo Instale o Node.js pelo site oficial https://nodejs.org/
 pause
 exit /b 1
)
choice /M "Baixar e instalar Node.js LTS pelo winget agora"
if errorlevel 2 exit /b 1
winget install --id OpenJS.NodeJS.LTS --exact
if errorlevel 1 (
 echo Instalacao falhou. Verifique a mensagem acima.
 pause
 exit /b 1
)
echo Feche e abra novamente esta janela para atualizar o PATH.
pause
exit /b 0
:ready
echo Node.js localizado:
node --version
echo Nenhuma dependencia adicional precisa ser instalada.
echo Verifique o funcionamento:
call TESTAR.bat
exit /b %errorlevel%
