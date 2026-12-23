@echo off
cd /d "%~dp0"
echo ATENCAO: esta versao usa HTTP sem criptografia.
echo Use apenas na sua rede domestica privada e confiavel.
echo Nao abra portas no roteador ou em redes publicas.
echo Nenhuma configuracao de firewall sera alterada pelo script.
choice /M "Iniciar acesso na rede local"
if errorlevel 2 exit /b 1
echo Abra no computador http://localhost:8787
echo No celular conectado ao mesmo Wi-Fi, use o endereco listado pelo servidor.
echo Na primeira execucao anote a senha inicial exibida nesta janela.
node src/server.ts --lan
pause
