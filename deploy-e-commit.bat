@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
REM ============================================================
REM executar-tudo.bat
REM Executa em sequencia: deploy.bat -> setup-services.bat -> commit.bat
REM Forca elevacao automatica para Administrador (UAC) se necessario.
REM Local esperado: raiz do projeto financas-app, com os 3 scripts
REM dentro da subpasta "executaveis".
REM ============================================================

REM ---- 0. Verifica se ja esta rodando como Administrador ----
REM "net session" so funciona com privilegios elevados — usado aqui
REM apenas como teste, sem efeito colateral real.
net session >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo  Privilegios de administrador necessarios.
    echo  Solicitando elevacao via UAC...
    powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -WorkingDirectory '%~dp0' -Verb RunAs"
    exit /b
)

REM ---- A partir daqui, a janela ja esta rodando como Administrador ----
SET SCRIPT_DIR=%~dp0
SET EXEC_DIR=%SCRIPT_DIR%executaveis

echo.
echo  ====================================================
echo   Financas App - Pipeline Completo (Administrador)
echo  ====================================================
echo.
echo  Ordem de execucao:
echo    1. deploy.bat           (build + restart dos servicos)
echo    2. setup-services.bat   (registro/atualizacao dos servicos Windows)
echo    3. commit.bat           (git add + commit + push)
echo.
pause

REM ---- 1/3: Deploy ----
echo.
echo  [1/3] Executando deploy.bat...
echo  ----------------------------------------------------
call "%EXEC_DIR%\deploy.bat"
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo  ERRO: deploy.bat falhou. Pipeline interrompido.
    pause
    exit /b 1
)

REM ---- 2/3: Setup Services ----
echo.
echo  [2/3] Executando setup-services.bat...
echo  ----------------------------------------------------
call "%EXEC_DIR%\setup-services.bat"
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo  ERRO: setup-services.bat falhou. Pipeline interrompido.
    pause
    exit /b 1
)

REM ---- 3/3: Commit ----
echo.
echo  [3/3] Executando commit.bat...
echo  ----------------------------------------------------
call "%EXEC_DIR%\commit.bat"

echo.
echo  ====================================================
echo   Pipeline completo finalizado com sucesso!
echo  ====================================================
echo.
pause
