# สคริปต์ Rebuild API Service (Docker Container)
# ใช้เมื่อมีการแก้ไข Backend API (Go)

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  🔄 Rebuild API Service" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# ตรวจสอบว่า Docker กำลังทำงานอยู่หรือไม่
Write-Host "🔍 ตรวจสอบ Docker..." -ForegroundColor White
try {
    docker info | Out-Null
    Write-Host "✅ Docker กำลังทำงาน" -ForegroundColor Green
} catch {
    Write-Host "❌ Docker ไม่ทำงาน กรุณาเปิด Docker Desktop" -ForegroundColor Red
    Write-Host ""
    Read-Host "กด Enter เพื่อปิด"
    exit 1
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  เลือกวิธี Rebuild" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "1. 🚀 Rebuild API เท่านั้น (แนะนำ)" -ForegroundColor Green
Write-Host "   - Rebuild เฉพาะ API service" -ForegroundColor Gray
Write-Host "   - เร็วกว่า, Database ไม่ถูกรบกวน" -ForegroundColor Gray
Write-Host ""
Write-Host "2. 🔄 Rebuild ทั้งหมด (API + Database)" -ForegroundColor Yellow
Write-Host "   - Rebuild ทุก service" -ForegroundColor Gray
Write-Host "   - ใช้เมื่อมีการเปลี่ยน docker-compose.yml" -ForegroundColor Gray
Write-Host ""
Write-Host "3. 🧹 Clean Build (ลบ cache ทั้งหมด)" -ForegroundColor Red
Write-Host "   - ลบ Docker cache และ rebuild" -ForegroundColor Gray
Write-Host "   - ใช้เมื่อมีปัญหา build" -ForegroundColor Gray
Write-Host ""
Write-Host "4. 📊 ดูสถานะ Container" -ForegroundColor Cyan
Write-Host "   - ตรวจสอบ Container ที่กำลังทำงาน" -ForegroundColor Gray
Write-Host ""
Write-Host "5. 📋 ดู Logs" -ForegroundColor Magenta
Write-Host "   - ดู Logs ของ API service" -ForegroundColor Gray
Write-Host ""
Write-Host "0. ❌ ออก" -ForegroundColor Red
Write-Host ""

$choice = Read-Host "เลือก (1-5, 0=ออก)"

switch ($choice) {
    "1" {
        Write-Host ""
        Write-Host "🚀 กำลัง Rebuild API Service..." -ForegroundColor Green
        Write-Host ""
        
        Write-Host "📍 ขั้นตอนที่ 1: หยุด API Container" -ForegroundColor Cyan
        docker-compose stop api
        
        Write-Host ""
        Write-Host "📍 ขั้นตอนที่ 2: ลบ API Container เดิม" -ForegroundColor Cyan
        docker-compose rm -f api
        
        Write-Host ""
        Write-Host "📍 ขั้นตอนที่ 3: Build API Image ใหม่" -ForegroundColor Cyan
        docker-compose build --no-cache api
        
        Write-Host ""
        Write-Host "📍 ขั้นตอนที่ 4: เริ่ม API Container" -ForegroundColor Cyan
        docker-compose up -d api
        
        Write-Host ""
        Write-Host "✅ Rebuild API เสร็จสิ้น!" -ForegroundColor Green
        Write-Host ""
        Write-Host "🔍 ตรวจสอบสถานะ:" -ForegroundColor White
        docker-compose ps api
        
        Write-Host ""
        Write-Host "📋 ดู Logs (กด Ctrl+C เพื่อออก):" -ForegroundColor White
        Start-Sleep -Seconds 2
        docker-compose logs -f --tail=50 api
    }
    
    "2" {
        Write-Host ""
        Write-Host "🔄 กำลัง Rebuild ทั้งหมด..." -ForegroundColor Yellow
        Write-Host ""
        
        Write-Host "⚠️  คำเตือน: Database จะถูก restart" -ForegroundColor Yellow
        $confirm = Read-Host "ยืนยันหรือไม่? (y/n)"
        
        if ($confirm -eq "y" -or $confirm -eq "Y") {
            Write-Host ""
            Write-Host "📍 ขั้นตอนที่ 1: หยุดทุก Service" -ForegroundColor Cyan
            docker-compose down
            
            Write-Host ""
            Write-Host "📍 ขั้นตอนที่ 2: Build ใหม่" -ForegroundColor Cyan
            docker-compose build --no-cache
            
            Write-Host ""
            Write-Host "📍 ขั้นตอนที่ 3: เริ่มทุก Service" -ForegroundColor Cyan
            docker-compose up -d
            
            Write-Host ""
            Write-Host "✅ Rebuild ทั้งหมดเสร็จสิ้น!" -ForegroundColor Green
            Write-Host ""
            Write-Host "🔍 ตรวจสอบสถานะ:" -ForegroundColor White
            docker-compose ps
            
            Write-Host ""
            Write-Host "📋 ดู Logs (กด Ctrl+C เพื่อออก):" -ForegroundColor White
            Start-Sleep -Seconds 2
            docker-compose logs -f --tail=50
        } else {
            Write-Host "❌ ยกเลิกการ Rebuild" -ForegroundColor Red
        }
    }
    
    "3" {
        Write-Host ""
        Write-Host "🧹 กำลัง Clean Build..." -ForegroundColor Red
        Write-Host ""
        
        Write-Host "⚠️  คำเตือน: จะลบ Docker cache ทั้งหมด" -ForegroundColor Yellow
        $confirm = Read-Host "ยืนยันหรือไม่? (y/n)"
        
        if ($confirm -eq "y" -or $confirm -eq "Y") {
            Write-Host ""
            Write-Host "📍 ขั้นตอนที่ 1: หยุดทุก Service" -ForegroundColor Cyan
            docker-compose down
            
            Write-Host ""
            Write-Host "📍 ขั้นตอนที่ 2: ลบ Docker Images" -ForegroundColor Cyan
            docker-compose down --rmi all
            
            Write-Host ""
            Write-Host "📍 ขั้นตอนที่ 3: ลบ Docker Build Cache" -ForegroundColor Cyan
            docker builder prune -af
            
            Write-Host ""
            Write-Host "📍 ขั้นตอนที่ 4: Build ใหม่" -ForegroundColor Cyan
            docker-compose build --no-cache
            
            Write-Host ""
            Write-Host "📍 ขั้นตอนที่ 5: เริ่มทุก Service" -ForegroundColor Cyan
            docker-compose up -d
            
            Write-Host ""
            Write-Host "✅ Clean Build เสร็จสิ้น!" -ForegroundColor Green
            Write-Host ""
            Write-Host "🔍 ตรวจสอบสถานะ:" -ForegroundColor White
            docker-compose ps
        } else {
            Write-Host "❌ ยกเลิก Clean Build" -ForegroundColor Red
        }
    }
    
    "4" {
        Write-Host ""
        Write-Host "📊 สถานะ Container:" -ForegroundColor Cyan
        Write-Host ""
        docker-compose ps
        Write-Host ""
        
        Write-Host "💾 ขนาด Images:" -ForegroundColor Cyan
        Write-Host ""
        docker images | Select-String "ocmdpt"
        Write-Host ""
        
        Write-Host "📈 การใช้ทรัพยากร:" -ForegroundColor Cyan
        Write-Host ""
        docker stats --no-stream --format "table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}" ocmdpt_api ocmdpt_db
    }
    
    "5" {
        Write-Host ""
        Write-Host "📋 Logs ของ API Service:" -ForegroundColor Magenta
        Write-Host ""
        Write-Host "กด Ctrl+C เพื่อออก" -ForegroundColor Gray
        Write-Host ""
        docker-compose logs -f --tail=100 api
    }
    
    "0" {
        Write-Host ""
        Write-Host "👋 ขอบคุณที่ใช้งาน!" -ForegroundColor Green
        exit
    }
    
    default {
        Write-Host ""
        Write-Host "❌ ตัวเลือกไม่ถูกต้อง กรุณาเลือก 1-5 หรือ 0" -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  📞 คำสั่งที่มีประโยชน์" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "# ดูสถานะ Container" -ForegroundColor White
Write-Host "docker-compose ps" -ForegroundColor Gray
Write-Host ""
Write-Host "# ดู Logs" -ForegroundColor White
Write-Host "docker-compose logs -f api" -ForegroundColor Gray
Write-Host ""
Write-Host "# เข้าไปใน Container" -ForegroundColor White
Write-Host "docker exec -it ocmdpt_api sh" -ForegroundColor Gray
Write-Host ""
Write-Host "# Restart Service" -ForegroundColor White
Write-Host "docker-compose restart api" -ForegroundColor Gray
Write-Host ""
Write-Host "# หยุด Service" -ForegroundColor White
Write-Host "docker-compose stop api" -ForegroundColor Gray
Write-Host ""
Write-Host "# เริ่ม Service" -ForegroundColor White
Write-Host "docker-compose start api" -ForegroundColor Gray
Write-Host ""

Read-Host "กด Enter เพื่อปิด"
