@echo off
setlocal
cd /d "%~dp0"
call npm install
if errorlevel 1 goto fail
call npm test
if errorlevel 1 goto fail
call npm run build
if errorlevel 1 goto fail
echo.
echo Build successful. The deployable website is in the dist folder.
pause
exit /b 0
:fail
echo Build failed. Read the error above.
pause
exit /b 1
