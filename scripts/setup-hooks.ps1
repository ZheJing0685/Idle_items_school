[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $ScriptDir
$HooksDir = Join-Path $ProjectRoot ".githooks"

$separator = '=' * 42

Write-Host $separator -ForegroundColor Cyan
Write-Host " Git Hooks Setup" -ForegroundColor Cyan
Write-Host $separator -ForegroundColor Cyan
Write-Host ""

if (-not (Test-Path $HooksDir)) {
    Write-Host "[ERROR] .githooks directory not found: $HooksDir" -ForegroundColor Red
    exit 1
}

Push-Location $ProjectRoot
try {
    git config core.hooksPath .githooks
    Write-Host "[OK] core.hooksPath set to .githooks" -ForegroundColor Green
} finally {
    Pop-Location
}

Write-Host ""
Write-Host "Installed hooks:" -ForegroundColor Yellow
Get-ChildItem -Path $HooksDir -File | ForEach-Object {
    Write-Host "  - $($_.Name)" -ForegroundColor White
}

Write-Host ""
Write-Host $separator -ForegroundColor Cyan
Write-Host " Setup complete! Git hooks are now active." -ForegroundColor Green
Write-Host $separator -ForegroundColor Cyan
