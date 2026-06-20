@echo off
REM ============================================================
REM setup-services.bat
REM Registra (ou atualiza) o backend Go e o Nginx como servicos
REM do Windows. Seguro para rodar multiplas vezes (idempotente):
REM se o servico ja existir, apenas atualiza os parametros sem
REM remove-lo, evitando o erro "marcado para ser excluido" do
REM Windows Service Control Manager.
REM Requer NSSM: https://nssm.cc/download
REM ============================================================

SET APP_DIR=C:\dev\Projetos Claude\Desenvolvimento\financas-app
SET NSSM=C:\tools\nssm\nssm.exe
SET NGINX_DIR=C:\tools\nginx

echo =======================================
echo  Servico: Financas Backend
echo =======================================

REM ---- Verifica se o servico ja existe ----
sc query FinancasBackend >nul 2>&1
if %ERRORLEVEL%==0 (
    echo  Servico ja existe — atualizando parametros...
    %NSSM% stop FinancasBackend >nul 2>&1
    timeout /t 2 /nobreak >nul
) else (
    echo  Servico nao existe — instalando...
    %NSSM% install FinancasBackend "%APP_DIR%\backend\financas-api.exe"
)

%NSSM% set FinancasBackend AppDirectory "%APP_DIR%\backend"
%NSSM% set FinancasBackend DisplayName "Financas App - Backend API"
%NSSM% set FinancasBackend Description "Servidor Go da aplicacao Financas App"
%NSSM% set FinancasBackend Start SERVICE_AUTO_START
%NSSM% set FinancasBackend AppStdout "%APP_DIR%\backend\logs\backend.log"
%NSSM% set FinancasBackend AppStderr "%APP_DIR%\backend\logs\backend-error.log"
%NSSM% set FinancasBackend AppRotateFiles 1
%NSSM% set FinancasBackend AppRotateBytes 10485760

mkdir "%APP_DIR%\backend\logs" 2>nul

echo.
echo =======================================
echo  Servico: Nginx
echo =======================================

REM ---- Verifica se o servico ja existe ----
sc query FinancasNginx >nul 2>&1
if %ERRORLEVEL%==0 (
    echo  Servico ja existe — atualizando parametros...
    %NSSM% stop FinancasNginx >nul 2>&1
    timeout /t 2 /nobreak >nul
) else (
    echo  Servico nao existe — instalando...
    %NSSM% install FinancasNginx "%NGINX_DIR%\nginx.exe"
)

%NSSM% set FinancasNginx AppDirectory "%NGINX_DIR%"
%NSSM% set FinancasNginx DisplayName "Financas App - Nginx"
%NSSM% set FinancasNginx Description "Servidor web Nginx da aplicacao Financas App"
%NSSM% set FinancasNginx Start SERVICE_AUTO_START

echo.
echo =======================================
echo  Iniciando servicos...
echo =======================================

%NSSM% start FinancasBackend
%NSSM% start FinancasNginx

echo.
echo  Pronto! Acesse: http://financas.local
echo  Para ver logs: %APP_DIR%\backend\logs\backend.log
echo.
pause
