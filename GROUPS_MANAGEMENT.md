# 📋 หน้าจัดการกลุ่มผู้ใช้งาน (Department Management)

## 🎯 ภาพรวม

หน้าจัดการกลุ่มผู้ใช้งาน (Department/Group Management) เป็นหน้าที่ให้ผู้ดูแลระบบสามารถจัดการกลุ่มผู้ใช้งานหรือแผนกต่างๆ ในองค์กร

## 📍 เส้นทาง

- **URL:** `/admin/groups`
- **ไฟล์:** `src/app/(dashboard)/admin/groups/page.tsx`
- **สิทธิ์:** ADMIN, HEAD

## ✨ ฟีเจอร์หลัก

### 1. 📋 แสดงรายการกลุ่มทั้งหมด
- แสดงกลุ่มในรูปแบบ Card Grid (3 คอลัมน์)
- แสดงชื่อกลุ่ม, คำอธิบาย, และ ID
- นับจำนวนกลุ่มทั้งหมด
- รองรับ Responsive Design

### 2. ➕ เพิ่มกลุ่มใหม่
- ปุ่ม "เพิ่มกลุ่มใหม่" ที่มุมขวาบน
- Modal Form สำหรับกรอกข้อมูล:
  - **ชื่อกลุ่ม** (required, max 100 ตัวอักษร)
  - **คำอธิบาย** (optional, max 500 ตัวอักษร)
- Validation ข้อมูลก่อนบันทึก

### 3. ✏️ แก้ไขกลุ่ม
- ปุ่มแก้ไขแสดงเมื่อ hover บน Card
- เปิด Modal พร้อมข้อมูลเดิม
- อัพเดทข้อมูลแบบ Real-time

### 4. 🗑️ ลบกลุ่ม
- ปุ่มลบแสดงเมื่อ hover บน Card
- Confirmation Dialog ก่อนลบ
- แจ้งเตือนว่าการลบจะส่งผลต่อผู้ใช้ในกลุ่ม
- Soft Delete (เก็บข้อมูลไว้ในฐานข้อมูล)

## 🎨 UI/UX Features

### การออกแบบ
- ✅ Modern Card Design พร้อม Hover Effects
- ✅ Smooth Animations (fade-in, zoom-in)
- ✅ Responsive Grid Layout
- ✅ Empty State สำหรับกรณีไม่มีข้อมูล
- ✅ Loading State แสดงขณะโหลดข้อมูล

### สี Theme
- **Primary:** สีน้ำเงิน (#1b3d7a)
- **Success:** สีเขียว (Emerald)
- **Danger:** สีแดง (Rose)
- **Background:** สีขาว + Slate

### Icons
- 🏢 **Building2** - ไอคอนหลักของกลุ่ม
- ➕ **Plus** - เพิ่มกลุ่มใหม่
- ✏️ **Edit2** - แก้ไขกลุ่ม
- 🗑️ **Trash2** - ลบกลุ่ม
- 👥 **Users** - แสดงจำนวนผู้ใช้

## 🔌 API Endpoints

### GET /api/config/groups
ดึงรายการกลุ่มทั้งหมด

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "groupName": "กลุ่มงานที่ 1",
      "description": "คำอธิบาย",
      "createdAt": "2026-04-11T...",
      "updatedAt": "2026-04-11T..."
    }
  ]
}
```

### POST /api/config/groups
สร้างกลุ่มใหม่

**Request Body:**
```json
{
  "groupName": "กลุ่มงานที่ 1",
  "description": "คำอธิบาย"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "groupName": "กลุ่มงานที่ 1",
    "description": "คำอธิบาย"
  }
}
```

### PUT /api/config/groups/:id
อัพเดทข้อมูลกลุ่ม

**Request Body:**
```json
{
  "groupName": "กลุ่มงานที่ 1 (แก้ไข)",
  "description": "คำอธิบายใหม่"
}
```

**Response:**
```json
{
  "success": true
}
```

### DELETE /api/config/groups/:id
ลบกลุ่ม (Soft Delete)

**Response:**
```json
{
  "success": true
}
```

## 📊 Database Schema

### Table: groups

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary Key |
| group_name | VARCHAR(100) | ชื่อกลุ่ม |
| description | TEXT | คำอธิบาย |
| created_at | TIMESTAMP | วันที่สร้าง |
| updated_at | TIMESTAMP | วันที่แก้ไข |
| deleted_at | TIMESTAMP | วันที่ลบ (Soft Delete) |
| deleted_by_id | UUID | ผู้ลบ |

### Relations
- **users.group_id** → groups.id (One-to-Many)
- **agencies.group_id** → groups.id (One-to-Many)

## 🔐 สิทธิ์การเข้าถึง

### Sidebar Menu
- **ADMIN:** ✅ เห็นเมนู
- **HEAD:** ✅ เห็นเมนู
- **DIRECTOR:** ❌ ไม่เห็นเมนู
- **CLERK:** ❌ ไม่เห็นเมนู
- **STAFF:** ❌ ไม่เห็นเมนู

### Middleware Protection
```typescript
"/admin/groups": ["ADMIN", "HEAD"]
```

## 🎯 User Flow

### การเพิ่มกลุ่มใหม่
1. คลิกปุ่ม "เพิ่มกลุ่มใหม่"
2. กรอกชื่อกลุ่ม (required)
3. กรอกคำอธิบาย (optional)
4. คลิก "ยืนยันการสร้างกลุ่ม"
5. แสดง Toast "สร้างกลุ่มเรียบร้อย"
6. Refresh รายการกลุ่ม

### การแก้ไขกลุ่ม
1. Hover บน Card ที่ต้องการแก้ไข
2. คลิกปุ่มแก้ไข (Edit2 icon)
3. แก้ไขข้อมูลใน Modal
4. คลิก "ยืนยันการแก้ไข"
5. แสดง Toast "อัปเดตกลุ่มเรียบร้อย"
6. Refresh รายการกลุ่ม

### การลบกลุ่ม
1. Hover บน Card ที่ต้องการลบ
2. คลิกปุ่มลบ (Trash2 icon)
3. แสดง Confirmation Dialog
4. คลิก "ยืนยันการลบ"
5. แสดง Toast "ลบกลุ่มเรียบร้อย"
6. Refresh รายการกลุ่ม

## 🧪 การทดสอบ

### Test Cases

#### 1. แสดงรายการกลุ่ม
- [ ] แสดงรายการกลุ่มทั้งหมด
- [ ] แสดงจำนวนกลุ่มถูกต้อง
- [ ] แสดง Empty State เมื่อไม่มีข้อมูล
- [ ] แสดง Loading State ขณะโหลด

#### 2. เพิ่มกลุ่มใหม่
- [ ] เปิด Modal เมื่อคลิกปุ่มเพิ่ม
- [ ] Validate ชื่อกลุ่ม (required)
- [ ] บันทึกข้อมูลสำเร็จ
- [ ] แสดง Toast สำเร็จ
- [ ] Refresh รายการหลังบันทึก

#### 3. แก้ไขกลุ่ม
- [ ] เปิด Modal พร้อมข้อมูลเดิม
- [ ] อัพเดทข้อมูลสำเร็จ
- [ ] แสดง Toast สำเร็จ
- [ ] Refresh รายการหลังแก้ไข

#### 4. ลบกลุ่ม
- [ ] แสดง Confirmation Dialog
- [ ] ลบข้อมูลสำเร็จ
- [ ] แสดง Toast สำเร็จ
- [ ] Refresh รายการหลังลบ

#### 5. Error Handling
- [ ] แสดง Error เมื่อ API ล้มเหลว
- [ ] แสดง Error เมื่อไม่มีสิทธิ์
- [ ] แสดง Error เมื่อข้อมูลไม่ถูกต้อง

## 📝 Code Structure

```
src/app/(dashboard)/admin/groups/
└── page.tsx (Main Component)
    ├── State Management
    │   ├── groups (รายการกลุ่ม)
    │   ├── loading (สถานะโหลด)
    │   ├── showModal (แสดง Modal)
    │   ├── editingGroup (กลุ่มที่กำลังแก้ไข)
    │   ├── form (ข้อมูล Form)
    │   ├── saving (สถานะบันทึก)
    │   └── confirmDelete (ยืนยันการลบ)
    │
    ├── Functions
    │   ├── fetchGroups() (ดึงข้อมูล)
    │   ├── openCreate() (เปิด Modal สร้าง)
    │   ├── openEdit() (เปิด Modal แก้ไข)
    │   ├── handleSave() (บันทึกข้อมูล)
    │   └── handleDelete() (ลบข้อมูล)
    │
    └── UI Components
        ├── Header (หัวข้อ + ปุ่มเพิ่ม)
        ├── Loading State
        ├── Empty State
        ├── Groups Grid (Card List)
        ├── Create/Edit Modal
        └── Delete Confirmation Dialog
```

## 🚀 การใช้งาน

### เข้าถึงหน้า
```
http://localhost:3000/admin/groups
```

### ตรวจสอบใน Sidebar
เมนู "จัดการกลุ่มผู้ใช้" จะแสดงหลังเมนู "จัดการผู้ใช้"

## 🔗 Related Files

- **Page:** `src/app/(dashboard)/admin/groups/page.tsx`
- **Sidebar:** `src/components/layout/sidebar.tsx`
- **Middleware:** `src/proxy.ts`
- **Backend Handler:** `backend/handlers/config.go`
- **Backend Model:** `backend/models/models.go`

## 📚 Dependencies

```json
{
  "lucide-react": "^1.7.0",
  "react": "19.2.4",
  "next": "16.2.2"
}
```

## ⚠️ หมายเหตุสำคัญ

1. **Soft Delete:** การลบกลุ่มจะเป็น Soft Delete ข้อมูลยังอยู่ในฐานข้อมูล
2. **User Impact:** การลบกลุ่มจะส่งผลต่อผู้ใช้ที่อยู่ในกลุ่มนั้น
3. **Permission:** เฉพาะ ADMIN และ HEAD เท่านั้นที่เข้าถึงได้
4. **Validation:** ชื่อกลุ่มต้องไม่เกิน 100 ตัวอักษร
5. **Description:** คำอธิบายต้องไม่เกิน 500 ตัวอักษร

## 🎉 สรุป

หน้าจัดการกลุ่มผู้ใช้งานพร้อมใช้งานแล้ว! ผู้ดูแลระบบสามารถ:
- ✅ เพิ่มกลุ่มใหม่
- ✅ แก้ไขข้อมูลกลุ่ม
- ✅ ลบกลุ่ม
- ✅ ดูรายการกลุ่มทั้งหมด

**อัพเดทล่าสุด:** 11 เมษายน 2026
