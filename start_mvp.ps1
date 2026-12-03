Write-Host "Iniciando EPM ICE Studio en http://127.0.0.1:8000 ..." -ForegroundColor Green
Set-Location $PSScriptRoot
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
