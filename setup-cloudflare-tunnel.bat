@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
REM ============================================================
REM setup-cloudflare-tunnel.bat
REM Modo Quick Tunnel — sem dominio, sem zona, sem conta necessaria.
REM URL publica gerada automaticamente pela Cloudflare (ex: abc.trycloudflare.com)
REM ATENCAO: a URL muda a cada reinicio do servico.
REM ============================================================

SET CLOUDFLARED=C:\tools\cloudflared\cloudflared.exe
SET LOCAL_URL=http://localhost:80
SET SERVICE_NAME=FinancasTunnel
SET LOG_FILE=C:\tools\cloudflared\tunnel.log

echo.
echo  ====================================================
echo   Financas App - Cloudflare Quick Tunnel
echo  ====================================================
echo.

REM ---- Verifica se cloudflared existe ----
if not exist "%CLOUDFLARED%" (
    echo  ERRO: cloudflared.exe nao encontrado em:
    echo  %CLOUDFLARED%
    echo.
    echo  Baixe em: https://github.com/cloudflare/cloudflared/releases/latest
    echo  Arquivo: cloudflared-windows-amd64.exe
    echo  Renomeie para cloudflared.exe e coloque em C:\tools\cloudflared\
    echo.
    pause & exit /b 1
)
echo  cloudflared.exe encontrado. OK.

REM ---- Remove servico anterior se existir ----
echo.
echo  [1/2] Verificando servico existente...
sc query %SERVICE_NAME% >nul 2>&1
if %ERRORLEVEL%==0 (
    echo  Servico ja existe — removendo para recriar...
    net stop %SERVICE_NAME% >nul 2>&1
    timeout /t 2 /nobreak >nul
    sc delete %SERVICE_NAME% >nul 2>&1
    timeout /t 2 /nobreak >nul
    echo  Servico removido.
) else (
    echo  Nenhum servico anterior encontrado.
)

REM ---- Instala como servico Windows via NSSM ----
echo.
echo  [2/2] Registrando servico Windows "%SERVICE_NAME%"...

SET NSSM=C:\tools\nssm\nssm.exe
if not exist "%NSSM%" (
    echo  NSSM nao encontrado. Usando sc.exe como alternativa...
    sc create %SERVICE_NAME% binPath= "\"%CLOUDFLARED%\" tunnel --url %LOCAL_URL% --logfile \"%LOG_FILE%\"" start= auto
) else (
    %NSSM% install %SERVICE_NAME% "%CLOUDFLARED%"
    %NSSM% set %SERVICE_NAME% AppParameters "tunnel --url %LOCAL_URL%"
    %NSSM% set %SERVICE_NAME% AppDirectory "C:\tools\cloudflared"
    %NSSM% set %SERVICE_NAME% DisplayName "Financas App - Cloudflare Tunnel"
    %NSSM% set %SERVICE_NAME% Description "Expoe o Financas App na internet via Cloudflare Quick Tunnel"
    %NSSM% set %SERVICE_NAME% Start SERVICE_AUTO_START
    %NSSM% set %SERVICE_NAME% AppStdout "%LOG_FILE%"
    %NSSM% set %SERVICE_NAME% AppStderr "%LOG_FILE%"
)

net start %SERVICE_NAME%
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo  ERRO ao iniciar o servico.
    pause & exit /b 1
)

timeout /t 4 /nobreak >nul

echo.
echo  ====================================================
echo   Tunnel iniciado com sucesso!
echo.
echo   Para descobrir sua URL publica, aguarde ~10 segundos
echo   e consulte o arquivo de log:
echo   %LOG_FILE%
echo.
echo   Procure por uma linha como:
echo   https://xxxx.trycloudflare.com
echo.
echo   Ou rode no terminal:
echo   "%CLOUDFLARED%" tunnel --url %LOCAL_URL%
echo   (mostra a URL na tela em tempo real)
echo  ====================================================
echo.

REM Tenta mostrar a URL do log automaticamente
timeout /t 5 /nobreak >nul
echo  Procurando URL no log...
findstr /i "trycloudflare.com" "%LOG_FILE%" 2>nul
echo.
pause
