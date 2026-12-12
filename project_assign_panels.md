# Project Assign Panels (Agencies & Users)

## State Model
- **Direct DB Persistence:** ไม่มีการพักข้อมูลในตัวแปร staging
- **Async Handlers:** `handleAddSelected` และ `handleRemoveSelected` เป็น async function ที่เรียก API ทันที
- **Selection Management:** เคลียร์ selection ทุกครั้งที่มีการสลับกลุ่ม (`groupId`)

## Auto-save Pattern
- **Trigger:** ทุกการย้าย item (ปุ่มคลิก หรือ Drag & Drop) จะทำการเรียก API บันทึกทันที
- **Feedback:** แสดง Toast "ระบบได้บันทึกรายการเสร็จสิ้นแล้ว" อัตโนมัติ
- **UI State:** ปุ่มจะถูก disabled ระหว่างการบันทึก (`disabled:opacity-40`)

## Layout Pattern
- **Structure:** `flex items-stretch gap-4` (3-column layout)
- **Center Column:** `shrink-0 justify-center` สำหรับปุ่ม เพิ่ม/ลบ
- **Drag & Drop:** 
  - Emerald highlight สำหรับฝั่งขวา (Assign zone)
  - Rose highlight สำหรับฝั่งซ้าย (Available zone)
  - `max-h-[720px]` สำหรับ scroll area

## API Endpoints
- **Assign Agencies:** `POST /api/admin/groups/:id/agencies`
- **Assign Users:** `POST /api/admin/groups/:id/users`
- **List Groups:** `GET /api/admin/groups`
