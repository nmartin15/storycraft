@echo off
setlocal enabledelayedexpansion
echo ========================================
echo Story Builder - Development Mode
echo ========================================
echo.
echo Starting consolidated development server...
echo This will:
echo   - Build frontend and watch for changes
echo   - Start backend server with auto-reload
echo   - Serve everything on http://localhost:3001
echo.

cd backend
if not exist node_modules (
    echo Installing backend dependencies...
    call npm install
    if !errorlevel! neq 0 (
        echo ERROR: Failed to install backend dependencies!
        pause
        exit /b 1
    )
)

cd ../frontend
if not exist node_modules (
    echo Installing frontend dependencies...
    call npm install
    if !errorlevel! neq 0 (
        echo ERROR: Failed to install frontend dependencies!
        pause
        exit /b 1
    )
)

cd ../backend
echo.
echo Starting development server...
echo.
npm run dev

