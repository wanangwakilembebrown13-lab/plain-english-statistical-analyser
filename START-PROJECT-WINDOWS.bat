@echo off
setlocal
cd /d "%~dp0"
echo Plain-English Statistical Analyser - local development
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 22.12 or later, then reopen this window.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Installing project packages for the first time...
  call npm install
  if errorlevel 1 goto fail
)
echo.
echo Running the statistical unit tests...
call npm test
if errorlevel 1 goto fail
echo.
echo Starting the local website. Keep this window open while using it.
call npm run dev
exit /b 0
:fail
echo.
echo A command failed. Read the error above and follow docs\BEGINNER-WINDOWS-GUIDE.md.
pause
exit /b 1
