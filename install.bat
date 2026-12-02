@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto NONODE
echo Installing agy-reasoning-effort...
node "scripts\install.mjs" %*
if errorlevel 1 goto FAILED
echo.
pause
exit /b 0
:NONODE
echo [ERROR] Node.js 22 or newer is required: https://nodejs.org/
pause
exit /b 1
:FAILED
echo.
echo [ERROR] Installation failed. Check the messages above.
pause
exit /b 1
