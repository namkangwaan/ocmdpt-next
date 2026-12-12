# oCMD-Next Vivid Ops UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ยกระดับ Frontend ของ `D:\src\ocmdpt-next` ให้ใช้ Theme (Vivid Ops), Layout (`AppShell`), ชุด UI Components ทั้งหมด และขีดความสามารถฝั่งหน้าบ้านเหมือน `d:\src\registration-document-command` โดยคงข้อมูลและฟิลด์ทั้งหมดของ `ocmdpt-next` ไว้ครบถ้วน

**Architecture:** ปรับ Design Tokens ใน `globals.css` และ `layout.tsx` เป็นชั้นฐานก่อน จากนั้นสร้าง/นำเข้าชุด UI Primitives, `AppShell` และคอมโพเนนต์ข้อมูล/เวิร์กโฟลว์ แล้วจึงย้ายหน้าจอ Auth และ Dashboard ทั้งหมดมาใช้คอมโพเนนต์ชุดใหม่โดยเชื่อมกับ `ocmdpt_api` เดิม และบันทึกช่องว่างฝั่ง Backend แยกไว้

**Tech Stack:** Next.js 16.2.2, React 19, Tailwind CSS 4, TypeScript, Zustand, `lucide-react`, `recharts`, `@fontsource/noto-sans-thai-looped`

**Spec:** `D:\src\ocmdpt-next\docs\plans\2026-12-03-vivid-ops-ui-redesign-design.md`

## Global Constraints

- Light mode only (`color-scheme: light`); ห้ามเพิ่ม dark mode variants
- Font: `Noto Sans Thai Looped` self-hosted ผ่าน `@fontsource/noto-sans-thai-looped` (ห้ามใช้ Google Fonts CDN)
- Vivid Ops Palette: background `#f3f5f8`, ink `#1b2540`, primary `#e8843a` (foreground `#1b2540`), accent-teal `#1d7c78` (foreground `#ffffff`), accent-yellow `#ebc94a` (foreground `#1b2540`), seal `#8c1d18`, border `#e2e6ed`
- WCAG AA 4.5:1 contrast: ห้ามใช้ `opacity` ลดความเข้มตัวอักษรบนพื้นสีเข้ม/ส้ม/เหลือง/teal
- No glassmorphism or gradients; ใช้พื้นผิวเรียบและเส้นขอบ `1px solid #e2e6ed`
- Preserve all data elements designed in `ocmdpt-next` without hiding any fields or columns
- All state-changing fetches to `ocmdpt_api` must preserve `X-Requested-With: XMLHttpRequest` and HttpOnly cookies

## Review Focus

- Token compatibility: คอมโพเนนต์เดิมใน `ocmdpt-next` ที่อ้างอิง `bg-primary-600`, `bg-surface`, `text-primary` ต้องไม่พังหรือสีกลืนจนอ่านไม่ออกระหว่าง migrate
- Contrast on colored buttons/badges: ปุ่มสีส้ม `#e8843a` และเหลือง `#ebc94a` ต้องใช้ตัวอักษร `#1b2540` ส่วนสี teal `#1d7c78` ต้องใช้ตัวอักษร `#ffffff`
- Thai typography & table density: ตารางข้อมูลที่มีหลายคอลัมน์จาก `ocmdpt-next` ต้องไม่ล้นหรือตัดข้อมูลทิ้งบนจอ desktop 1280px+ และต้อง scroll แนวนอนได้สะอาดบนจอเล็ก
- Session & Unsaved-changes safety: หน้าสร้าง/แก้ไขคำสั่ง (`/orders/new`, `/orders/[id]`) ต้องมี unsaved-changes guard และ session warning ทำงานได้จริง
- Backend gap isolation: หากฟีเจอร์ใดจากต้นแบบยังไม่มี API รองรับใน `ocmdpt_api` ต้อง fallback อย่างปลอดภัยและบันทึกไว้ในรายงาน backend gaps โดยไม่ทำให้หน้าพัง

---

### Task 1: Vivid Ops Design Tokens & Self-Hosted Font

**Files:**
- Modify: `D:\src\ocmdpt-next\package.json`
- Modify: `D:\src\ocmdpt-next\src\app\globals.css`
- Modify: `D:\src\ocmdpt-next\src\app\layout.tsx`

**Interfaces:**
- Produces: CSS theme tokens (`--color-background`, `--color-foreground`, `--color-ink`, `--color-paper`, `--color-primary`, `--color-accent-teal`, `--color-accent-yellow`, `--color-seal`, `--color-border`, `--color-on-ink-muted`, `--color-on-ink-subtle`), `@media print` A4 rules, self-hosted `Noto Sans Thai Looped`.

- [ ] **Step 1: Install `@fontsource/noto-sans-thai-looped` in `D:\src\ocmdpt-next`**
  Run: `pnpm add @fontsource/noto-sans-thai-looped` (outside sandbox on Windows per pnpm rule)
- [ ] **Step 2: Update `D:\src\ocmdpt-next\src\app\globals.css`**
  นำเข้า `@theme` tokens ของ Vivid Ops จาก `d:\src\registration-document-command\src\app\globals.css`, ตั้งค่า `body` ใช้ `'Noto Sans Thai Looped', Tahoma, sans-serif`, `font-size: 16px`, `line-height: 1.6`, `.tabular-nums`, `@media print`, และคง alias ที่จำเป็นสำหรับ class เดิมของ `ocmdpt-next` (`--color-surface: #f3f5f8`)
- [ ] **Step 3: Update `D:\src\ocmdpt-next\src\app\layout.tsx`**
  ลบ `next/font/google` CDN imports ออก, import `@fontsource/noto-sans-thai-looped/400.css`, `500.css`, `600.css`, `700.css`, ตั้ง `viewport.themeColor` เป็น `#1b2540`
- [ ] **Step 4: Verify TypeScript & Build**
  Run: `pnpm exec tsc --noEmit` in `D:\src\ocmdpt-next`
  Expected: PASS with 0 errors

---

### Task 2: Core UI Primitives & Feedback Components

**Files:**
- Modify/Create in `D:\src\ocmdpt-next\src\components\ui\`:
  - `button.tsx`, `input.tsx`, `label.tsx`, `badge.tsx`, `confirmation-dialog.tsx`, `empty-state.tsx`, `skeleton.tsx`
- Create in `D:\src\ocmdpt-next\src\components\`:
  - `Card.tsx`, `PageHeader.tsx`, `PageAlert.tsx`, `FormField.tsx`, `NativeSelect.tsx`, `Toast.tsx`

**Interfaces:**
- Produces: `Button`, `Input`, `Label`, `Card`, `PageHeader`, `PageAlert`, `FormField`, `NativeSelect`, `ToastProvider` / `useToast`

- [ ] **Step 1: Port `button.tsx`, `input.tsx`, `label.tsx` from `registration-document-command`**
  รองรับ variants ของ Vivid Ops (`default` สีส้มตัวอักษร ink, `teal`, `outline`, `ghost`, `destructive`) โดยคง prop compatibility ที่หน้าเดิมใน `ocmdpt-next` ใช้อยู่
- [ ] **Step 2: Port `Card.tsx`, `PageHeader.tsx`, `PageAlert.tsx`, `FormField.tsx`, `NativeSelect.tsx`, `Toast.tsx`**
  ใช้พื้นผิวขาว ขอบ `1px solid #e2e6ed` ไม่มี glassmorphism หรือเงาฟุ้ง
- [ ] **Step 3: Restyle `badge.tsx`, `confirmation-dialog.tsx`, `empty-state.tsx`, `skeleton.tsx`**
  ปรับสี badge สถานะทั้งหมดให้ผ่าน WCAG AA 4.5:1 และใช้ขอบคมแบบ Vivid Ops
- [ ] **Step 4: Verify TypeScript**
  Run: `pnpm exec tsc --noEmit`
  Expected: PASS with 0 errors

---

### Task 3: AppShell, Navigation, NotificationBell, SessionWarning & Guards

**Files:**
- Create: `D:\src\ocmdpt-next\src\components\layout\AppShell.tsx`
- Create: `D:\src\ocmdpt-next\src\components\NotificationBell.tsx`
- Create: `D:\src\ocmdpt-next\src\components\SessionWarning.tsx`
- Create: `D:\src\ocmdpt-next\src\components\ChunkReloadGuard.tsx`
- Create: `D:\src\ocmdpt-next\src\hooks\useUnsavedChangesGuard.ts`
- Modify: `D:\src\ocmdpt-next\src\app\(dashboard)\layout.tsx`
- Modify: `D:\src\ocmdpt-next\src\components\layout\sidebar.tsx` (or delegate to `AppShell`)

**Interfaces:**
- Consumes: `useAuthStore`, `useNotificationStore` in `ocmdpt-next`
- Produces: `AppShell` with Topbar (`bg-ink` `72px`), Audit notice banner (`bg-[#fef9e7]`), Left Sidebar (`NAV_SECTIONS` ครบทุกเมนูและบทบาทของ `ocmdpt-next`), User dropdown (`/profile`, `/docs`, logout), `NotificationBell`, `SessionWarning`, `ChunkReloadGuard`

- [ ] **Step 1: Build `AppShell.tsx` matching `registration-document-command/src/components/AppShell.tsx`**
  แสดงตราและชื่อระบบ `oCMD · สำนักงาน ก.ค.ศ.`, ปีงบประมาณ (พ.ศ.), ปุ่ม `คู่มือ` (`/docs`), `NotificationBell`, เมนูผู้ใช้ + บทบาท, แถบแจ้งเตือน Audit, และ Sidebar เมนูหลักทั้งหมดของ `ocmdpt-next`
- [ ] **Step 2: Port `NotificationBell.tsx`, `SessionWarning.tsx`, `ChunkReloadGuard.tsx`, `useUnsavedChangesGuard.ts`**
  เชื่อม `NotificationBell` เข้ากับ `useNotificationStore` / API ของ `ocmdpt-next`
- [ ] **Step 3: Update `D:\src\ocmdpt-next\src\app\(dashboard)\layout.tsx`**
  ครอบด้วย `AppShell`, `SessionWarning`, `ChunkReloadGuard`, `Toast`
- [ ] **Step 4: Verify TypeScript**
  Run: `pnpm exec tsc --noEmit`
  Expected: PASS with 0 errors

---

### Task 4: Auth Pages Redesign (`/(auth)/*`)

**Files:**
- Modify: `D:\src\ocmdpt-next\src\app\(auth)\layout.tsx`
- Modify: `D:\src\ocmdpt-next\src\app\(auth)\login\page.tsx`
- Modify: `D:\src\ocmdpt-next\src\app\(auth)\forgot-password\page.tsx`
- Modify: `D:\src\ocmdpt-next\src\app\(auth)\reset-password\page.tsx`
- Modify: `D:\src\ocmdpt-next\src\app\(auth)\force-change-password\page.tsx`

- [ ] **Step 1: Redesign `(auth)/login/page.tsx` and `(auth)/layout.tsx`**
  ปรับเป็น layout สองคอลัมน์เหมือน `registration-document-command/src/app/login/page.tsx` (ซ้าย: พื้น `paper` + ตรา + ชื่อระบบ + คำอธิบาย, ขวา: การ์ดขาวขอบคม + ฟอร์มชื่อผู้ใช้/รหัสผ่าน + ปุ่มส้ม `#e8843a` + ลิงก์ลืมรหัสผ่าน) โดยคง API call `/api/auth/login` และ CSRF/cookie logic ของ `ocmdpt-next`
- [ ] **Step 2: Restyle `forgot-password`, `reset-password`, `force-change-password`**
  ใช้ layout และฟอร์มสไตล์เดียวกัน
- [ ] **Step 3: Verify TypeScript**
  Run: `pnpm exec tsc --noEmit`
  Expected: PASS with 0 errors

---

### Task 5: Data & Workflow Components

**Files:**
- Create in `D:\src\ocmdpt-next\src\components\`:
  - `DataTable.tsx`, `StageStepper.tsx`, `ReviewTimeline.tsx`, `GroupKanban.tsx`, `DashboardFilterBar.tsx`, `DashboardCharts.tsx`, `AgencyCombobox.tsx`, `UploadFileZone.tsx`
- Modify in `D:\src\ocmdpt-next\src\components\ui\`:
  - `thai-date-picker.tsx`, `pdf-advanced-viewer.tsx`, `pii-field.tsx`, `file-upload.tsx`

- [ ] **Step 1: Port `DataTable.tsx`, `StageStepper.tsx`, `ReviewTimeline.tsx`, `GroupKanban.tsx`**
  รองรับ pipeline statuses ของ `ocmdpt-next` (`RECEIVED`, `AUDITING`, `AUDIT_FINISHED`, `REQUESTING_INFO`, `INFO_RECEIVED`, `WAITING_APPROVAL`, `PROPOSED`)
- [ ] **Step 2: Port `DashboardFilterBar.tsx`, `DashboardCharts.tsx`, `AgencyCombobox.tsx`, `UploadFileZone.tsx`**
- [ ] **Step 3: Restyle `thai-date-picker.tsx`, `pdf-advanced-viewer.tsx`, `pii-field.tsx`**
  ปรับขอบ, สีพื้น, ปุ่มควบคุม และคอนทราสต์ให้เป็น Vivid Ops โดยคงฟังก์ชันดู PDF และ PII masking ครบถ้วน
- [ ] **Step 4: Verify TypeScript**
  Run: `pnpm exec tsc --noEmit`
  Expected: PASS with 0 errors

---

### Task 6: Core Operational Pages (`/dashboard`, `/orders/*`, `/assignments`, `/tasks/*`)

**Files:**
- Modify: `D:\src\ocmdpt-next\src\app\(dashboard)\dashboard\page.tsx`
- Modify: `D:\src\ocmdpt-next\src\app\(dashboard)\orders\page.tsx`
- Modify: `D:\src\ocmdpt-next\src\app\(dashboard)\orders\new\page.tsx`
- Modify: `D:\src\ocmdpt-next\src\app\(dashboard)\orders\[id]\page.tsx`
- Modify: `D:\src\ocmdpt-next\src\app\(dashboard)\assignments\page.tsx`
- Modify: `D:\src\ocmdpt-next\src\app\(dashboard)\tasks\page.tsx`
- Modify: `D:\src\ocmdpt-next\src\app\(dashboard)\tasks\calendar\page.tsx`

- [ ] **Step 1: Migrate `/dashboard` to `PageHeader` + `DashboardFilterBar` + `Card` + `DashboardCharts`**
  แสดง metric cards และกราฟทั้งหมดที่ `ocmdpt-next` มีอยู่ครบถ้วน
- [ ] **Step 2: Migrate `/orders`, `/orders/new`, `/orders/[id]`**
  ใช้ `DataTable`, `StageStepper`, `ReviewTimeline`, `ThaiDatePicker`, `UploadFileZone`, `PdfAdvancedViewer`, `useUnsavedChangesGuard` โดยแสดงฟิลด์คำสั่งและประวัติครบทุกฟิลด์
- [ ] **Step 3: Migrate `/assignments` and `/tasks` + `/tasks/calendar`**
  รองรับมุมมองตาราง (`DataTable`) และบอร์ด (`GroupKanban`) ตามบทบาท
- [ ] **Step 4: Verify TypeScript**
  Run: `pnpm exec tsc --noEmit`
  Expected: PASS with 0 errors

---

### Task 7: Reports, Users, Admin, Feedback, Profile & In-App Docs (`/docs`)

**Files:**
- Modify: `D:\src\ocmdpt-next\src\app\(dashboard)\reports\**`
- Modify: `D:\src\ocmdpt-next\src\app\(dashboard)\users\**`
- Modify: `D:\src\ocmdpt-next\src\app\(dashboard)\admin\**`
- Modify: `D:\src\ocmdpt-next\src\app\(dashboard)\feedback\page.tsx`
- Modify: `D:\src\ocmdpt-next\src\app\(dashboard)\profile\page.tsx`
- Create: `D:\src\ocmdpt-next\src\app\(dashboard)\docs\page.tsx` (คู่มือการใช้งานระบบในแอป)

- [ ] **Step 1: Migrate `/reports/*` (`page.tsx`, `progress`, `statistics`, `summary`)**
  ใช้ `PageHeader`, `Card`, `DataTable`, `DashboardCharts`, และ `@media print` A4-ready
- [ ] **Step 2: Migrate `/users/*` and `/admin/*`**
  ใช้ `PageHeader`, `Card`, `DataTable`, แท็บสไตล์ ภต., และคงหน้าย่อยทั้งหมดของ `ocmdpt-next` (`agencies`, `assign-agencies`, `assign-users`, `groups`, `logs`, `menu-permissions`, `metrics`, `organizations`, `roles`, `settings`, `sla`, `strategic`, `templates`, `developer`)
- [ ] **Step 3: Migrate `/feedback`, `/profile`, and add `/docs` (คู่มือในระบบ)**
- [ ] **Step 4: Verify TypeScript**
  Run: `pnpm exec tsc --noEmit`
  Expected: PASS with 0 errors

---

### Task 8: Full Build, Playwright Verification & Backend Gap Report

**Files:**
- Create: `D:\src\ocmdpt-next\docs\backend-gaps.md` (รายการฟีเจอร์ที่ `ocmdpt_api` ยังไม่รองรับหากพบ)

- [ ] **Step 1: Run full typecheck & production build in `D:\src\ocmdpt-next`**
  Run: `pnpm exec tsc --noEmit` and `pnpm build`
  Expected: PASS
- [ ] **Step 2: Run Playwright UI verification against `ocmdpt-next`**
  ทดสอบหน้า `/login`, `/dashboard`, `/orders`, `/assignments`, `/tasks`, `/admin`, `/docs` และเก็บ screenshot ตรวจสอบความถูกต้องของธีม Vivid Ops และข้อมูลครบถ้วน
- [ ] **Step 3: Document any backend gaps in `docs/backend-gaps.md`**
  สรุปรายการจุดที่ต้องเพิ่มใน Go backend (`ocmdpt_api`) หากต้องการ parity 100%
