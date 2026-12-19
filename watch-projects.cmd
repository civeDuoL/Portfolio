@echo off
cd /d "%~dp0"
node scripts/projects.mjs --watch
if errorlevel 1 pause
