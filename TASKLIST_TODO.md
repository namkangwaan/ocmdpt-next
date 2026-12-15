# oCMD Platform — Master Task List

**Current Version:** v0.58  
**Last Updated:** 2026-12-13  
**Status:** Phase 25 Complete — Multi-Role RBAC (Dual CLERK + STAFF Capabilities)

> **กฎการบันทึก Tasklist (บังคับสำหรับทุกงานต่อจากนี้):** ทุกครั้งที่มีการวิเคราะห์งานเพิ่มเติม (ขอบเขต ขั้นตอน รายละเอียด และงานย่อย) ให้แตก tasklist ลงในไฟล์นี้เสมอ เมื่อดำเนินการ task ใดเสร็จแล้ว ให้ติ๊กถูก ขีดฆ่า และระบุวันที่ + branch ตามรูปแบบ `- [x] ~~รายละเอียดงาน~~ — ✅ ดำเนินการแล้ว YYYY-MM-DD (branch: <branch>)` พร้อมอัปเดต `CHANGELOG.md` ทุกครั้ง

---

## ✅ Completed Phases Summary

| Phase       | Focus                     | Status          | Deliverables               |
| ----------- | ------------------------- | --------------- | -------------------------- |
| **Phase 5** | Design Audit (Page Files) | ✅ 100%         | 15 page files standardized |
| **Phase 6** | Design Audit (Components) | ✅ 100%         | 4 component files fixed    |
| **Phase 7** | Documentation & Analysis  | ✅ 100%         | 5 comprehensive docs       |
| **Phase 8** | Implementation & Testing  | 🔄 28% Complete | 7/25 tasks done            |

---

## ✅ Phase 5: Design Audit (Page Files) — COMPLETE

- [x] Component Cleanup — button.tsx
- [x] Orders/Diff Flow — orders/[id]/diff/page.tsx
- [x] User Management — users/page.tsx
- [x] User Profile — profile/page.tsx
- [x] Feedback Page — feedback/page.tsx
- [x] Admin: Organizations — admin/organizations/page.tsx
- [x] Admin: SLA — admin/sla/page.tsx
- [x] Admin: Strategic — admin/strategic/page.tsx
- [x] Admin: Logs — admin/logs/page.tsx
- [x] Admin: Templates — admin/templates/page.tsx
- [x] Admin: Groups — admin/groups/page.tsx
- [x] Admin: Roles — admin/roles/page.tsx
- [x] Admin: Settings — admin/settings/page.tsx
- [x] Admin: Swagger — admin/swagger/page.tsx
- [x] Reports — reports/page.tsx
- [x] Orders/New — orders/new/page.tsx
- [x] Tasks — tasks/page.tsx

**Result:** 433 patterns fixed across 15 page files

---

## ✅ Phase 6: Design Audit (Components) — COMPLETE

- [x] PII Field — components/ui/pii-field.tsx
- [x] PDF Viewer — components/ui/pdf-advanced-viewer.tsx
- [x] Confirmation Dialog — components/ui/confirmation-dialog.tsx
- [x] Utility Cleanup — file-upload.tsx, header.tsx, thai-date-picker.tsx

**Result:** 66 patterns fixed across 4+ component files

---

## ✅ Phase 7: Documentation & Analysis — COMPLETE

### Design System Work

- [x] Performance Optimization — `PERFORMANCE_OPTIMIZATION.md`
- [x] Accessibility Audit — `ACCESSIBILITY_AUDIT.md` (78/100 score)
- [x] Component Library Documentation — `DESIGN_SYSTEM.md`
- [x] System Requirement Specification — `SYSTEM_REQUIREMENT_SPECIFICATION.md`
- [x] Production Requirement Documentation — `PRODUCTION_REQUIREMENT_DOCUMENTATION.md`

### Pattern Elimination

- [x] `font-black`: 175/175 eliminated (100%)
- [x] `text-[9px]`: 9/9 eliminated (100%)
- [x] `text-[10px]`: 56/56 eliminated (100%)
- [x] `rounded-2xl/[2rem]/[2.5rem]`: 100/100 eliminated (100%)
- [x] `tracking-widest`: 83/83 eliminated (100%)
- [x] `shadow-lg shadow-primary/20`: 14/14 eliminated (100%)
- [x] `hover:-translate-y-px`: 1/1 eliminated (100%)

**Total:** 499/499 patterns fixed (100%)

---

## 🔄 Phase 8: Implementation & Testing — IN PROGRESS

### 8.1: Accessibility Implementation (P0 Critical) — COMPLETE

**Estimated: 8 hours | Priority: HIGH | WCAG Impact: +15 points**

- [x] ~~**Add Alt Text to Icons** (`pdf-advanced-viewer.tsx`, `file-upload.tsx`, `header.tsx`, `thai-date-picker.tsx` — `aria-label` / `aria-hidden="true"` ครบทุกจุด)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**Implement Focus Traps in Modals** (`confirmation-dialog.tsx` และ modal หน้า admin ใช้ `useFocusTrap` รองรับ Tab cycle + Escape)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**Add Skip Links** (`src/components/layout/AppShell.tsx` `#main` skip link แบบ `sr-only focus:not-sr-only`)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**Fix Color Contrast** (warning/success badges ใน `badge.tsx`, `tasks/page.tsx`, `monthly-survey/page.tsx` ใช้ `text-ink`/`text-amber-900` + `border`)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)

---

### 8.2: Performance Implementation — COMPLETE

**Estimated: 2 hours | Priority: HIGH | Bundle Impact: -50%**

- [x] ~~**Dynamic Imports for Heavy Components** (`dashboard/page.tsx` lazy-load recharts, `orders/page.tsx` lazy-load `ConfirmationDialog`/`ThaiDateRangePicker`/`xlsx`, `doc-generator.ts` lazy-load `pizzip`/`docxtemplater`/`file-saver`)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**Add Skeleton Loaders** (`SkeletonOrderCardGrid`, `SkeletonTable`, และ loading states ใน `/orders`, `/reports/summary`)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**Code Splitting Verification** (`pnpm build` Next.js 16.2.2 Turbopack ผ่าน 50/50 static pages, 0 errors)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)

---

### 8.3: Accessibility Implementation (P1 Medium)

**Estimated: 12 hours | Priority: MEDIUM | WCAG Impact: +10 points**

- [ ] **Increase Touch Target Sizes** (4 hours)
  - [ ] Header buttons (notification bell, profile) — min 44x44px
  - [ ] All `button.tsx` variants — min-height 44px
  - [ ] Table action buttons — increase padding
  - [ ] Icon buttons throughout — ensure 44px minimum

- [ ] **Add Redundant Indicators to Color-Only Info** (4 hours)
  - [ ] Status badges — add icons (CheckCircle, XCircle, AlertCircle)
  - [ ] Pipeline stage markers — add text labels
  - [ ] Chart legends — ensure not color-only differentiation
  - [ ] Form validation states — add icons + text

- [ ] **Add ARIA Labels** (3 hours)
  - [ ] Search button — `aria-label="ค้นหา"`
  - [ ] Filter toggles — describe what they filter
  - [ ] Sort buttons — `aria-label="เรียงตาม..."`
  - [ ] Pagination controls — `aria-label="หน้า X"`
  - [ ] Dropdown menus — `aria-label` + `aria-expanded`

- [ ] **Screen Reader Testing** (1 hour)
  - [ ] Test with NVDA (Windows) — 2 hours
  - [ ] Test with VoiceOver (macOS) — 2 hours
  - [ ] Document issues found
  - [ ] Fix critical blockers

---

### 8.4: Mobile & Responsive Testing

**Estimated: 4 hours | Priority: MEDIUM**

- [ ] **Test All Admin Pages on Mobile** (2 hours)
  - [ ] Admin: Groups — mobile layout
  - [ ] Admin: Roles — mobile layout
  - [ ] Admin: Organizations — mobile layout
  - [ ] Admin: Templates — mobile layout
  - [ ] Admin: SLA — mobile layout
  - [ ] Admin: Strategic — mobile layout
  - [ ] Admin: Logs — mobile layout
  - [ ] Orders list — mobile layout
  - [ ] Dashboard — mobile layout

- [ ] **Verify Touch Targets** (1 hour)
  - [ ] Use Chrome DevTools Device Mode
  - [ ] Check all interactive elements ≥ 44x44px
  - [ ] Document violations
  - [ ] Fix critical issues

- [ ] **Check Horizontal Scrolling** (1 hour)
  - [ ] Test at 320px width (iPhone SE)
  - [ ] Test at 375px width (iPhone 12/13)
  - [ ] Test at 414px width (iPhone 14 Pro Max)
  - [ ] Fix any overflow issues

---

### 8.5: Cross-Browser Testing

**Estimated: 4 hours | Priority: MEDIUM**

- [ ] **Desktop Browsers** (2 hours)
  - [ ] Chrome (latest) — baseline
  - [ ] Firefox (latest) — check rendering
  - [ ] Safari (latest) — Mac only
  - [ ] Edge (latest) — check compatibility

- [ ] **Mobile Browsers** (2 hours)
  - [ ] iOS Safari (iOS 15+)
  - [ ] Android Chrome (Android 10+)
  - [ ] Samsung Internet (if available)

- [ ] **Document Issues** (included above)
  - [ ] Create browser compatibility matrix
  - [ ] List CSS features with issues
  - [ ] Fix critical rendering bugs

---

### 8.6: User Acceptance Testing (UAT)

**Estimated: 2 weeks | Priority: LOW**

- [ ] **Preparation** (2 days)
  - [ ] Recruit 5-10 test users
  - [ ] Prepare test scenarios
  - [ ] Set up test environment
  - [ ] Create feedback forms

- [ ] **Testing Sessions** (1 week)
  - [ ] Conduct 1-on-1 sessions (1 hour each)
  - [ ] Observe user interactions
  - [ ] Collect qualitative feedback
  - [ ] Record pain points

- [ ] **Analysis & Prioritization** (2 days)
  - [ ] Compile feedback
  - [ ] Categorize issues (P0/P1/P2)
  - [ ] Create improvement roadmap
  - [ ] Present to stakeholders

- [ ] **Implementation** (ongoing)
  - [ ] Fix critical UX issues
  - [ ] Implement high-priority features
  - [ ] Document changes

---

### 8.7: Production Deployment

**Estimated: 1 week | Priority: LOW**

- [ ] **Pre-Deployment** (2 days)
  - [ ] Environment variable audit
  - [ ] Secrets validation (no defaults)
  - [ ] Production build testing
  - [ ] Database migration dry-run

- [ ] **Deployment** (1 day)
  - [ ] Deploy to production server
  - [ ] Run migrations
  - [ ] Verify all services running
  - [ ] Smoke test critical flows

- [ ] **Post-Deployment** (2 days)
  - [ ] Monitoring setup (logs, metrics)
  - [ ] Alerting configuration
  - [ ] Backup verification
  - [ ] Performance baseline measurement

- [ ] **Documentation** (1 day)
  - [ ] Update runbooks
  - [ ] Create incident response guide
  - [ ] Train operations team
  - [ ] Handoff to maintenance team

---

## 📊 Phase 8 Progress Tracker

| Section               | Tasks  | Completed | In Progress | Pending | % Done   |
| --------------------- | ------ | --------- | ----------- | ------- | -------- |
| 8.1 Accessibility P0  | 4      | 4         | 0           | 0       | 100%     |
| 8.2 Performance       | 3      | 3         | 0           | 0       | 100%     |
| 8.3 Accessibility P1  | 4      | 0         | 0           | 4       | 0%       |
| 8.4 Mobile Testing    | 3      | 0         | 0           | 3       | 0%       |
| 8.5 Cross-Browser     | 3      | 0         | 0           | 3       | 0%       |
| 8.6 UAT               | 4      | 0         | 0           | 4       | 0%       |
| 8.7 Production Deploy | 4      | 0         | 0           | 4       | 0%       |
| **TOTAL**             | **25** | **7**     | **0**       | **18**  | **28%**  |

---

## 📅 Timeline

### Week 1-2 (Immediate)

- Accessibility P0 Fixes (8 hours)
- Performance Optimizations (2 hours)
- **Milestone:** WCAG score 78 → 90+, Bundle -50%

### Week 3-4 (Medium-term)

- Accessibility P1 Fixes (12 hours)
- Mobile Testing (4 hours)
- Cross-Browser Testing (4 hours)
- **Milestone:** WCAG score 90 → 95+, Mobile-ready

### Month 2 (Long-term)

- UAT (2 weeks)
- Production Deployment (1 week)
- **Milestone:** Production launch

---

## 📈 Success Metrics

| Metric                   | Current  | Target     | Phase 8 Goal  |
| ------------------------ | -------- | ---------- | ------------- |
| WCAG 2.1 AA Score        | 78/100   | 95/100     | ✅ 95/100     |
| Bundle Size (compressed) | ~400KB   | ~200KB     | ✅ ~200KB     |
| Mobile Usability         | Untested | 100%       | ✅ 100%       |
| Browser Support          | Untested | 4 browsers | ✅ 4 browsers |
| UAT Completion           | 0%       | 100%       | ✅ 100%       |
| Production Deployed      | No       | Yes        | ✅ Yes        |

---

## ✅ Phase 17 (v0.52): Order Code Policy, Orders UX, Role-Scoped Dashboard & Seed CLI — COMPLETE

- [x] ~~ปรับรูปแบบรหัสติดตามคำสั่ง `orderCode` เป็น `oCMD-{C|R|E|A}-{YY}-{affiliationCode}-{seq}` และรัน DB migration อัปเดตข้อมูลเดิม 11 รายการ (`models.go`, `orders.go`, `db.go`)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~ปรับ UI การ์ดและตารางหน้า `/orders` (หน่วยงาน, เลขที่/วันที่หนังสือนำส่ง, ซ่อนวันที่รับเข้าระบบจนกว่าจะยืนยันรับ, แถบเตือน `DRAFT`, hover animation, สลับมุมมอง `Card Grid` / `Data Table` สำหรับ `CLERK`/`STAFF`/`HEAD`)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~ปรับเลย์เอาต์การ์ด `/orders/[id]` (จำนวนรายชิดขวาแถวชื่อเรื่อง, ย้ายหน่วยงานพร้อม 2 badge เลขที่/วันที่หนังสือนำส่งแสดงทุกบทบาท) และคืนแถบเครื่องมือ PDF Viewer ใน `OrderDocumentViewer.tsx`~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~สร้างเครื่องมือ `seed-test-orders` (`backend/cmd/seed_test_orders/main.go`, `Dockerfile`) และ seed ข้อมูลทดสอบ 830 คำสั่ง / 409 หนังสือนำส่ง ครอบคลุม 409 หน่วยงานโดยใช้ `test.pdf`~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~ขยาย `/api/reports/summary` และ `/dashboard` สำหรับ `CLERK`, `STAFF`, `HEAD`, `DIRECTOR` (ยอด `รอลงทะเบียนรับ`, จำนวนคำสั่ง/รายตามรูปแบบและประเภท, รายเจ้าหน้าที่ `byStaff`, และงานของฉัน `myAssigned`)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~บันทึก Backlog ฟีเจอร์บัญชีแนบท้ายคำสั่งรายบุคคล + HRMS API + PDPA Compliance และกำหนด Project Rule สำหรับ `TASKLIST_TODO.md` + `CHANGELOG.md`~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)

---

## ✅ Phase 18 (v0.55): Role-Based DB Count Audit & Dashboard Fiscal Year Reconciliation — COMPLETE

**เป้าหมาย:** ตรวจสอบและแก้ไขความถูกต้องของจำนวนคำสั่ง / จำนวนรายที่แสดงในหน้า `/dashboard`, `/orders` และ `/reports/*` เทียบกับฐานข้อมูล PostgreSQL จริงตามสิทธิ์ของผู้ใช้งานแต่ละบทบาท (`AGENCY`, `CLERK`, `STAFF` โดยเฉพาะ Group 3, `HEAD`, `DIRECTOR`, `ADMIN`)

- [x] ~~**18.1 แก้ไขการคำนวณปีงบประมาณไทย (Root Cause ที่ทำให้ `/dashboard` ขึ้น 0 รายการ)**~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
  - [x] ~~เปลี่ยน `src/app/(dashboard)/dashboard/page.tsx` มาใช้ `getFiscalYear(new Date())` จาก `src/lib/constants/fiscal-year.ts` (วันที่ 13 ธ.ค. 2569 = ปีงบประมาณ `2570`)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
  - [x] ~~แก้ค่า default ปีงบประมาณใน `backend/handlers/reports.go` (`summaryDateRange` + `Asia/Bangkok`) และ `src/app/(dashboard)/reports/summary/page.tsx` ให้ตรงกัน~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
  - [x] ~~เพิ่มตัวเลือกสลับปีงบประมาณและช่วงเวลา (`ปีงบประมาณปัจจุบัน` – ย้อนหลัง 4 ปี / `ทั้งหมดทุกปีงบประมาณ`) บน `/dashboard` พร้อมขั้น `ASSIGNED` ใน Pipeline~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**18.2 ตรวจสอบความสอดคล้องของ Scoping Query ระหว่าง `/api/orders` กับ `/api/reports/summary` และ `/api/orders/sla`**~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
  - [x] ~~รวม logic การกรองสิทธิ์ไว้ใน `scopeOrdersQuery` (`backend/handlers/policy.go`) ใช้ร่วมกันทั้ง `ListOrders`, `SummaryReport` และ `GetSLAOverview` (แก้ `COALESCE(agencies.group_id::text, orders.group_id::text)`, คง `HEAD` ภายใต้ `agencies.group_id = *groupID`, และรวม `DRAFT` ใน `ListOrders`)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**18.3 จัดทำสคริปต์ตรวจสอบอัตโนมัติ (DB Ground-Truth vs API Reconciliation Script)**~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
  - [x] ~~สร้าง `scripts/audit-role-counts.mjs` (พร้อม `--selftest`) ทดสอบเทียบยอด API กับ PostgreSQL ครบ 7 บทบาท (`ADMIN`, `DIRECTOR`, `HEAD`, `CLERK`, `STAFF G1`, `STAFF G3`, `AGENCY`) ตลอดวงจร `BASELINE -> DRAFT -> RECEIVED -> ASSIGNED -> AUDITING -> SOFT_DELETE` ตรงกัน 100%~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**18.4 อัปเดตเอกสารหลังดำเนินการเสร็จ (ตาม Project Rule)**~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)

---

## ✅ Phase 19 (v0.53): Monthly Fiscal-Year Survey Report (STAFF & HEAD) + Excel Export — COMPLETE

- [x] ~~**19.1 Backend API `GET /api/reports/monthly-survey`** (`backend/handlers/reports.go`, `backend/main.go`) — สรุปรายเดือนปีงบประมาณ (ต.ค.–ก.ย.) แยก 13 ประเภทคำสั่ง + คำขอฯ + รายงานการประชุม (คำสั่ง/ราย) รองรับ scope `STAFF` (เฉพาะของตนเอง) และ `HEAD` (รวมกลุ่ม + สรุปรายเจ้าหน้าที่ในกลุ่ม)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**19.2 Frontend Page `/reports/monthly-survey`** (`src/app/(dashboard)/reports/monthly-survey/page.tsx`) & Sidebar Menu (`src/components/layout/sidebar.tsx`) — ตารางหัวคอลัมน์ 3 ชั้นตามแบบฟอร์มจริง พร้อมเลือกปีงบประมาณ, กรองประเภท, มุมมองรายเจ้าหน้าที่สำหรับ `HEAD` และส่งออก Excel (`.xlsx`)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**19.3 Build, test (`go test ./...`), rebuild `ocmdpt_api` Docker container, verify `/api/reports/monthly-survey` และอัปเดต `TASKLIST_TODO.md` + `CHANGELOG.md`**~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)

---

## ✅ Phase 20 (v0.54): Agency-Scoped Orders & Requests Survey Reports + Public Open Data API — COMPLETE

- [x] ~~**20.1 ขยาย Backend API `GET /api/reports/monthly-survey`** (`backend/handlers/reports.go`) — เพิ่ม `orderByAgency` (คำสั่งแยกตามพื้นที่รับผิดชอบ × 13 ประเภท), `requestMonths` (คำขอฯ แยกรายเดือน × ประเภทคำขอฯ), `requestByAgency` (คำขอฯ แยกตามพื้นที่รับผิดชอบ × ประเภทคำขอฯ) และตัวเลือก `groups` สำหรับ `DIRECTOR`/`ADMIN` โดยอ้างอิงสิทธิ์จาก `staff_agencies` และ `agencies.group_id`~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**20.2 ขยายหน้า `/reports/monthly-survey`** (`src/app/(dashboard)/reports/monthly-survey/page.tsx`) — เพิ่ม 4 แท็บรายงาน (`คำสั่ง · รายเดือน`, `คำสั่ง · แยกพื้นที่รับผิดชอบ`, `คำขอฯ · รายเดือน`, `คำขอฯ · แยกพื้นที่รับผิดชอบ`), ช่องค้นหาหน่วยงาน, ตัวกรองกลุ่มงานสำหรับ `DIRECTOR`/`ADMIN` และส่งออก Excel (`.xlsx`) ครบทุกชีท~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**20.3 ทดสอบ `go test ./...`, rebuild `ocmdpt_api` Docker container, ตรวจสอบสุขภาพระบบ และปิดงานใน `TASKLIST_TODO.md` + `CHANGELOG.md` (`v0.54`)**~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**20.4 Public Open Data / Data Governance API `GET /api/public/reports/monthly-survey`** (`backend/main.go`, `backend/handlers/reports.go`) — ส่งออกข้อมูลสรุปรวมแบบไม่ระบุตัวบุคคล (Zero PII: คำสั่งรายเดือน/แยกพื้นที่, คำขอฯ รายเดือน/แยกพื้นที่ + Open Data metadata) รองรับทั้ง `format=json` และ `format=csv`~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**20.5 ปรับการ์ดประเภทคำสั่ง 13 ประเภทบน `/dashboard` (`dashboard/page.tsx`) และตรวจรับระบบครบชุด** — นำคำว่า `ประเภทที่ 1–13` ออก, เพิ่มไอคอนประจำแต่ละประเภท (`ORDER_TYPE_ICONS`), ขยายฟอนต์เป็น `text-base`, และตรวจสอบ `pnpm exec tsc --noEmit` (0 errors), `pnpm lint` (0 errors), `go test ./...` ผ่านครบทั้งหมด~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**20.6 เปิดใช้ปุ่มสลับมุมมอง `Card Grid` / `Data Table` ในหน้า `/orders` สำหรับบทบาท `AGENCY`** (`src/app/(dashboard)/orders/page.tsx`) พร้อมซ่อนคอลัมน์ภายใน (`ผู้รับผิดชอบ / การดำเนินการ`) สำหรับ `AGENCY`~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)

---

## ✅ Phase 21 (v0.55): AGENCY `/orders` Initial Load & Auto-Filter / Default Filter Policy — COMPLETE

- [x] ~~**21.1 กำหนด Policy การซ่อน / Filter Out อัตโนมัติสำหรับ `AGENCY` บน `/orders`** — ซ่อนรายการสถานะ `PROPOSED` (เสนอ อ.ก.ค.ศ. แล้ว) โดยค่าเริ่มต้นเมื่อยังไม่ได้เลือกตัวกรองสถานะ พร้อมปุ่มสลับ `"แสดงทั้งหมด"` / `"ซ่อนรายการเสร็จสิ้น"`~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**21.2 ออกแบบและพัฒนา Initial Load / Default Filter Config** (`backend/handlers/orders.go` รองรับ `excludeStatus`, `src/app/(dashboard)/orders/page.tsx`, `src/lib/utils/orders-pagination.ts`)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**21.3 ทดสอบและอัปเดตเอกสาร (`tests/unit/orders-pagination.test.ts`, `TASKLIST_TODO.md`, `CHANGELOG.md`)**~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)

---

## ✅ Phase 22 (v0.55): `/orders` Skeleton Loading, Server-Side Pagination & Lazy Loading (All Roles) — COMPLETE

- [x] ~~**22.1 Backend Server-Side Pagination** (`backend/handlers/orders_pagination.go`, `backend/handlers/orders_pagination_test.go`, `backend/handlers/orders.go` — `ListOrders`) รองรับ `page`, `pageSize` / `limit` (default `24`, max `100`), `all=true`, `COUNT(*)`, และ `pagination` metadata แบบ backward-compatible~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**22.2 View-Aware Skeleton Loading** (`src/components/ui/skeleton.tsx` — `SkeletonOrderCardGrid` คู่กับ `SkeletonTable` ตาม `viewMode`)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**22.3 Page Pagination UI & Lazy Loading** (`src/app/(dashboard)/orders/page.tsx`) — แถบ Pagination Bar (`12`/`24`/`48`/`100`), `next/dynamic` สำหรับ `ConfirmationDialog` และ `ThaiDateRangePicker`, `contentVisibility: "auto"` บนการ์ด, และส่งออก Excel ครบทุกหน้าผ่าน `all=true`~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**22.4 ทดสอบประสิทธิภาพ & ปิดงานตาม Project Rule** (`go test -v ./...`, `pnpm test:unit` 36/36, `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm test:e2e` 5/5)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)

---

## ✅ Phase 23 (v0.56): ADMIN-Only Thai Swagger, File History Route & Dynamic Document-Term Notifications — COMPLETE

- [x] ~~**23.1 จำกัดสิทธิ์ Swagger เฉพาะผู้ดูแลระบบ (`ADMIN`) เท่านั้น** (`backend/main.go`, `src/proxy.ts`, `src/app/(dashboard)/admin/developer/swagger/page.tsx`) — บังคับ `middleware.Auth()` + `role == RoleAdmin` (401 เมื่อไม่ล็อกอิน, 403 สำหรับบทบาทอื่น, 200 เฉพาะ ADMIN) พร้อมจำกัดเส้นทาง `/swagger` และ `/admin/developer` ใน Next.js proxy~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**23.2 เพิ่มคำอธิบายภาษาไทยให้ Services (เน้น Report/Analytics) และชื่อฟิลด์ใน OpenAPI Schema** (`backend/handlers/swagger_types.go`, `reports.go`, `public_scorecard.go`, `analytics.go`, `orders_pagination.go`, `orders.go`, `auth.go`, `files.go`, `document_categories.go`) — เปลี่ยน `gin.H` ใน `publicScoreCard` เป็น typed structs (`scoreCardOverview`, `scoreCardCompare`) พร้อมคำอธิบายฟิลด์ภาษาไทย และเพิ่มแท็บ `"บริการรายงานและสถิติ (Reports)"` ในหน้า `/admin/developer/swagger`~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**23.3 เก็บงานค้างที่ชัดเจนจาก `project_versioning.md`** — ลงทะเบียน `GET /api/files/history/:orderId` ใน `backend/main.go`, เพิ่ม Swagger annotations ใน `backend/handlers/document_categories.go`, และปรับข้อความแจ้งเตือนใน `backend/handlers/orders.go` ให้ใช้ `documentTerm(order.DocumentCategory)` แทนคำว่า `"คำสั่ง"` แบบตายตัว (พร้อม unit test `orders_term_test.go`)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**23.4 Generate Swagger Docs (`backend/docs/*`), Rebuild Docker & Verify ครบชุด** — `swag init` ผ่าน, `go test -v ./...` ผ่าน, `pnpm test:unit` 37/37, `tsc` + `lint` + `build` (50/50) ผ่าน, ทดสอบ Swagger RBAC + Thai schema + `/api/files/history/:orderId` ผ่าน, `audit-role-counts.mjs` ตรง 100%, `pnpm test:e2e` 5/5 ผ่าน~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)

---

## ✅ Phase 24 (v0.57): Public Home Page Aggregate-Only Dimensions & Left App Drawer — COMPLETE

- [x] ~~**24.1 ซ่อนตาราง Drill-down บนหน้าแรก (`/`) และแสดงเฉพาะจำนวนตัวเลขสรุปในแต่ละมิติ** (`src/app/page.tsx`) — นำตาราง `Drill-down: รายการคำสั่งเชิงตรวจสอบ` (`/api/public/orders`) ออกทั้งหมด คงเฉพาะยอดรวมหลัก, Compare Mode, สัดส่วนตามสถานะ, แนวโน้มรายเดือน, สรุปแยกตามรูปแบบเอกสาร (`คำสั่ง`, `คำขอฯ`, `รายงานการประชุม`), แยกตาม 13 ประเภทคำสั่ง + ประเภทคำขอฯ จาก `/api/public/reports/monthly-survey` และดัชนีธรรมาภิบาล (รวมส่งออก CSV/XLSX)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**24.2 เพิ่ม Left App Drawer แสดงเมนูของ Webapp บนหน้าแรก** (`src/components/layout/PublicAppDrawer.tsx`, `src/app/page.tsx`) — รองรับทั้ง Desktop sticky collapsible drawer (ย่อ/ขยายได้) และ Mobile slide-over drawer พร้อม `useFocusTrap`, `Pure Light Theme`, และเมนูหลักครบทุกหมวด~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)

---

## ✅ Phase 25 (v0.58): Multi-Role RBAC (1 Person Holding Multiple Roles / Dual CLERK + STAFF) — COMPLETE

- [x] ~~**25.1 Backend Multi-Role Model, DB Migration & Middleware** (`backend/models/models.go`, `roles_test.go`, `backend/db/db.go`, `backend/middleware/auth.go`, `auth_roles_test.go`) — เพิ่ม `extra_roles` (JSONB) บน `User`, `AllRoles()` / `HasRole()`, JWT `roles[]` claim, `RequireRoles` แบบ multi-role, และ migration `migration_clerk_dual_staff_v1` เติม `["STAFF"]` ให้บัญชี `CLERK` ที่ใช้งานอยู่ (เช่น `@bunyaporn.b`)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**25.2 Backend Handlers Multi-Role** (`backend/handlers/auth.go`, `policy.go`, `orders.go`, `info_requests.go`, `reports.go`, `tasks.go`, `users.go`) — ส่ง `roles`/`extraRoles` ใน `Login`/`Me` (auto-refresh cookie เมื่อสิทธิ์เปลี่ยน), อนุญาตผู้ถือ `CLERK + STAFF` เข้าถึง `/api/tasks`, `/api/reports/monthly-survey`, ขอข้อมูลเพิ่มเติม, อัปเดตสถานะงานที่ได้รับมอบหมาย และรองรับ `extraRoles` ใน `POST/PUT /api/users`~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**25.3 Frontend Multi-Role Navigation, Profile, Orders & User Management UI** (`src/lib/constants/roles.ts`, `tests/unit/roles.test.ts`, `src/proxy.ts`, `AppShell.tsx`, `sidebar.tsx`, `profile/page.tsx`, `dashboard/page.tsx`, `orders/[id]/page.tsx`, `users/manage/page.tsx`, `users/manage/[id]/page.tsx`) — แสดงเมนูฝั่ง `STAFF` + `CLERK` ครบ, แสดง badge ครบทุกบทบาท, และเพิ่ม UI กำหนดหลายบทบาทในการจัดการผู้ใช้~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [x] ~~**25.4 ทดสอบครบชุด (`go test -v ./...`, `pnpm test:unit` 40/40, `tsc`, `lint`, `pnpm build`, Docker rebuild, `verify-multi-role.mjs`, `audit-role-counts.mjs`, `pnpm test:e2e` 5/5)~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)

---

## ✅ Phase 26 (v0.59) — สิทธิ์ ไฟล์ และการส่งหลายรายการ

- [x] ~~**P0 สิทธิ์หลายบทบาท** — ตรวจสิทธิ์และขอบเขตข้อมูลร่วมกันทั้งรายการ รายละเอียด ไฟล์ และรายงาน ทดสอบ HEAD ทั้งบทบาทหลักและเสริม เมื่อไม่มีกลุ่มต้องไม่เห็นข้อมูลผ่านสิทธิ์ HEAD และเมื่อสลับบทบาทหลักหรือย้ายกลุ่มต้องไม่ใช้สิทธิ์เดิม~~ — ✅ ดำเนินการแล้ว 2026-12-14 (branch: main)
- [x] ~~**P0 ป้องกันไฟล์สูญหาย** — ตรวจการอ้างอิงจากร่าง คำสั่ง ประวัติไฟล์ และคำตอบขอข้อมูลก่อนแสดงและก่อนลบ ป้องกันการผูกไฟล์ระหว่างลบ ทดสอบกู้สถานะและแจ้งผลรายไฟล์เมื่อเขียนฐานข้อมูลหรือประวัติไม่สำเร็จ~~ — ✅ ดำเนินการแล้ว 2026-12-14 (branch: main)
- [x] ~~**P0 ส่งหลายรายการซ้ำได้โดยไม่สร้างงานซ้ำ** — ใช้รหัสร่างเป็นกุญแจส่งทั้งชุดใน transaction เดียว ทดสอบรายการที่ 4 ผิดต้องย้อนทั้งชุด และส่งซ้ำพร้อมกัน 5 รายการต้องได้เลขเดิมทั้ง 5 เลข ไม่มีร่างค้าง~~ — ✅ ดำเนินการแล้ว 2026-12-14 (branch: main)
- [x] ~~**ตรวจรับ v0.59** — Go, Next build, TypeScript, unit 40/40, E2E 7/7, Swagger UI, Docker no-cache และทดสอบ audit ล้มเหลวใน PostgreSQL ชั่วคราว (lint 13 warnings, 0 errors)~~ — ✅ ดำเนินการแล้ว 2026-12-14 (branch: main)

## ✅ Phase 27 (v0.60) — Action Center และประวัติเรื่อง

- [x] ~~คิวงานตามสิทธิ์ 6 บทบาท แยกกลุ่ม หน่วยงาน และงานมอบหมาย ไม่ซ้ำนับ รองรับการแบ่งหน้า~~ — ✅ ดำเนินการแล้ว 2026-12-14 (branch: main)
- [x] ~~Action Center บน Dashboard กรองตามงานที่ต้องทำ พร้อมลิงก์เปิดคำสั่ง มอบหมาย และทำร่างต่อ~~ — ✅ ดำเนินการแล้ว 2026-12-14 (branch: main)
- [x] ~~รวมสถานะ คำขอข้อมูล คำตอบ และบันทึกในประวัติเดียวตามสิทธิ์~~ — ✅ ดำเนินการแล้ว 2026-12-14 (branch: main)
- [x] ~~ตรวจรับ API, Swagger, Docker, unit, E2E, TypeScript, lint, build~~ — ✅ ดำเนินการแล้ว 2026-12-14 (branch: main)

## ✅ Phase 28 (v0.61) — ตรวจสอบก่อนส่งและใบยืนยัน

- [x] ~~ตรวจความครบถ้วนรายชุดและนำไปยังช่องผิดพลาด แยกคำเตือนออกจากข้อผิดพลาด~~ — ✅ ดำเนินการแล้ว 2026-12-14 (branch: main)
- [x] ~~ตรวจเลขที่และวันที่ในหน่วยงานเดียวกันและไฟล์หลักซ้ำตามสิทธิ์ ทั้งในชุดและรายการก่อนหน้า~~ — ✅ ดำเนินการแล้ว 2026-12-14 (branch: main)
- [x] ~~ยืนยันก่อนส่ง ออก PDF ภาษาไทยพร้อมเลขติดตามและเวลาบันทึก รองรับหลายหน้า~~ — ✅ ดำเนินการแล้ว 2026-12-14 (branch: main)
- [x] ~~ตรวจรับ Go, Swagger, Docker, unit, E2E, TypeScript, lint, Next build และ PDF~~ — ✅ ดำเนินการแล้ว 2026-12-14 (branch: main)
- [x] ~~ซ่อนเมนูที่ต้องยืนยันตัวตนออกจาก App Drawer หน้าแรก (`/`) ใน `src/components/layout/PublicAppDrawer.tsx` คงเหลือเฉพาะ `แดชบอร์ดภายใน` ในหมวด `เมนูหลักของระบบ` และ `เอกสาร API (Swagger)` ในหมวด `รายงานและการจัดการ`~~ — ✅ ดำเนินการแล้ว 2026-12-14 (branch: main)
- [x] ~~แก้ไข `DownloadFile` (`backend/handlers/files.go`) ให้ fallback อ่านจาก `file_uploads.storage_path` อย่างปลอดภัย (ตรวจ containment + symlink ภายใน `uploads/` และไม่เสิร์ฟไฟล์ `PURGED`/`PURGING`/temp) พร้อม unit test `TestResolveUploadStoragePath` และ rebuild Docker เพื่อให้ PDFViewer แสดงไฟล์ของรายการ seeded ได้~~ — ✅ ดำเนินการแล้ว 2026-12-14 (branch: main)
- [x] ~~กำหนด `.nvmrc` (`24`), ปรับ `package.json` (`engines.node: ">=24 <25"`), ปรับ `Dockerfile` เป็น `node:24-alpine`, อัปเดต `README.md`, และ migrate สภาพแวดล้อมเครื่องเป็น Node.js `v24.24.0` พร้อมตรวจรับ `tsc`, `test:unit`, `lint`, `build`~~ — ✅ ดำเนินการแล้ว 2026-12-15 (branch: main)
- [x] ~~แยกผู้ใช้งานบทบาท `AGENCY` ออกจากกลุ่มงาน ก.ค.ศ. (`users.group_id = NULL`, ซ่อนช่อง/แท็บกลุ่มงานใน `/users/manage`), Soft Delete บัญชีทดสอบ/ตัวอย่าง (`เจ้าหน้าที่ทดสอบ ###`, `เจ้าหน้าที่ตรวจสอบ ###`) โดยระบุ `deleted_by_id` เป็น `ADMIN` + Audit Log และปรับ tagged `switch` ใน Go handlers~~ — ✅ ดำเนินการแล้ว 2026-12-15 (branch: main)
- [x] ~~ยกระดับความปลอดภัยตามประกาศ ThaiCERT / OWASP API Security Top 10 (2023): ป้องกัน SSRF ใน `SendWebhook` (`webhook.go` + `webhook_test.go`), เพิ่ม TTL cleanup + `AuthRateLimit()` ใน `ratelimit.go`, ตั้ง `SetTrustedProxies` ใน `main.go` และเปิดสิทธิ์ `HEAD`/`STAFF` จัดการ `AGENCY` ในพื้นที่ที่รับผิดชอบพร้อมปุ่ม Filter ใน `/users/manage`~~ — ✅ ดำเนินการแล้ว 2026-12-15 (branch: main)
- [x] ~~ปรับหน้า `/users/manage` สำหรับ `HEAD` (Scorecard Filter 2 ใบ: ในกลุ่ม vs `AGENCY` ในพื้นที่) และเปิดสิทธิ์เมนู/routing/multi-role ให้ `STAFF` และ `CLERK+STAFF` เห็นเฉพาะการ์ด `หน่วยงานในพื้นที่ที่รับผิดชอบ (AGENCY)` ที่ได้รับมอบหมาย (`<= HEAD`)~~ — ✅ ดำเนินการแล้ว 2026-12-15 (branch: main)

## 🎯 Next Actions

### Production Deployment & Pre-Go-Live Checklist (`NODE_ENV=production`)

> **หมายเหตุ:** รายการด้านล่างถูกผ่อนปรนไว้ชั่วคราวใน `NODE_ENV=development` เพื่อความสะดวกในการพัฒนาและทดสอบ **ต้องตรวจสอบและบังคับใช้ให้ครบก่อน Deploy ขึ้น Production จริงทุกครั้ง**

- [ ] **Environment & Secrets (`NODE_ENV=production`)** — ตั้ง `NODE_ENV=production` ใน `.env` เพื่อเปิด `gin.ReleaseMode`, `Secure` cookie (`access_token`, `refresh_token`), strict JWT/Encryption secret validation, Rate Limit ระดับ production (`5 req/s`, Auth `0.2 req/s`), และบังคับ `https://` ใน `SendWebhook`
- [ ] **Reverse Proxy / WAF & `SetTrustedProxies`** — กำหนด `r.SetTrustedProxies(...)` ใน `backend/main.go` ให้ตรงกับ IP ของ Reverse Proxy / WAF จริง (เพื่อไม่ให้ spoof `X-Forwarded-For`), ตั้ง `APP_URL` / `NEXT_PUBLIC_APP_URL` เป็นโดเมน HTTPS จริง, และบล็อกการเข้าถึง `/swagger/*` จากอินเทอร์เน็ตภายนอกที่ชั้น Proxy/WAF
- [ ] **Credentials & `must_change_password` Policy** — ยกเลิกรหัสผ่านทดสอบที่ใช้เหมือนกันช่วงพัฒนา โดยตั้งรหัสผ่านเฉพาะรายบัญชีหรือเปิด `must_change_password = true` สำหรับบัญชีที่ยังใช้รหัสผ่านเริ่มต้น (`ADMIN`, `HEAD`, `CLERK`, `STAFF`, `AGENCY`)
- [ ] **Node.js Runtime & Docker Image** — ตรวจสอบให้ server ใช้ Node.js v24 LTS ตาม `.nvmrc` (`>=24 <25`) และ rebuild Docker image (`docker compose build --no-cache api`)
- [x] ~~ตั้งค่า `GOMAXPROCS` ใช้ทุก core CPU ใน `backend/main.go`, ปรับ DB Pool (`DB_MAX_OPEN_CONNS`, `DB_MAX_IDLE_CONNS`, `DB_CONN_MAX_LIFETIME_MIN`, `DB_CONN_MAX_IDLE_TIME_MIN`) และ `RATE_LIMIT_RPS`/`RATE_LIMIT_BURST` ให้ปรับผ่าน env ได้, พร้อมเพิ่มสคริปต์ `scripts/benchmark-capacity.mjs`~~ — ✅ ดำเนินการแล้ว 2026-12-15 (branch: main)
- [x] ~~สร้าง Staging environment (`docker-compose.staging.yml`, `.env.staging.example`, `deploy/nginx/nginx.staging.conf`, `deploy/STAGING_AND_K6_GUIDE.md`) และชุดทดสอบประสิทธิภาพ k6 Load Test (`tests/load/api-load.js` พร้อม scripts ใน `package.json`) สำหรับเตรียมพร้อม Test Server & Production Server~~ — ✅ ดำเนินการแล้ว 2026-12-15 (branch: main)
- [x] ~~แยกโครงสร้าง Docker Compose (`deploy/docker/compose.base.yml` + overlays `compose.staging.yml`, `compose.test-server.yml`, `compose.prod.yml`), Nginx (`nginx.staging.conf`, `nginx.test.conf`, `nginx.prod.conf`) และ `.env.*.example` (`deploy/env/`) แยกตามสภาพแวดล้อม Staging / Test Server / Production พร้อม scripts ใน `package.json`~~ — ✅ ดำเนินการแล้ว 2026-12-15 (branch: main)
- [ ] **แยกโครงสร้าง Folder & Services สำหรับ Deploy ขึ้น Server (`ocmd-next/`)** — จัดแยกเป็น 3 โฟลเดอร์ย่อย/กลุ่มบริการหลัก:
  1. **Source Code (`backend/` + `frontend/`)**: แยกเก็บ Go API และ Next.js Frontend ให้ชัดเจน
  2. **Database Services**: แยกบริการฐานข้อมูล (PostgreSQL, volumes, backup, migration) สำหรับเตรียมความพร้อมขึ้น server
  3. **Edge, Cache & Queue Services**: แยกบริการ Reverse Proxy / Proxy / WAF, Redis (cache / rate-limit / session store) และ RabbitMQ (async job / webhook / notification queue) เป็นอีกกลุ่ม service แยกต่างหาก

### Backlog (Upcoming Features)

#### ข้อเสนอเพิ่มเติมหลัง v0.61 (2026-12-15 ยังไม่กำหนดรุ่น)

- [x] ~~เทียบกระบวนงานทั้ง 6 บทบาทกับงานล่าสุดและจัดลำดับข้อเสนอเพิ่มเติม~~ — ✅ ดำเนินการแล้ว 2026-12-15 (branch: main)
- [ ] **ก่อนเปิดใช้จริง — ทบทวนสิทธิ์เมื่อเปลี่ยนพื้นที่** ตรวจสิทธิ์ HEAD และ STAFF จากหน่วยงานที่รับผิดชอบปัจจุบัน ทดสอบย้ายพื้นที่ระหว่างใช้งาน ตรวจรายการ รายละเอียด การแก้บัญชี และประวัติผู้เปลี่ยน
- [ ] **AGENCY — เรียกใบยืนยันย้อนหลัง** เปิดจากประวัติการส่งด้วยสิทธิ์ปัจจุบัน คืนข้อมูล ณ วันส่งแม้แก้ไขเอกสารแล้ว และค้นผลได้เมื่อปิดหน้าจอระหว่างรอเลข
- [ ] **AGENCY และ CLERK — ป้องกันร่างถูกเขียนทับ** ตรวจรุ่นร่างก่อนบันทึกและส่ง ทดสอบสองแท็บ แสดงส่วนต่างและรักษาข้อมูลที่ยังไม่บันทึก
- [ ] **CLERK — กระทบยอดรับรายชุด** แสดงส่งแล้ว รับแล้ว และค้างรับรายรายการ พร้อมเหตุผลยืนยันรายการที่อาจซ้ำ
- [ ] **STAFF และ HEAD — ตรวจตามรุ่นเอกสาร** ผูกผลตรวจรายข้อกับรุ่นไฟล์และหน้าหลักฐาน เมื่อเปลี่ยนไฟล์ให้ทบทวนเฉพาะข้อที่เกี่ยวข้อง คงผลเดิมไว้ตรวจย้อนหลัง
- [ ] **HEAD — ส่งมอบงานเมื่อเปลี่ยนผู้รับผิดชอบ** ระบุผู้รับช่วง วันเริ่มและสิ้นสุด งานรอคำตอบ และกำหนดเดิม ตรวจว่าไม่มีงานไร้เจ้าของ
- [ ] **DIRECTOR — รายงานคุณภาพงาน** แสดงสัดส่วนเรื่องผ่านรอบแรก สาเหตุขอข้อมูลซ้ำ และจำนวนตัวอย่าง แยกประเภทเอกสารและช่วงเวลา
- [ ] **ADMIN — ซ้อมกู้คืนบน Staging** ตรวจคำสั่ง ไฟล์ และใบยืนยันจากชุดสำรองเดียวกัน พร้อมบันทึกเวลาที่ใช้และข้อมูลที่กู้คืนได้

#### ข้อเสนอปรับปรุงกระบวนงาน 6 บทบาท (2026-12-13 ยังไม่กำหนดรุ่น)

- [x] ~~ทบทวนขั้นตอนตั้งแต่ส่งเรื่องจนถึงเสนอ อ.ก.ค.ศ. และจัดลำดับข้อเสนอพร้อมเกณฑ์ตรวจรับ~~ — ✅ ดำเนินการแล้ว 2026-12-13 (branch: main)
- [ ] **P1 AGENCY และ CLERK** — ตรวจความครบถ้วนตามประเภทเอกสาร เตือนเลขที่/วันที่/หน่วยงานซ้ำในขอบเขตสิทธิ์ แสดงผลรับรายรายการและให้แก้เฉพาะรายการที่ติดปัญหา
- [ ] **P1 STAFF และ HEAD** — ให้ติดตามคำขอข้อมูลเป็นรายข้อ เชื่อมคำตอบกับไฟล์และหน้าเอกสาร แสดงงานรอรับเกินเกณฑ์และให้มอบหมายใหม่พร้อมเหตุผล โดยคงประวัติเดิม
- [ ] **P1 ผู้ใช้หลายบทบาทและ ADMIN** — แยกคิวงานธุรการกับงานตรวจโดยไม่ซ้ำนับคำสั่ง แสดงสิทธิ์และขอบเขตก่อนบันทึกการเปลี่ยนบทบาท พร้อมประวัติผู้เปลี่ยนและผลก่อน–หลัง
- [ ] **P2 DIRECTOR** — แยกเวลารอมอบหมาย รอรับงาน ตรวจ รออนุมัติ และรอหน่วยงานตอบจากประวัติเหตุการณ์ แสดงค่ามัธยฐานและ P90 พร้อมจำนวนตัวอย่าง ตรวจเทียบกับรายการจริงรวมกรณีขอข้อมูลหลายรอบ

#### งานที่รอกำหนดรายละเอียด

- [ ] **ส่งรายงานการประชุม (Meeting Minutes Submission)** — สำหรับบทบาท `AGENCY` (รอกำหนดรายละเอียดฟิลด์ข้อมูลที่ต้องบันทึก)
- [ ] **บัญชีแนบท้ายคำสั่งรายบุคคล + เชื่อมต่อ HRMS API + PDPA Compliance** *(Status: BACKLOG — รอระบบพัฒนา > 90% จึงเรียกใช้งาน)*
  - **AGENCY (`/orders/new`)**: สามารถสร้างบัญชีโปรไฟล์รายบุคคลเป็นบัญชีแนบท้ายคำสั่งตามประเภทคำสั่งได้ (แทนการระบุเพียงจำนวนราย) โดยเพิ่มได้ตามจำนวนที่ต้องการ
  - **HRMS API Integration**: ใช้เลขบัตรประจำตัวประชาชนเพื่อดึงข้อมูลจาก HRMS (ชื่อ-นามสกุล, ตำแหน่งปัจจุบัน, วิทยฐานะปัจจุบัน, เงินเดือนปัจจุบัน, สังกัดปัจจุบัน และข้อมูลการทำงานเบื้องต้น) พร้อมรองรับการดึงฟิลด์ที่เกี่ยวข้องตามแต่ละประเภทคำสั่ง (จะมี HRMS API สำหรับทดสอบในอนาคต)
  - **PDPA & Data Minimization**:
    - ใช้เลขบัตรประจำตัวประชาชนเพื่อ **verify ตัวตน** (ตรวจสอบความตรงกันของชื่อ-นามสกุล) โดยไม่จำเป็นต้องเก็บเลขบัตรจริงแบบ plaintext — รองรับการ `encode / encrypt / decrypt` เฉพาะกรณีที่เจ้าหน้าที่ (`STAFF`) จำเป็นต้องดู/ตรวจสอบ
    - กำหนดรหัสอ้างอิงแทนเลขบัตร (เช่น `TeacherCode`) เพื่อระบุตัวตน นับจำนวนราย (คน) และใช้เป็น Key ID สำหรับแลกเปลี่ยนข้อมูลระหว่าง oCMD กับ HRMS เท่านั้น
  - **STAFF / CLERK Access & PDPA Audit Log**:
    - `STAFF` สามารถเข้าถึงรายการบัญชีแนบท้ายของแต่ละคำสั่งเพื่อใช้ตรวจสอบตามประเภทคำสั่งและรายการคำสั่งได้
    - บันทึกประวัติการใช้งานข้อมูลส่วนบุคคล (PDPA Audit Log) ทุกครั้งที่ `STAFF` เปิดดู/ตรวจสอบคำสั่งหรือคำขอ และทุกครั้งที่ `CLERK` บันทึกหรือลงทะเบียนรับข้อมูลส่วนบุคคล

**Next Phase 8 Step: 8.3 (Accessibility P1) → 8.4 → 8.5 → 8.6 → 8.7**

---

**Version:** v0.58 (Phase 25 Complete)  
**Last Updated:** 2026-12-13 (branch: main)  
**Next Review:** Phase 8 / Backlog (Meeting Minutes & Attachment Individual Profiles + HRMS)
