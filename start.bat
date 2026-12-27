@echo off
setlocal

cd /d "%~dp0"

curl.exe --fail --silent --output nul "http://127.0.0.1:4173/admin/"
if not errorlevel 1 (
    echo PolishInfluencers server is already running.
    echo Admin panel: http://127.0.0.1:4173/admin/
    start "" "http://127.0.0.1:4173/admin/"
    goto :end
)

set "PYTHON=python"
where py >nul 2>nul
if not errorlevel 1 set "PYTHON=py -3"

%PYTHON% --version >nul 2>&1
if errorlevel 1 goto :python_missing

%PYTHON% -c "import PIL, imageio_ffmpeg, pillow_heif" >nul 2>&1
if errorlevel 1 (
    echo Installing admin server dependencies...
    %PYTHON% -m pip install -r "admin\requirements.txt"
    if errorlevel 1 goto :startup_failed
)

echo Starting PolishInfluencers server...
echo Admin panel: http://127.0.0.1:4173/admin/
echo Press Ctrl+C to stop the server.
%PYTHON% "admin\server.py"
if errorlevel 1 goto :startup_failed
goto :end

:python_missing
echo Python 3 was not found. Install Python and try again.
goto :startup_failed

:startup_failed
echo Server startup failed.
pause
exit /b 1

:end
endlocal