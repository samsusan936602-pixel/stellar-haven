@echo off
cd /d E:\web\web30
taskkill /f /im node.exe 2>nul
timeout /t 2 /nobreak >nul
start "" node node_modules\next\dist\bin\next start -p 3000
timeout /t 10 /nobreak >nul
