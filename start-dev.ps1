Stop-Process -Name "node" -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 3
$p = Start-Process -FilePath "node" -ArgumentList "node_modules/next/dist/bin/next","dev","-p","3000" -WorkingDirectory "E:\web\web30" -PassThru -WindowStyle Hidden
Write-Output "Started PID: $($p.Id)"
Start-Sleep -Seconds 35
try {
    $r = Invoke-WebRequest -Uri "http://localhost:3000" -UseBasicParsing -TimeoutSec 25
    Write-Output "STATUS: $($r.StatusCode)"
} catch {
    Write-Output "ERROR: $($_.Exception.Message)"
}
