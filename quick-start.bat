@echo off
REM WhatsApp Automation Landing Page - Quick Start Script for Windows
REM This script helps you get started quickly

echo.
echo ========================================
echo WhatsApp Automation Landing Page
echo Quick Start
echo ========================================
echo.

REM Check if Node.js is installed
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Node.js is not installed!
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

echo [OK] Node.js detected
node -v
echo [OK] npm detected
call npm -v
echo.

REM Check if node_modules exists
if not exist "node_modules\" (
    echo [INFO] Installing dependencies...
    call npm install
    
    if %ERRORLEVEL% EQU 0 (
        echo [OK] Dependencies installed successfully!
    ) else (
        echo [ERROR] Failed to install dependencies
        pause
        exit /b 1
    )
) else (
    echo [OK] Dependencies already installed
)

echo.
echo ========================================
echo Setup complete!
echo ========================================
echo.
echo Available commands:
echo   npm start       - Start development server (http://localhost:3000)
echo   npm run build   - Build for production
echo   npm test        - Run tests
echo.
echo Documentation:
echo   README.md       - Project overview
echo   SETUP.md        - Detailed setup guide
echo   FEATURES.md     - Complete features list
echo.
echo To start the development server, run:
echo   npm start
echo.
pause
