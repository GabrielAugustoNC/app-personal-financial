@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
REM ============================================================
REM commit.bat
REM Automatiza git add + commit (com sugestao de mensagem) + push.
REM Execute sempre que quiser subir as alteracoes para o repositorio.
REM NAO precisa de privilegios de Administrador.
REM ============================================================

SET APP_DIR=C:\dev\Projetos Claude\Desenvolvimento\financas-app

echo.
echo  ====================================================
echo   Financas App - Commit Automatico
echo  ====================================================
echo.

cd /d "%APP_DIR%"

REM ---- 1. Verifica se ha alteracoes ----
git status --porcelain > "%TEMP%\git_status.txt"
for /f %%i in ("%TEMP%\git_status.txt") do set SIZE=%%~zi

if "%SIZE%"=="0" (
    echo  Nenhuma alteracao detectada. Nada para commitar.
    echo.
    del "%TEMP%\git_status.txt" 2>nul
    pause
    exit /b 0
)

REM ---- 2. Conta arquivos alterados por area do projeto ----
REM ATENCAO: git usa barra normal (/) nos caminhos, mesmo no Windows.
set BACKEND_COUNT=0
set FRONTEND_COUNT=0
set DOCS_COUNT=0
set NEW_COUNT=0
set DEL_COUNT=0
set MOD_COUNT=0

for /f "tokens=1,2*" %%a in (%TEMP%\git_status.txt) do (
    set "STATUS=%%a"
    set "FILEPATH=%%b"

    echo !FILEPATH! | findstr /b /i "backend/"  >nul && set /a BACKEND_COUNT+=1
    echo !FILEPATH! | findstr /b /i "frontend/" >nul && set /a FRONTEND_COUNT+=1
    echo !FILEPATH! | findstr /i "\.md$"        >nul && set /a DOCS_COUNT+=1

    if "!STATUS!"=="??" set /a NEW_COUNT+=1
    if "!STATUS!"=="A"  set /a NEW_COUNT+=1
    if "!STATUS!"=="D"  set /a DEL_COUNT+=1
    if "!STATUS!"=="M"  set /a MOD_COUNT+=1
)

REM ---- 3. Monta sugestao de mensagem (com fallback garantido) ----
REM Define um valor padrao ANTES de qualquer verificacao, para nunca
REM ficar em branco mesmo se a deteccao de pastas falhar.
set "SUGGESTION=chore: atualizacoes diversas"

if %NEW_COUNT% gtr 0 if %DEL_COUNT%==0 if %MOD_COUNT%==0 set "SUGGESTION=feat: adiciona novos arquivos"

if %BACKEND_COUNT% gtr 0 set "SUGGESTION=backend: atualizacoes no servidor Go"
if %FRONTEND_COUNT% gtr 0 set "SUGGESTION=frontend: atualizacoes na interface React"
if %BACKEND_COUNT% gtr 0 if %FRONTEND_COUNT% gtr 0 set "SUGGESTION=fullstack: atualizacoes no backend e frontend"
if %DOCS_COUNT% gtr 0 if %BACKEND_COUNT%==0 if %FRONTEND_COUNT%==0 set "SUGGESTION=docs: atualizacao de documentacao"

REM ---- 4. Mostra resumo e pede confirmacao da mensagem ----
echo  Alteracoes detectadas (backend: %BACKEND_COUNT% / frontend: %FRONTEND_COUNT% / docs: %DOCS_COUNT%):
echo  --------------------------------------------------
type "%TEMP%\git_status.txt"
echo  --------------------------------------------------
echo.
echo  Sugestao de commit:
echo    "%SUGGESTION%"
echo.
set "CUSTOM_MSG="
set /p CUSTOM_MSG="  Pressione ENTER para usar a sugestao, ou digite sua mensagem: "

if "%CUSTOM_MSG%"=="" (
    set "FINAL_MSG=%SUGGESTION%"
) else (
    set "FINAL_MSG=%CUSTOM_MSG%"
)

del "%TEMP%\git_status.txt" 2>nul

REM ---- 5. git add + commit + push ----
echo.
echo  [1/3] Adicionando arquivos...
git add .

echo  [2/3] Criando commit: "%FINAL_MSG%"
git commit -m "%FINAL_MSG%"
if %ERRORLEVEL% NEQ 0 (
    echo  ERRO: falha ao criar o commit.
    pause & exit /b 1
)

echo  [3/3] Enviando para o repositorio remoto...
git push
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo  ERRO: falha no push. Verifique sua conexao ou configuracao do remote.
    echo  Voce pode tentar manualmente com: git push
    pause & exit /b 1
)

echo.
echo  ====================================================
echo   Commit e push concluidos com sucesso!
echo  ====================================================
echo.
pause
