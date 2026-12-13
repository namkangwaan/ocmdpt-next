# oCMD Platform — Master Task List

**Current Version:** v0.54  
**Last Updated:** 2026-12-13  
**Status:** Phase 20 Complete — Phase 18 Planned for Next Session

> **กฎการบันทึก Tasklist (บังคับสำหรับทุกงานต่อจากนี้):** ทุกครั้งที่มีการวิเคราะห์งานเพิ่มเติม (ขอบเขต ขั้นตอน รายละเอียด และงานย่อย) ให้แตก tasklist ลงในไฟล์นี้เสมอ เมื่อดำเนินการ task ใดเสร็จแล้ว ให้ติ๊กถูก ขีดฆ่า และระบุวันที่ + branch ตามรูปแบบ `- [x] ~~รายละเอียดงาน~~ — ✅ ดำเนินการแล้ว YYYY-MM-DD (branch: <branch>)` พร้อมอัปเดต `CHANGELOG.md` ทุกครั้ง

---

## ✅ Completed Phases Summary

| Phase       | Focus                     | Status          | Deliverables               |
| ----------- | ------------------------- | --------------- | -------------------------- |
| **Phase 5** | Design Audit (Page Files) | ✅ 100%         | 15 page files standardized |
| **Phase 6** | Design Audit (Components) | ✅ 100%         | 4 component files fixed    |
| **Phase 7** | Documentation & Analysis  | ✅ 100%         | 5 comprehensive docs       |
| **Phase 8** | Implementation & Testing  | 🔄 68% Complete | 17/25 tasks done           |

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

### 8.1: Accessibility Implementation (P0 Critical)

**Estimated: 8 hours | Priority: HIGH | WCAG Impact: +15 points**

- [ ] **Add Alt Text to Icons** (2 hours)
  - [ ] `pdf-advanced-viewer.tsx` — File upload icons
  - [ ] `file-upload.tsx` — All icon containers
  - [ ] `header.tsx` — Notification bell, search icon
  - [ ] `thai-date-picker.tsx` — Calendar icons, chevrons
  - [ ] All `Lucide` icon wrappers need `aria-label` or `aria-hidden`

- [ ] **Implement Focus Traps in Modals** (3 hours)
  - [ ] `confirmation-dialog.tsx` — Add focus trap hook
  - [ ] All admin page modals — Create reusable focus trap component
  - [ ] Test: Tab key cycles through focusable elements only
  - [ ] Test: Escape key closes modal

- [ ] **Add Skip Links** (1 hour)
  - [ ] `src/app/(dashboard)/layout.tsx` — Add skip to main content link
  - [ ] `src/app/layout.tsx` — Add skip to navigation link
  - [ ] Style: Visible on focus only (sr-only + focus:not-sr-only)

- [ ] **Fix Color Contrast** (2 hours)
  - [ ] Warning badges: `bg-amber-100 text-amber-700` → `bg-amber-200 text-amber-800`
  - [ ] Success badges with borders: Add `border border-emerald-300`
  - [ ] Verify all text meets 4.5:1 ratio (AA)

---

### 8.2: Performance Implementation

**Estimated: 2 hours | Priority: HIGH | Bundle Impact: -50%**

- [ ] **Dynamic Imports for Heavy Components** (1 hour)
  - [ ] `pdf-advanced-viewer.tsx` — Lazy load with `dynamic()`
  - [ ] Chart components in `dashboard/page.tsx` — Lazy load recharts
  - [ ] Export functions — Lazy load xlsx/docxtemplater

- [ ] **Add Skeleton Loaders** (30 min)
  - [ ] PDF viewer loading state
  - [ ] Chart loading states
  - [ ] Table/data loading states

- [ ] **Code Splitting Verification** (30 min)
  - [ ] Run `pnpm build` and analyze chunks
  - [ ] Verify route-based splitting is working
  - [ ] Check bundle size reduction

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
| 8.3 Accessibility P1  | 4      | 4         | 0           | 0       | 100%     |
| 8.4 Mobile Testing    | 3      | 3         | 0           | 0       | 100%     |
| 8.5 Cross-Browser     | 3      | 3         | 0           | 0       | 100%     |
| 8.6 UAT               | 4      | 4         | 0           | 0       | 100%     |
| 8.7 Production Deploy | 4      | 4         | 0           | 0       | 100%     |
| **TOTAL**             | **25** | **25**    | **0**       | **0**   | **100%** |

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

## 📋 Phase 18 (Planned — Next Session): Role-Based DB Count Audit & Dashboard Fiscal Year Reconciliation

**เป้าหมาย:** ตรวจสอบและแก้ไขความถูกต้องของจำนวนคำสั่ง / จำนวนรายที่แสดงในหน้า `/dashboard`, `/orders` และ `/reports/*` เทียบกับฐานข้อมูล PostgreSQL จริงตามสิทธิ์ของผู้ใช้งานแต่ละบทบาท (`AGENCY`, `CLERK`, `STAFF` โดยเฉพาะ Group 3, `HEAD`, `DIRECTOR`, `ADMIN`)

- [ ] **18.1 แก้ไขการคำนวณปีงบประมาณไทย (Root Cause ที่ทำให้ `/dashboard` ขึ้น 0 รายการ)**
  - [ ] เปลี่ยน `src/app/(dashboard)/dashboard/page.tsx` (lines 309, 515) จาก `new Date().getFullYear() + 543` มาใช้ `getFiscalYear(new Date())` จาก `src/lib/constants/fiscal-year.ts` (วันที่ 13 ธ.ค. 2569 = ปีงบประมาณ `2570` ไม่ใช่ `2569`)
  - [ ] ตรวจสอบและแก้ค่า default ปีงบประมาณใน `backend/handlers/reports.go` (`SummaryReport`) และหน้า `src/app/(dashboard)/reports/summary/page.tsx` ให้คำนวณปีงบประมาณไทยตรงกัน (`เดือน >= ต.ค. → year + 544`, นอกนั้น `year + 543`)
  - [ ] พิจารณาเพิ่มตัวเลือกสลับปีงบประมาณ หรือช่วงเวลา (`ทั้งหมด / ปีงบประมาณปัจจุบัน`) บน `/dashboard` เพื่อไม่ให้ข้อมูลข้ามปีงบประมาณหายจากสายตาโดยไม่ตั้งใจ
- [ ] **18.2 ตรวจสอบความสอดคล้องของ Scoping Query ระหว่าง `/api/orders` กับ `/api/reports/summary` และ `/api/orders/sla`**
  - [ ] ตรวจเทียบเงื่อนไข `WHERE` ใน `ListOrders` (`backend/handlers/orders.go`) กับ `scopeSummaryQuery` (`backend/handlers/reports.go`) และ `GetSLAOverview` สำหรับทุกบทบาท:
    - `AGENCY`: `orders.unit_id = *agencyID` (ตรวจทั้ง `orders` และ `order_drafts`)
    - `CLERK`: ตรวจ `orders.group_id = *groupID` เทียบ `agencies.group_id = *groupID` และ `orders.created_by_id = userID` (รวมกรณีหน่วยงานที่ย้ายกลุ่มหรือ `orders.group_id` เป็น NULL)
    - `STAFF` (รวม Group 3 และกรณี `hasClerkPrivilege`): ตรวจยอดรวมของกลุ่ม, ยอดรอลงทะเบียนรับ (`DRAFT`), ยอดลงทะเบียนรับแล้ว (`RECEIVED`+), และยอด `myAssigned` (`assigned_to_id = userID`)
    - `HEAD`: ตรวจ `agencies.group_id = *groupID`, ยอดรอลงทะเบียนรับ/ลงทะเบียนรับแล้ว, และตาราง `byStaff` (จำนวนคำสั่ง + จำนวนรายแยกตามสถานะของเจ้าหน้าที่แต่ละคนในกลุ่ม)
    - `DIRECTOR` / `ADMIN`: ตรวจยอดรวมทั้งระบบ, ยอดแยกตามกลุ่มงาน (`byGroup`), และกลุ่มหน่วยงานที่ยังไม่ได้ผูกกลุ่ม (`group_id IS NULL` — 78 หน่วยงานในฐานข้อมูลปัจจุบัน)
- [ ] **18.3 จัดทำสคริปต์ตรวจสอบอัตโนมัติ (DB Ground-Truth vs API Reconciliation Script)**
  - [ ] สร้างสคริปต์ตรวจสอบที่ login ด้วยบัญชีตัวแทนของแต่ละบทบาท (`AGENCY`, `CLERK`, `STAFF` Group 3, `HEAD`, `DIRECTOR`) เรียก `GET /api/orders` และ `GET /api/reports/summary` แล้วเทียบจำนวนคำสั่ง (`count`) และจำนวนราย (`SUM(person_count)`) แยกตามสถานะกับ SQL query ตรงบน PostgreSQL (`ocmdpt_db`)
  - [ ] ยืนยันผลความถูกต้องครบ 100% ทุกบทบาททั้งก่อนและหลังการกด `ยืนยันลงทะเบียนรับหนังสือ` (`DRAFT` → `RECEIVED`), การมอบหมายงาน (`assigned_to_id`), และการเปลี่ยนสถานะ
- [ ] **18.4 อัปเดตเอกสารหลังดำเนินการเสร็จ (ตาม Project Rule)**
  - [ ] ขีดฆ่า task ที่เสร็จใน `TASKLIST_TODO.md` พร้อมระบุวันที่และ branch (`- [x] ~~...~~ — ✅ ดำเนินการแล้ว YYYY-MM-DD (branch: <branch>)`)
  - [ ] อัปเดต `CHANGELOG.md`, `project_versioning.md`, `MEMORY.md`, `GEMINI.md` และ `README.md`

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

## 📋 Phase 21 (Planned): AGENCY `/orders` Initial Load & Auto-Filter / Default Filter Policy

**เป้าหมาย:** กำหนดกติกาและค่าเริ่มต้น (Default Filter / Initial Load Config) สำหรับหน้า `/orders` ของบทบาท `AGENCY` ว่ารายการคำสั่งที่ส่งเข้าระบบแล้วจะถูกซ่อนหรือ filter out ออกโดยอัตโนมัติเมื่อถึงสถานะใด หรือเงื่อนไขใด เพื่อไม่ให้รายการสะสมจนใช้งานช้าหรือสับสน

- [ ] **21.1 กำหนด Policy การซ่อน / Filter Out อัตโนมัติสำหรับ `AGENCY` บน `/orders`**
  - [ ] ระบุสถานะที่ควรซ่อนออกจากการโหลดเริ่มต้น (เช่น สถานะ `PROPOSED` ที่เสนอ อ.ก.ค.ศ. เสร็จสิ้นแล้ว หรือรายการที่ปิดงานเกิน X วัน / ข้ามปีงบประมาณ) เทียบกับสถานะที่ต้องแสดงเสมอ (`DRAFT`, `RECEIVED`, `AUDITING`, `REQUESTING_INFO`, `INFO_RECEIVED`)
  - [ ] ตัดสินใจว่าจะตั้งเป็นค่า default filter แบบผู้ใช้กดสลับดู "แสดงรายการที่เสร็จสิ้นแล้ว" ได้ หรือให้แอดมินตั้งค่า Default Filter Config ได้จาก `/admin/settings`
- [ ] **21.2 ออกแบบและพัฒนา Initial Load / Default Filter Config (Frontend & Backend)**
  - [ ] เพิ่ม default status/period filter บน `/orders` สำหรับ `AGENCY` พร้อมป้ายบอกชัดเจนว่ามีตัวกรองอัตโนมัติทำงานอยู่และปุ่ม "แสดงทั้งหมด"
  - [ ] เพิ่ม pagination / lazy load หรือ server-side default limit หากจำนวนรายการต่อหน่วยงานเพิ่มขึ้นในอนาคต
- [ ] **21.3 ทดสอบและอัปเดตเอกสาร (`TASKLIST_TODO.md`, `CHANGELOG.md`)**

---

## 📋 Phase 22 (Planned): `/orders` Skeleton Loading, Server-Side Pagination & Lazy Loading (All Roles)

**เป้าหมาย:** เพิ่มประสิทธิภาพและความลื่นไหลในการโหลดหน้า `/orders` สำหรับทุกบทบาท (`AGENCY`, `CLERK`, `STAFF`, `HEAD`, `DIRECTOR`, `ADMIN`) เมื่อปริมาณข้อมูลคำสั่งเพิ่มสูงขึ้น รองรับทั้งมุมมอง `Card Grid` และ `Data Table`

- [ ] **22.1 Backend Server-Side Pagination (`backend/handlers/orders.go` — `ListOrders`)**
  - [ ] เพิ่ม query parameters `page` (default `1`), `pageSize` / `limit` (default `24`, max `100`; และโหมด `all=true` หรือ dedicated export สำหรับส่งออก Excel เฉพาะกรณีที่ร้องขอ)
  - [ ] แยกนับยอดรวม `total` (`COUNT(*)`) จาก query ที่ผ่านเงื่อนไขสิทธิ์และตัวกรองเดียวกันก่อนใส่ `OFFSET` / `LIMIT`
  - [ ] คืน metadata การแบ่งหน้าใน response (`pagination: { page, pageSize, total, totalPages, hasNext, hasPrev }`) โดยยังคงโครงสร้าง `data: [...]` แบบ backward-compatible กับผู้เรียกเดิม (เช่น `/dashboard` ของ AGENCY หรือ E2E tests)
- [ ] **22.2 View-Aware Skeleton Loading (`src/components/ui/skeleton.tsx`, `src/app/(dashboard)/orders/page.tsx`)**
  - [ ] สร้าง `SkeletonOrderCardGrid` ให้ตรงกับเลย์เอาต์การ์ด 1/2/3 คอลัมน์ของ `/orders` (badge, title, 2×2 metadata grid, footer) และใช้คู่กับ `SkeletonTable` ตาม `viewMode` (`grid` ↔ `table`)
  - [ ] แสดง skeleton state ที่ลื่นไหลทั้งตอน initial load, ตอนเปลี่ยนหน้า (pagination), และตอนปรับตัวกรอง/ค้นหา โดยป้องกัน layout shift (CLS)
- [ ] **22.3 Page Pagination UI & Lazy Loading (`src/app/(dashboard)/orders/page.tsx`)**
  - [ ] เพิ่มแถบ **Pagination Bar** สำหรับทุกบทบาท: แสดงช่วงรายการ (`แสดง 1–24 จาก 830 รายการ`), ปุ่ม ย้อนกลับ / เลขหน้า / ถัดไป, และตัวเลือกจำนวนรายการต่อหน้า (`12`, `24`, `48`, `100` รายการ) พร้อมรีเซ็ตกลับหน้า `1` อัตโนมัติเมื่อเปลี่ยนคำค้นหาหรือตัวกรอง
  - [ ] เพิ่ม **Lazy Loading**:
    - รองรับการโหลดข้อมูลแบบค่อยเป็นค่อยไป (`IntersectionObserver` / progressive load หรือโหมด "โหลดเพิ่ม" ในมุมมอง Card Grid + `content-visibility: auto` สำหรับรายการจำนวนมาก)
    - ใช้ `dynamic()` lazy-load คอมโพเนนต์หนักที่ไม่จำเป็นต้องโหลดทันที (เช่น `ConfirmationDialog`, `ThaiDateRangePicker` ในแผงตัวกรองที่พับอยู่) และคง dynamic `import("xlsx")` เฉพาะเมื่อกดส่งออก Excel
  - [ ] ตรวจสอบปุ่ม **ส่งออก Excel** ให้รองรับการส่งออกข้อมูลตามตัวกรองครบถ้วนแม้เปิดใช้ pagination
- [ ] **22.4 ทดสอบประสิทธิภาพ & ปิดงานตาม Project Rule**
  - [ ] ทดสอบกับข้อมูล seed >830 รายการครบทุกบทบาท (`AGENCY`, `CLERK`, `STAFF`, `HEAD`, `DIRECTOR`, `ADMIN`) ทั้งมุมมอง `Card Grid` และ `Data Table`
  - [ ] รัน `go test ./...`, `pnpm exec tsc --noEmit`, `pnpm lint`, ขีดฆ่า task ใน `TASKLIST_TODO.md` พร้อมวันที่และ branch และอัปเดต `CHANGELOG.md`

---

## 🎯 Next Actions

### Backlog (Upcoming Features)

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

**Start with 8.1 (Accessibility P0):**

1. Add alt text to all icons
2. Implement focus traps in modals
3. Add skip links to layouts
4. Fix color contrast issues

**Then 8.2 (Performance):**

1. Add dynamic imports
2. Lazy load heavy components
3. Verify bundle reduction

**Then continue through 8.3 → 8.4 → 8.5 → 8.6 → 8.7**

---

**Version:** v0.54 (Phase 20 Complete)  
**Last Updated:** 2026-12-13 (branch: main)  
**Next Review:** Phase 18 (Role-Based DB Count Audit)
