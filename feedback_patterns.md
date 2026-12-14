# Feedback Patterns & Critical Rules

## UI/UX Rules
- **No Arbitrary Grids:** ห้ามใช้ arbitrary grid (เช่น `grid-cols-[1fr_auto_1fr]` ที่ไม่ทำงานในบาง context) ให้ใช้ `flex items-stretch` หรือ standard grid แทน
- **Focus Trap Dependencies:** ใน `use-focus-trap.ts` ห้ามใส่ `onClose` ใน dependencies array ให้ใช้ `onCloseRef` pattern เพื่อป้องกัน infinite re-renders
- **No Staging State:** ห้ามมี staging state (เช่น `pendingAdd`, `pendingRemove`) ในหน้า Assign Panels ให้บันทึกลง Database ทันที (Auto-save) และห้ามล้าง Selection เดิมทิ้งเมื่อเริ่มลาก (Drag) รายการใหม่
- **Active Hover Contrast:** ทุกองค์ประกอบที่มีสถานะ Active (เช่น Sidebar Menu, Group Buttons, Tabs) ต้องมี hover state ที่รักษา contrast ของตัวอักษรเสมอ (ห้ามปล่อยให้พื้นหลังกลายเป็นสีอ่อนในขณะที่ตัวอักษรยังเป็นสีขาว)
- **Accessibility (WCAG):** 
  - ปุ่มที่มีแต่ไอคอน (Icon-only buttons) **ต้อง**มี `aria-label` เสมอ
  - ไอคอนตกแต่ง (Decorative icons) **ต้อง**ใส่ `aria-hidden="true"`
  - องค์ประกอบที่คลิกได้ **ต้อง**ใช้แท็ก `<button>` หรือ `<a>` จริงๆ เท่านั้น (ห้ามใช้ `div` + `onClick` โดยไม่มีบทบาทกำกับ)
  - ต้องใส่ `aria-pressed` ให้กับปุ่มที่มีสถานะ Toggle หรือ Active Selection

## Design System Rules
- **Rounded Corners:** ห้ามใช้ `rounded-3xl` ให้ใช้ `rounded-xl` หรือ `rounded-2xl` ตามมาตรฐานโครงการ
- **Typography:** ห้ามใช้ `font-black`, `text-[10px]`, `text-[9px]` (ขั้นต่ำคือ `text-xs` หรือ 12px)
- **Effects:** ห้ามใช้ `shadow-lg shadow-primary/20`, `tracking-widest`, `hover:-translate-y-px` (อนุญาตสูงสุดแค่ `tracking-wider`)

## DevOps & System Rules
- **Docker Rebuild Rule:** หากมีการแก้ไข `backend/handlers/auth.go` หรือส่วนที่เกี่ยวกับ environment/config ของ Go ต้องทำ Docker rebuild เสมอ: `docker compose build --no-cache api && docker compose up -d api`
- **pnpm on PowerShell:** รัน `pnpm` โดยตรงได้ทันที (`pnpm dev`, `pnpm build`, `pnpm lint`, `pnpm exec ...`) โดยไม่ต้องใช้ `cmd /c` (เนื่องจาก `nvm` สร้าง shim เป็น `pnpm.exe` หลัง `nvm reshim`)
- **Pure Light Theme Only:** ห้ามใช้พื้นทึบมืด/ดำ (`bg-slate-900`, `bg-slate-800`, `bg-black`, `bg-ink`) ใน UI; ใช้ฉากหลัง Modal แบบสว่าง (`bg-slate-200/60 backdrop-blur-sm`) และสลับธีมตามบทบาทใน `globals.css` (`:root` = Celadon `#0F766E` สำหรับ ก.ค.ศ., `[data-role-theme="agency"]` = Soft Navy `#244B94` สำหรับ `AGENCY`)
- **Editable Input vs Disabled Styling:** ช่อง Textbox/Textarea และ `ThaiDatePicker` ที่แก้ไขได้ต้องใช้พื้นขาว (`bg-white`) ความสูง `h-11` เท่ากัน และสงวนพื้นเทา (`bg-slate-100`) ไว้เฉพาะสถานะ `disabled` เท่านั้น
- **Dynamic Document Terminology (`getDocumentCategoryTerm`):** ใช้ `getDocumentCategoryTerm()` จาก `src/lib/constants/document-categories.ts` แทนการฮาร์ดโค้ดคำว่า `"คำสั่ง"` ในฟอร์มและ `ClerkOrderItemsPanel` เพื่อให้คำเรียกเปลี่ยนตามรูปแบบเอกสารที่เลือก (`คำสั่ง` / `คำขอ` / `รายงานการประชุม` / `เอกสาร` / ชื่อที่แอดมินตั้ง)
- **Shared Settings Navigation (`settings-nav.ts`):** ใช้ `src/app/(dashboard)/admin/settings/settings-nav.ts` เป็นแหล่งข้อมูลเดียวร่วมกันระหว่าง Settings Hub, เมนูด้านซ้าย และ Sidebar เพื่อไม่ให้เมนูตั้งค่าคลาดเคลื่อน
- **Avoid PowerShell HTTP Scripts:** ห้ามรันคำสั่ง PowerShell `Invoke-WebRequest`/`Invoke-RestMethod`/`WebRequestSession` ในการทดสอบ เพื่อหลีกเลี่ยงการแจ้งเตือน false-positive จาก Windows Defender (`Trojan:Win32/PShellDown.SC`) ใช้ Node `fetch` ใน `tests/e2e/` หรือ `curl.exe` แทน
- **GORM JSONB Map Updates:** เมื่ออัปเดตคอลัมน์ `jsonb` ที่เป็น `[]string` ผ่าน `Updates(map[string]any{...})` ต้อง marshal เป็น JSON array string (`marshalTokenListJSON`) ก่อน มิฉะนั้น PostgreSQL จะได้ SQL tuple และเกิด `SQLSTATE 22P02`
- **Google Magika CLI Schema:** Magika CLI v1.1.0 (`--json`) ส่งออกผลลัพธ์ที่ `result.value.output.label` แทน `output.ct_label` ใน v0.5 (`backend/utils/magika.go` รองรับทั้ง 2 รูปแบบ)
- **Automated Test Commands:** รัน Unit Test ฝั่ง Frontend ด้วย `pnpm test:unit`, Go Backend ด้วย `cd backend; go test -v ./...`, และ Live E2E API ด้วย `pnpm test:e2e`
- **JSONB Draft Staging (`order_drafts`):** บันทึกร่างฟอร์มของทั้ง `AGENCY` และ `OTEPC` ไว้ในตาราง `order_drafts` (JSONB) แยกจากตาราง `orders` จริง จนกว่าจะกดส่ง/ยืนยันสมบูรณ์ เพื่อไม่ให้กระทบ `createdAt`/`updatedAt` และปิดร่างทันทีหลัง commit (`/api/order-drafts/:id/complete`)
- **Tasklist & Changelog Rule (`TASKLIST_TODO.md`):** ทุกงานที่มีการวิเคราะห์เพิ่มเติมต้องแตก tasklist บันทึกลง `TASKLIST_TODO.md`; เมื่องานเสร็จให้ขีดฆ่าพร้อมระบุวันที่และ branch (`- [x] ~~...~~ — ✅ ดำเนินการแล้ว YYYY-MM-DD (branch: <branch>)`) และอัปเดต `CHANGELOG.md` ทุกครั้ง
- **Session Config:** 
  - Access token expiry: 8 Hours (`8 * time.Hour`)
  - Cookie `access_token` max-age: 28800 seconds
  - Refresh token: 7 Days
- **Thai Fiscal Year Calculation:** ใช้ `getFiscalYear()` (`src/lib/constants/fiscal-year.ts`) ฝั่ง Frontend และ `currentThaiFiscalYearBE()` (`Asia/Bangkok`, `backend/handlers/reports.go`) ฝั่ง Backend (เดือน >= 10 ใช้ `year + 544`, น้อยกว่าใช้ `year + 543`)
- **PostgreSQL `uuid` vs `text` `COALESCE`:** `agencies.group_id` เป็น `uuid` ส่วน `orders.group_id` เป็น `text` — ต้อง cast เสมอเป็น `COALESCE(agencies.group_id::text, orders.group_id::text)` เพื่อป้องกัน `SQLSTATE 42804`
- **Swagger Typed Response Structs:** ห้ามใส่ `gin.H` ใน struct ที่อ้างอิงจาก `@Success` ของ Swagger (`swag init` จะ error `cannot find type definition: gin.H`) ให้สร้าง typed struct พร้อมคอมเมนต์ภาษาไทยประจำฟิลด์เสมอ
- **Sanitized vs Local Seed Build Tags:** เก็บ seed แบบไม่มี PII ไว้ใน `backend/db/seed_sanitized.go` (`//go:build !local_seeds`) และแยกไฟล์ seed อีเมลจริงเฉพาะเครื่องไว้ภายใต้ `//go:build local_seeds` (ห้าม commit ลง git)

## v0.59 (2026-12-14)
- ทดสอบการสลับบทบาทหลักแม้ชุดบทบาทเดิม และทดสอบย้ายกลุ่มขณะยังเข้าสู่ระบบ
- การส่งหลายรายการต้องทดสอบทั้ง rollback เมื่อรายการกลางผิดและคำขอซ้ำพร้อมกัน
- ตรวจการอ้างอิงไฟล์หลังได้ row lock ก่อนเปลี่ยนเป็น PURGING เสมอ

## v0.60 (2026-12-14)
- คิวงานค้างครอบคลุมทุกปีและนับคำสั่งครั้งเดียวแม้มีหลายบทบาท แยกร่างออกจากยอดรวม
- ประวัติต้องไม่แสดงข้อความภายในแก่หน่วยงาน และต้องทดสอบการขอข้อมูลหลายรอบ

## v0.61 (2026-12-14)
- แยกคำเตือนเรื่องซ้ำออกจากข้อมูลบังคับที่ขาด ตรวจใหม่ทุกครั้งที่ข้อมูลเปลี่ยน
- เลขติดตามและเวลาบนใบยืนยันต้องมาจากผล submit เดิมแม้เกิดการส่งซ้ำ ทดสอบทั้งการขึ้นหน้าใหม่และสระวรรณยุกต์ไทย
