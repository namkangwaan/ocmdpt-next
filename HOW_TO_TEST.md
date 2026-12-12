# 🧪 วิธีทดสอบการเข้าถึงเมนู ADMIN

## 📋 สรุปสั้น
ระบบมี **13 เมนู** ที่ผู้ใช้ ADMIN สามารถเข้าถึงได้ทั้งหมด

---

## 🚀 เริ่มทดสอบเลย (Quick Start)

### ขั้นตอนที่ 1: ตรวจสอบว่าระบบทำงาน
```bash
# ตรวจสอบ Next.js
curl http://localhost:3000 -I
```

### ขั้นตอนที่ 2: Login ด้วยบัญชี ADMIN
1. เปิดเบราว์เซอร์ไปที่: `http://localhost:3000/login`
2. Login ด้วยบัญชี ADMIN

### ขั้นตอนที่ 3: เลือกวิธีทดสอบ

#### 🎨 วิธีที่ 1: ใช้ HTML Test Tool (แนะนำ)
```bash
# เปิดไฟล์ในเบราว์เซอร์
start test-admin-menu-browser.html
```

**คุณสมบัติ:**
- ✅ UI สวยงาม
- ✅ ทดสอบอัตโนมัติ
- ✅ แสดง Progress Bar
- ✅ Export ผลลัพธ์เป็น JSON
- ✅ ตรวจสอบ Login Status

**วิธีใช้:**
1. เปิดไฟล์ `test-admin-menu-browser.html`
2. คลิก "ตรวจสอบ Login" เพื่อยืนยันว่า Login แล้ว
3. คลิก "เริ่มทดสอบ" เพื่อทดสอบเมนูทั้งหมด
4. รอผลลัพธ์ (ประมาณ 5 วินาที)
5. ดูสรุปผลการทดสอบ

---

#### 🖥️ วิธีที่ 2: ใช้ Browser Console
1. เปิด Developer Tools (กด F12)
2. ไปที่แท็บ Console
3. Copy โค้ดนี้และ Paste ใน Console:

```javascript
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
  console.log('🔍 เริ่มทดสอบ...\n');
  let success = 0, error = 0;
  
  for (const menu of adminMenus) {
    try {
      const res = await fetch(menu.path);
      if (res.ok) {
        console.log(`✅ ${menu.name} - OK`);
        success++;
      } else {
        console.log(`❌ ${menu.name} - ${res.status}`);
        error++;
      }
    } catch (e) {
      console.log(`❌ ${menu.name} - Error`);
      error++;
    }
  }
  
  console.log(`\n📊 สรุป: ${success}/${adminMenus.length} เข้าถึงได้`);
}

testAccess();
```

---

#### 👆 วิธีที่ 3: ทดสอบด้วยตนเอง (Manual)
1. Login ด้วยบัญชี ADMIN
2. คลิกที่เมนูแต่ละรายการใน Sidebar
3. ตรวจสอบว่าหน้าโหลดสำเร็จ
4. ใช้ Checklist ใน `ADMIN_ACCESS_TEST.md`

---

#### 🤖 วิธีที่ 4: ใช้ Node.js Script
```bash
node test-admin-access.js
```

**หมายเหตุ:** วิธีนี้จะแสดง Redirect เพราะไม่มี Session Cookie

---

## 📊 รายการเมนูทั้งหมด

| # | เมนู | Path | สิทธิ์ |
|---|------|------|--------|
| 1 | แดชบอร์ด | `/dashboard` | ADMIN, DIRECTOR, HEAD, CLERK, STAFF |
| 2 | รายการคำสั่ง | `/orders` | ADMIN, DIRECTOR, HEAD, CLERK, STAFF |
| 3 | มอบหมายงาน | `/assignments` | ADMIN, HEAD |
| 4 | งานของฉัน | `/tasks` | STAFF, CLERK |
| 5 | ติดตามสถานะ | `/reports/progress` | ADMIN, DIRECTOR, HEAD |
| 6 | รายงานสรุป | `/reports/summary` | ADMIN, DIRECTOR, HEAD |
| 7 | จัดการผู้ใช้ | `/users` | ADMIN, HEAD |
| 8 | ข้อเสนอแนะ | `/feedback` | **ADMIN** |
| 9 | Log Audit | `/admin/logs` | **ADMIN** |
| 10 | Role Group | `/admin/api-clients` | **ADMIN** |
| 11 | Manage Templates | `/admin/templates` | **ADMIN** |
| 12 | System Metrics | `/admin/metrics` | **ADMIN** |
| 13 | API Documentation | `/swagger/index.html` | **ADMIN** |

---

## ✅ เกณฑ์การผ่าน

- **ผ่าน 100%**: เข้าถึงได้ 13/13 เมนู
- **ผ่านบางส่วน**: เข้าถึงได้ 10-12 เมนู
- **ไม่ผ่าน**: เข้าถึงได้น้อยกว่า 10 เมนู

---

## 🔍 การตรวจสอบเพิ่มเติม

### ตรวจสอบว่า Login แล้วหรือยัง
```javascript
fetch('/api/auth/me')
  .then(res => res.json())
  .then(data => {
    if (data.success) {
      console.log('✅ Login แล้ว:', data.user);
      console.log('Role:', data.user.role);
    } else {
      console.log('❌ ยังไม่ได้ Login');
    }
  });
```

### ตรวจสอบจำนวนเมนูที่แสดง
```javascript
const menus = document.querySelectorAll('.sidebar__item');
console.log(`จำนวนเมนูที่แสดง: ${menus.length}/13`);
```

---

## 📁 ไฟล์ที่เกี่ยวข้อง

1. **`test-admin-menu-browser.html`** - HTML Test Tool (แนะนำ)
2. **`test-admin-access.js`** - Node.js Script
3. **`ADMIN_ACCESS_TEST.md`** - คู่มือทดสอบแบบละเอียด
4. **`menu-permissions-summary.md`** - สรุปเมนูและสิทธิ์
5. **`HOW_TO_TEST.md`** - ไฟล์นี้

---

## ⚠️ ปัญหาที่อาจพบ

### 1. ทุกเมนูแสดง Redirect (307)
**สาเหตุ:** ยังไม่ได้ Login  
**วิธีแก้:** Login ที่ `http://localhost:3000/login`

### 2. เห็นเมนูไม่ครบ 13 เมนู
**สาเหตุ:** บัญชีไม่ใช่ ADMIN  
**วิธีแก้:** Login ด้วยบัญชี ADMIN

### 3. หน้า 404 Not Found
**สาเหตุ:** Route ยังไม่ได้สร้าง  
**วิธีแก้:** ตรวจสอบว่ามีไฟล์ `page.tsx` ใน directory นั้นหรือไม่

### 4. Console Error
**สาเหตุ:** Component Error หรือ API Error  
**วิธีแก้:** เปิด Console (F12) ดู Error Message

---

## 🎯 ผลลัพธ์ที่คาดหวัง

หลังจาก Login ด้วยบัญชี ADMIN แล้ว:

✅ **ควรเห็น:**
- Sidebar แสดงเมนูครบ 13 เมนู
- คลิกเมนูใดก็ได้จะเข้าถึงได้
- ไม่มี Console Error
- ไม่ถูก Redirect ไปหน้า Login

❌ **ไม่ควรเห็น:**
- Redirect ไปหน้า Login
- Error 403 Forbidden
- Error 404 Not Found
- หน้าว่างเปล่า

---

## 📞 ติดต่อ

หากพบปัญหาหรือต้องการความช่วยเหลือ กรุณาติดต่อทีมพัฒนา

---

## 🚀 เริ่มทดสอบเลย!

```bash
# 1. เปิด HTML Test Tool
start test-admin-menu-browser.html

# 2. หรือเปิดในเบราว์เซอร์
http://localhost:3000/login
```

**Good Luck! 🎉**
