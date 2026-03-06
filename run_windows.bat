@echo off
setlocal enabledelayedexpansion

cd /d "%~dp0"

echo [wedding] preparing environment...

where python >nul 2>nul
if %errorlevel% neq 0 (
  echo Python не найден. Установите Python 3.10+ с галочкой "Add to PATH".
  pause
  exit /b 1
)

if not exist ".venv" (
  echo [wedding] creating venv...
  python -m venv .venv
)

call ".venv\Scripts\activate.bat"
if %errorlevel% neq 0 (
  echo [wedding] failed to activate venv
  pause
  exit /b 1
)

python -m pip install --upgrade pip >nul
python -m pip install -r requirements.txt
if %errorlevel% neq 0 (
  echo [wedding] pip install failed
  pause
  exit /b 1
)

echo [wedding] starting server...
python app.py
echo [wedding] server stopped.
pause
