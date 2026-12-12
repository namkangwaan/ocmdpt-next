# Design Document: ยกระดับ Frontend ของ `ocmdpt-next` ให้ใช้ Design System, UI Components และขีดความสามารถแบบระบบทะเบียนรับหนังสือ (ภต.)

**วันที่:** 2026-12-03  
**โปรเจกต์เป้าหมาย:** `D:\src\ocmdpt-next` (Next.js 16 + Tailwind CSS 4 + Zustand + Go API `ocmdpt_api`)  
**โปรเจกต์ต้นแบบ:** `d:\src\registration-document-command` (ระบบทะเบียนรับหนังสือ ภต.)

---

## 1. Intent & Why

ระบบ `ocmdpt-next` มีโครงสร้างข้อมูล, API ฝั่ง Go (`ocmdpt_api`), และหน้าจอครบทุกบทบาทแล้ว แต่ใช้ธีมเดิม (`Crystal Institutional` navy-gold) และชุดคอมโพเนนต์แยกส่วน เป้าหมายของงานนี้คือการยก **Theme (Vivid Ops), Layout (`AppShell`), ชุด UI Components ทั้งหมด, และขีดความสามารถฝั่งหน้าบ้าน** จาก `registration-document-command` มาใช้ใน `ocmdpt-next` เพื่อให้อัตลักษณ์, ความชัดเจนของสถานะ, มาตรฐานการเข้าถึง (WCAG AA 4.5:1), และประสบการณ์ใช้งาน (UX) เหมือนระบบต้นแบบ โดย**ยังคงข้อมูลและฟิลด์ทั้งหมดที่ออกแบบไว้ใน `ocmdpt-next` ไว้ครบถ้วน ไม่ซ่อนหรือตัดข้อมูลเดิม**

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Theme & Tokens (Vivid Ops):** ปรับ `globals.css` และ `layout.tsx` ให้ใช้ฟอนต์ `Noto Sans Thai Looped` (self-host ผ่าน `@fontsource/noto-sans-thai-looped`), สีพื้นหลัง `#f3f5f8`, สีตัวอักษรหลัก `#1b2540` (`ink`), สีเน้น `#e8843a` (`primary`), `#1d7c78` (`accent-teal`), `#ebc94a` (`accent-yellow`), `#8c1d18` (`seal`), ขอบคม `1px` (`#e2e6ed`), พื้นผิวเรียบ (flat) และรองรับการพิมพ์ A4 (`@media print`)
- **AppShell Layout:** เปลี่ยนโครงสร้าง `header.tsx` + `sidebar.tsx` เป็นรูปแบบเดียวกับ `AppShell` ของ ภต. (แถบบน `72px` สี `ink` แสดงตรา/ชื่อระบบ/ปีงบประมาณ/ปุ่มคู่มือ/กระดิ่งแจ้งเตือน/โปรไฟล์ผู้ใช้ + แถบแจ้งเตือน Audit ด้านบน + Sidebar เมนูหลักซ้าย + Skip link + Mobile drawer)
- **UI Components Parity:** นำเข้าและปรับใช้ชุดคอมโพเนนต์จาก ภต. ให้รองรับข้อมูลของ `ocmdpt-next`:
  - Primitives & Form: `Button`, `Input`, `Label`, `NativeSelect`, `FormField`, `ThaiDatePicker` (พ.ศ.), `AgencyCombobox`, `UploadFileZone`
  - Layout & Feedback: `Card`, `PageHeader`, `PageAlert`, `Toast`, `SessionWarning`, `ChunkReloadGuard`, `ConfirmationDialog`, `EmptyState`, `Skeleton`
  - Data & Workflow: `DataTable` (sortable/filterable/pagination), `StageStepper`, `ReviewTimeline`, `GroupKanban`, `DashboardFilterBar`, `DashboardCharts`, `NotificationBell`
  - รักษาความสามารถเฉพาะของ `ocmdpt-next`: `PdfAdvancedViewer`, `PiiField` (ปรับสไตล์ให้เข้ากับ Vivid Ops)
- **Frontend Capabilities:** เพิ่มความสามารถฝั่งหน้าบ้านที่มีใน ภต. ได้แก่ `useUnsavedChangesGuard`, `SessionWarning`, หน้า `/docs` (คู่มือการใช้งานในระบบ), แยกหน้า Auth (`/login` สองคอลัมน์สไตล์ ภต.), และปรับทุกหน้าใน `/(dashboard)` ให้ใช้ `PageHeader` + `Card` + `DataTable` โดยแสดงข้อมูลเดิมครบทุกฟิลด์
- **Data Preservation:** ทุกฟิลด์และองค์ประกอบข้อมูลที่ออกแบบไว้ใน `ocmdpt-next` (`orders`, `tasks`, `assignments`, `reports`, `users`, `admin/*`, `feedback`, `profile`) ต้องแสดงครบ ไม่ตัดทอน

### Non-Goals
- ไม่รื้อหรือเขียน Go backend (`ocmdpt_api`) ใหม่ทั้งหมดในเฟสแรก
- ไม่เพิ่ม Dark Mode (ระบบบังคับ Light Mode เพื่อความคมชัดในสภาพแวดล้อมสำนักงาน)

### Anti-Goals
- ห้ามใช้ Glassmorphism, gradient ฉูดฉาด, หรือเงาฟุ้งหนักที่ขัดกับกฎ Vivid Ops
- ห้ามลดทอนความคมชัดตัวอักษรด้วย `opacity` บนพื้นสีเข้ม/ส้ม/เหลือง/teal (ต้องผ่าน WCAG AA 4.5:1)
- ห้ามซ่อนข้อมูลหรือคอลัมน์ที่ `ocmdpt-next` ออกแบบไว้เพียงเพื่อให้หน้าตาดูโล่งขึ้น

---

## 3. Constraints

1. **Backend Integration:** `ocmdpt-next` สื่อสารกับ Go backend (`ocmdpt_api` พอร์ต `8090`) ผ่าน REST/JSON และ HttpOnly cookies พร้อม header `X-Requested-With: XMLHttpRequest`
2. **Next.js 16 + Tailwind CSS 4:** ต้องรักษาความเข้ากันได้ของ CVA variants และ class utilities ที่หน้าเดิมใช้อยู่ (หรือ migrate อย่างเป็นระบบไม่ให้ build พัง)
3. **Font Self-Hosting:** ใช้ `@fontsource/noto-sans-thai-looped` ในเครื่อง ไม่พึ่งพา Google Fonts CDN
4. **Backend Gap Policy:** หากมีขีดความสามารถของ ภต. ที่ต้องพึ่ง API/Database ซึ่ง `ocmdpt_api` ยังไม่รองรับ (เช่น 2FA/TOTP, ระบบ Presence, หรือ Queue endpoint เฉพาะ) ให้ระบุช่องว่างไว้ชัดเจนเพื่อตัดสินใจยก backend มาเพิ่มในเฟสถัดไปโดยไม่ทำให้หน้าปัจจุบันพัง

---

## 4. Approaches Considered

| แนวทาง | รายละเอียด | ข้อดี | ข้อเสีย / ความเสี่ยง |
|---|---|---|---|
| **1. ยก Theme, Layout, UI Components และ Frontend Capabilities มาสวมทับบน API เดิมของ `ocmdpt-next` (ที่เลือก)** | ปรับ Design Tokens, `AppShell`, คอมโพเนนต์ทั้งหมด, หน้า Login, และทุกหน้าใน `/(dashboard)` ให้เหมือน ภต. โดยใช้ข้อมูลจาก `ocmdpt_api` เดิมครบถ้วน และบันทึกจุดที่ backend ยังไม่รองรับแยกไว้ | เห็นผลเร็ว ไม่ทำลายโครงสร้าง Go API และข้อมูลเดิม ทำงานต่อได้ทันที | ฟีเจอร์ที่ต้องพึ่ง DB/API ใหม่ (เช่น 2FA/TOTP) จะต้องทำต่อในเฟส backend |
| **2. ยกทั้ง Frontend + Backend จาก ภต. มาแทนที่ `ocmdpt-next` ทั้งหมด** | ทิ้ง Go backend และย้ายมาใช้ Prisma + Server Actions ของ ภต. | ได้ฟีเจอร์เหมือน 100% ทันที | สูญเสีย business logic, schema, และฟีเจอร์เฉพาะของ `ocmdpt-next` (เช่น PDF viewer, feedback, strategic, organizations) |

**เหตุผลที่เลือกแนวทางที่ 1:** ผู้ใช้ต้องการให้หน้าตา, UI components และขีดความสามารถเหมือนระบบ ภต. โดยอิงตามองค์ประกอบข้อมูลของ `ocmdpt-next` และไม่ซ่อนข้อมูลเดิม ซึ่งแนวทางที่ 1 ตอบโจทย์ที่สุด และสามารถขยาย Go backend เพิ่มเติมในจุดที่ขาดได้ภายหลัง

---

## 5. Architecture & Component Plan

1. **Foundation & Tokens (`src/app/globals.css`, `src/app/layout.tsx`):**
   - ติดตั้ง `@fontsource/noto-sans-thai-looped`
   - ตั้งค่า `@theme` ให้ใช้ชุดสี Vivid Ops (`#f3f5f8`, `#1b2540`, `#e8843a`, `#1d7c78`, `#ebc94a`, `#8c1d18`, `#e2e6ed`) พร้อม alias สำหรับ scale เดิมที่จำเป็นระหว่าง migrate
2. **Shell & Navigation (`src/components/layout/`):**
   - สร้าง/ปรับ `AppShell` ให้เหมือน `registration-document-command/src/components/AppShell.tsx` (Topbar `bg-ink` `72px` + แถบ Audit notice + Sidebar เมนูหลักตามบทบาทของ `ocmdpt-next` + `NotificationBell` + User dropdown + `SessionWarning` + `ChunkReloadGuard`)
3. **UI Component Library (`src/components/ui/` & `src/components/`):**
   - นำเข้าและปรับ `Button`, `Input`, `Label`, `Card`, `PageHeader`, `PageAlert`, `FormField`, `NativeSelect`, `DataTable`, `StageStepper`, `ReviewTimeline`, `GroupKanban`, `DashboardFilterBar`, `DashboardCharts`, `ThaiDatePicker`, `AgencyCombobox`, `UploadFileZone`, `Toast`
   - ปรับ `Badge`, `PdfAdvancedViewer`, `PiiField`, `ConfirmationDialog`, `EmptyState`, `Skeleton` ของ `ocmdpt-next` ให้ใช้ token สีและขอบ `1px` แบบ Vivid Ops
4. **Auth & Pages Migration:**
   - **Auth (`/(auth)/login` ฯลฯ):** ปรับเป็น layout สองคอลัมน์ (ซ้ายพื้น `paper`/watermark + ขวาฟอร์มเข้าสู่ระบบปุ่มส้ม `#e8843a`) เหมือน ภต. พร้อมรองรับ `forgot-password`, `reset-password`, `force-change-password`
   - **Dashboard & Core Pages:** `/dashboard`, `/orders` (list + `/new` + `/[id]` พร้อม `StageStepper` & `ReviewTimeline`), `/assignments` (รองรับทั้งตารางและ `GroupKanban`), `/tasks` (`/calendar`), `/reports` (`/progress`, `/statistics`, `/summary`), `/users/*`, `/admin/*`, `/feedback`, `/profile`, และเพิ่ม `/docs` (คู่มือการใช้งานในระบบ)
5. **Backend Gaps Assessment:**
   - ระหว่างเชื่อมหน้าจอ ให้สรุปรายการจุดที่ `ocmdpt_api` ยังไม่มี (เช่น 2FA/TOTP setup, Presence lock, หรือ field เฉพาะ) เพื่อเสนอการเพิ่มฝั่ง Go backend ในขั้นถัดไป

---

## 6. Verification Strategy

- ตรวจสอบ `pnpm typecheck` และ `pnpm build` ใน `D:\src\ocmdpt-next` ให้ผ่านหลังการเปลี่ยนแปลงแต่ละเฟส
- ทดสอบเปิดหน้าจอจริงผ่าน Playwright (Login, Dashboard, Orders, Assignments, Tasks, Admin) เพื่อตรวจความถูกต้องของ Layout, Contrast, และการแสดงผลข้อมูลเดิมครบถ้วน
