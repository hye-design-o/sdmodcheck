@echo off
setlocal
cd /d "%~dp0"
if not exist "runtime\node.exe" (
  echo Please extract the entire ZIP file before starting the app.
  pause
  exit /b 1
)
"%~dp0runtime\node.exe" "%~dp0server.cjs"
if errorlevel 1 pause
endlocal
