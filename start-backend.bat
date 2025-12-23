@echo off
echo Starting Maarga Backend Server...
echo.
echo Database: MongoDB Atlas
echo Environment: Development
echo Port: 5000
echo.

cd /d "%~dp0backend"
if not exist package.json (
    echo Error: package.json not found in backend directory!
    pause
    exit /b 1
)

echo Installing dependencies...
call npm install

echo Starting server...
call npm run dev

pause