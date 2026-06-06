@echo off
cd /d "%~dp0"
echo Golden note research
echo.
if not exist node_modules (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo.
    echo npm install failed.
    pause
    exit /b 1
  )
)
echo Starting server at http://localhost:4189/
echo Press Ctrl+C to stop.
echo.
call npm start
pause
