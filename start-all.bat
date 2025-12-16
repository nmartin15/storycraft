@echo off
setlocal enabledelayedexpansion
echo ========================================
echo Story Builder - Consolidated Server
echo ========================================
echo.
echo Starting single development server...
echo This will:
echo   - Build frontend and watch for changes
echo   - Start backend server with auto-reload
echo   - Serve everything on http://localhost:3001
echo.

echo [Step 1/3] Checking backend dependencies...
cd backend
if not exist node_modules (
    echo Installing backend dependencies...
    call npm install
    if !errorlevel! neq 0 (
        echo ERROR: Failed to install backend dependencies!
        pause
        exit /b 1
    )
) else (
    echo Backend dependencies found.
)
cd ..

echo.
echo [Step 2/3] Checking frontend dependencies...
cd frontend
if not exist node_modules (
    echo Installing frontend dependencies...
    call npm install
    if !errorlevel! neq 0 (
        echo ERROR: Failed to install frontend dependencies!
        pause
        exit /b 1
    )
) else (
    echo Frontend dependencies found.
)
cd ..

echo.
echo [Step 3/3] Starting consolidated server...
echo.
echo ========================================
echo Server starting on http://localhost:3001
echo ========================================
echo.
echo The server will:
echo   - Auto-rebuild frontend on file changes
echo   - Auto-reload backend on file changes
echo   - Serve API at http://localhost:3001/api
echo   - Serve frontend at http://localhost:3001
echo.
echo Press Ctrl+C to stop the server
echo.

cd backend
npm run dev
