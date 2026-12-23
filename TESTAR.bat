@echo off
cd /d "%~dp0"
node --test tests/*.test.ts
set "RESULT=%errorlevel%"
if not "%RESULT%"=="0" (
 echo Testes falharam.
) else (
 echo Testes concluidos.
)
pause
exit /b %RESULT%
