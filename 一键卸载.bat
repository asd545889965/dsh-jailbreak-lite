@echo off
chcp 65001 >nul
title 破甲内核 Lite 一键卸载
cd /d "%~dp0"

set "NODE=node"
where node >nul 2>nul
if errorlevel 1 (
  if exist "%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe" (
    set "NODE=%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
  ) else (
    echo [错误] 没找到 node.exe。
    pause
    exit /b 1
  )
)

call "%NODE%" uninstall.mjs
if errorlevel 1 (
  echo [失败] 卸载出错。
  pause
  exit /b 1
)
echo.
echo 卸载完成。重启 DeepSeek Harness 生效。
pause
