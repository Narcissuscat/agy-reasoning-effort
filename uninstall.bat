@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto NONODE
node "scripts\uninstall.mjs" %*
if errorlevel 1 goto FAILED
pause
exit /b 0
:NONODE
echo [ERROR] Node.js 22 or newer is required: https://nodejs.org/
pause
exit /b 1
:FAILED
echo [ERROR] Uninstall failed.
pause
exit /b 1
