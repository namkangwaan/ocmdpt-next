# Clean reinstall & rebuild script for Next.js frontend (pnpm)
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force
$ErrorActionPreference = "Stop"

Push-Location $PSScriptRoot
try {
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "  Clean Reinstall & Rebuild (pnpm)" -ForegroundColor Yellow
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host ""

    Write-Host "[0/4] Checking pnpm..." -ForegroundColor Cyan
    cmd /c "pnpm --version >nul 2>&1"
    if ($LASTEXITCODE -ne 0) {
        # Refresh nvm shims first in case pnpm was installed but not yet trusted (NVM4306)
        cmd /c "nvm reshim >nul 2>&1"
        cmd /c "pnpm --version >nul 2>&1"
    }
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  pnpm not found in current Node version. Installing pnpm..." -ForegroundColor Yellow
        cmd /c "corepack enable pnpm >nul 2>&1"
        cmd /c "nvm reshim >nul 2>&1"
        cmd /c "pnpm --version >nul 2>&1"
        if ($LASTEXITCODE -ne 0) {
            cmd /c npm install -g pnpm
            if ($LASTEXITCODE -ne 0) {
                throw "Failed to install pnpm. Please run 'npm install -g pnpm' and 'nvm reshim' manually."
            }
            cmd /c "nvm reshim >nul 2>&1"
        }
        Write-Host "  pnpm is ready." -ForegroundColor Green
    }

    Write-Host "[1/4] Removing node_modules..." -ForegroundColor Cyan
    if (Test-Path "node_modules") {
        Remove-Item -Recurse -Force "node_modules"
        Write-Host "  Removed node_modules" -ForegroundColor Green
    } else {
        Write-Host "  node_modules not found (skipped)" -ForegroundColor Gray
    }

    Write-Host "[2/4] Removing .next..." -ForegroundColor Cyan
    if (Test-Path ".next") {
        Remove-Item -Recurse -Force ".next"
        Write-Host "  Removed .next" -ForegroundColor Green
    } else {
        Write-Host "  .next not found (skipped)" -ForegroundColor Gray
    }

    Write-Host "[3/4] Installing dependencies with pnpm..." -ForegroundColor Cyan
    cmd /c pnpm install
    if ($LASTEXITCODE -ne 0) {
        throw "pnpm install failed with exit code $LASTEXITCODE"
    }

    Write-Host "[4/4] Building Next.js app with pnpm..." -ForegroundColor Cyan
    cmd /c pnpm build
    if ($LASTEXITCODE -ne 0) {
        throw "pnpm build failed with exit code $LASTEXITCODE"
    }

    Write-Host ""
    Write-Host "Done! Clean reinstall and build succeeded." -ForegroundColor Green
} finally {
    Pop-Location
}
