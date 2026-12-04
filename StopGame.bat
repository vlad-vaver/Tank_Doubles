@echo off
setlocal
cd /d "%~dp0"

title Tank Doubles - Stop Server

echo Stopping Tank Doubles servers...
echo.

set "STOP_FAILED=0"

call :stop_server "runtime\game-server.pid" "npm.cmd run server"
if errorlevel 1 set "STOP_FAILED=1"

call :stop_server "runtime\web-server.pid" "npm.cmd run preview"
if errorlevel 1 set "STOP_FAILED=1"

if "%STOP_FAILED%"=="1" goto error

echo.
echo Checking server ports...

powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 2567,5173 -State Listen -ErrorAction SilentlyContinue) { exit 1 } else { exit 0 }"

if errorlevel 1 goto error

echo Servers stopped successfully.
pause
exit /b 0

:stop_server

if not exist "%~1" exit /b 0

rem Validate process before stopping
powershell -NoProfile -Command "$serverPid = [int](Get-Content -LiteralPath '%~1'); $p = Get-CimInstance Win32_Process -Filter ('ProcessId = ' + $serverPid); if ($p -and $p.Name -eq 'cmd.exe' -and $p.CommandLine -like '*%~2*') { taskkill.exe /PID $serverPid /T /F; exit $LASTEXITCODE }; Write-Host 'Matching server process not found.'; exit 1"

if errorlevel 1 exit /b 1

del "%~1"
exit /b 0

:error
echo.
echo Some server ports are still in use.
echo Check server windows manually.
pause
exit /b 1