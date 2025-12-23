@echo off
echo Starting Maarga Frontend Server...
echo.
echo Environment: Development
echo Port: 3000
echo API URL: http://localhost:5000/api
echo.

cd /d "%~dp0frontend"
if not exist package.json (
    echo Error: package.json not found in frontend directory!
    pause
    exit /b 1
)

echo Installing dependencies...
call npm install

echo Starting development server...
call npm start

pause