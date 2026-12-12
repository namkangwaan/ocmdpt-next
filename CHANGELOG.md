# CHANGELOG — oCMD Platform

ระบบกำกับ ติดตาม ตรวจสอบ การบริหารงานบุคคล · สำนักงาน ก.ค.ศ.

รูปแบบเวอร์ชัน: `0.01` → `0.02` → ... → `V1.00` (เมื่อ deploy to server)

---

## 📊 Project Progress Summary

**Current Version:** v0.49  
**Last Updated:** 2026-12-06  
**Development Status:** ✅ Phase 14 — STAFF Audit Workflow (10-Point Spec), HEAD-Approved Info Requests, Collapsible Card Layout & Document Viewer, Real-Time Notifications & Automated Test Suite

### Recent Milestones

- ✅ **v0.49** — STAFF Audit Workflow (10-Point Spec), HEAD-Approved `OrderInfoRequest` (`InfoRequestPanel`), Collapsible Card Layout & `OrderDocumentViewer`, Real-Time Bell/WebSocket Notifications, PWA Install & Automated Unit/Go/E2E Test Suite
- ✅ **v0.48** — Witthayatana Master Config & Links, Inline `/users/manage/[id]` Account Controls (2FA/Passkey/Reset Token), `OrderItemsPanel` (Edit/View Modes + JSONB), CLERK Bundled Multi-Order Entry & Searchable `รายการเรื่อง` (46 Templates + Auto-Fill)
- ✅ **v0.47** — Affiliation-Based Dual Light Theme (Option 1 Sapphire `#1D4ED8` for ก.ค.ศ. + Option 3 Soft Navy `#244B94` for External/AGENCY), Profile Affiliation Selector (`MANUAL`/`EDUID`), 62 สพม. Deduplication, 251 `AGENCY` Pilot Accounts & `CLERK` Group Intake Visibility
- ✅ **v0.46** — Pure Light Theme (Celadon + Soft Navy), AGENCY Order Submission/Edit/Dashboard, Pilot Request Types & Collapsible Sidebar
- ✅ **v0.45** — AGENCY Role, SPM 62 Official Districts Cleanup, CLERK Receive Registration (`POST /api/orders/:id/receive`), & `members_export.xlsx`
- ✅ **v0.44** — Admin UI/UX Big Cleaning: Comprehensive audit and cleanup of all Admin pages
- ✅ **v0.43** — Service Worker Fix: Disabled SW in Dev mode to prevent stale chunk caching
- ✅ **v0.42** — API Portal Refined: Removed hallucinated services + Added actual endpoints
- ✅ **v0.41** — API Portal Redesign: Professional Layout + Multi-service Docs + JWT & Internal Key Docs
- ✅ **v0.40** — API Hub Perfection: Fixed Swagger Refusal + Added Technical Infrastructure Docs
- ✅ **v0.39** — User Management Hub: Bulk Import (Excel/CSV) + Dynamic Sorting + Sidebar Sub-menu Fixed
...

---

## [v0.49] — 2026-12-06

### 🧭 STAFF Audit Workflow (10-Point Spec), HEAD-Approved Info Requests, Document Viewer & Automated Testing
- **Mandatory HEAD Assignment & AGENCY Real-Time Workflow**:
  - คงรูปแบบ `AGENCY -> CLERK (ลงทะเบียนรับ) -> HEAD (มอบหมายงาน) -> STAFF (กดรับงาน/ตรวจสอบ)` พร้อมยึดหน่วยงานที่ออกคำสั่งจาก `orders.unit_id` เป็นหลัก
  - เพิ่มการแจ้งเตือนแบบเรียลไทม์ลง DB + WebSocket (`/ws`) ผ่านกระดิ่งแจ้งเตือนโดยไม่ต้อง refresh หน้าจอ และรองรับการติดตั้งผ่านเบราว์เซอร์ (PWA Install + `sw.js`)
  - ปรับสิทธิ์ `STAFF` ใน `backend/handlers/orders.go` และ `GET /api/tasks` (`backend/handlers/tasks.go`) ให้เห็นรายการที่ยังไม่ได้รับมอบหมายในกลุ่มเป็นโหมดดูข้อมูลเท่านั้น (`unassigned`) และบล็อกการดำเนินการจนกว่าหัวหน้ากลุ่มจะมอบหมายและ `STAFF` กดรับงาน (`POST /api/tasks/:id/accept`)
- **STAFF Audit Dashboard (`/tasks`) & Filters**:
  - แก้บั๊กสถานะรอรับงานจาก `RECEIVED` เป็น `ASSIGNED` และดึงชื่อหน่วยงานจาก `unit.unitName`
  - เพิ่มตัวกรองตาม `รูปแบบเอกสาร / หนังสือราชการ` (`ทั้งหมด`, `คำสั่ง`, `คำขอ`, `อื่น ๆ`) และ `ประเภทของคำสั่ง` โดยปักหมุดประเภท `วิทยฐานะ` เป็นลำดับแรก
- **HEAD-Approved Additional Info Request Workflow (`OrderInfoRequest`)**:
  - เพิ่มโมเดล `OrderInfoRequest` (`backend/models/models.go`), AutoMigrate (`backend/db/db.go`) และ handlers (`backend/handlers/info_requests.go`, `backend/main.go`)
  - `STAFF` ส่งคำขอข้อมูลเพิ่มเติมพร้อมระบุความประสงค์และข้อพิจารณาตามหลักฐานเอกสาร (`POST /api/orders/:id/info-requests`) โดยห้ามเปลี่ยนเป็น `REQUESTING_INFO` โดยตรง
  - `HEAD` พิจารณา `APPROVE` หรือ `REJECT` (บังคับระบุสาเหตุเมื่อปฏิเสธ) ผ่านคิวใน `/assignments` หรือ `/orders/[id]` (`InfoRequestPanel.tsx`)
  - เมื่อ `HEAD` อนุมัติ `AGENCY` เห็นสถานะและคำขอแม้รายการนั้นสร้างโดย `CLERK` และสามารถอัปโหลดไฟล์แนบพร้อมระบุคำชี้แจงส่งกลับ (`POST /api/orders/:id/info-requests/:reqId/respond`) พร้อมแจ้งเตือนกลับไปยังทั้ง `STAFF` และ `HEAD`
- **Collapsible Card Layout & Click-to-View PDF Viewer**:
  - สร้าง `src/lib/utils/order-detail-parser.ts` และ `src/components/OrderDocumentViewer.tsx` (รองรับทั้งโหมด Embed บน `/orders/[id]` และโหมด Modal บน `/tasks`)
  - ปรับ `/tasks` และ `/orders/[id]` ให้แสดงข้อมูลคำสั่ง ทะเบียนหนังสือรับ 5 ช่อง และไฟล์เอกสารในรูปแบบ Card Layout ย่อ-ขยายได้
  - ปุ่ม `ดูเอกสาร` โหลดไฟล์คำสั่งหลักเข้า PDF Viewer ทันที พร้อมปุ่ม `ดาวน์โหลดไฟล์คำสั่งหลัก` ส่วนเอกสารแนบอื่น ๆ เป็นปุ่มกดดาวน์โหลดเท่านั้น (`Content-Disposition: attachment`)
- **Automated Testing Suite & Backend Bug Fixes**:
  - เพิ่ม Frontend Unit Tests (`tests/unit/order-detail-parser.test.ts`, `tests/unit/task-filters.test.ts` + `src/lib/utils/task-filters.ts`) รันด้วย `pnpm test:unit` (7/7 PASS)
  - เพิ่ม Go Backend Unit Tests (`backend/models/models_test.go`, `backend/utils/magika_test.go`, `backend/handlers/info_requests_test.go`) รันด้วย `go test -v ./...` (6/6 PASS)
  - เพิ่ม Live E2E API Integration Test (`tests/e2e/staff-workflow.test.mjs`) รันด้วย `pnpm test:e2e` (5/5 PASS ครอบคลุมบทบาท `ADMIN`, `CLERK`, `HEAD`, `STAFF`, `AGENCY` และการลบข้อมูลทดสอบอัตโนมัติ)
  - แก้บั๊ก 2 จุดที่ชุดทดสอบ E2E ตรวจพบ: ปรับ `backend/utils/magika.go` ให้รองรับ JSON schema ของ Google Magika v1.1.0 (`result.value.output.label`) และแก้ `SQLSTATE 22P02` ใน `RespondInfoRequest` / `UpdateOrder` ด้วย `marshalTokenListJSON`

---

## [v0.48] — 2026-12-05

### 📋 CLERK Bundled Order Items, Searchable Subject Templates, Master Data & Inline User Management
- **Order Items & CLERK Bundled Sets (`src/components/OrderItemsPanel.tsx`, `src/components/SearchableSubjectSelect.tsx`)**:
  - เปลี่ยนชื่อและรวมคอมโพเนนต์เป็น `OrderItemsPanel` และ `ClerkOrderItemsPanel` รองรับทั้ง `mode="edit"` (`/orders/new`, `/orders/[id]`) และ `mode="view"` (`/orders/[id]`)
  - รองรับการเพิ่ม-ลบหลายแถว (45% ตำแหน่ง / 45% วิทยฐานะ / 10% จำนวนราย สูงสุด 3 หลัก) พร้อมแสดงจำนวนรวมทั้งหมด และจัดเก็บลงคอลัมน์ `orders.witthayatana_details` (`jsonb`)
  - สำหรับบทบาท `CLERK` ใน Section `ลงทะเบียนหนังสือรับ และไฟล์แนบประกอบ` (ทุกประเภทคำสั่ง): จัดชุดรวม `เลขที่คำสั่ง + วันที่ออกคำสั่ง` → `รายการเรื่อง` (Searchable Selection List) → `ตำแหน่ง / วิทยฐานะ / จำนวนราย` → `ไฟล์คำสั่งหลัก / เอกสารแนบประกอบอื่น ๆ` โดยกด `+` เพื่อบันทึกหลายคำสั่งภายใต้หนังสือรับชุดเดียวกันได้ (1 ชุด = 1 Order) และเคลียร์ข้อมูล Section อัตโนมัติเมื่อเปลี่ยนประเภทคำสั่ง/รูปแบบเอกสาร (บทบาท `AGENCY` คงรูปแบบเดิม)
  - เพิ่มเงื่อนไขพิเศษ: `บรรจุและแต่งตั้งครูผู้ช่วย` เลือกเฉพาะตำแหน่ง `ครูผู้ช่วย` และซ่อนวิทยฐานะ; `แต่งตั้งครูผู้ช่วยให้ดำรงตำแหน่งครู` เลือกเฉพาะตำแหน่ง `ครู` และวิทยฐานะ `ไม่มีวิทยฐานะ`
- **Admin Configurable Master Data (`backend/models/models.go`, `backend/handlers/witthayatana.go`, `backend/handlers/order_subjects.go`, `/admin/settings/base-data`)**:
  - เพิ่มตารางและ Seed ข้อมูลเริ่มต้นสำหรับ `PersonnelPosition`, `AcademicStanding`, `PositionStanding` (เชื่อมโยงตามเกณฑ์ ก.ค.ศ.) และ `OrderSubjectItem` (46 รายการเรื่อง พร้อมประเภทคำสั่งและตำแหน่ง/วิทยฐานะอัตโนมัติ)
  - เพิ่มแท็บจัดการ `รายการเรื่อง`, `ตำแหน่งและวิทยฐานะ`, และ `ความเชื่อมโยงตำแหน่ง ↔ วิทยฐานะ` ในหน้า `/admin/settings/base-data`
- **Inline User Management & Security Controls (`/users/manage`, `/users/manage/[id]`)**:
  - เพิ่ม row hover highlight และคลิกทั้งแถวในตาราง `/users/manage` เพื่อเปิดหน้า `/users/manage/[id]` แบบ Inline Page
  - เพิ่มแท็บ `จัดการบัญชี` สำหรับปลด 2FA/MFA, เปิด/ปิดการใช้งานบัญชี, บังคับเปลี่ยนรหัสผ่านเมื่อเข้าใช้งานครั้งแรก, เปิด/ปิด Passkey และสร้าง/ส่ง Reset Password Token

---

## [v0.47] — 2026-12-05

### 🎨 Affiliation-Based Dual Light Theme, Profile Affiliation & 62 สพม. + 251 AGENCY Accounts
- **Affiliation-Driven Pure Light Theme (`globals.css`, `AppShell.tsx`)**:
  - เปลี่ยนธีมหลักของเจ้าหน้าที่ ก.ค.ศ. จาก Option 2 เป็น **Option 1 Daylight Civic Sapphire** (`#1D4ED8` / `#EEF4FF` / `#F6F9FC`) สำหรับทุกบทบาทที่สังกัด `สำนักงาน ก.ค.ศ.` หรือ `สำนักงานคณะกรรมการข้าราชการครูและบุคลากรทางการศึกษา`
  - คง **Option 3 Softened Royal Navy** (`#244B94` / `#EEF2FB` / `#F7F9FC`) สำหรับเจ้าหน้าที่นอก ก.ค.ศ. (สพป., สพม., ส่วนราชการ และบทบาท `AGENCY`) โดยเลือกธีมจากสังกัดจริงของผู้ใช้
- **Profile Affiliation Selector (`MANUAL` / `EDUID` Lock)**:
  - เพิ่ม `affiliationSource` (`MANUAL` | `EDUID`) ใน `User` model (`backend/models/models.go`), `/api/auth/login`, `/api/auth/me`, และ `PUT /api/auth/profile` (พร้อม re-sign JWT cookie เมื่อเปลี่ยนสังกัด)
  - เพิ่ม `GET /api/config/agencies?scope=profile` เพื่อแสดงรายการหน่วยงานรวม `สำนักงาน ก.ค.ศ.` ในหน้า `/profile` และล็อกไม่ให้แก้ไขเมื่อ `affiliationSource === "EDUID"`
- **62 สพม. Cleanup, OTEPC Affiliation & 251 `AGENCY` Pilot Users (`backend/db/seed_agency_users.go`)**:
  - เพิ่มหน่วยงาน `สำนักงาน ก.ค.ศ.` (`OTEPC-MAIN`) และผูกเจ้าหน้าที่ ก.ค.ศ. เดิมเข้ากับสังกัดนี้
  - รวมข้อมูล `สพม.` เดิมที่ซ้ำซ้อน 32 รายการเข้ากับ **62 สพม.** อย่างเป็นทางการ (ย้าย `staff_agencies`, `orders`, `users` แล้ว soft-delete ด้วย `deleted_by_id = "AGENT"`)
  - สร้างบัญชี `AGENCY` แบบสุ่มด้วย `crypto/rand` สำหรับ 185 สพป. + 62 สพม. + 4 ส่วนกลาง (`สพฐ.`, `สกร.`, `สอศ.`, `สป.ศธ.`) พร้อมส่งออก CSV ที่ gitignored
- **CLERK Group Intake Visibility (`backend/handlers/orders.go`)**:
  - ปรับ `ListOrders` ให้ `CLERK` (และ `STAFF` กลุ่มงานที่ 3) เห็นรายการสถานะ `DRAFT` ที่ `AGENCY` ในกลุ่มส่งเข้ามาเพื่อลงทะเบียนรับหนังสือ (`POST /api/orders/:id/receive`)

---

## [v0.46] — 2026-12-05

### 🎨 Pure Light Theme, AGENCY Full Workflow & Developer Tooling
- **Pure Light Theme (Zero Dark Surfaces)**:
  - Rollout ธีมสีสว่าง 2 บทบาทใน `globals.css` และ `AppShell.tsx`: **Option 2 Celadon Official Registry** (`#0F766E` / `#F5FAF9`) สำหรับเจ้าหน้าที่ ก.ค.ศ. และ **Option 3 Softened Royal Navy** (`#244B94` / `#F7F9FC`) สำหรับ `AGENCY`
  - ปรับ Top Header เป็นพื้นขาว, เปลี่ยน Modal backdrop ทั้งระบบเป็น `bg-slate-200/60 backdrop-blur-sm`, และล้าง `bg-slate-900`/`bg-slate-800`/`bg-black`/`bg-ink`/`rounded-3xl`/`font-black` ออกจาก `src/` ทั้งหมด (0 จุดคงเหลือ)
  - ปรับ `ThaiDatePicker` และ Textbox/Textarea ให้เป็นพื้นขาว `bg-white` (`h-11 rounded-xl`) เหมือนกัน และสงวนพื้นเทา (`bg-slate-100`) ไว้เฉพาะ `disabled`
- **AGENCY Order Submission, Edit & Dashboard**:
  - เมนู `/orders/new` แยกชื่อตามบทบาท (`ส่งคำสั่ง / บันทึกหลักฐานคำสั่ง` สำหรับ `AGENCY` และ `บันทึกรายการคำสั่ง / รายงานการประชุม` สำหรับ `CLERK`/`STAFF` กลุ่ม 3/`ADMIN`/`HEAD`)
  - รวมช่อง `เลขที่คำสั่ง` + `วันที่ออกคำสั่ง` ใน Card `หน่วยงานที่ออกคำสั่ง`, เพิ่มช่องลงทะเบียนหนังสือรับ 5 ช่อง (`ที่ ศธ`, `ลงวันที่`, `เลขรับ ก.ค.ศ.`, `เลขรับ ภต.`, `ลงวันที่`), และรองรับอัปโหลด PDF/JPG/PNG/Word/Excel (ตรวจ MIME จริงด้วย `http.DetectContentType`)
  - เพิ่ม **ประเภทคำขอ** นำร่อง 4 รายการ (`คำขอโอน`, `คำขอบรรจุกลับเข้ารับราชการ`, `คำขอแก้ไขวัน เดือน ปี เกิด`, `คำขอหารือ`) พร้อมเติม/สลับคำนำหน้าในช่อง `เรื่อง` อัตโนมัติ
  - หน้า `/dashboard` สำหรับ `AGENCY`: แสดงเฉพาะจำนวนคำสั่ง 13 ประเภท, ช่องค้นหาเรื่อง/เลขที่คำสั่ง, filter ประเภท/ปี, และส่งออก Excel (`xlsx` dynamic import)
  - สิทธิ์ `AGENCY` ใน `/orders/[id]`: แก้ไขได้เฉพาะ `DRAFT` และ `REQUESTING_INFO` (พร้อมช่องหมายเหตุแจ้ง ก.ค.ศ. และส่งข้อมูลเพิ่มเติม → `INFO_RECEIVED`), ลบได้เฉพาะ `DRAFT`, และล็อคเป็น ViewMode เมื่อสถานะเปลี่ยนแล้ว
  - แก้บั๊ก `orderCode` ชนกับรายการ soft-delete ใน `CreateOrder` ด้วย `Unscoped()`
- **Shell, Users & Tooling**:
  - เพิ่มปุ่มยุบ/ขยาย Sidebar ด้านซ้ายแบบชิดขอบซ้าย (เหลือเฉพาะไอคอนเมื่อยุบ) พร้อมปุ่ม `ออกจากระบบ` ที่ footer
  - สร้างบัญชี `AGENCY` ครบ 439 หน่วยงาน (`agency_001`–`agency_439`, `must_change_password = false`) พร้อมตัวเลือกเปิด/ปิด `mustChangePassword` รายคนใน Admin `/users/manage` และส่งออก `members_export.xlsx` (gitignored)
  - ย้ายสคริปต์/เอกสารทั้งหมดเป็น `pnpm`, เพิ่ม `rebuild-all.ps1` (Docker auto-start + API + Frontend), `rebuild-frontend.ps1`, และตั้งค่า `gopls` + `.vscode/settings.json` สำหรับ Antigravity IDE
  - บันทึก Backlog: **ส่งรายงานการประชุม (Meeting Minutes Submission)** สำหรับ `AGENCY` ใน `README.md` และ `TASKLIST_TODO.md`

---

## [v0.45] — 2026-12-04

### 🏛️ AGENCY Role, SPM 62 Cleanup & CLERK Receive Registration
- **SPM 62 Official Districts**: Cleaned up `agencies` from 93 to the official **62** สพม. districts (migrated `staff_agencies` mappings and soft-deleted 31 duplicate/legacy rows with `deleted_by_id = "AGENT"`). Updated order detail to display `shortName`.
- **New `AGENCY` Role (`เจ้าหน้าที่หน่วยงาน`)**: Added `RoleAgency` (`AGENCY`) across Go models/JWT/RBAC (`AgencyID` claim + `/auth/me`) and Next.js (`enums.ts`, `roles.ts`, `auth-store.ts`, `sidebar.tsx`, `proxy.ts`).
- **Pilot Phase Access & Visibility**: Restricted `AGENCY` from creating orders during pilot (handled by `CLERK`); scoped `AGENCY` order list/detail/notes to their own `unit_id = agencyId`.
- **CLERK Receive Registration**: Added `POST /api/orders/:id/receive` and UI form on `/orders/[id]` for `CLERK` / `ADMIN` / `HEAD` to record `bookNoOtepc` and `dateOtepc` to transition `DRAFT` → `RECEIVED`.
- **Excel Export**: Generated `members_export.xlsx` (`Members`, `Agencies`, `Summary` sheets).
- **Tooling**: Added `rebuild-all.ps1` and `rebuild-frontend.ps1` with `pnpm` + Docker Desktop auto-start.

---

## [v0.44] — 2026-04-14

### 💎 Admin UI/UX Big Cleaning & Accessibility Overhaul

**UI/UX & Accessibility Resolution:**
- ✅ **Massive Typography Cleanup**: กวาดล้างการใช้ `text-[10px]`, `text-[9px]`, และ `font-black` ทั่วทั้งโซน Admin (10 หน้าหลัก) เพื่อให้ตรงตามกฎ Design System (Minimum 12px/text-xs)
- ✅ **Accessibility Compliance (WCAG)**: ใส่ `aria-label` ให้กับปุ่มที่มีแต่ไอคอนทั้งหมด และเพิ่ม `aria-hidden="true"` ให้ไอคอนตกแต่ง เพื่อรองรับ Screen Reader
- ✅ **Interactive Elements Fixed**: เปลี่ยนรายการ Log ในหน้า Audit Logs จาก `div` เป็น `button` จริงเพื่อให้สามารถใช้ Keyboard (Tab) เข้าถึงได้
- ✅ **Drag & Drop Refinement**: ปรับปรุง Logic การลากวางในหน้า Assign Agencies ให้ไม่ล้าง Selection เดิมทิ้งเมื่อเริ่มการลาก
- ✅ **Code Standard Refinement**: กำจัด Warning จาก Lint จนเหลือเกือบ 0 (ลบตัวแปรและ Import ที่ไม่ได้ใช้ออกทั้งหมดในไฟล์ที่เกี่ยวข้อง)

**ไฟล์ที่แก้ไข:**
- `src/app/(dashboard)/admin/assign-agencies/page.tsx`
- `src/app/(dashboard)/admin/organizations/page.tsx`
- `src/app/(dashboard)/admin/groups/page.tsx`
- `src/app/(dashboard)/admin/roles/page.tsx`
- `src/app/(dashboard)/admin/agencies/page.tsx`
- `src/app/(dashboard)/admin/strategic/page.tsx`
- `src/app/(dashboard)/admin/logs/page.tsx`
- `src/app/(dashboard)/admin/templates/page.tsx`
- `src/app/(dashboard)/admin/settings/page.tsx`
- `src/app/(dashboard)/admin/developer/swagger/page.tsx`
- `src/app/(dashboard)/admin/developer/page.tsx`
- `src/app/(dashboard)/admin/settings/layout.tsx`
- `src/app/(dashboard)/admin/settings/general/page.tsx`
- `src/app/(dashboard)/users/manage/page.tsx`
- `src/components/layout/sidebar.tsx`

---

## [v0.43] — 2026-04-14

### 🛠️ Service Worker & Development Stability Fix

**Technical Resolution:**
- ✅ **Disabled SW in Development**: แก้ไขปัญหา "Module factory not available" ที่เกิดจาก Service Worker ทำการ Cache ไฟล์ JS Chunks เก่าในโหมด Development โดยการปิดการทำงานของ SW เมื่อรันในสภาพแวดล้อม Dev
- ✅ **Auto-Unregister Utility**: เพิ่มระบบ Unregister Service Worker อัตโนมัติเมื่อตรวจพบว่ากำลังรันในโหมด Dev เพื่อล้าง Cache ตกค้างจาก Session ก่อนหน้า
- ✅ **Improved HMR Reliability**: มั่นใจได้ว่าการแก้ไขโค้ด (Hot Module Replacement) จะสะท้อนผลทันทีโดยไม่มีไฟล์เก่ามาแทรกแซง

**ไฟล์ที่แก้ไข:**
- `src/components/layout/pwa-logic.tsx` — Dev mode logic update

---

## [v0.42] — 2026-04-14

### 🛠️ Actual API Data Refinement

**UI/UX Resolution:**
- ✅ **Removed Hallucinated Services**: นำข้อมูลบริการที่ไม่มีอยู่จริง (เช่น OCR Service) ออกจากหน้า Portal เพื่อป้องกันความสับสน
- ✅ **Actual Endpoint Integration**: อัปเดตรายการ API จริงที่มีอยู่ในระบบ oCMD Platform ทั้งส่วน Core API และ Messaging Services
- ✅ **Enhanced Documentation**: ระบุรายละเอียด Authentication (JWT & Internal Key) และ Base URL ที่ถูกต้องแม่นยำ

**ไฟล์ที่แก้ไข:**
- `src/app/(dashboard)/admin/developer/swagger/page.tsx` — Actual data sync

---

## [v0.41] — 2026-04-14

### 💎 API Documentation Portal Overhaul

**UI/UX Redesign:**
- ✅ **Professional Portal Layout**: ปรับปรุงหน้าเอกสาร API ใหม่ทั้งหมดตามมาตรฐานสากล (คล้ายภาพต้นแบบ) โดยใช้โครงสร้าง 2 คอลัมน์ (Left Service Sidebar + Right Documentation Area)
- ✅ **Multi-service Support**: แยกหมวดหมู่ API Services ชัดเจน (Core API, Messaging Service) เพื่อให้ผู้พัฒนาค้นหาข้อมูลได้ง่าย
- ✅ **Endpoint Cards**: ออกแบบการแสดงผล Endpoint ใหม่ พร้อมตัวอย่าง Request JSON และปุ่ม Copy
- ✅ **Switchable Modes**: สามารถสลับระหว่างหน้า Portal กับหน้า **Swagger UI (Developer Mode)** ได้ทันที

**ไฟล์ที่แก้ไข:**
- `src/app/(dashboard)/admin/developer/swagger/page.tsx` — Full UI rewrite

---

## [v0.40] — 2026-04-14
...
