@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
REM ============================================================
REM setup-cloudflare-tunnel.bat
REM Configura o Cloudflare Tunnel para expor o Financas App
REM na internet de forma gratuita, sem dominio proprio.
REM
REM PRE-REQUISITOS (feitos uma vez, manualmente):
REM   1. Criar conta gratuita em https://cloudflare.com
REM   2. Baixar cloudflared.exe de:
REM      https://github.com/cloudflare/cloudflared/releases/latest
REM   3. Colocar cloudflared.exe em C:\tools\cloudflared\
REM   4. Rodar UMA VEZ no terminal (nao como admin):
REM         C:\tools\cloudflared\cloudflared.exe tunnel login
REM      (abre o browser para autenticar com sua conta Cloudflare)
REM   5. Depois rodar este .bat como Administrador
REM ============================================================

SET CLOUDFLARED=C:\tools\cloudflared\cloudflared.exe
SET TUNNEL_NAME=financas-app
SET LOCAL_URL=http://localhost:80
SET SERVICE_NAME=CloudflaredFinancas
SET CONFIG_DIR=C:\tools\cloudflared

echo.
echo  ====================================================
echo   Financas App - Cloudflare Tunnel Setup
echo  ====================================================
echo.

REM ---- Verifica se cloudflared existe ----
if not exist "%CLOUDFLARED%" (
    echo  ERRO: cloudflared.exe nao encontrado em %CLOUDFLARED%
    echo.
    echo  Baixe em:
    echo  https://github.com/cloudflare/cloudflared/releases/latest
    echo  e coloque em C:\tools\cloudflared\
    echo.
    pause & exit /b 1
)

echo  [1/4] Verificando autenticacao com Cloudflare...
if not exist "%CONFIG_DIR%\cert.pem" (
    echo.
    echo  ATENCAO: Voce nao esta autenticado ainda.
    echo  Execute PRIMEIRO (sem ser admin, no terminal normal):
    echo.
    echo     %CLOUDFLARED% tunnel login
    echo.
    echo  Depois rode este script novamente como Administrador.
    pause & exit /b 1
)
echo  Autenticacao OK.

REM ---- Cria o tunnel (idempotente: ignora se ja existe) ----
echo.
echo  [2/4] Criando tunnel "%TUNNEL_NAME%"...
%CLOUDFLARED% tunnel list | findstr /i "%TUNNEL_NAME%" >nul 2>&1
if %ERRORLEVEL%==0 (
    echo  Tunnel ja existe -- pulando criacao.
) else (
    %CLOUDFLARED% tunnel create %TUNNEL_NAME%
    if %ERRORLEVEL% NEQ 0 (
        echo  ERRO ao criar tunnel.
        pause & exit /b 1
    )
)

REM ---- Gera arquivo de configuracao ----
echo.
echo  [3/4] Gerando config.yml...

REM Pega o ID do tunnel criado
for /f "tokens=1" %%i in ('%CLOUDFLARED% tunnel list ^| findstr /i "%TUNNEL_NAME%"') do set TUNNEL_ID=%%i

if "%TUNNEL_ID%"=="" (
    echo  ERRO: nao foi possivel obter o ID do tunnel.
    pause & exit /b 1
)

echo tunnel: %TUNNEL_ID%                                    > "%CONFIG_DIR%\config.yml"
echo credentials-file: %CONFIG_DIR%\%TUNNEL_ID%.json       >> "%CONFIG_DIR%\config.yml"
echo.                                                       >> "%CONFIG_DIR%\config.yml"
echo ingress:                                               >> "%CONFIG_DIR%\config.yml"
echo   - service: %LOCAL_URL%                               >> "%CONFIG_DIR%\config.yml"

echo  config.yml gerado em %CONFIG_DIR%\config.yml

REM ---- Registra como servico Windows via cloudflared ----
echo.
echo  [4/4] Registrando servico Windows "%SERVICE_NAME%"...

sc query %SERVICE_NAME% >nul 2>&1
if %ERRORLEVEL%==0 (
    echo  Servico ja existe -- atualizando...
    sc stop %SERVICE_NAME% >nul 2>&1
    timeout /t 2 /nobreak >nul
    %CLOUDFLARED% service uninstall >nul 2>&1
)

%CLOUDFLARED% --config "%CONFIG_DIR%\config.yml" service install
if %ERRORLEVEL% NEQ 0 (
    echo  ERRO ao registrar servico.
    pause & exit /b 1
)

sc start %SERVICE_NAME% >nul 2>&1
timeout /t 3 /nobreak >nul

echo.
echo  ====================================================
echo   Tunnel configurado com sucesso!
echo.
echo   Sua URL publica esta em:
echo   https://dash.cloudflare.com ^> Zero Trust ^> Tunnels
echo   ^> financas-app ^> Public Hostname
echo.
echo   Ou rode no terminal:
echo   %CLOUDFLARED% tunnel info %TUNNEL_NAME%
echo  ====================================================
echo.
pause
