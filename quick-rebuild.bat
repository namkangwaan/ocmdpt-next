@echo off
REM Quick Rebuild API Script (Batch version)
REM For users who prefer .bat files

echo ========================================
echo   Quick Rebuild API Service
echo ========================================
echo.

echo Stopping API container...
docker-compose stop api

echo.
echo Removing old API container...
docker-compose rm -f api

echo.
echo Building new API image (no cache)...
docker-compose build --no-cache api

echo.
echo Starting API container...
docker-compose up -d api

echo.
echo ========================================
echo   Rebuild Complete!
echo ========================================
echo.

echo Checking status...
docker-compose ps api

echo.
echo Press any key to view logs (Ctrl+C to exit)...
pause >nul

docker-compose logs -f --tail=50 api
