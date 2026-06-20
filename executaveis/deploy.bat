@echo off
REM ============================================================
REM deploy.bat
REM Compila frontend e backend, copia dist para o Nginx e reinicia servicos.
REM ============================================================

SET APP_DIR=C:\dev\Projetos Claude\Desenvolvimento\financas-app
SET NGINX_HTML=C:\tools\nginx\html

echo.
echo  ====================================================
echo   Financas App - Deploy Local
echo  ====================================================
echo.

REM ---- 1. Build do Frontend ----
echo  [1/4] Gerando build do frontend React...
cd /d "%APP_DIR%\frontend"
call npm run build
if %ERRORLEVEL% NEQ 0 (
    echo  ERRO: falha no build do frontend.
    pause & exit /b 1
)
echo  Frontend compilado com sucesso.

REM ---- 2. Copia dist para o Nginx ----
echo.
echo  [2/4] Copiando build para o Nginx...
del /q /s "%NGINX_HTML%\*" >nul 2>&1
xcopy /e /i /y "%APP_DIR%\backend\dist\*" "%NGINX_HTML%\" >nul
if %ERRORLEVEL% NEQ 0 (
    echo  ERRO: falha ao copiar arquivos para o Nginx.
    pause & exit /b 1
)
echo  Arquivos copiados para %NGINX_HTML%

REM ---- 3. Compilacao do Backend Go ----
echo.
echo  [3/4] Compilando backend Go...
cd /d "%APP_DIR%\backend"
go build -o financas-api.exe .
if %ERRORLEVEL% NEQ 0 (
    echo  ERRO: falha na compilacao do backend.
    pause & exit /b 1
)
echo  Backend compilado: backend\financas-api.exe

REM ---- 4. Reinicia os servicos ----
echo.
echo  [4/4] Reiniciando servicos Windows...
sc stop FinancasBackend >nul 2>&1
timeout /t 2 /nobreak >nul
sc start FinancasBackend >nul 2>&1
sc stop FinancasNginx >nul 2>&1
timeout /t 1 /nobreak >nul
sc start FinancasNginx >nul 2>&1

echo.
echo  ====================================================
echo   Deploy concluido! Acesse: http://financas.local
echo  ====================================================
echo.
pause
exit /b 0
