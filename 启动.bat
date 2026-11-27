@echo off
chcp 65001 >nul
title 课程 Demo 启动器 - v0.4
cd /d "%~dp0"

echo ============================
echo    课程 Demo v0.4 一键启动
echo ============================
echo.

set PORT=8010

netstat -ano | findstr ":%PORT%" | findstr "LISTENING" >nul
if %errorlevel% equ 0 (
    echo 检测到 %PORT% 端口已有服务器，直接打开页面。
) else (
    echo [1/2] 启动本地网页服务器...
    where py >nul 2>nul
    if errorlevel 1 (
        start "CourseDemoWebServer" cmd /c "python -m http.server %PORT%"
    ) else (
        start "CourseDemoWebServer" cmd /c "py -m http.server %PORT%"
    )
    timeout /t 2 /nobreak >nul
)

echo [2/2] 打开浏览器...
start http://localhost:%PORT%/index.html

echo.
echo 启动完成！可以关闭本窗口。
timeout /t 3 >nul
