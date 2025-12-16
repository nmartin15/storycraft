@echo off
echo ========================================
echo Story Builder - Quick Start
echo ========================================
echo.
echo Starting consolidated development server...
echo Everything runs on http://localhost:3001
echo.

cd backend
if not exist node_modules (
    echo Installing dependencies first...
    call npm install
    cd ../frontend
    call npm install
    cd ../backend
)

echo.
echo Starting server (press Ctrl+C to stop)...
echo.
npm run dev
