@echo off
setlocal
cd /d "%~dp0"
echo =========================================
echo MCA Finance Web - Atualizar versao 0.21.0
echo =========================================
echo Extraia este ZIP em uma pasta SEPARADA da instalacao atual.
echo Feche o servidor antigo e demais instancias do MCA Finance Web.
echo O atualizador guarda backup dos bancos e arquivos do codigo.
echo Nao modifica data\financeiro.db, data\demo.db ou data\auth.json ou os bancos de auditoria.
choice /M "Confirma que o servidor esta fechado"
if errorlevel 2 exit /b 1
set /p "DEST=Digite a pasta da instalacao antiga (sem aspas): "
if not defined DEST exit /b 1
node scripts/update.ts "%DEST%"
if errorlevel 1 (
 echo Atualizacao interrompida. Leia a mensagem acima.
) else (
 echo Atualizacao concluida. Abra a pasta da instalacao antiga.
)
pause
