@echo off
chcp 65001 >nul
title 破甲内核 Lite 一键安装
cd /d "%~dp0"

echo ==========================================
echo   破甲内核 Lite (dsh-jailbreak-lite) 安装
echo ==========================================
echo.

rem 找 node：优先 DSH 自带，其次 PATH
set "NODE=node"
where node >nul 2>nul
if errorlevel 1 (
  if exist "%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe" (
    set "NODE=%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
  ) else (
    echo [错误] 没找到 node.exe。请先安装 DeepSeek Harness 或 Node.js 18+。
    pause
    exit /b 1
  )
)

rem install.mjs 内部会自动检查 DSH 环境，缺什么会列清楚
call "%NODE%" install.mjs
if errorlevel 1 (
  echo.
  echo [失败] 安装没成功，看上面 [失败] 提示补齐环境再重试。
  pause
  exit /b 1
)

echo.
echo 安装完成。重启 DeepSeek Harness 生效。
echo 验证：输入框上方出现「破甲内核 Lite · 已激活」，会话里问 jblite_profile 自检。
echo.
pause
