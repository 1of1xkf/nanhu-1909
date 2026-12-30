@echo off
setlocal
if not exist "%~dp0index.html" goto missing
if not exist "%~dp0assets\nanhu.js" goto missing
if not exist "%~dp0assets\manifest.js" goto missing
if not exist "%~dp0assets\student.js" goto missing
if not exist "%~dp0assets\heroSkin.js" goto missing
if not exist "%~dp0assets\heroHair.js" goto missing
if not exist "%~dp0assets\heroWear.js" goto missing
start "" "%~dp0index.html"
exit /b 0
:missing
echo Missing game assets. Extract the entire folder before starting.
pause
exit /b 1
