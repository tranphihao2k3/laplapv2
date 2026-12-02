@echo off
title LapLap - Cong cu cai dat Windows nhanh
cd /d "%~dp0"

:: Tu dong xin quyen Administrator (UAC)
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo Dang yeu cau quyen Administrator...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)

:: Tao san cac thu muc can thiet
if not exist "%~dp0Wallpapers" mkdir "%~dp0Wallpapers"
if not exist "%~dp0Drivers_WiFi" mkdir "%~dp0Drivers_WiFi"
if not exist "%~dp0Installers" mkdir "%~dp0Installers"

:: Mo giao dien PowerShell WinForms (an cua so console)
powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0LapLap-Setup.ps1"
exit /b
