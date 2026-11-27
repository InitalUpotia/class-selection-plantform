@echo off
chcp 65001 >nul
title 课程 Demo 启动器 - v0.5.1 SQL 后端
cd /d "%~dp0"

echo ============================
echo   课程 Demo v0.5.1 · SQL 后端
echo ============================
echo.

set PORT=8010

netstat -ano | findstr ":%PORT%" | findstr "LISTENING" >nul
if %errorlevel% equ 0 (
    echo 检测到 %PORT% 端口已有服务，直接打开页面。
) else (
    echo [1/3] 检查 Python 虚拟环境...
    if not exist "server\.venv\Scripts\python.exe" (
        echo 首次运行：创建虚拟环境并安装依赖...
        where py >nul 2>nul
        if errorlevel 1 (
            python -m venv server\.venv
        ) else (
            py -m venv server\.venv
        )

        if exist "server\wheels" (
            echo 使用自托管依赖包（无需联网）...
            server\.venv\Scripts\python.exe -m pip install --no-index --find-links "server\wheels" -r server\requirements.txt
            if errorlevel 1 (
                echo 本地依赖安装失败，改为在线安装...
                server\.venv\Scripts\python.exe -m pip install -r server\requirements.txt
            )
        ) else (
            echo 未找到本地依赖包，改为在线安装（需要联网）...
            server\.venv\Scripts\python.exe -m pip install -r server\requirements.txt
        )
    ) else (
        echo 虚拟环境已存在。
    )

    echo [2/3] 启动 FastAPI 后端...
    start "CourseDemoServer" /D "%~dp0server" cmd /k ".venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port %PORT%"
    timeout /t 3 /nobreak >nul
)

echo [3/3] 打开浏览器...
start http://localhost:%PORT%/index.html

echo.
echo 启动完成！可以关闭本窗口。
echo API 文档：http://localhost:%PORT%/docs
echo 管理员演示账号：admin / 123456
timeout /t 3 >nul
