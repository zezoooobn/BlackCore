@echo off
setlocal
cd /d "%~dp0"
title BlackCore Web - Auto Update GitHub

echo ============================================
echo   BlackCore Web - Auto Update to GitHub
echo ============================================
echo.

where git >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Git is not installed or not in PATH.
    pause
    exit /b 1
)

if not exist ".git" (
    echo [INFO] Repository not initialized yet. Running share.bat first...
    call "%~dp0share.bat"
    exit /b %errorlevel%
)

:: Ensure remote points to the right repo
git remote get-url origin >nul 2>&1
if errorlevel 1 (
    git remote add origin https://github.com/zezoooobn/BlackCore.git
) else (
    git remote set-url origin https://github.com/zezoooobn/BlackCore.git
)

echo [1/3] Checking for updated files...
git add -A
:: Extra safety: never commit real .env secrets
git reset -- .env .env.local .env.production .env.development 2>nul

git diff --cached --quiet
if not errorlevel 1 (
    echo.
    echo [OK] No new updates found. Everything is already up to date!
    pause
    exit /b 0
)

for /f "delims=" %%T in ('powershell -NoProfile -Command "Get-Date -Format 'yyyy-MM-dd HH:mm:ss'"') do set "NOW_TS=%%T"
if not defined NOW_TS set "NOW_TS=auto-update"

echo [2/3] Committing changes (%NOW_TS%)...
git commit -m "Update BlackCore Web (%NOW_TS%)"
if errorlevel 1 (
    echo [ERROR] Commit failed.
    pause
    exit /b 1
)

echo [3/3] Pushing updates to GitHub (main)...
git push -u origin main
if errorlevel 1 (
    echo.
    echo [ERROR] Push failed! Trying to sync remote changes and push again...
    git pull --rebase origin main
    if errorlevel 1 (
        echo [ERROR] Could not auto-sync with remote. Resolve conflicts or check your GitHub login.
        pause
        exit /b 1
    )
    git push -u origin main
    if errorlevel 1 (
        echo [ERROR] Push still failed.
        pause
        exit /b 1
    )
)

echo.
echo ============================================
echo   SUCCESS! Updates pushed to GitHub (main).
echo   Vercel will auto-redeploy in seconds.
echo ============================================
pause
