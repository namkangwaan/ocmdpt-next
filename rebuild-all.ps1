# Unified clean rebuild script for Backend API (Docker) & Frontend (pnpm)
param(
    [switch]$SkipApi,
    [switch]$SkipFrontend
)

Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force
$ErrorActionPreference = "Stop"

Push-Location $PSScriptRoot
try {
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "  Rebuild All: API (Docker) + Frontend (pnpm)" -ForegroundColor Yellow
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host ""

    # ── 1. Backend API (Docker) ───────────────────────────────────────────
    if (-not $SkipApi) {
        Write-Host "[API 1/5] Checking Docker..." -ForegroundColor Cyan
        cmd /c "docker info >nul 2>&1"
        if ($LASTEXITCODE -ne 0) {
            $dockerCandidates = @(
                "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe",
                "${env:ProgramFiles(x86)}\Docker\Docker\Docker Desktop.exe",
                "$env:LocalAppData\Docker\Docker Desktop.exe"
            )
            $dockerExe = $dockerCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
            if (-not $dockerExe) {
                throw "Docker is not running and Docker Desktop.exe was not found. Please start Docker Desktop manually."
            }

            Write-Host "  Docker is not running. Starting Docker Desktop..." -ForegroundColor Yellow
            Start-Process -FilePath $dockerExe

            $maxAttempts = 45
            $ready = $false
            for ($i = 1; $i -le $maxAttempts; $i++) {
                Start-Sleep -Seconds 2
                cmd /c "docker info >nul 2>&1"
                if ($LASTEXITCODE -eq 0) {
                    $ready = $true
                    break
                }
                Write-Host "  Waiting for Docker daemon... ($($i * 2)s)" -ForegroundColor Gray
            }
            if (-not $ready) {
                throw "Docker Desktop was launched, but Docker daemon did not become ready within 90s."
            }
            Write-Host "  Docker is ready." -ForegroundColor Green
        }

        Write-Host "[API 2/5] Stopping api container..." -ForegroundColor Cyan
        docker compose stop api
        if ($LASTEXITCODE -ne 0) { throw "docker compose stop api failed" }

        Write-Host "[API 3/5] Removing old api container..." -ForegroundColor Cyan
        docker compose rm -f api
        if ($LASTEXITCODE -ne 0) { throw "docker compose rm -f api failed" }

        Write-Host "[API 4/5] Building api image (--no-cache)..." -ForegroundColor Cyan
        docker compose build --no-cache api
        if ($LASTEXITCODE -ne 0) { throw "docker compose build --no-cache api failed" }

        Write-Host "[API 5/5] Starting api container..." -ForegroundColor Cyan
        docker compose up -d api
        if ($LASTEXITCODE -ne 0) { throw "docker compose up -d api failed" }

        docker compose ps api
        Write-Host ""
    } else {
        Write-Host "[API] Skipped (-SkipApi)" -ForegroundColor Gray
    }

    # ── 2. Frontend (pnpm) ────────────────────────────────────────────────
    if (-not $SkipFrontend) {
        Write-Host "[FE 0/4] Checking pnpm..." -ForegroundColor Cyan
        cmd /c "pnpm --version >nul 2>&1"
        if ($LASTEXITCODE -ne 0) {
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

        Write-Host "[FE 1/4] Removing node_modules..." -ForegroundColor Cyan
        if (Test-Path "node_modules") {
            Remove-Item -Recurse -Force "node_modules"
            Write-Host "  Removed node_modules" -ForegroundColor Green
        } else {
            Write-Host "  node_modules not found (skipped)" -ForegroundColor Gray
        }

        Write-Host "[FE 2/4] Removing .next..." -ForegroundColor Cyan
        if (Test-Path ".next") {
            Remove-Item -Recurse -Force ".next"
            Write-Host "  Removed .next" -ForegroundColor Green
        } else {
            Write-Host "  .next not found (skipped)" -ForegroundColor Gray
        }

        Write-Host "[FE 3/4] Installing dependencies with pnpm..." -ForegroundColor Cyan
        cmd /c pnpm install
        if ($LASTEXITCODE -ne 0) {
            throw "pnpm install failed with exit code $LASTEXITCODE"
        }

        Write-Host "[FE 4/4] Building Next.js app with pnpm..." -ForegroundColor Cyan
        cmd /c pnpm build
        if ($LASTEXITCODE -ne 0) {
            throw "pnpm build failed with exit code $LASTEXITCODE"
        }
        Write-Host ""
    } else {
        Write-Host "[FE] Skipped (-SkipFrontend)" -ForegroundColor Gray
    }

    Write-Host "Done! Rebuild completed successfully." -ForegroundColor Green
} finally {
    Pop-Location
}
