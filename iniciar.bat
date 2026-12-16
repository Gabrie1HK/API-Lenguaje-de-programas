@echo off
cd /d "%~dp0backend"
if not exist venv python -m venv venv
call venv\Scripts\activate.bat
python -m pip install -r requirements.txt || (pause & exit /b 1)
start "" cmd /c "timeout /t 3 >nul & start http://127.0.0.1:8000/app/"
python -m uvicorn main:app
pause
