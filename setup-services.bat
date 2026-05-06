@echo off
REM ============================================================
REM setup-services.bat
REM Registra o backend Go e o Nginx como serviços do Windows.
REM Execute UMA ÚNICA VEZ como Administrador.
REM Requer NSSM: https://nssm.cc/download
REM ============================================================

SET APP_DIR=C:\dev\Projetos Claude\Desenvolvimento\financas-app
SET NSSM=C:\tools\nssm\nssm.exe
SET NGINX_DIR=C:\tools\nginx

echo =======================================
echo  Registrando servico: Financas Backend
echo =======================================

REM Remove serviço anterior se existir
%NSSM% stop FinancasBackend 2>nul
%NSSM% remove FinancasBackend confirm 2>nul

REM Registra o backend Go como serviço Windows
%NSSM% install FinancasBackend "%APP_DIR%\backend\financas-api.exe"
%NSSM% set FinancasBackend AppDirectory "%APP_DIR%\backend"
%NSSM% set FinancasBackend DisplayName "Financas App - Backend API"
%NSSM% set FinancasBackend Description "Servidor Go da aplicacao Financas App"
%NSSM% set FinancasBackend Start SERVICE_AUTO_START
%NSSM% set FinancasBackend AppStdout "%APP_DIR%\backend\logs\backend.log"
%NSSM% set FinancasBackend AppStderr "%APP_DIR%\backend\logs\backend-error.log"
%NSSM% set FinancasBackend AppRotateFiles 1
%NSSM% set FinancasBackend AppRotateBytes 10485760

REM Cria pasta de logs se não existir
mkdir "%APP_DIR%\backend\logs" 2>nul

echo =======================================
echo  Registrando servico: Nginx
echo =======================================

%NSSM% stop FinancasNginx 2>nul
%NSSM% remove FinancasNginx confirm 2>nul

%NSSM% install FinancasNginx "%NGINX_DIR%\nginx.exe"
%NSSM% set FinancasNginx AppDirectory "%NGINX_DIR%"
%NSSM% set FinancasNginx DisplayName "Financas App - Nginx"
%NSSM% set FinancasNginx Description "Servidor web Nginx da aplicacao Financas App"
%NSSM% set FinancasNginx Start SERVICE_AUTO_START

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
