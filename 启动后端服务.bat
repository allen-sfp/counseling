@echo off
chcp 65001 >nul
title 拾光心理 - 后端服务 (3100)
cd /d "%~dp0"

echo ============================================
echo   拾光心理 后端服务
echo   接口地址: http://127.0.0.1:3100
echo ============================================
echo.

:: ------------------------------------------------------------
:: 0. 先确保基础设施就绪
::    后端依赖 MySQL(127.0.0.1:13306) + Redis(127.0.0.1:6379)，
::    二者由根目录 docker-compose.yml 提供。Docker Desktop 没开时
::    后端会重试 9 次后直接退出，小程序侧表现就是 ERR_CONNECTION_REFUSED。
:: ------------------------------------------------------------
echo [信息] 检查 Docker Desktop ...
tasklist /FI "IMAGENAME eq Docker Desktop.exe" 2>nul | find /I "Docker Desktop.exe" >nul
if errorlevel 1 goto start_docker
goto wait_engine

:start_docker
echo [信息] Docker Desktop 未运行，正在启动 ...
if not exist "C:\Program Files\Docker\Docker\Docker Desktop.exe" (
  echo [错误] 未找到 Docker Desktop，请先安装。
  pause
  exit /b 1
)
start "" "C:\Program Files\Docker\Docker\Docker Desktop.exe"

:wait_engine
docker info >nul 2>&1
if errorlevel 1 (
  echo   等待 Docker 引擎就绪（首次启动约 1-2 分钟）...
  timeout /t 5 /nobreak >nul
  goto wait_engine
)
echo [信息] Docker 引擎就绪，启动 MySQL / Redis 容器 ...
docker compose up -d
if errorlevel 1 (
  echo [警告] 容器启动失败，请手动执行 docker compose up -d 排查。
  echo.
)

:: ------------------------------------------------------------
:: 1. 检查 3100 端口是否已被占用（避免重复启动）
:: ------------------------------------------------------------
netstat -ano | findstr ":3100" | findstr "LISTENING" >nul 2>&1
if %errorlevel% equ 0 (
  echo [信息] 3100 端口已有服务在运行，无需重复启动。
  echo 如果那不是后端服务，请先关闭占用 3100 端口的程序。
  echo.
  pause
  exit /b 0
)

:: ------------------------------------------------------------
:: 2. 检查 dist 是否存在
:: ------------------------------------------------------------
if not exist "server\dist\main.js" (
  echo [错误] 未找到 server\dist\main.js，请先编译后端：
  echo   cd server ^&^& pnpm build
  echo.
  pause
  exit /b 1
)

echo [信息] 正在启动后端服务，请保持此窗口开启 ...
echo [信息] 关闭此窗口即停止服务，小程序将无法连接后端。
echo.

cd /d "%~dp0server"
node dist\main.js

echo.
echo [信息] 后端服务已退出。
pause
