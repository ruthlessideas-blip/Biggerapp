@echo off
cd /d "%~dp0"
where py >nul 2>&1
if errorlevel 1 (
 python Live.py
) else (
 py -3 Live.py
)
if errorlevel 1 pause
