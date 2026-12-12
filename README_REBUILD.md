# 🔄 Quick Guide: Rebuild API เมื่อแก้ไข Backend

## ⚡ วิธีเร็วที่สุด

### 1. ใช้ PowerShell Script (แนะนำ)
```powershell
.\rebuild-api.ps1
```
เลือก option 1 (Rebuild API เท่านั้น)

### 2. ใช้ Batch File
```cmd
quick-rebuild.bat
```

### 3. ใช้ VS Code Tasks
กด `Ctrl+Shift+P` → พิมพ์ "Run Task" → เลือก "🚀 Quick Rebuild API"

### 4. ใช้ Command Line
```bash
docker-compose build --no-cache api && docker-compose up -d api
```

---

## 📋 เมื่อไหร่ต้อง Rebuild?

✅ **ต้อง Rebuild:**
- แก้ไขโค้ด Go ใน `backend/`
- เพิ่ม/ลบ API endpoints
- แก้ไข database models
- เปลี่ยน dependencies

❌ **ไม่ต้อง Rebuild:**
- แก้ไข Frontend (Next.js)
- แก้ไข CSS/React Components

---

## 🔍 ตรวจสอบหลัง Rebuild

```bash
# ดูสถานะ
docker-compose ps

# ดู logs
docker-compose logs -f api

# ทดสอบ API
curl http://localhost:8090/health
```

---

## 📚 เอกสารเพิ่มเติม

อ่านคู่มือฉบับเต็ม: [`DOCKER_REBUILD_GUIDE.md`](./DOCKER_REBUILD_GUIDE.md)

---

**สรุป: แก้ API → Rebuild → ทดสอบ** ✅
