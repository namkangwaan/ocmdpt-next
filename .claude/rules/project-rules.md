# Claude AI Rules — oCMD Platform

**Project:** ระบบกำกับ ติดตาม ตรวจสอบ การบริหารงานบุคคล (สำนักงาน ก.ค.ศ.)  
**Version:** v0.13  
**Last Updated:** 2026-04-13

---

## 📖 Quick Reference

**กฎหลักทั้งหมดอยู่ใน:**
- `AGENTS.md` — Security rules, Swagger rules
- `.windsurfrules` — สรุปกฎทั้งหมด (ภาษาไทย)
- `API_DOCUMENTATION.md` — API reference
- `UAT_PREPARATION_GUIDE.md` — Testing guide

---

## 🔒 Security (CRITICAL)

อ่านกฎแบบละเอียดใน `AGENTS.md` → `<!-- BEGIN:security-rules -->`

### Go Backend:
- `mustGetEnv()` สำหรับ secrets ทั้งหมด
- `crypto/rand` สำหรับ tokens ทั้งหมด
- `Content-Disposition: attachment` ในทุก file download
- ตรวจสอบ `.Error` ในทุก GORM call

### Docker:
- หลังแก้ Go: `docker compose build --no-cache api && docker compose up -d api`

### Next.js:
- ห้ามใช้ localStorage สำหรับ auth tokens
- ทุก fetch ต้องมี try/catch + error feedback

---

## 📚 API Documentation

อ่านกฎใน `AGENTS.md` → `<!-- BEGIN:swagger-documentation-rules -->`

### Workflow:
```
แก้ API → รัน update-swagger → ตรวจสอบ UI → Commit
```

### Commands:
```bash
# Windows
cd backend && scripts\update-swagger.bat

# Linux/Mac
cd backend && ./scripts/update-swagger.sh
```

---

## 🎨 Design System

### ห้ามใช้:
- `font-black` → ใช้ `font-semibold`
- `rounded-2xl` → ใช้ `rounded-xl` หรือ `rounded-lg`
- `shadow-lg shadow-primary/20` → ใช้ `shadow-sm`
- `tracking-widest` → ลบออก
- `transition-all` → ใช้ `transition-colors`

---

## ♿ Accessibility (WCAG 2.1 AA)

- Modal ต้องมี focus trap
- Icon ต้องมี `aria-label`
- Touch targets ≥ 44x44px
- Color contrast ≥ 4.5:1

---

## ⚡ Performance

- Dynamic import สำหรับ recharts
- Lazy load XLSX: `const XLSX = await import("xlsx")`
- Skeleton loaders ระหว่างโหลด
- Bundle target: < 250KB (gzipped)

---

## 📱 Mobile & Responsive

- ไม่มี horizontal scroll ที่ 320px
- Touch targets ≥ 44x44px
- ทดสอบใน 5+ devices

---

## 🧪 Testing

- UAT: ใช้ `UAT_PREPARATION_GUIDE.md`
- บันทึกผลใน Section 10
- Cross-browser: Chrome, Firefox, Safari, Edge

---

## 📝 Documentation

เมื่อเพิ่ม feature:
1. อัปเดต `API_DOCUMENTATION.md`
2. อัปเดต `CHANGELOG.md`
3. อัปเดต Swagger annotations
4. เพิ่ม UAT scenarios (ถ้าจำเป็น)

---

## 🚀 Deployment

Pre-deployment:
1. รัน security checklist
2. รัน update-swagger (ถ้าแก้ API)
3. Rebuild Docker
4. ทดสอบใน staging

Production:
- อ้างอิง `PRODUCTION_DEPLOYMENT_CHECKLIST.md`

---

**สำคัญ:** อ่านกฎแบบละเอียดใน `AGENTS.md` และ `.windsurfrules`
