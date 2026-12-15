# CHANGELOG — oCMD Platform

ระบบกำกับ ติดตาม ตรวจสอบ การบริหารงานบุคคล · สำนักงาน ก.ค.ศ.

รูปแบบเวอร์ชัน: `0.01` → `0.02` → ... → `V1.00` (เมื่อ deploy to server)

---

## 📊 Project Progress Summary

**Current Version:** v0.61
**Last Updated:** 2026-12-15
**Development Status:** Phase 28 — Submission checks and PDF receipts

### Recent Milestones

- ✅ **v0.61 (2026-12-15 Maintenance)** —
  - กำหนดมาตรฐาน **Node.js v24 LTS (`24`)** ผ่าน `.nvmrc`, `package.json` (`engines.node: ">=24 <25"`), `Dockerfile` (`node:24-alpine`), และ `README.md` พร้อม migrate เครื่องพัฒนาเป็น `v24.24.0`
  - แยกผู้ใช้งานบทบาท `AGENCY` ออกจากกลุ่มงานภายใน ก.ค.ศ. (`users.group_id = NULL`, ซ่อนช่อง/แท็บกลุ่มงานใน `/users/manage` และบังคับใน `users.go` + `seed_agency_users.go`) และ Soft Delete บัญชีทดสอบ (`เจ้าหน้าที่ทดสอบ ###`, `เจ้าหน้าที่ตรวจสอบ ###`) โดยบันทึก `deleted_by_id` เป็น `ADMIN` พร้อม Audit Log (`USER_DELETED`)
  - ปรับปรุง Go handlers (`config.go`, `files.go`, `users.go`, `public_scorecard.go`) ใช้ tagged `switch` และเพิ่ม MIME check สำหรับไฟล์ Office ใน `UploadFile`
  - ยกระดับความปลอดภัยตาม OWASP API Security Top 10 (2023): ป้องกัน SSRF ใน `SendWebhook` (`webhook.go`), เพิ่ม TTL cleanup + `AuthRateLimit()` ใน `ratelimit.go`, กำหนด `SetTrustedProxies` ใน `main.go` และเปิดสิทธิ์ `HEAD`/`STAFF` และ `CLERK+STAFF` จัดการผู้ใช้ `AGENCY` ในความรับผิดชอบผ่าน Scorecard Filter Cards บน `/users/manage` (`HEAD` เห็น 2 การ์ด, `STAFF` เห็นเฉพาะการ์ด `AGENCY` ที่ได้รับมอบหมาย)
  - เพิ่ม **Production Deployment & Pre-Go-Live Checklist (`NODE_ENV=production`)** ใน `TASKLIST_TODO.md` เพื่อแยกค่าที่ผ่อนปรนช่วง Development ออกจากรายการบังคับก่อน Go-Live จริง พร้อมแผนแยกโครงสร้าง 3 กลุ่ม (`Source Code: backend/frontend`, `Database Services`, และ `Reverse Proxy / WAF / Redis / RabbitMQ`) สำหรับขึ้น Server
  - ตั้งค่า `GOMAXPROCS` ใช้ทุก core CPU ใน `backend/main.go`, ปรับ DB Pool (`DB_MAX_OPEN_CONNS`, `DB_MAX_IDLE_CONNS`, `DB_CONN_MAX_LIFETIME_MIN`, `DB_CONN_MAX_IDLE_TIME_MIN`) และ `RATE_LIMIT_RPS`/`RATE_LIMIT_BURST` ให้ปรับผ่าน env ได้, พร้อมเพิ่มสคริปต์ `scripts/benchmark-capacity.mjs` สำหรับทดสอบและคำนวณค่า Pool/Nginx Rate Limit บนเครื่อง Production จริง
  - เพิ่ม **Staging Environment & k6 Load Test Suite** (`docker-compose.staging.yml`, `.env.staging.example`, `deploy/nginx/nginx.staging.conf`, `tests/load/api-load.js`, `deploy/STAGING_AND_K6_GUIDE.md` และ scripts `staging:up`/`staging:down`/`test:load:*` ใน `package.json`) สำหรับเตรียมความพร้อมติดตั้งลง Test Server และ Production Server
  - แยกโครงสร้าง Docker & Nginx ตามสภาพแวดล้อม (`deploy/docker/compose.base.yml` + overlays `compose.staging.yml`, `compose.test-server.yml`, `compose.prod.yml`; `deploy/nginx/nginx.{staging,test,prod}.conf`; `deploy/env/.env.{staging,test,prod}.example`) พร้อมคำสั่ง `staging:*`, `test-server:*`, `prod:*` ใน `package.json`

- ✅ **v0.61** — ตรวจสอบเอกสารรายชุด เตือนรายการซ้ำ และดาวน์โหลดใบยืนยัน PDF

- ✅ **v0.60** — คิวงานตามบทบาทและประวัติเรื่องแบบรวม

- ✅ **v0.59** — ตรวจสิทธิ์ปัจจุบัน ป้องกันไฟล์สูญหาย และส่งคำสั่งทั้งชุดโดยไม่สร้างซ้ำ

- ✅ **v0.58** — รองรับระบบ **Multi-Role RBAC (1 คนถือได้หลายบทบาท)** ทั้งฝั่ง Backend (`extra_roles` JSONB, `JWTClaims.Roles`, `RequireRoles`, `users.go`, `auth.go`, `orders.go`, `reports.go`, `info_requests.go`, `policy.go`) และ Frontend (`proxy.ts`, `AppShell.tsx`, `sidebar.tsx`, `profile/page.tsx`, `dashboard/page.tsx`, `orders/[id]/page.tsx`, `users/manage/*`) พร้อม migration เติมบทบาท `STAFF` ให้บัญชี `CLERK` ปัจจุบัน (เช่น `@bunyaporn.b`) เพื่อให้ลงทะเบียนรับหนังสือและตรวจสอบคำสั่งได้ครบทั้งสองบทบาท
- ✅ **v0.57** — ปรับปรุงหน้าแรกสาธารณะ (`/`) โดยซ่อนตาราง `Drill-down: รายการคำสั่งเชิงตรวจสอบ` ออกทั้งหมด เหลือเฉพาะตัวเลขสรุปในแต่ละมิติ (ภาพรวม, Compare Mode, สัดส่วนสถานะ, แนวโน้มรายเดือน, รูปแบบเอกสาร, 13 ประเภทคำสั่ง, ประเภทคำขอฯ และดัชนีธรรมาภิบาล) พร้อมเพิ่ม **Left App Drawer** (`PublicAppDrawer.tsx`) แสดงเมนูของ Webapp ทั้งแบบ Desktop ย่อ/ขยายได้ และ Mobile Slide-over
- ✅ **v0.56** — เปิดใช้งาน Swagger API Documentation แบบ **ADMIN-only** (`/swagger/*` และ `/admin/developer/*`) พร้อมคำอธิบายภาษาไทยครบทั้ง Services (เน้นกลุ่ม Report/Analytics 8 endpoints) และคำอธิบายชื่อฟิลด์ใน Schema (`swagger_types.go`, `reports.go`, `public_scorecard.go`, `analytics.go`, `orders.go`, `auth.go`, `files.go`, `document_categories.go`) + แท็บบริการรายงานใน `/admin/developer/swagger`; ลงทะเบียน `GET /api/files/history/:orderId` ใน `backend/main.go`; และปรับข้อความแจ้งเตือนใน `orders.go` ให้ใช้ `documentTerm(order.DocumentCategory)` แทนคำว่า `"คำสั่ง"` แบบตายตัว
- ✅ **v0.55** — แก้ไขการคำนวณปีงบประมาณไทย (`2570` สำหรับ ธ.ค. 2569) บน `/dashboard` และ `/reports/summary` พร้อมตัวเลือกสลับปีงบประมาณ/ทั้งหมด และขั้น `ASSIGNED` ใน Pipeline; รวม scoping query ระหว่าง `/api/orders`, `/api/reports/summary` และ `/api/orders/sla` ผ่าน `scopeOrdersQuery` พร้อมสคริปต์ตรวจสอบ `scripts/audit-role-counts.mjs` (ตรง PostgreSQL 100% ครบ 7 บทบาท); เพิ่ม Policy ซ่อนรายการ `PROPOSED` อัตโนมัติสำหรับ `AGENCY` บน `/orders` พร้อมปุ่มสลับ, Server-Side Pagination (`page`, `pageSize`, `all=true`), `SkeletonOrderCardGrid`, Lazy Loading (`next/dynamic` + `contentVisibility: "auto"`), และส่งออก Excel ครบทุกหน้า

- ✅ **v0.54** — ขยายรายงาน `/reports/monthly-survey` เป็น 4 แท็บครบวงจร (**คำสั่ง · รายเดือน**, **คำสั่ง · แยกพื้นที่รับผิดชอบ**, **คำขอฯ · รายเดือน**, **คำขอฯ · แยกพื้นที่รับผิดชอบ**) พร้อมส่งออก Excel ครบทุกชีท (5 ชีทสำหรับ `HEAD`/`DIRECTOR`/`ADMIN`) และเพิ่ม **Public Open Data / Data Governance API** (`GET /api/public/reports/monthly-survey` รองรับ JSON + CSV แบบ Zero PII)
- ✅ **v0.53** — เพิ่มรายงาน **จำนวนคำสั่ง คำขอ และรายงาน แบบรวมเดือน ประจำปีงบประมาณ** (`/reports/monthly-survey`, `GET /api/reports/monthly-survey`) แยก 12 เดือน (ต.ค.–ก.ย.) × 13 ประเภทคำสั่ง + คำขอฯ + รายงานการประชุม (คำสั่ง/ราย) รองรับสิทธิ์ `STAFF` (เฉพาะของตนเอง), `HEAD` (รวมกลุ่ม + ตารางสรุปรายเจ้าหน้าที่ในกลุ่มเดียวกัน + คลิกดูรายบุคคล), `DIRECTOR`/`ADMIN` พร้อมส่งออกไฟล์ Excel (`.xlsx`) แบบหัวตารางผสาน 3 ชั้น
- ✅ **v0.52** — ปรับรูปแบบรหัสติดตามคำสั่งเป็น `oCMD-{C|R|E|A}-{YY}-{affiliationCode}-{seq}` พร้อม migration อัปเดตข้อมูลเดิมในฐานข้อมูล, เพิ่มตัวสลับมุมมอง `Card Grid` / `Data Table` ใน `/orders` (สำหรับ `CLERK`/`STAFF`/`HEAD`), ปรับเลย์เอาต์การ์ด `/orders` และ `/orders/[id]` (จำนวนราย, หน่วยงาน, badge เลขที่/วันที่หนังสือนำส่ง, การ์ดเตือนรอลงทะเบียนรับ, hover micro-interaction), คืนแถบเครื่องมือ PDF Viewer, ขยาย `/api/reports/summary` และ `/dashboard` สำหรับ `CLERK`/`STAFF`/`HEAD`/`DIRECTOR` (แสดงยอด `รอลงทะเบียนรับ`, จำนวนคำสั่ง/รายตามประเภท, รายเจ้าหน้าที่ และงานของฉัน), เพิ่มเครื่องมือ `seed-test-orders` สำหรับทดสอบ >500 รายการ และบันทึก Backlog บัญชีแนบท้ายคำสั่ง + HRMS API + PDPA
- ✅ **v0.51** — รูปแบบเอกสาร / หนังสือราชการตั้งค่าได้จากแอดมิน (`document_category_items` 4 ค่าเริ่มต้น + CRUD) พร้อมคำเรียกในฟอร์มแบบไดนามิก (`คำสั่ง` / `คำขอ` / `รายงานการประชุม` / `เอกสาร`), ระบบบันทึกร่าง JSONB (`order_drafts`) แยกสำหรับ AGENCY และ OTEPC, รื้อโครงสร้างฟอร์ม `/orders/new` แบบหนังสือส่งหลัก, ปรับปรุง Upload UX / PDF Viewer Tools, ระบบติดตามและลบไฟล์ค้างรายไตรมาส (`/admin/settings/orphan-files`) และรวมเมนู Settings เป็นแหล่งเดียว (`settings-nav.ts`)
- ✅ **v0.50** — Security hardening (file download authorization, WebSocket tickets, secrets via `mustGetEnv`), Order Progress panel & status-history fix, Agency chat (open only during information requests) + notifications, persistent `uploads` volume, git repository on GitHub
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

## [v0.61] — 2026-12-14

- เพิ่มการตรวจก่อนยืนยันใน /orders/new สำหรับหน่วยงานและผู้ลงทะเบียนรับ เลือกรายการผิดพลาดเพื่อไปแก้ข้อมูลได้ เมื่อแก้ฟอร์มต้องตรวจใหม่
- ตรวจเลขที่และวันที่ในประเภทเอกสารเดียวกัน และตรวจไฟล์หลักในหน่วยงานเดียวกันทั้งภายในชุดและประวัติที่เข้าถึงได้ รายการซ้ำเป็นคำเตือนที่ยืนยันต่อได้
- เก็บ SHA-256 ระหว่างอัปโหลดไฟล์ใหม่ ไฟล์ก่อนรุ่นนี้ยังเทียบได้ด้วย token เดิม ไม่มีการอ่านไฟล์เก่าทั้งคลังเพื่อสร้าง hash ย้อนหลัง
- สร้าง PDF แบบภาพ A4 ภาษาไทยในเบราว์เซอร์ด้วย pdf-lib หน้าละ 7 รายการ หน้ายืนยันแสดงปุ่มดาวน์โหลดหลังส่งสำเร็จ เลขและเวลาบันทึกมาจากเซิร์ฟเวอร์
- ตรวจรับ Go, unit 44/44, E2E 8/8, Swagger, Docker, TypeScript และ Next build ทดสอบ Chrome ด้วยข้อมูลจำลอง 8 รายการและตรวจภาพที่ render จาก PDF ทั้งสองหน้า
- ซ่อนเมนูที่ต้องยืนยันตัวตนออกจาก App Drawer หน้าแรก (`/`) ใน `PublicAppDrawer.tsx` ให้แสดงเฉพาะ `แดชบอร์ดภายใน` ในหมวด `เมนูหลักของระบบ` และ `เอกสาร API (Swagger)` ในหมวด `รายงานและการจัดการ`
- แก้ไข `GET /api/files/download/:token` (`backend/handlers/files.go`) ให้ fallback ไปยัง `file_uploads.storage_path` (ตรวจ containment + symlink ภายใน `uploads/` และไม่เสิร์ฟไฟล์ `PURGED`/`PURGING`/temp) เพื่อให้ PDFViewer แสดงไฟล์ของรายการที่ seed ด้วย `uploads/seed-test.pdf` ได้ พร้อม unit test `TestResolveUploadStoragePath`, rebuild Docker และตรวจรับกับ API จริง + E2E 8/8

## [v0.60] — 2026-12-14

- Dashboard รวมงานทุกปีงบประมาณตามสิทธิ์ แสดงหน้าละ 5 เรื่อง กรองตามสิ่งที่ต้องทำ และเปิดร่างแยกจากยอดรวม
- GET /api/actions ตรวจสิทธิ์และจัดงานหนึ่งคิวต่อคำสั่ง พร้อมจำนวนแต่ละคิวและลำดับตาม SLA
- เปิดหน้ามอบหมายพร้อมเลือกเรื่องจากคิว และเปิดส่วนลงทะเบียนรับหรือคำขอข้อมูลในหน้ารายละเอียด
- รวมสถานะ คำขอ คำตอบ ข้อความ และประวัติไฟล์ เรียงล่าสุดก่อนพร้อมเวลาระหว่างเหตุการณ์ แสดงเฉพาะข้อมูลตามสิทธิ์
- ทดสอบ Go, TypeScript, unit 43/43, E2E 7/7, Next build, Docker และ Swagger UI ผ่าน ตรวจการเลือกงานมอบหมายใน Chrome ด้วยข้อมูลจำลอง และตรวจการเปลี่ยนคิวจริงผ่าน API

## [v0.59] — 2026-12-14

- ตรวจสิทธิ์บัญชีปัจจุบันทุกคำขอ ปฏิเสธสิทธิ์เดิมเมื่อย้ายกลุ่ม เปลี่ยนหน่วยงาน สลับบทบาทหลัก หรือปิดบัญชี และจำกัด HEAD ทั้งหลักและเสริมตามกลุ่ม
- ป้องกันการลบไฟล์ที่มีการอ้างอิงในร่าง คำสั่ง ประวัติ คำตอบขอข้อมูล และแม่แบบ ล็อกไฟล์ขณะผูกข้อมูล เพิ่ม PURGING พร้อมรายงานผลบางส่วนและลองซ้ำได้
- เพิ่ม POST /api/order-drafts/:id/submit ส่งหลายรายการพร้อมปิดร่างในธุรกรรมเดียว คืนเลขเดิมเมื่อผู้ส่งเดิมส่งข้อมูลเดิมซ้ำ และปฏิเสธข้อมูลที่เปลี่ยนหลังปิดร่าง
- หน้า /orders/new ใช้ API ใหม่ ส่วน POST /api/orders ยังรองรับไคลเอนต์เดิมแบบรายการเดียว

## [v0.58] — 2026-12-13

### 👥 Multi-Role RBAC (Dual CLERK + STAFF Support)
- **Backend Multi-Role (`backend/models/models.go`, `backend/db/db.go`, `backend/middleware/auth.go`)**:
  - เพิ่มคอลัมน์ `extra_roles` (`RoleList` JSONB) ใน `models.User` พร้อม method `AllRoles()` / `HasRole()` และ unit tests (`roles_test.go`)
  - เพิ่ม `Roles []models.Role` ใน `JWTClaims`, ปรับ `RequireRoles` ให้ตรวจจากทุกบทบาทของผู้ใช้ (`auth_roles_test.go`), และเพิ่ม one-time migration `migration_clerk_dual_staff_v1` เติม `["STAFF"]` ให้บัญชี `CLERK` ที่ใช้งานอยู่
- **Handlers & Policy (`auth.go`, `policy.go`, `orders.go`, `info_requests.go`, `reports.go`, `tasks.go`, `users.go`)**:
  - ส่ง `roles` และ `extraRoles` ใน `Login` / `Me` (พร้อมต่ออายุ cookie `access_token` อัตโนมัติเมื่อสิทธิ์ใน DB เปลี่ยน)
  - รองรับผู้ถือ `CLERK + STAFF` ในการเข้าถึง `/api/tasks`, `/api/reports/monthly-survey`, การขอข้อมูลเพิ่มเติม, การอัปเดตสถานะงานที่ได้รับมอบหมาย และการกำหนด `extraRoles` ผ่าน `POST/PUT /api/users`
- **Frontend Navigation, Profile & User Management (`roles.ts`, `proxy.ts`, `AppShell.tsx`, `sidebar.tsx`, `profile/page.tsx`, `dashboard/page.tsx`, `orders/[id]/page.tsx`, `users/manage/*`)**:
  - ปรับการตรวจสิทธิ์เมนูและ route ทั้งหมดมาใช้ `hasRole`/`hasAnyRole` ให้บัญชี `CLERK + STAFF` เห็นทั้งเมนู `บันทึกรายการคำสั่ง`, `ตรวจสอบคำสั่ง` (`/tasks`), และ `รายงานรวมเดือน` (`/reports/monthly-survey`)
  - แสดงป้ายบทบาททั้งหมดใน Profile, Header, Sidebar และเพิ่มตัวเลือก **"บทบาทเพิ่มเติม (ถือได้หลายบทบาท)"** ในหน้าจัดการผู้ใช้

---

## [v0.57] — 2026-12-13

### 📊 Public Home Page Aggregate-Only Dimensions & Left App Drawer
- **Aggregate-Only Public Dashboard (`src/app/page.tsx`)**:
  - ซ่อนตาราง `Drill-down: รายการคำสั่งเชิงตรวจสอบ` (`/api/public/orders`) ออกจากหน้าแรกทั้งหมด เพื่อไม่เปิดเผยรายการคำสั่งรายใบบนหน้าแรกสาธารณะ
  - แสดงเฉพาะจำนวนตัวเลขสรุปในแต่ละมิติ ได้แก่ ภาพรวม KPI, Compare Mode, สัดส่วนตามสถานะ, แนวโน้มรายเดือน, สรุปแยกตามรูปแบบเอกสาร (`คำสั่ง`, `คำขอฯ`, `รายงานการประชุม`), จำนวนคำสั่งแยกตาม 13 ประเภทคำสั่ง, จำนวนคำขอฯ แยกตามประเภทคำขอฯ (จาก `/api/public/reports/monthly-survey`) และดัชนีธรรมาภิบาล พร้อมรวมชีท `ByOrderType` และ `ByRequestType` ในการส่งออก CSV/XLSX
  - ปรับการ์ดหลักการเปิดเผยข้อมูลเป็น Pure Light Theme (`border-primary-200 bg-primary-50/70`) และแก้ฟอนต์ขั้นต่ำเป็น `text-xs` พร้อม `aria-hidden="true"` บนไอคอนตกแต่ง
- **Left App Drawer (`src/components/layout/PublicAppDrawer.tsx`)**:
  - เพิ่ม App Drawer ด้านซ้ายของหน้าแรก แสดงเมนูของ Webapp แบ่ง 3 หมวด (`ข้อมูลสาธารณะ`, `เมนูหลักของระบบ`, `รายงานและการจัดการ`) รองรับการย่อ/ขยายบน Desktop และ Slide-over Drawer พร้อม `useFocusTrap` บน Mobile/Tablet

---

## [v0.56] — 2026-12-13

### 🔐 ADMIN-Only Thai Swagger, File History Route & Dynamic Notification Terms
- **ADMIN-Only Swagger RBAC (`backend/main.go`, `src/proxy.ts`)**:
  - จำกัดการเข้าถึง `/swagger/*` ให้ต้องผ่านการยืนยันตัวตนและมีบทบาท `ADMIN` เท่านั้น (นำ `RoleSwagger` bypass ออก; คืนค่า `401` เมื่อไม่ล็อกอิน และ `403` สำหรับบทบาทอื่น) พร้อมเพิ่ม `/swagger` และ `/admin/developer` ใน `ROUTE_ROLE_MAP` ของ `src/proxy.ts`
- **Thai OpenAPI Documentation for Services & Fields (`backend/handlers/swagger_types.go`, `reports.go`, `public_scorecard.go`, `analytics.go`, `orders_pagination.go`, `orders.go`, `auth.go`, `files.go`, `document_categories.go`, `backend/docs/*`, `src/app/(dashboard)/admin/developer/swagger/page.tsx`)**:
  - เพิ่มคำอธิบายภาษาไทยสำหรับ Services และฟิลด์ข้อมูลใน Schema ครบทุก Endpoint ด้านรายงานและสถิติ (`/reports/summary`, `/reports/monthly-survey`, `/reports/progress`, `/public/reports/monthly-survey`, `/public/scorecard`, `/public/orders`, `/orders/sla`, `/analytics/strategic`) รวมถึง `orders`, `auth`, `files/history`, และ `document-categories`
  - เปลี่ยน `Overview` และ `Compare` ใน `publicScoreCard` จาก `gin.H` เป็น `scoreCardOverview` และ `scoreCardCompare` เพื่อให้ OpenAPI Schema แสดงคำอธิบายฟิลด์ภาษาไทยครบถ้วน
  - อัปเดตหน้า `/admin/developer/swagger` เพิ่มแท็บ `"บริการรายงานและสถิติ (Reports)"` พร้อมป้ายระบุสิทธิ์เฉพาะ `ADMIN`
- **Resolved Open Items from `project_versioning.md`**:
  - ลงทะเบียน `GET /api/files/history/:orderId` (`handlers.GetFileVersionHistory`) ใน `backend/main.go` (ใช้งานร่วมกับหน้า `/orders/[id]/diff`)
  - เพิ่ม Swagger `@Router` annotations ให้ครบทั้ง 5 handlers ใน `backend/handlers/document_categories.go`
  - ปรับข้อความแจ้งเตือนใน `backend/handlers/orders.go` ให้ใช้ `documentTerm(order.DocumentCategory)` แทนคำว่า `"คำสั่ง"` แบบตายตัว พร้อมเพิ่ม unit test `backend/handlers/orders_term_test.go`

---

## [v0.55] — 2026-12-13

### 🔍 Role-Based DB Count Audit, Fiscal Year Fix, AGENCY Default Filter & `/orders` Server-Side Pagination
- **Fiscal Year & Pipeline Fix (`src/app/(dashboard)/dashboard/page.tsx`, `src/app/(dashboard)/reports/summary/page.tsx`, `backend/handlers/reports.go`)**:
  - เปลี่ยนจาก `year + 543` มาใช้ `getFiscalYear(new Date())` / `currentThaiFiscalYearBE` (`Asia/Bangkok`) ให้ตรงปีงบประมาณไทย (`2570` ณ วันที่ 13 ธ.ค. 2569) พร้อมตัวเลือกสลับปีงบประมาณ (`2570`–`2566` และ `ทั้งหมดทุกปีงบประมาณ`) บน `/dashboard` และแยกปีปฏิทิน (`monthly`) กับปีงบประมาณ (`quarterly`/`yearly`) บน `/reports/summary`
  - เพิ่มขั้น `ASSIGNED` (`มอบหมายแล้ว`) ใน Pipeline View (9 ขั้น) และ `myAssigned` (8 ขั้น) เพื่อให้ยอด `รอลงทะเบียนรับ + กำลังดำเนินการ + เสนอ อ.ก.ค.ศ.` ตรงกับ `total` 100%
- **Unified Scoping & SLA Summary (`backend/handlers/policy.go`, `backend/handlers/orders.go`, `backend/handlers/reports.go`)**:
  - รวมศูนย์ role-based scoping ใน `scopeOrdersQuery` ใช้ร่วมกันทั้ง `ListOrders`, `SummaryReport` และ `GetSLAOverview` (cast `COALESCE(agencies.group_id::text, orders.group_id::text)` สำหรับ PostgreSQL, คง `HEAD` ภายใต้ `agencies.group_id = *groupID`, รวม `DRAFT` ใน `ListOrders` และ `orderAccessDenial`, ปรับ `GetSLAOverview` ให้คืน `{ summary: { normal, nearDue, overdue }, orders }`)
- **DB Ground-Truth vs API Reconciliation (`scripts/audit-role-counts.mjs`, `backend/handlers/reports_test.go`, `tests/unit/fiscal-year.test.ts`)**:
  - สร้าง `scripts/audit-role-counts.mjs` (พร้อม `--selftest`) ทดสอบเทียบยอดคำสั่งและจำนวนรายจาก API กับ SQL จริงใน `ocmdpt_db` ครบ 7 บทบาท (`ADMIN`, `DIRECTOR`, `HEAD`, `CLERK`, `STAFF G1`, `STAFF G3`, `AGENCY`) ตลอดวงจร `BASELINE -> AFTER_CREATE_DRAFT -> AFTER_RECEIVE -> AFTER_ASSIGN -> AFTER_ACCEPT_AUDITING -> AFTER_SOFT_DELETE`
- **AGENCY Auto-Filter, Server-Side Pagination & Lazy Loading (`backend/handlers/orders_pagination.go`, `src/app/(dashboard)/orders/page.tsx`, `src/components/ui/skeleton.tsx`, `src/lib/utils/orders-pagination.ts`)**:
  - **Phase 21**: ซ่อนรายการ `PROPOSED` อัตโนมัติเมื่อ `AGENCY` เปิดหน้า `/orders` พร้อมแถบแจ้งและปุ่มสลับ `"แสดงทั้งหมด"` / `"ซ่อนรายการเสร็จสิ้น"` (`excludeStatus=PROPOSED`)
  - **Phase 22**: เพิ่ม server-side pagination (`page`, `pageSize` / `limit`, `all=true`, `pagination` metadata) แบบ backward-compatible, `SkeletonOrderCardGrid` คู่กับ `SkeletonTable`, แถบ Pagination Bar (`12`/`24`/`48`/`100`), `next/dynamic` สำหรับ `ConfirmationDialog` และ `ThaiDateRangePicker`, `contentVisibility: "auto"` บนการ์ด และส่งออก Excel ครบทุกหน้าผ่าน `all=true`
- **Phase 8.1 & 8.2 Verification (`src/components/layout/header.tsx`, `src/lib/utils/doc-generator.ts`)**:
  - เพิ่ม `aria-hidden="true"` และ ARIA attributes ให้ไอคอนและปุ่มแจ้งเตือนใน `header.tsx` (เปลี่ยน badge เป็น `text-xs`), เปลี่ยน `doc-generator.ts` เป็น dynamic import (`pizzip`, `docxtemplater`, `file-saver`) และยืนยัน `pnpm build` (50/50 static pages, 0 errors)
- **Code Review Fixes & Sanitized Public Seeds (`backend/db/seed_sanitized.go`, `backend/handlers/files.go`, `src/app/(dashboard)/orders/page.tsx`, `admin/settings/base-data/page.tsx`, `src/app/layout.tsx`, `src/components/ui/badge.tsx`)**:
  - เพิ่ม `backend/db/seed_sanitized.go` (`//go:build !local_seeds`) ให้ clone ใหม่ build Go backend ผ่านโดยไม่มี PII จริง และติด tag `local_seeds` ให้ seed ภายในเครื่อง
  - เช็ก `.Error` ครบทุก GORM query ใน `ListOrphanFiles`, ยุบโค้ดซ้ำใน `orderAccessDenial` / `reports.go` (`bangkokTZ`) / `orders/page.tsx` (`buildOrdersFilterParams`), แก้ `handleExportExcel` ไม่ให้ส่งออกคำสั่งจริงเมื่อกรองเฉพาะ `ORDER_DRAFT`, แสดง skeleton ทุกครั้งที่ `loading`, ย้าย `setPage(1)` ออกจาก state updater, เปลี่ยน `text-[10px]` เป็น `text-xs` และเพิ่ม `loading` skeleton บน Recharts ใน `dashboard/page.tsx`, เพิ่ม `useFocusTrap` ใน `base-data/page.tsx`, เพิ่ม skip link ใน `src/app/layout.tsx` และปรับ contrast บน `badge.tsx` (`warning`/`success`)

---

## [v0.54] — 2026-12-13

### 🌐 Agency-Scoped Orders & Requests Survey Reports + Public Open Data API
- **Backend (`backend/handlers/reports.go`, `backend/main.go`)**:
  - ขยาย `GET /api/reports/monthly-survey` เพิ่ม `orderByAgency` (คำสั่งแยกตามพื้นที่รับผิดชอบจาก `staff_agencies` / `agencies.group_id` × 13 ประเภท), `requestMonths` (คำขอฯ 12 เดือน × ประเภทคำขอฯ), `requestByAgency` (คำขอฯ แยกตามพื้นที่รับผิดชอบ × ประเภทคำขอฯ) และตัวเลือก `groups` สำหรับ `DIRECTOR`/`ADMIN`
  - เพิ่ม **Public Open Data API** `GET /api/public/reports/monthly-survey` (`PublicMonthlySurveyReport`) ส่งออกข้อมูลสรุปรวมระดับสถิติแบบไม่ระบุตัวบุคคล (`piiContained: false`, `classification: "PUBLIC_AGGREGATE"`, `Cache-Control: public, max-age=300`) รองรับตัวกรอง `year`, `category`, `affiliation` และรูปแบบ `format=json` / `format=csv` (UTF-8 BOM + `Content-Disposition: attachment`)
- **Frontend (`src/app/(dashboard)/reports/monthly-survey/page.tsx`)**:
  - เพิ่ม 4 แท็บรายงาน (`คำสั่ง · รายเดือน`, `คำสั่ง · แยกพื้นที่รับผิดชอบ`, `คำขอฯ · รายเดือน`, `คำขอฯ · แยกพื้นที่รับผิดชอบ`), ช่องค้นหาเขตพื้นที่/ผู้รับผิดชอบ, ตัวกรองกลุ่มงานสำหรับ `DIRECTOR`/`ADMIN`, ปุ่มส่งออก Excel ครบทุกชีท (`คำสั่ง_รายเดือน`, `คำสั่ง_แยกพื้นที่`, `คำขอ_รายเดือน`, `คำขอ_แยกพื้นที่`, `สรุปรายเจ้าหน้าที่`) และแถบลิงก์ Open Data API (JSON/CSV)
  - `src/app/(dashboard)/dashboard/page.tsx`: ปรับการ์ดสรุปประเภทคำสั่ง 13 ประเภทโดยนำข้อความ `ประเภทที่ 1–13` ออก เพิ่มไอคอนเฉพาะแต่ละประเภท (`ORDER_TYPE_ICONS`) และขยายขนาดฟอนต์เป็น `text-base`
  - `src/app/(dashboard)/orders/page.tsx`: เปิดใช้ปุ่มสลับมุมมอง `Card Grid` / `Data Table` สำหรับบทบาท `AGENCY` (ซ่อนคอลัมน์ผู้รับผิดชอบ/การดำเนินการภายใน) และบันทึกแผน Phase 21 (AGENCY Initial Load & Auto-Filter Policy) และ Phase 22 (`/orders` Skeleton Loading, Server-Side Pagination & Lazy Loading) ใน `TASKLIST_TODO.md`

---

## [v0.53] — 2026-12-13

### 📊 Monthly Fiscal-Year Survey Report (`STAFF` & `HEAD`) + Excel Export
- **Backend API (`backend/main.go`, `backend/handlers/reports.go`)**:
  - เพิ่ม `GET /api/reports/monthly-survey` (`MonthlySurveyReport`) สำหรับ `STAFF`, `HEAD`, `DIRECTOR`, `ADMIN`
  - คำนวณช่วงปีงบประมาณไทย (`currentThaiFiscalYearBE`: ต.ค.–ก.ย.) และนับยอด `คำสั่ง` + `ราย` แยก 12 เดือน × 13 ประเภทคำสั่ง + `คำขอฯ` + `รายงานการประชุม`
  - Enforce RBAC scoping: `STAFF` เห็นเฉพาะคำสั่งที่มอบหมายให้ตนเอง (`assigned_to_id = userID`), `HEAD` เห็นรวมทั้งกลุ่ม (`agencies.group_id = *groupID`) พร้อม `staffSummaries` แสดงจำนวนรวมของเจ้าหน้าที่แต่ละคนในกลุ่มเดียวกัน
- **Frontend Page & Excel Export (`src/app/(dashboard)/reports/monthly-survey/page.tsx`, `src/components/layout/sidebar.tsx`)**:
  - เพิ่มเมนู **รายงานรวมเดือน** ใน Sidebar สำหรับ `STAFF`, `HEAD`, `DIRECTOR`, `ADMIN`
  - แสดงตาราง 3 ชั้นแบบแยกสีตามประเภทคำสั่ง (ต.ค.–ก.ย. + แถวรวม), ตัวเลือกปีงบประมาณ/รูปแบบเอกสาร/เจ้าหน้าที่ (สำหรับ `HEAD`/`DIRECTOR`/`ADMIN`) และตาราง **สรุปจำนวนรวมรายเจ้าหน้าที่** ในกลุ่มเดียวกัน
  - รองรับส่งออกเป็น Excel (`.xlsx`) ด้วย `xlsx` + `file-saver` ที่มีหัวตารางผสาน 3 ชั้นตรงตามแบบฟอร์ม และ Sheet 2 `สรุปรายเจ้าหน้าที่` สำหรับ `HEAD`/`DIRECTOR`/`ADMIN`

---

## [v0.52] — 2026-12-13

### 🏷️ `oCMD` Order Code Policy, Orders Table/Card UX, Role-Scoped Dashboard Analytics & Test Seed CLI
- **New `orderCode` Policy & Idempotent Migration**:
  - `backend/models/models.go` (`OrderCodeCategoryLetter`) และ `backend/handlers/orders.go`: ปรับรูปแบบรหัสติดตามคำสั่งเป็น `oCMD-{C|R|E|A}-{YY}-{agency.AffiliationCode}-{seq}` (`ORDER` → `C`, `REQUEST` → `R`, `MEETING_MINUTES` → `E`, อื่นๆ → `A`)
  - `backend/db/db.go` (`migrateOrderCodesToPolicy`): อัปเดตรายการเดิมที่ `order_code NOT LIKE 'oCMD-%'` ใน transaction เดียวอัตโนมัติ (migrate สำเร็จ 11 รายการในฐานข้อมูล)
- **`/orders` & `/orders/[id]` UX Improvements & PDF Viewer Toolbar**:
  - `src/app/(dashboard)/orders/page.tsx` & `src/types/order.ts`: แสดงชื่อย่อหน่วยงานและช่อง `เลขที่ / วันที่ (หนังสือนำส่ง)` เหมือนกันทุกบทบาท, ซ่อนช่อง `วันที่รับเข้าสู่ระบบ` จนกว่าจะกดยืนยันลงทะเบียนรับ (`receivedAt`), แสดงแถบแจ้งเตือนสีอำพัน `"ต้องยืนยันการลงทะเบียนรับหนังสือ"` เมื่อสถานะเป็น `DRAFT` สำหรับฝั่ง ก.ค.ศ., เพิ่ม hover lift/shadow (`globals.css` ย้าย `.doc-card` เข้า `@layer components`), และเพิ่มปุ่มสลับมุมมอง **Card Grid / Data Table** สำหรับ `CLERK`, `STAFF`, `HEAD`
  - `src/app/(dashboard)/orders/[id]/page.tsx`: ย้ายตัวเลข `จำนวน (ราย)` ไปชิดขวาแถวเดียวกับชื่อเรื่อง, ย้ายชื่อหน่วยงานไว้ใต้ชื่อเรื่องพร้อม badge เลขที่และวันที่หนังสือนำส่ง (2 pill badges แสดงทุกบทบาทเมื่อมีข้อมูล)
  - `src/components/OrderDocumentViewer.tsx`: นำ `#toolbar=0` ออกจาก `<iframe>` เพื่อให้แถบเครื่องมือ PDF Viewer แสดงใช้งานได้ตามปกติ
- **Role-Scoped Dashboard & Summary Analytics (`CLERK`, `STAFF`, `HEAD`, `DIRECTOR`)**:
  - `backend/main.go` & `backend/handlers/reports.go` (`SummaryReport`, `scopeSummaryQuery`): เปิดสิทธิ์ `CLERK` และ `STAFF` เข้าถึง `GET /api/reports/summary` โดย scope ข้อมูลตามกลุ่มงาน/สิทธิ์ของแต่ละบทบาท, เพิ่ม `totalPersons`, `byStatusPersons`, `byCategory`, `byTypeStats`, `byStaff` (สำหรับ `HEAD`/`ADMIN`/`DIRECTOR`) และ `myAssigned` (สำหรับ `STAFF`/`CLERK`/`HEAD`)
  - `src/app/(dashboard)/dashboard/page.tsx`: เพิ่มการ์ดและขั้นแรก **รอลงทะเบียนรับ (`DRAFT`)** ใน Pipeline View พร้อมจำนวนราย, แสดงสรุปตามรูปแบบเอกสารและประเภทคำสั่ง (จำนวนคำสั่ง + จำนวนราย), แผง **รายการที่ได้รับมอบหมายของฉัน** สำหรับ `STAFF`, และตาราง **สรุปการมอบหมายงานรายเจ้าหน้าที่** สำหรับ `HEAD`
- **Rerunnable Test Orders Seed CLI (`seed-test-orders`) & Backlog**:
  - `backend/cmd/seed_test_orders/main.go` & `backend/Dockerfile`: สร้าง CLI `/app/seed-test-orders` (`-mode=seed|clean|reset`) สุ่มข้อมูลคำสั่งจากรูปแบบ `01a26b40-9858-7958-a21d-c1f2a7b8161c` ใช้ `test.pdf` (`uploads/seed-test.pdf`) ครอบคลุม 409 หน่วยงาน (830 คำสั่ง / 409 หนังสือนำส่ง, เว้น `MEETING_MINUTES`) พร้อม soft delete ด้วย `deleted_by_id = "SYSTEM"`
  - `TASKLIST_TODO.md`: บันทึก Backlog ฟีเจอร์ **บัญชีแนบท้ายคำสั่งรายบุคคล + เชื่อมต่อ HRMS API + PDPA Compliance (`TeacherCode` & PDPA Audit Log)** (รอระบบพัฒนา > 90% จึงเรียกใช้งาน)
- **Project Agent Tracking Rules (`AGENTS.md`, `GEMINI.md`, `feedback_patterns.md`, `TASKLIST_TODO.md`)**:
  - กำหนดกฎถาวรให้ทุกงานที่มีการวิเคราะห์เพิ่มเติมต้องแตก tasklist ลงใน `TASKLIST_TODO.md`, เมื่อดำเนินการเสร็จให้ขีดฆ่าพร้อมระบุวันที่และ git branch (`- [x] ~~...~~ — ✅ ดำเนินการแล้ว YYYY-MM-DD (branch: <branch>)`), และอัปเดต `CHANGELOG.md` ควบคู่กันทุกครั้ง

---

## [v0.51] — 2026-12-13

### 🗂️ Configurable Document Categories, Dynamic Terminology, JSONB Draft Staging & Orphan File Audit
- **Configurable Document Categories (`document_category_items`) & Dynamic Form Terminology**:
  - Backend (`backend/models/models.go`, `backend/db/db.go`): เพิ่มโมเดล `DocumentCategoryItem` และ `DocCategoryMeetingMinutes = "MEETING_MINUTES"`, ขยายคอลัมน์ `orders.document_category` และ `order_drafts.document_category` เป็น `varchar(64)`, พร้อม `seedDocumentCategories` สำหรับ 4 รูปแบบเริ่มต้น (`ORDER` คำสั่ง, `REQUEST` คำขอฯ, `MEETING_MINUTES` รายงานการประชุม, `OTHER` อื่น ๆ)
  - API (`backend/handlers/document_categories.go`, `backend/main.go`, `backend/handlers/orders.go`): เพิ่ม `GET /api/config/document-categories` และ CRUD สำหรับแอดมิน (`/api/admin/document-categories` ใช้ `crypto/rand` สร้างรหัสอัตโนมัติและบันทึก `deleted_by_id` ก่อน soft delete) พร้อมอัปเดต `normalizeDocumentCategory`, `categoryLabel` และ `resolveAndValidateOrderInput` ให้รองรับหมวดหมู่จากฐานข้อมูล
  - Admin UI (`src/app/(dashboard)/admin/settings/base-data/page.tsx`): เพิ่มแท็บ **รูปแบบเอกสาร / หนังสือราชการ** เป็นแท็บแรกในหน้าตั้งค่าข้อมูลพื้นฐาน รองรับค้นหา เพิ่ม แก้ไขข้อความ/คำอธิบาย/ลำดับ/สถานะ และลบรายการได้ครบถ้วน
  - Dynamic Form Terminology (`src/lib/constants/document-categories.ts`, `src/components/OrderItemsPanel.tsx`, `src/app/(dashboard)/orders/new/page.tsx`, `src/lib/validation/order.ts`): เพิ่ม `getDocumentCategoryTerm()` และ prop `documentTerm` ใน `ClerkOrderItemsPanel` ให้คำเรียกในหน้าบันทึกข้อมูล (`/orders/new`) และข้อความตรวจสอบความถูกต้องเปลี่ยนตามรูปแบบเอกสารที่เลือกทั้งฝั่ง `AGENCY`, `CLERK` และ `STAFF` (`คำสั่ง` ↔ `คำขอ` ↔ `รายงานการประชุม` ↔ `เอกสาร` ↔ ชื่อที่แอดมินกำหนด) พร้อมอัปเดต `src/types/enums.ts`, `src/lib/utils/task-filters.ts`, `src/app/(dashboard)/tasks/page.tsx`
- **JSONB Draft Staging (`order_drafts`) สำหรับ AGENCY และ OTEPC Clerks**:
  - แยกข้อมูลร่างที่ยังไม่ส่งออกจากตาราง `orders` มาเก็บใน `order_drafts` (`OrderDraft`, `backend/handlers/order_drafts.go`, `/api/order-drafts` CRUD + `/complete`) รองรับทั้ง `AGENCY` และเจ้าหน้าที่ `OTEPC` (`CLERK` / `STAFF` ที่มีสิทธิ์ clerk) เพื่อไม่ให้กระทบ `createdAt` / `updatedAt` ของคำสั่งจริง พร้อม migrate ข้อมูล `AGENCY_DRAFT` เดิมอัตโนมัติ (`migrateLegacyAgencyDrafts`)
  - เพิ่มป้ายสถานะสีเทา `บันทึกร่าง` และแบนเนอร์สถานะร่างด้านบนฟอร์ม `/orders/new`, รองรับการกลับมาแก้ไขร่างต่อจาก `/orders` และ `/dashboard`, และแก้ไขสิทธิ์ให้ `AGENCY` แก้ไขรายการสถานะ `DRAFT` บน `/orders/[id]` ได้
- **Redesigned `/orders/new` Form Layout, Upload UX & PDF Preview Tools**:
  - ปรับโครงสร้างฟอร์มฝั่ง `AGENCY` ให้บันทึก **หนังสือส่ง** (`bookNoMoe` ที่ ศธ., `dateMoe` ลงวันที่) เป็นส่วนหลักก่อน แล้วต่อด้วยชุดรายการย่อย (`ClerkOrderItemsPanel`) ที่คำนวณจำนวนรายรวมทุกชุดอัตโนมัติ และแยกการ์ด `รายละเอียดเนื้อหา...` ออกมาชัดเจน
  - ปรับปรุง `FileUpload` (`src/components/ui/file-upload.tsx`): แสดงไอคอนติ๊กถูกสีเขียวพร้อม tooltip ยืนยันการตรวจสอบไฟล์, ปุ่ม `ดูไฟล์` ด้านล่างขวาแสดงสถานะ Active Primary เมื่อกำลังเปิดดู, ปุ่มกากบาทสีแดงจางมุมขวาบนสำหรับลบ/เปลี่ยนไฟล์ที่เข้มขึ้นเมื่อ hover, กรองไฟล์เฉพาะ `.pdf` สำหรับไฟล์หลัก, เพิ่มปุ่มดูเต็มหน้าจอ / เปิดหน้าต่างใหม่ในตัวดู PDF และเปลี่ยนปุ่มรีเซ็ตเป็น `ล้างค่าข้อมูล` โทนแดงพร้อมหน้าต่างยืนยัน
- **Orphan File Lifecycle Audit & Unified Admin Settings Navigation**:
  - ขยาย `FileUpload` (`STAGED` → `LINKED` / `CLEARED` / `PURGED`), เพิ่ม `POST /api/files/:token/clear` เพื่อบันทึกประวัติไฟล์ที่ถูกเคลียร์หรือไม่ถูกใช้งาน และหน้า `/admin/settings/orphan-files` สำหรับผู้ดูแลระบบตรวจสอบและลบไฟล์ค้างรายไตรมาส
  - รวมเมนูตั้งค่าใน Settings Hub, เมนูด้านซ้ายของหน้าตั้งค่า และ Sidebar ให้ใช้แหล่งข้อมูลเดียวกันจาก `src/app/(dashboard)/admin/settings/settings-nav.ts`
- **Role-Specific Dispatch Labels & Code-Review Follow-ups**:
  - ปรับ label ช่องหนังสือส่งตามบทบาทใน `/orders/[id]` ให้ตรงกับ `/orders` และ `/orders/new`: ฝั่ง `AGENCY` แสดงชื่อหน่วยงานจริงใน Summary Card (ไม่ซ่อนเป็น `—`) และใช้ `เลขที่ / วันที่ (หนังสือนำส่ง)` / `ลงวันที่หนังสือส่ง` ส่วนฝั่ง `CLERK` / `STAFF` ใช้ `ที่ ศธ` / `ลงวันที่ (หนังสือ ศธ)` ตลอดทั้งการ์ดรับเรื่องและฟอร์มแก้ไข
  - ขยายคำเรียกแบบไดนามิก (`getDocumentCategoryTerm`) ไปยังหน้ารายละเอียดคำสั่ง (`/orders/[id]`), การ์ดร่างบน `/dashboard` และ `/orders`, รวมถึงข้อความตรวจสอบฝั่ง client (`src/lib/validation/order.ts`) และฝั่ง Go (`resolveAndValidateOrderInput`)
  - Backend guards & cache (`backend/handlers/document_categories.go`, `document_category_cache.go`, `order_drafts.go`): ป้องกันการลบหรือเปลี่ยนรหัสของหมวดหมู่มาตรฐาน 4 ตัวและหมวดหมู่ที่ถูกใช้งานอยู่ (HTTP 409), ห้ามปิดใช้งาน `ORDER`, รักษาค่า `sortOrder` เมื่อไม่ได้ส่งมา, เพิ่ม TTL cache 30 วินาทีลด N+1 query และตรวจสอบ `documentCategory` ใน `/api/order-drafts` (พร้อม unit tests `document_categories_test.go` และ `tests/unit/document-categories.test.ts`)
  - **Known / not done**: ยังไม่ได้เพิ่ม Swagger `@Router` annotations ใน `document_categories.go` (โปรเจกต์ปัจจุบันมี `@Router` เพียง 4 จุด) และข้อความแจ้งเตือนบางจุดใน `orders.go` ยังคงใช้คำว่า `"คำสั่ง"`

---

## [v0.50] — 2026-12-12

### 🔐 Security Hardening, Order Progress Panel, Agency Chat & Repository Setup
- **Security review fixes (`rules/security.md`)**:
  - Secrets: `SALT_KEY` และ `ENCRYPTION_KEY` ใช้ `mustGetEnv` (ไม่มี default ในโค้ดอีกต่อไป, `ENCRYPTION_KEY` ต้องยาว ≥ 32 ตัวอักษร) เพิ่ม `SALT_KEY_OLD` (ไม่บังคับ) สำหรับถอดรหัสข้อมูลที่เข้ารหัสด้วยค่าเดิม — ลำดับถอดรหัส: `ENCRYPTION_KEY` → `SALT_KEY` (ข้อมูลเดิม) → `SALT_KEY_OLD`; เพิ่ม `backend/utils/crypto_test.go`; อัปเดต `docker-compose.yml`, `.env.example`, `DOCKER_REBUILD_GUIDE.md`
  - File download: `GET /api/files/download/:token` ตรวจ token รูปแบบ hex (`^[0-9a-f]{32,64}$`) และสิทธิ์ผ่าน `canDownloadFile` (ADMIN, ผู้อัปโหลด, template ที่เปิดใช้งาน, หรือผู้มีสิทธิ์เข้าถึงคำสั่งที่อ้างอิงไฟล์นั้น), ตอบ `Content-Disposition: attachment` + `Cache-Control: no-store` เสมอ (ยกเลิกโหมด inline `?view=1`), ข้อความ 403/404 เป็นภาษาไทย
  - Upload ownership: ตารางใหม่ `file_uploads` (`token`, `uploaded_by`) บันทึกหลังอัปโหลดสำเร็จ
  - Annotations (`backend/handlers/annotations.go`): ตรวจสิทธิ์เข้าถึงคำสั่ง, token ต้องอยู่ในคำสั่งนั้น, ลบได้เฉพาะผู้เขียนหรือ ADMIN; `GetFileVersionHistory` ตรวจสิทธิ์ผ่าน `verifyOrderAccess`
  - Auth: ยกเลิกการรับ JWT ผ่าน `?token=`; WebSocket ใช้ ticket ใช้ครั้งเดียว อายุ 30 วินาที (`POST /api/auth/ws-ticket`, `backend/middleware/wsticket.go`, ทดสอบด้วย `wsticket_test.go`) และตรวจ `Origin` แบบตรงตัวใน `backend/ws/hub.go`; แทนที่ `GET /api/auth/token`
  - `generateIDCode` ใช้ `config.C.SaltKey`
  - Rate limit (`backend/middleware/ratelimit.go`): production คงเดิม 5 req/s (burst 10) ต่อ IP; นอก production ผ่อนเป็น 100 req/s (burst 200) เพื่อการทดสอบ — **ต้องตรวจ trusted proxy / IP จริงก่อนขึ้น production**
- **Document preview (`src/hooks/use-file-blob.ts`)**: โหลดไฟล์เป็น `blob:` URL เพื่อแสดง PDF/รูปภาพ (API ไม่เสิร์ฟ inline), ข้อความผิดพลาดแยกกรณี ไม่มีสิทธิ์ / ไม่พบไฟล์ / โหลดไม่สำเร็จ, retry อัตโนมัติเมื่อได้ 429; ใช้ใน `OrderDocumentViewer` และหน้า `/orders/new` (`LiveFilePreview`); WebSocket client retry แบบ backoff 3→30 วินาที
- **Order Progress panel (`src/components/OrderProgress.tsx`)**: ย้าย "ติดตามความคืบหน้า" ขึ้นด้านบนของ `/orders/[id]` — สถานะปัจจุบัน, ประโยคอธิบายขั้นตอน, วัน-เวลาและผู้ดำเนินการล่าสุด, แถบ 8 ขั้นตอน (มือถือเป็นแถบความคืบหน้า) และประวัติทั้งหมดแบบพับ; รองรับสถานะ `ASSIGNED`
- **Status history fix**: `GetOrder` เรียงประวัติใหม่→เก่า และแนบ `changedByUser` (ชื่อ+บทบาท) แก้อาการ "Invalid Date" และ "SYSTEM" (หน้าเว็บอ่านชื่อฟิลด์ไม่ตรงกับ API)
- **Order detail layout**: การ์ด "ไฟล์เอกสารประกอบคำสั่ง" มาก่อน และการ์ด "ข้อมูลทะเบียนหนังสือรับ" แสดงเมื่อ CLERK/STAFF ลงทะเบียนแล้วเท่านั้น (สถานะพ้น `DRAFT` หรือมีเลขรับ)
- **Agency chat & notifications (`src/components/OrderNotesChat.tsx`, `backend/handlers/order_notes.go`)**: "หมายเหตุ / การสื่อสารกับเจ้าหน้าที่ ก.ค.ศ." เป็นไทม์ไลน์แบบแชท (คั่นวัน, ข้อความตนเองชิดขวา) เปิดให้ส่งข้อความได้เฉพาะเมื่อสถานะ `REQUESTING_INFO` — บังคับที่ API (403 เมื่อไม่เปิด), ข้อความยาวสุด 2,000 ตัวอักษร, หมายเหตุภายใน (`isPrivate`) ไม่ใช่ AGENCY; ส่งข้อความแล้วแจ้งเตือนอีกฝ่ายผ่าน DB + WebSocket (AGENCY → STAFF ที่ได้รับมอบหมายและผู้ขอข้อมูลล่าสุด; เจ้าหน้าที่ → ผู้ใช้ AGENCY ของหน่วยงาน)
- **Layout**: `AppShell` — แถบเมนูซ้ายติดขอบจอบน desktop (`md:sticky`) ทำให้ปุ่ม `ออกจากระบบ` ที่ footer มองเห็นเสมอในหน้ายาว
- **Docker / Infra**: เพิ่ม named volume `uploads:/app/uploads` — ไฟล์ที่อัปโหลดไม่หายเมื่อ rebuild image (เดิมหายทุกครั้งที่ `docker compose build`; **production ต้องเพิ่ม volume นี้เช่นกัน**)
- **Repository**: เริ่ม git repository และ push ไป GitHub (private) `namkangwaan/ocmdpt-next`; ปรับ `.gitignore` (`.env*`, `backups/`, `bin/`, `uploads/`, `*.dump`, `*.xlsx`, `*.csv`, `.claude/settings.local.json`); ไฟล์ที่มีอีเมลบุคคลจริงหรือค่า secret เดิมเก็บไว้เฉพาะในเครื่อง (`backend/db/seed_group2.go`, `seed_groups_134.go`, `seed_heads.go`, `backend/scripts/randomize_users.sql`, `security_best_practices_report.md`)

### ✅ Role access re-test (AGENCY / CLERK / STAFF / HEAD)
- ทดสอบสิทธิ์ดู/แก้ไข/ลงทะเบียนรับ/มอบหมาย/ขอข้อมูลเพิ่มเติม/แชท/แจ้งเตือน ตลอด flow DRAFT → INFO_RECEIVED ผ่านทั้งหมด
- fix(orders): AGENCY ตั้งหรือแก้ เลขรับ ก.ค.ศ. / วันที่ลงรับ ก.ค.ศ. ไม่ได้อีก (เซิร์ฟเวอร์ทิ้งค่า และคงค่าที่ CLERK บันทึก); ซ่อนช่องในฟอร์ม AGENCY; การ์ดทะเบียนรับแสดงเมื่อพ้น DRAFT หรือมีเลขรับ ก.ค.ศ.
- เลขรับ ภต. ยังเป็นข้อมูลที่ AGENCY กรอกเอง

### ⚠️ Known issues / Follow-ups
- Clone ใหม่จะ build backend ไม่ผ่าน จนกว่าจะมีไฟล์ `seed_group2.go`, `seed_groups_134.go`, `seed_heads.go` (ถูกเก็บนอก git) — ควรทำไฟล์ seed แบบไม่มีข้อมูลจริงมาแทน
- `GET /api/files/history/:orderId` ยังไม่ได้ลงทะเบียนใน `backend/main.go` ขณะที่หน้า `orders/[id]/diff` เรียกใช้
- ค่า `SALT_KEY` / JWT secret เดิมที่เคยเป็น default ในโค้ดถือว่ารั่วแล้ว — ควรเปลี่ยนบน production (ดู `SALT_KEY_OLD` ใน `DOCKER_REBUILD_GUIDE.md`)
- ยังไม่มี handler-level test ของ `canDownloadFile`, annotations, file history (ต้องมี test DB)
- ยังไม่ได้ทดสอบ: แจ้งเตือนเรียลไทม์เมื่อเจ้าหน้าที่ส่งข้อความหา AGENCY, ปุ่มดาวน์โหลด/modal ของตัวดูเอกสารในเบราว์เซอร์, มุมมองมือถือของแชท
- รายงานหน้าอื่นที่ใช้ `statusHistory` (`reports.go`, `tasks.go`) อาจใช้ชื่อฟิลด์ไม่ตรงกับหน้าเว็บแบบเดียวกัน (ยังไม่ได้ตรวจ)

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
