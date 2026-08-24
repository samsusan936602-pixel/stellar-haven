Stop-Process -Name "node" -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2
Set-Location "E:\web\web30"
Start-Process -FilePath "node" -ArgumentList @("node_modules/next/dist/bin/next", "dev", "-p", "3000") -WorkingDirectory "E:\web\web30" -WindowStyle Hidden
Start-Sleep -Seconds 40
$r = Invoke-WebRequest -Uri "http://localhost:3000" -UseBasicParsing -TimeoutSec 25
Write-Output "STATUS: $($r.StatusCode)"
