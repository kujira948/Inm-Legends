@echo off
setlocal
cd /d "%~dp0"
title Inamu Legends - Local Server

echo ==================================================
echo   Inamu Legends - Local Test Server
echo   http://localhost:3000
echo ==================================================

where node >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Node.js is not installed. Please install it from https://nodejs.org/
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo Installing packages...
    call npm install
)

rem Open the browser a little after the server starts
start "" cmd /c "timeout /t 2 >nul & start http://localhost:3000"

node server/server.js

echo.
echo Server stopped.
pause
