@echo off
echo =======================================================
echo            MAARGA - Biker Safety Platform
echo =======================================================
echo.
echo Starting both Backend and Frontend servers...
echo.
echo Backend will run on: http://localhost:5000
echo Frontend will run on: http://localhost:3000
echo.
echo MongoDB: Connected to Atlas
echo Environment: Development
echo.
echo Press any key to continue or Ctrl+C to cancel...
pause > nul
echo.

echo Starting Backend Server...
cd /d "%~dp0backend"
start "Maarga Backend" cmd /k "npm run dev"

echo Waiting 5 seconds for backend to start...
timeout /t 5 /nobreak > nul

echo Starting Frontend Server...
cd /d "%~dp0frontend"
start "Maarga Frontend" cmd /k "npm start"

echo.
echo =======================================================
echo  Both servers are starting in separate windows!
echo.
echo  Backend: http://localhost:5000/api
echo  Frontend: http://localhost:3000
echo  
echo  MongoDB Atlas connection string configured!
echo =======================================================
echo.
echo Press any key to exit this window...
pause > nul