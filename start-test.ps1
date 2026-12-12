# สคริปต์เริ่มทดสอบการเข้าถึงเมนู ADMIN
# PowerShell Script

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  🔐 ทดสอบการเข้าถึงเมนู ADMIN" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# ตรวจสอบว่า localhost:3000 ทำงานอยู่หรือไม่
Write-Host "🔍 ตรวจสอบสถานะเซิร์ฟเวอร์..." -ForegroundColor White
try {
    $response = Invoke-WebRequest -Uri "http://localhost:3000" -Method Head -TimeoutSec 5 -ErrorAction Stop
    Write-Host "✅ Next.js Server กำลังทำงาน (localhost:3000)" -ForegroundColor Green
} catch {
    Write-Host "❌ ไม่สามารถเชื่อมต่อ localhost:3000" -ForegroundColor Red
    Write-Host "   กรุณาเริ่ม Next.js Server ก่อน: pnpm dev" -ForegroundColor Yellow
    Write-Host ""
    Read-Host "กด Enter เพื่อปิด"
    exit
}

Write-Host ""
Write-Host "📋 เมนูทั้งหมด: 13 เมนู" -ForegroundColor White
Write-Host "   - เมนูหลัก: 8 เมนู" -ForegroundColor Gray
Write-Host "   - เมนู Admin: 5 เมนู" -ForegroundColor Gray
Write-Host ""

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  เลือกวิธีทดสอบ" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "1. 🎨 เปิด HTML Test Tool (แนะนำ)" -ForegroundColor Green
Write-Host "   - UI สวยงาม, ทดสอบอัตโนมัติ" -ForegroundColor Gray
Write-Host ""
Write-Host "2. 🌐 เปิดหน้า Login" -ForegroundColor Cyan
Write-Host "   - ทดสอบด้วยตนเอง" -ForegroundColor Gray
Write-Host ""
Write-Host "3. 📖 เปิดคู่มือการทดสอบ" -ForegroundColor Magenta
Write-Host "   - อ่านวิธีทดสอบแบบละเอียด" -ForegroundColor Gray
Write-Host ""
Write-Host "4. 🤖 รัน Node.js Script" -ForegroundColor Yellow
Write-Host "   - ทดสอบผ่าน Command Line" -ForegroundColor Gray
Write-Host ""
Write-Host "5. 📊 ดูสรุปเมนูและสิทธิ์" -ForegroundColor Blue
Write-Host "   - ดูรายละเอียดเมนูทั้งหมด" -ForegroundColor Gray
Write-Host ""
Write-Host "0. ❌ ออก" -ForegroundColor Red
Write-Host ""

$choice = Read-Host "เลือก (1-5, 0=ออก)"

switch ($choice) {
    "1" {
        Write-Host ""
        Write-Host "🎨 กำลังเปิด HTML Test Tool..." -ForegroundColor Green
        Start-Process "test-admin-menu-browser.html"
        Write-Host ""
        Write-Host "✅ เปิดแล้ว! ทำตามขั้นตอนนี้:" -ForegroundColor Green
        Write-Host "   1. คลิก 'ตรวจสอบ Login' เพื่อยืนยันว่า Login แล้ว" -ForegroundColor White
        Write-Host "   2. คลิก 'เริ่มทดสอบ' เพื่อทดสอบเมนูทั้งหมด" -ForegroundColor White
        Write-Host "   3. รอผลลัพธ์ (ประมาณ 5 วินาที)" -ForegroundColor White
        Write-Host "   4. ดูสรุปผลการทดสอบ" -ForegroundColor White
        Write-Host ""
        Write-Host "⚠️  หมายเหตุ: ต้อง Login ด้วยบัญชี ADMIN ก่อน!" -ForegroundColor Yellow
    }
    "2" {
        Write-Host ""
        Write-Host "🌐 กำลังเปิดหน้า Login..." -ForegroundColor Cyan
        Start-Process "http://localhost:3000/login"
        Write-Host ""
        Write-Host "✅ เปิดแล้ว! ทำตามขั้นตอนนี้:" -ForegroundColor Green
        Write-Host "   1. Login ด้วยบัญชี ADMIN" -ForegroundColor White
        Write-Host "   2. คลิกที่เมนูแต่ละรายการใน Sidebar" -ForegroundColor White
        Write-Host "   3. ตรวจสอบว่าหน้าโหลดสำเร็จ" -ForegroundColor White
        Write-Host "   4. ควรเห็นเมนูทั้งหมด 13 เมนู" -ForegroundColor White
    }
    "3" {
        Write-Host ""
        Write-Host "📖 กำลังเปิดคู่มือการทดสอบ..." -ForegroundColor Magenta
        
        if (Test-Path "ADMIN_ACCESS_TEST.md") {
            Start-Process "ADMIN_ACCESS_TEST.md"
            Write-Host "✅ เปิด ADMIN_ACCESS_TEST.md แล้ว" -ForegroundColor Green
        }
        
        if (Test-Path "HOW_TO_TEST.md") {
            Start-Process "HOW_TO_TEST.md"
            Write-Host "✅ เปิด HOW_TO_TEST.md แล้ว" -ForegroundColor Green
        }
        
        Write-Host ""
        Write-Host "📚 ไฟล์คู่มือ:" -ForegroundColor White
        Write-Host "   - ADMIN_ACCESS_TEST.md (คู่มือละเอียด)" -ForegroundColor Gray
        Write-Host "   - HOW_TO_TEST.md (วิธีเริ่มทดสอบ)" -ForegroundColor Gray
        Write-Host "   - menu-permissions-summary.md (สรุปเมนู)" -ForegroundColor Gray
    }
    "4" {
        Write-Host ""
        Write-Host "🤖 กำลังรัน Node.js Script..." -ForegroundColor Yellow
        Write-Host ""
        node test-admin-access.js
        Write-Host ""
        Write-Host "⚠️  หมายเหตุ: สคริปต์นี้จะแสดง Redirect เพราะไม่มี Session Cookie" -ForegroundColor Yellow
        Write-Host "   แนะนำให้ใช้ HTML Test Tool แทน (ตัวเลือก 1)" -ForegroundColor Yellow
    }
    "5" {
        Write-Host ""
        Write-Host "📊 กำลังเปิดสรุปเมนูและสิทธิ์..." -ForegroundColor Blue
        Start-Process "menu-permissions-summary.md"
        Write-Host ""
        Write-Host "✅ เปิดแล้ว!" -ForegroundColor Green
        Write-Host ""
        Write-Host "📋 สรุปเมนู:" -ForegroundColor White
        Write-Host "   - ADMIN: 13/13 เมนู (100%)" -ForegroundColor Green
        Write-Host "   - DIRECTOR: 4/13 เมนู (31%)" -ForegroundColor Gray
        Write-Host "   - HEAD: 7/13 เมนู (54%)" -ForegroundColor Gray
        Write-Host "   - CLERK: 3/13 เมนู (23%)" -ForegroundColor Gray
        Write-Host "   - STAFF: 3/13 เมนู (23%)" -ForegroundColor Gray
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
Write-Host "  📞 ต้องการความช่วยเหลือ?" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "📁 ไฟล์ที่เกี่ยวข้อง:" -ForegroundColor White
Write-Host "   - test-admin-menu-browser.html (HTML Test Tool)" -ForegroundColor Gray
Write-Host "   - test-admin-access.js (Node.js Script)" -ForegroundColor Gray
Write-Host "   - ADMIN_ACCESS_TEST.md (คู่มือละเอียด)" -ForegroundColor Gray
Write-Host "   - HOW_TO_TEST.md (วิธีเริ่มทดสอบ)" -ForegroundColor Gray
Write-Host "   - menu-permissions-summary.md (สรุปเมนู)" -ForegroundColor Gray
Write-Host ""

Read-Host "กด Enter เพื่อปิด"
