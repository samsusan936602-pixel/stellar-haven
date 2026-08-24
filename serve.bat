@echo off
cd /d E:\web\web30
taskkill /f /im node.exe 2>nul
timeout /t 2 /nobreak >nul
start "StellarHaven Server" /min cmd /c "npx next dev -p 3000"
timeout /t 40 /nobreak >nul
curl -s -o nul -w "%%{http_code}" http://localhost:3000
