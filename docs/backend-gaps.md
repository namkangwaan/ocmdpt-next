# Backend Gaps Report (`ocmdpt_api` vs `registration-document-command`)

เอกสารนี้สรุปรายการขีดความสามารถที่มีในระบบต้นแบบ (`registration-document-command`) ซึ่งฝั่ง Go backend (`ocmdpt_api`) ยังไม่มี endpoint/schema รองรับในปัจจุบัน หากต้องการยกความสามารถเหล่านี้มาใช้ครบ 100% สามารถขยาย Go backend เพิ่มเติมตามรายการด้านล่างได้

1. **Two-Factor Authentication (2FA / TOTP & Backup Codes):**
   - ระบบต้นแบบมี `/login/setup-2fa`, `/login/verify`, `/login/backup-codes` และ `SystemSetting.requireTwoFactor`
   - ปัจจุบัน `ocmdpt_api` ใช้ Username/Password + HttpOnly cookie (ยังไม่มี TOTP secret/recovery codes table)
2. **Real-time Document Presence Lock (`/api/presence`):**
   - ระบบต้นแบบแจ้งเตือนเมื่อมีผู้ใช้งานหลายคนเปิดดู/แก้ไขเอกสารใบเดียวกันพร้อมกัน
   - ปัจจุบัน `ocmdpt_api` ยังไม่มี presence heartbeat endpoint
3. **Server-backed Notification Action Queue (`/api/notifications`):**
   - ระบบต้นแบบแยกนับ `unreadTotal` และ `unreadActionRequired` พร้อม deep-link ไปยังรายการที่ต้องดำเนินการ
   - ปัจจุบัน `ocmdpt_api` รองรับ `/api/notifications` (`GET`, `PATCH /:id/read`, `PATCH /read-all`, `DELETE`, `POST /subscribe`) ลงฐานข้อมูลร่วมกับ WebSocket แล้ว เหลือเฉพาะการแยกนับ `unreadActionRequired` เพิ่มเติมหากต้องการในอนาคต
4. **Agency Auto-Routing Assignment History (`AgencyAssignment` effective-dating):**
   - ระบบต้นแบบมี `AgencyCombobox` + ประวัติการรับผิดชอบหน่วยงานแบบ effective-date และสลับหน้าที่อัตโนมัติเมื่อผู้รับผิดชอบเปลี่ยนกลุ่ม
