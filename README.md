# oCMD Platform

ระบบกำกับ ติดตาม ตรวจสอบ การบริหารงานบุคคล — สำนักงาน ก.ค.ศ.

หน่วยงาน (AGENCY) ส่งคำสั่ง/คำขอเข้าระบบ เจ้าหน้าที่ ก.ค.ศ. ลงทะเบียนรับ มอบหมาย ตรวจสอบ ขอข้อมูลเพิ่มเติม และเสนอ อ.ก.ค.ศ. โดยหน่วยงานติดตามความคืบหน้าได้แบบเรียลไทม์

**เวอร์ชันปัจจุบัน:** v0.55 (2026-12-13) · ดูรายละเอียดใน [CHANGELOG.md](CHANGELOG.md)

## ภาพรวม

| ส่วน | เทคโนโลยี |
| --- | --- |
| Backend | Go, Gin, GORM, PostgreSQL 16 (Docker) |
| Frontend | Next.js 16 (App Router, Turbopack), React, Tailwind CSS, pnpm |
| Auth | JWT ใน HttpOnly cookie, CSRF ผ่าน `X-Requested-With`, WebSocket ticket ใช้ครั้งเดียว |
| Realtime | WebSocket (`/ws`) + การแจ้งเตือนบันทึกลงฐานข้อมูล |

### บทบาท

`AGENCY` (หน่วยงาน) → `CLERK` (ลงทะเบียนรับ) → `HEAD` (มอบหมายงาน/อนุมัติคำขอข้อมูล) → `STAFF` (ตรวจสอบ) · `DIRECTOR`, `ADMIN`

### รูปแบบเอกสาร & การบันทึกร่าง

- **รูปแบบเอกสาร / หนังสือราชการ** (ตั้งค่าเพิ่ม/ลบ/แก้ไขได้ที่ `/admin/settings/base-data`): `คำสั่ง` (`ORDER`), `คำขอฯ` (`REQUEST`), `รายงานการประชุม` (`MEETING_MINUTES`), `อื่น ๆ` (`OTHER`) และรายการที่แอดมินเพิ่มใหม่ โดยคำเรียกในหน้า `/orders/new` จะเปลี่ยนตามรูปแบบที่เลือกอัตโนมัติทั้งฝั่ง `AGENCY`, `CLERK` และ `STAFF`
- **บันทึกร่าง (JSONB Staging)**: ร่างแบบฟอร์มของทั้ง `AGENCY` และเจ้าหน้าที่ `OTEPC` ถูกเก็บในตาราง `order_drafts` แยกจาก `orders` จริงจนกว่าจะกดส่ง/ยืนยันสมบูรณ์
- **รหัสติดตามคำสั่ง (`orderCode`)**: ใช้รูปแบบ `oCMD-{C|R|E|A}-{YY}-{affiliationCode}-{seq}` (`C` คำสั่ง, `R` คำขอ, `E` รายงานการประชุม, `A` อื่นๆ)
- **รายการคำสั่ง (`/orders`) & รายละเอียด (`/orders/[id]`)**: รองรับสลับมุมมอง **Card Grid / Data Table** (สำหรับ `AGENCY`, `CLERK`, `STAFF`, `HEAD`), Server-Side Pagination (`page`, `pageSize` / `all=true`), View-Aware Skeleton (`SkeletonOrderCardGrid` / `SkeletonTable`), Lazy Loading, ค่าเริ่มต้นสำหรับ `AGENCY` ซ่อนรายการ `PROPOSED` พร้อมปุ่มสลับ, แสดง `เลขที่ / วันที่ (หนังสือนำส่ง)` เป็น 2 badge ต่อท้ายชื่อหน่วยงาน, ซ่อนวันที่รับเข้าระบบจนกว่าจะยืนยันรับหนังสือ, และเปิดแถบเครื่องมือ PDF Viewer ใน `OrderDocumentViewer`
- **แดชบอร์ด (`/dashboard`)**: แสดงยอด `รอลงทะเบียนรับ (DRAFT)` พร้อมจำนวนรายสำหรับ `CLERK`, `STAFF`, `HEAD`, `DIRECTOR`, สรุปยอดรายเจ้าหน้าที่ (`HEAD`), และสรุปงานที่ได้รับมอบหมายของตนเอง (`STAFF`)
- **รายงานรวมเดือน & แยกพื้นที่รับผิดชอบ (`/reports/monthly-survey`)**: รายงาน 4 มุมมอง (`คำสั่ง · รายเดือน`, `คำสั่ง · แยกพื้นที่รับผิดชอบ`, `คำขอฯ · รายเดือน`, `คำขอฯ · แยกพื้นที่รับผิดชอบ`) สำหรับ `STAFF`, `HEAD`, `DIRECTOR`, `ADMIN` พร้อมส่งออก Excel หลายชีท และ **Public Open Data API** (`GET /api/public/reports/monthly-survey?year=2570&format=json|csv`, Zero PII)
- **เครื่องมือ Seed ข้อมูลทดสอบ**: `docker exec ocmdpt_api /app/seed-test-orders -mode=seed|clean|reset` สำหรับสร้าง/ล้างข้อมูลคำสั่งทดสอบ >500 รายการ (ใช้ `test.pdf`)

### สถานะของคำสั่ง

`DRAFT` รอลงทะเบียนรับ → `RECEIVED` รับเรื่อง → (`ASSIGNED` มอบหมายแล้ว) → `AUDITING` ตรวจสอบ → `AUDIT_FINISHED` → `REQUESTING_INFO` ขอข้อมูล → `INFO_RECEIVED` → `WAITING_APPROVAL` → `PROPOSED` เสนอ อ.ก.ค.ศ. แล้ว

ช่องแชทระหว่าง AGENCY และเจ้าหน้าที่เปิดให้ส่งข้อความเฉพาะสถานะ `REQUESTING_INFO`

## โครงสร้างโปรเจกต์

```
backend/            Go API (handlers: orders, order_drafts, document_categories, files, ..., models, ws, db, utils)
src/app/            Next.js pages (App Router รวมถึง /admin/settings/base-data และ /admin/settings/orphan-files)
src/components/     UI components (layout, OrderItemsPanel, OrderProgress, OrderNotesChat, ...)
src/hooks, lib/     hooks, constants (document-categories.ts, ...), utilities, validation
tests/              unit (node:test) และ e2e
rules/              กฎ security / API / Go / Next.js / Docker / Git ของโปรเจกต์
docker-compose.yml  api + db (volumes: pgdata, uploads)
```

## เริ่มต้นใช้งาน (Development)

ต้องมี Docker Desktop, Node.js และ pnpm

1. สร้างไฟล์ `.env` จาก `.env.example` แล้วกำหนดค่าที่จำเป็น (ดูด้านล่าง)
2. เริ่ม backend และฐานข้อมูล

   ```bash
   docker compose up -d --build
   docker compose ps          # ocmdpt_api และ ocmdpt_db ต้อง healthy
   ```

3. เริ่ม frontend

   ```bash
   pnpm install
   pnpm dev                   # http://localhost:3000  (proxy /api/* ไปที่ 127.0.0.1:8090)
   ```

API เปิดที่ `127.0.0.1:8090` เท่านั้น (ไม่เปิดออกภายนอก)

### ตัวแปรสภาพแวดล้อม

| ตัวแปร | จำเป็น | หมายเหตุ |
| --- | --- | --- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | ใช่ | ใช้โดยบริการ `db` และสร้าง `DATABASE_URL` |
| `JWT_SECRET`, `JWT_REFRESH_SECRET` | ใช่ | สุ่มยาว ≥ 64 ตัวอักษร |
| `SALT_KEY` | ใช่ | pepper ของรหัสผ่าน |
| `ENCRYPTION_KEY` | ใช่ | ต้องยาว ≥ 32 ตัวอักษร (เข้ารหัสข้อมูลบัตรประชาชน) |
| `SALT_KEY_OLD` | ไม่ | ใช้ถอดรหัสข้อมูลที่เข้ารหัสด้วยค่าเดิม ดู [DOCKER_REBUILD_GUIDE.md](DOCKER_REBUILD_GUIDE.md) |
| `NODE_ENV` | ไม่ | `development` (ค่าเริ่มต้น) หรือ `production` |
| `SMTP_*`, `NEXT_PUBLIC_APP_URL` | ไม่ | อีเมลและ URL ของแอป |

ห้ามใส่ค่า secret ลงในโค้ดหรือ commit ไฟล์ `.env` (ดู [rules/security.md](rules/security.md))

### หลังแก้โค้ด Go

```bash
docker compose build --no-cache api && docker compose up -d api
```

ไฟล์ที่อัปโหลดอยู่ใน volume `uploads` จึงไม่หายเมื่อ rebuild

## คำสั่งที่ใช้บ่อย

```bash
pnpm dev            # frontend (hot reload)
pnpm lint           # eslint
pnpm build          # production build
pnpm test:unit      # unit tests (node:test)
pnpm test:e2e       # e2e API tests (ต้องรัน backend ก่อน)
node scripts/audit-role-counts.mjs  # ตรวจสอบยอด DB vs API ครบทุกบทบาท (ต้องรัน Docker DB + API)
npx tsc --noEmit    # ตรวจชนิดข้อมูล

cd backend
go build ./... && go vet ./...
go test ./handlers ./middleware ./utils
```

## ความปลอดภัย (สรุป)

- ดาวน์โหลดไฟล์ต้องมีสิทธิ์ตามคำสั่งที่อ้างอิง ตอบเป็น `attachment` เสมอ; หน้าเว็บแสดงตัวอย่างผ่าน `blob:` URL
- WebSocket ใช้ ticket ใช้ครั้งเดียว (30 วินาที) และตรวจ `Origin` แบบตรงตัว ไม่รับ JWT ผ่าน query string
- ทุก handler ที่แก้ข้อมูลต้องผ่าน `middleware.Auth()` และตรวจสิทธิ์ต่อทรัพยากร
- ตัวจำกัดอัตราคำขอต่อ IP: production 5 req/s; นอก production ผ่อนเป็น 100 req/s — **ตรวจ trusted proxy ก่อนขึ้น production**

## หมายเหตุเกี่ยวกับ repository

- ไฟล์ seed ที่มีอีเมลบุคคลจริง (`backend/db/seed_group2.go`, `seed_groups_134.go`, `seed_heads.go`) **ไม่อยู่ใน git** — หลัง clone ใหม่ backend จะ build ไม่ผ่านจนกว่าจะนำไฟล์เหล่านี้มาใส่ หรือทำ seed แบบไม่มีข้อมูลจริงมาแทน
- ไม่ควร commit: `.env*`, `backups/`, `backend/uploads/`, `*.dump`, `*.xlsx`, `*.csv`

## สถานะและแผนงาน

สถานะล่าสุดและรายการค้างอยู่ใน [CHANGELOG.md](CHANGELOG.md) (หัวข้อ v0.52, v0.51 และ v0.50 → Known issues), [project_versioning.md](project_versioning.md) และ [TASKLIST_TODO.md](TASKLIST_TODO.md)

แผนถัดไป (Backlog):

- **Phase 18 (Planned)**: ตรวจสอบความถูกต้องของจำนวนคำสั่ง/จำนวนรายตามสิทธิ์เทียบฐานข้อมูลจริง และแก้ปีงบประมาณไทยบน `/dashboard`
- **Phase 21 (Planned)**: กำหนดนโยบาย Initial Load & Auto-Filter / Default Filter สำหรับ `/orders` ของ `AGENCY`
- **Phase 22 (Planned)**: เพิ่ม Skeleton Loading, Server-Side Pagination และ Lazy Loading บนหน้า `/orders` สำหรับทุกบทบาท
- **บัญชีแนบท้ายคำสั่งรายบุคคล + HRMS API + PDPA Compliance**: ให้ `AGENCY` สร้างบัญชีโปรไฟล์รายบุคคลแนบท้ายคำสั่ง, verify/ดึงข้อมูลจาก HRMS ผ่าน `TeacherCode`, เข้ารหัสเลขบัตรฯ และเก็บ PDPA Audit Log สำหรับ `STAFF`/`CLERK` (เริ่มทำเมื่อระบบพัฒนา > 90%)
- **Edu ID OAuth**: เชื่อม Edu ID (`edu.id.th`) เป็น Relying Party และซิงก์ `agencyId` (`affiliationSource = "EDUID"`)
- **RBAC เมนู**: สรุปสิทธิ์เมนูรายบทบาท รวมบทบาทซ้อน (`CLERK` + `STAFF`)
- **ส่งรายงานการประชุม (`MEETING_MINUTES`)** สำหรับ `AGENCY` — เพิ่มเป็นรูปแบบเอกสารตั้งต้นแล้ว (รอกำหนดฟิลด์เฉพาะเพิ่มเติมหากจำเป็นในอนาคต)
- **งานบุคคลเพิ่มเติม**: ศึกษาต่อ/สำเร็จการศึกษา, เปลี่ยนตำแหน่ง/ย้าย
- ลงทะเบียน route `GET /api/files/history/:orderId` และเขียน handler-level tests ของสิทธิ์ไฟล์/annotation

## เอกสารอื่น

[API_DOCUMENTATION.md](API_DOCUMENTATION.md) · [DEPLOYMENT_RUNBOOK.md](DEPLOYMENT_RUNBOOK.md) · [PRODUCTION_DEPLOYMENT_CHECKLIST.md](PRODUCTION_DEPLOYMENT_CHECKLIST.md) · [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) · [UAT_PLAN.md](UAT_PLAN.md) · [rules/](rules/)
