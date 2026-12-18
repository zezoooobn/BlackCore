@echo off
setlocal
cd /d "%~dp0"
title BlackCore Web - Share to GitHub

echo ============================================
echo   BlackCore Web - Initial GitHub Publish
echo ============================================
echo.

where git >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Git is not installed or not in PATH.
    pause
    exit /b 1
)

if not exist ".git" (
    echo [1/5] Initializing local Git repository...
    git init
    if errorlevel 1 (
        echo [ERROR] Failed to initialize Git.
        pause
        exit /b 1
    )
) else (
    echo [1/5] Git repository already initialized.
)

:: Ensure local git identity exists
for /f "delims=" %%A in ('git config user.name 2^>nul') do set "GIT_NAME=%%A"
if not defined GIT_NAME (
    git config user.name "zezoooobn"
)
for /f "delims=" %%A in ('git config user.email 2^>nul') do set "GIT_EMAIL=%%A"
if not defined GIT_EMAIL (
    git config user.email "zezoooobn@users.noreply.github.com"
)

echo [2/5] Setting branch to main...
git branch -M main

echo [3/5] Configuring GitHub remote (origin)...
git remote get-url origin >nul 2>&1
if errorlevel 1 (
    git remote add origin https://github.com/zezoooobn/BlackCore.git
) else (
    git remote set-url origin https://github.com/zezoooobn/BlackCore.git
)

echo [4/5] Staging project files (keeping .env ignored)...
git add -A
:: Extra safety: never commit real .env secrets
git reset -- .env .env.local .env.production .env.development 2>nul

git diff --cached --quiet
if errorlevel 1 (
    git commit -m "Initial publish - BlackCore Web"
) else (
    echo No new changes to commit.
)

echo [5/5] Pushing to https://github.com/zezoooobn/BlackCore.git ...
git push -u origin main
if errorlevel 1 (
    echo.
    echo [ERROR] Push failed!
    echo If GitHub asks for login, sign in via browser or Git Credential Manager.
    echo If the remote repo already has commits, run: git pull origin main --allow-unrelated-histories
    pause
    exit /b 1
)

echo.
echo ============================================
echo   SUCCESS! Published to GitHub (main).
echo ============================================
pause
