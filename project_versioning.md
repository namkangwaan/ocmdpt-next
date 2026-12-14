# Project Versioning

**Current Version:** v0.61
**Last Updated:** 2026-12-14
**Status:** Phase 28 — Submission checks and PDF receipts

## State at v0.61
- /orders/new ตรวจข้อมูลบังคับและความซ้ำก่อนยืนยัน แสดงคำเตือนที่ยืนยันต่อได้และลิงก์ไปยังช่องที่ต้องแก้ไข
- POST /api/order-drafts/precheck ตรวจตามสิทธิ์และหน่วยงาน คืนเฉพาะผลตรวจตามลำดับชุดพร้อมชื่อหน่วยงาน
- POST /api/order-drafts/:id/submit เพิ่ม submittedAt และคืนเวลาเดิมเมื่อส่งซ้ำ สร้างใบยืนยัน PDF ที่เบราว์เซอร์
- ตรวจรับ Go, unit 44/44, E2E 8/8, Next build และ PDF 2 หน้าใน Chrome ที่ 390 และ 1366 px

## State at v0.60
- GET /api/actions คืนงานทุกปีตามสิทธิ์ เรียง SLA และวันครบกำหนด แสดงหน้าละ 5 รายการ
- Dashboard เปิดงานตามคิวและแยกร่างจากยอดคำสั่ง ประวัติในหน้าคำสั่งรวมเหตุการณ์ตามสิทธิ์
- ตรวจรับ Go, unit 43/43, E2E 7/7, Next.js build และ Chrome 390/1280/1366 px

## State at v0.59
- ตรวจสิทธิ์กับบัญชีที่ใช้งานอยู่ทุกคำขอและจำกัด HEAD ตามกลุ่มปัจจุบัน
- บันทึกทั้งชุดและใบตอบรับในธุรกรรมเดียวผ่าน POST /api/order-drafts/:id/submit
- ไฟล์ที่ลบค้างอยู่ใน PURGING เพื่อให้ ADMIN ลองใหม่และบันทึกประวัติได้

## State at v0.58
- Repository: https://github.com/namkangwaan/ocmdpt-next (private), branch `main`
- Stack: Go (Gin/GORM, PostgreSQL) in Docker (`api` :8090 on 127.0.0.1, `db`) + Next.js 16 (`pnpm dev` :3000)
- Docker volumes: `pgdata`, `uploads`
- Verified (2026-12-13): `cd backend; go test -v ./...` passed (all packages including `roles_test.go`, `auth_roles_test.go`); `pnpm test:unit` (40/40 passed), `pnpm exec tsc --noEmit` (0 errors), `pnpm lint` (0 errors, 13 warnings), `pnpm build` (50/50 static pages); `docker compose build --no-cache api && docker compose up -d api` succeeded; live dual-role `CLERK+STAFF` (`u1005`) verified on `/api/auth/me`, `/api/tasks`, `/api/reports/monthly-survey`, and `PUT /api/users/:id`; `node scripts/audit-role-counts.mjs` passed 100%; `pnpm test:e2e` (5/5 passed)
- New in v0.58:
  - Added multi-role RBAC support (`User.ExtraRoles` JSONB, `JWTClaims.Roles`, `RequireRoles` multi-role check, and `migration_clerk_dual_staff_v1` backfilling `STAFF` on active `CLERK` accounts)
  - Updated `auth.go`, `policy.go`, `orders.go`, `info_requests.go`, `reports.go`, `tasks.go`, `users.go`, `src/proxy.ts`, `AppShell.tsx`, `sidebar.tsx`, `profile/page.tsx`, `dashboard/page.tsx`, `orders/[id]/page.tsx`, and `users/manage/*` so 1 user can hold and manage multiple roles (e.g. `CLERK` + `STAFF`)

## Open items (carried from v0.50)
- Resolved in v0.55: ~~Seed files with real emails are untracked (clone will not build until replaced by sanitized seeds)~~ (`backend/db/seed_sanitized.go`)
- Resolved in v0.56: ~~Register `GET /api/files/history/:orderId` in `backend/main.go`~~
- Rotate previously-default secrets on production; add `uploads` volume to production compose
- Review rate-limit / trusted proxy before production
- Handler-level authorization tests need a test DB
- Resolved in v0.56: ~~Swagger `@Router` annotations not added for `document_categories.go`~~
- Resolved in v0.56: ~~Notification messages in `backend/handlers/orders.go` still use `"คำสั่ง"` generically~~
