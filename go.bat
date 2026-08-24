@echo off
cd /d E:\web\web30
taskkill /f /im node.exe 2>nul
timeout /t 2 /nobreak >nul
start "StellarHaven" cmd /c "node node_modules\next\dist\bin\next start -p 3000"
timeout /t 8 /nobreak >nul
curl -s -o nul -w "%%{http_code}" http://localhost:3000
