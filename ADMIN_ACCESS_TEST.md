# 📋 คู่มือทดสอบการเข้าถึงเมนูด้วยสิทธิ์ ADMIN

## 🎯 วัตถุประสงค์
ทดสอบว่าผู้ใช้ที่มีสิทธิ์ ADMIN สามารถเข้าถึงเมนูทั้งหมดในระบบได้หรือไม่

## 📝 รายการเมนูที่ต้องทดสอบ (13 เมนู)

### 1. เมนูหลัก (Main Menu)
- ✅ **แดชบอร์ด** - `/dashboard`
- ✅ **รายการคำสั่ง** - `/orders`
- ✅ **มอบหมายงาน** - `/assignments`
- ✅ **งานของฉัน** - `/tasks`
- ✅ **ติดตามสถานะ** - `/reports/progress`
- ✅ **รายงานสรุป** - `/reports/summary`
- ✅ **จัดการผู้ใช้** - `/users`
- ✅ **ข้อเสนอแนะ** - `/feedback`

### 2. เมนู Admin (Admin Menu)
- ✅ **Log Audit** - `/admin/logs`
- ✅ **Role Group** - `/admin/api-clients`
- ✅ **Manage Templates** - `/admin/templates`
- ✅ **System Metrics** - `/admin/metrics`
- ✅ **API Documentation** - `/swagger/index.html`

## 🔐 ขั้นตอนการทดสอบ

### ขั้นตอนที่ 1: เตรียมความพร้อม
1. ตรวจสอบว่าเซิร์ฟเวอร์กำลังทำงาน
   ```bash
   # ตรวจสอบว่า Next.js dev server ทำงานอยู่
   curl http://localhost:3000 -I
   ```

2. ตรวจสอบว่า Backend API ทำงานอยู่
   ```bash
   # ตรวจสอบ Backend
   curl http://localhost:8080/health -I
   ```

### ขั้นตอนที่ 2: Login ด้วยบัญชี ADMIN
1. เปิดเบราว์เซอร์ไปที่ `http://localhost:3000/login`
2. Login ด้วยบัญชีที่มีสิทธิ์ ADMIN
   - Username: (ใช้บัญชี ADMIN ของคุณ)
   - Password: (รหัสผ่านของคุณ)

### ขั้นตอนที่ 3: ทดสอบการเข้าถึงเมนูแต่ละหน้า

#### วิธีที่ 1: ทดสอบด้วยตนเอง (Manual Testing)
คลิกที่เมนูแต่ละรายการใน Sidebar และตรวจสอบว่า:
- [ ] หน้าโหลดสำเร็จ (ไม่มี Error)
- [ ] ไม่ถูก Redirect ไปหน้า Login
- [ ] แสดงเนื้อหาที่ถูกต้อง
- [ ] ไม่มี Console Error

#### วิธีที่ 2: ทดสอบด้วย Browser Console
เปิด Developer Tools (F12) และรันคำสั่งนี้:

```javascript
// ทดสอบการเข้าถึงเมนูทั้งหมด
const adminMenus = [
  { path: '/dashboard', name: 'แดชบอร์ด' },
  { path: '/orders', name: 'รายการคำสั่ง' },
  { path: '/assignments', name: 'มอบหมายงาน' },
  { path: '/tasks', name: 'งานของฉัน' },
  { path: '/reports/progress', name: 'ติดตามสถานะ' },
  { path: '/reports/summary', name: 'รายงานสรุป' },
  { path: '/users', name: 'จัดการผู้ใช้' },
  { path: '/feedback', name: 'ข้อเสนอแนะ' },
  { path: '/admin/logs', name: 'Log Audit' },
  { path: '/admin/api-clients', name: 'Role Group' },
  { path: '/admin/templates', name: 'Manage Templates' },
  { path: '/admin/metrics', name: 'System Metrics' },
  { path: '/swagger/index.html', name: 'API Documentation' },
];

async function testAccess() {
  console.log('🔍 เริ่มทดสอบการเข้าถึง...\n');
  const results = [];
  
  for (const menu of adminMenus) {
    try {
      const response = await fetch(menu.path);
      const ok = response.ok;
      const status = response.status;
      
      results.push({
        name: menu.name,
        path: menu.path,
        status: status,
        ok: ok
      });
      
      console.log(`${ok ? '✅' : '❌'} ${menu.name} (${status})`);
    } catch (error) {
      console.log(`❌ ${menu.name} - Error: ${error.message}`);
    }
  }
  
  const passed = results.filter(r => r.ok).length;
  console.log(`\n📊 ผลการทดสอบ: ${passed}/${adminMenus.length} เมนูเข้าถึงได้`);
  
  return results;
}

testAccess();
```

#### วิธีที่ 3: ทดสอบด้วย Node.js Script (ต้อง Login ก่อน)
```bash
node test-admin-access.js
```

**หมายเหตุ:** สคริปต์นี้จะไม่สามารถทดสอบได้ถ้ายังไม่ได้ Login เพราะไม่มี Session Cookie

## 📊 ตาราง Checklist การทดสอบ

| ลำดับ | เมนู | Path | สถานะ | หมายเหตุ |
|------|------|------|-------|----------|
| 1 | แดชบอร์ด | `/dashboard` | ⬜ |  |
| 2 | รายการคำสั่ง | `/orders` | ⬜ |  |
| 3 | มอบหมายงาน | `/assignments` | ⬜ |  |
| 4 | งานของฉัน | `/tasks` | ⬜ |  |
| 5 | ติดตามสถานะ | `/reports/progress` | ⬜ |  |
| 6 | รายงานสรุป | `/reports/summary` | ⬜ |  |
| 7 | จัดการผู้ใช้ | `/users` | ⬜ |  |
| 8 | ข้อเสนอแนะ | `/feedback` | ⬜ |  |
| 9 | Log Audit | `/admin/logs` | ⬜ |  |
| 10 | Role Group | `/admin/api-clients` | ⬜ |  |
| 11 | Manage Templates | `/admin/templates` | ⬜ |  |
| 12 | System Metrics | `/admin/metrics` | ⬜ |  |
| 13 | API Documentation | `/swagger/index.html` | ⬜ |  |

## 🔍 การตรวจสอบเพิ่มเติม

### ตรวจสอบ Authentication Status
```bash
# ตรวจสอบว่า Login แล้วหรือยัง (ต้องมี Cookie)
curl http://localhost:3000/api/auth/me -H "Cookie: your-session-cookie"
```

### ตรวจสอบ Role Permission
ตรวจสอบที่ไฟล์: `src/components/layout/sidebar.tsx`
- ADMIN ควรเห็นเมนูทั้งหมด 13 เมนู
- Role อื่นๆ จะเห็นเฉพาะเมนูที่มีสิทธิ์

## ⚠️ ปัญหาที่อาจพบและวิธีแก้ไข

### 1. ถูก Redirect ไปหน้า Login
**สาเหตุ:** ยังไม่ได้ Login หรือ Session หมดอายุ
**วิธีแก้:** Login ใหม่ด้วยบัญชี ADMIN

### 2. หน้า 404 Not Found
**สาเหตุ:** Route ยังไม่ได้สร้างหรือ Path ไม่ถูกต้อง
**วิธีแก้:** ตรวจสอบว่าไฟล์ `page.tsx` มีอยู่ใน directory ที่ถูกต้อง

### 3. หน้า 403 Forbidden
**สาเหตุ:** บัญชีไม่มีสิทธิ์เข้าถึง
**วิธีแก้:** ตรวจสอบว่าใช้บัญชี ADMIN หรือไม่

### 4. หน้าว่างเปล่า
**สาเหตุ:** Component Error หรือ Data Loading Error
**วิธีแก้:** เปิด Console (F12) ดู Error Message

## 📝 บันทึกผลการทดสอบ

### วันที่ทดสอบ: _______________
### ผู้ทดสอบ: _______________
### บัญชีที่ใช้: _______________

### สรุปผลการทดสอบ:
- ✅ เข้าถึงได้: ___ / 13 เมนู
- ❌ เข้าถึงไม่ได้: ___ / 13 เมนู
- 🔄 ต้องแก้ไข: ___ / 13 เมนู

### หมายเหตุเพิ่มเติม:
```
(เขียนหมายเหตุที่นี่)
```

## 🎯 เกณฑ์การผ่านการทดสอบ
- ✅ **ผ่าน**: เข้าถึงได้ 13/13 เมนู (100%)
- ⚠️ **ผ่านบางส่วน**: เข้าถึงได้ 10-12 เมนู (77-92%)
- ❌ **ไม่ผ่าน**: เข้าถึงได้น้อยกว่า 10 เมนู (<77%)

## 📞 ติดต่อ
หากพบปัญหาในการทดสอบ กรุณาติดต่อทีมพัฒนา
