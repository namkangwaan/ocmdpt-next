@echo off
REM oCMD Platform - Swagger Documentation Update Script (Windows)
REM This script regenerates Swagger/OpenAPI documentation from Go annotations

echo.
echo 🔄 Updating Swagger API Documentation...
echo.

REM Check if swag is installed
where swag >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo ❌ swag command not found!
    echo 📦 Installing swaggo/swag...
    go install github.com/swaggo/swag/cmd/swag@latest
    if %ERRORLEVEL% EQU 0 (
        echo ✅ swag installed successfully
        echo.
    ) else (
        echo ❌ Failed to install swag
        exit /b 1
    )
)

REM Navigate to backend directory
cd /d "%~dp0\.."

echo 📁 Current directory: %CD%
echo.

REM Generate Swagger docs
echo 🔨 Generating Swagger documentation...
swag init

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ✅ Swagger documentation generated successfully!
    echo.
    echo 📄 Generated files:
    echo    - docs\swagger.json
    echo    - docs\swagger.yaml
    echo    - docs\docs.go
    echo.
    echo 🌐 View documentation at:
    echo    http://localhost:8090/swagger/index.html
    echo.
    echo ✨ Done!
) else (
    echo.
    echo ❌ Failed to generate Swagger documentation
    echo Please check for syntax errors in Go annotations
    exit /b 1
)
