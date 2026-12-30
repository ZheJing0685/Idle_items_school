# 开发环境一键启动脚本
# 同时启动后端、前端和内网穿透

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  闲置物品校园交易平台 - 开发环境" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# 启动后端（后台运行）
Write-Host "[1/3] 启动后端服务..." -ForegroundColor Yellow
$projectRoot = Split-Path -Parent $PSScriptRoot
$backendPath = Join-Path $projectRoot "idle-items-school-backend"
$startBackend = @'
mvn package -DskipTests
if ($LASTEXITCODE -eq 0) {
    java -jar school-web/target/school-web-1.0.0.jar
}
'@
Start-Process powershell -WorkingDirectory $backendPath -ArgumentList "-NoExit", "-Command", $startBackend -WindowStyle Minimized
Start-Sleep -Seconds 3

# 启动前端 + 内网穿透
Write-Host "[2/3] 启动前端服务和内网穿透..." -ForegroundColor Yellow
$frontendPath = Join-Path $projectRoot "idle-items-school-frontend"

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "  服务启动中..." -ForegroundColor Green
Write-Host "  后端: http://localhost:7000" -ForegroundColor Green
Write-Host "  前端: http://localhost:5173" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""

# 启动前端服务
Set-Location $frontendPath
npm run dev
