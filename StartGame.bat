@echo off
setlocal
cd /d "%~dp0"

title Tank Doubles - Launcher

set "NODE_VERSION=16.14.2"
set "NODE_DIR=%~dp0runtime\node-v%NODE_VERSION%-win-x64"
set "NODE_ZIP=%~dp0runtime\node.zip"
set "NODE_URL=https://nodejs.org/dist/v%NODE_VERSION%/node-v%NODE_VERSION%-win-x64.zip"

echo ========================================
echo       TANK DOUBLES - LAUNCHER
echo ========================================
echo.

rem Check server ports
echo.
echo Checking server ports...

powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 2567,5173 -State Listen -ErrorAction SilentlyContinue) { exit 1 } else { exit 0 }"

if errorlevel 1 goto ports_busy

echo Server ports are available.

rem Check portable Node.js
if exist "%NODE_DIR%\node.exe" goto node_ready

echo Downloading Node.js...

if not exist "runtime" mkdir "runtime"

powershell -NoProfile -Command "Invoke-WebRequest -UseBasicParsing -Uri '%NODE_URL%' -OutFile '%NODE_ZIP%'"

if errorlevel 1 goto error

echo Extracting Node.js...

powershell -NoProfile -Command "Expand-Archive -LiteralPath '%NODE_ZIP%' -DestinationPath '%~dp0runtime' -Force"

if errorlevel 1 goto error

del "%NODE_ZIP%"

:node_ready

if not exist "%NODE_DIR%\node.exe" goto error

rem Use portable Node.js
set "PATH=%NODE_DIR%;%PATH%"

echo Node.js version:
node --version

echo npm version:
call npm --version

echo.
echo Runtime is ready.

rem Check project dependencies
echo.
echo Checking project dependencies...

if not exist "package-lock.json" goto error

rem Calculate lockfile hash
set "LOCK_HASH="
for /f %%H in ('powershell -NoProfile -Command "(Get-FileHash -LiteralPath 'package-lock.json' -Algorithm SHA256).Hash"') do set "LOCK_HASH=%%H"

if not defined LOCK_HASH goto error

rem Check installed dependencies
if not exist "node_modules\.bin\vite.cmd" goto install_dependencies
if not exist "node_modules\.bin\ts-node.cmd" goto install_dependencies
if not exist "node_modules\.bin\tsc.cmd" goto install_dependencies
if not exist "runtime\dependencies.hash" goto install_dependencies

set "SAVED_HASH="
set /p SAVED_HASH=<"runtime\dependencies.hash"

if "%LOCK_HASH%"=="%SAVED_HASH%" goto dependencies_ready

:install_dependencies

echo Installing project dependencies...

if exist "runtime\dependencies.hash" del "runtime\dependencies.hash"

call "%NODE_DIR%\npm.cmd" ci || goto error

echo %LOCK_HASH%> "runtime\dependencies.hash"

:dependencies_ready

echo.
echo Dependencies are ready.

rem Build game client
echo.
echo Building game client...

call "%NODE_DIR%\npm.cmd" run build || goto error

if not exist "dist\index.html" goto error

echo.
echo Game client built successfully.

rem Start game server
echo.
echo Starting game server...

powershell -NoProfile -Command "$p = Start-Process cmd.exe -ArgumentList '/k npm.cmd run server' -PassThru; $p.Id | Set-Content -Encoding ASCII 'runtime\game-server.pid'"
if errorlevel 1 goto error

rem Start web server
echo Starting web server...

powershell -NoProfile -Command "$p = Start-Process cmd.exe -ArgumentList '/k npm.cmd run preview -- --host 0.0.0.0 --port 5173 --strictPort' -PassThru; $p.Id | Set-Content -Encoding ASCII 'runtime\web-server.pid'"

echo.
echo Waiting for servers...

powershell -NoProfile -Command "for ($i = 0; $i -lt 60; $i++) { $game = Get-NetTCPConnection -LocalPort 2567 -State Listen -ErrorAction SilentlyContinue; $web = Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue; if ($game -and $web) { exit 0 }; Start-Sleep -Seconds 1 }; exit 1"

if errorlevel 1 goto error

cls

echo ========================================
echo       TANK DOUBLES - SERVER READY
echo ========================================
echo.
echo Play on this PC:
echo http://localhost:5173
echo.
echo Share with other players:

rem Display network addresses
powershell -NoProfile -Command "Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' -and $_.AddressState -eq 'Preferred' } | ForEach-Object { Write-Host ('http://' + $_.IPAddress + ':5173  [' + $_.InterfaceAlias + ']') }"

echo.
echo Keep server windows open while playing.
echo ========================================

rem Open game in browser
start "" "http://localhost:5173"

pause
exit /b 0

:ports_busy
echo.
echo ERROR: Port 2567 or 5173 is already in use.
echo Stop running servers and try again.
pause
exit /b 1

:error
echo.
echo ERROR: Launcher setup failed.
pause
exit /b 1