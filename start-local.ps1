# Lance tous les services en local (sans Docker), chacun dans sa propre fenetre PowerShell.
# Usage : clic droit > "Executer avec PowerShell"  ou  powershell -ExecutionPolicy Bypass -File .\start-local.ps1
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Start-Process powershell -ArgumentList '-NoExit', '-Command', "Set-Location '$root\tools\redis'; .\redis-server.exe --port 6379 --bind 127.0.0.1"
Start-Sleep -Seconds 2
Start-Process powershell -ArgumentList '-NoExit', '-Command', "Set-Location '$root\back'; node server.js"
Start-Process powershell -ArgumentList '-NoExit', '-Command', "Set-Location '$root\core-service'; node src/server.js"
Start-Process powershell -ArgumentList '-NoExit', '-Command', "Set-Location '$root\ai-agent-service'; .\venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 3004"
Start-Process powershell -ArgumentList '-NoExit', '-Command', "Set-Location '$root\front'; npm run dev"

Write-Host "Services en cours de demarrage..."
Write-Host "  Frontend : http://localhost:3000"
Write-Host "  Auth     : http://localhost:5000/health"
Write-Host "  Core     : http://localhost:3005/health"
Write-Host "  IA       : http://localhost:3004/docs"
