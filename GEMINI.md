# oCMD Platform (ocmdpt-next)

ระบบกำกับ ติดตาม ตรวจสอบ การบริหารงานบุคคล (สำนักงาน ก.ค.ศ. - OTEPC)

## Project Overview

A modern web application for managing and auditing personnel administration orders. The system features a multi-stage workflow, real-time updates via WebSockets, and role-based access control.

### Tech Stack
- **Frontend:** Next.js 16.2.2 (App Router), TypeScript, Tailwind CSS v4, Zustand (State Management).
- **Backend:** Go 1.23, Gin Gonic (Web Framework), GORM (PostgreSQL ORM).
- **Database:** PostgreSQL 16.
- **Authentication:** JWT with HTTP-only cookies (`access_token`, `refresh_token`).
- **Communication:** REST API + WebSockets for real-time notifications/updates.

## Getting Started

### Prerequisites
- Docker & Docker Compose
- Node.js & pnpm
- Go 1.23 (for local backend development)

### Development Commands

#### 1. Start Infrastructure (API & Database)
```powershell
docker-compose up -d
```

#### 2. Start Frontend
```powershell
pnpm dev
```

#### 3. Other Commands
- **Build:** `pnpm build`
- **Lint:** `pnpm lint`
- **Backend Health Check:** `curl http://localhost:8090/health`

## Architecture & Conventions

### Frontend Patterns
- **Styling:** Uses Tailwind CSS v4 with `class-variance-authority` (cva) for reusable UI components (see `src/components/ui`).
- **Icons:** `lucide-react`.
- **Charts:** `recharts` and `react-chartjs-2`.
- **Fonts:** 
  - `Noto Sans Thai Looped`: Primary Thai body font.
  - `Noto Sans Mono`: Monospace for codes and data.
- **Routing/Auth Proxy:** The project uses `src/proxy.ts` for routing and authentication logic instead of the standard `middleware.ts`.
- **API Proxy:** Configured in `next.config.ts` to forward `/api/*` and `/ws` to the Go backend (default: `http://localhost:8090`).

### Backend Patterns
- **Handlers:** Located in `backend/handlers/`.
- **Models:** Defined in `backend/models/models.go` using GORM tags.
- **Middleware:** Auth, CORS, and Role-based access are in `backend/middleware/`.
- **Seeding:** `backend/db/seed.go` provides extensive mock data for development (Groups, Agencies, Users, Orders).

### Roles & Access Control
- **ADMIN:** Full system access, user management.
- **DIRECTOR:** View reports and high-level dashboard.
- **HEAD:** Manage assignments, view reports, reset passwords for their group.
- **CLERK:** Create and manage orders.
- **STAFF:** Audit orders and update statuses.
- **AGENCY:** External agency officer (view own agency orders/issues; pilot phase).

## Important Notes (from Global Context)
- **PowerShell Environment:** `pnpm` runs directly in PowerShell (`pnpm dev`, `pnpm build`, `pnpm lint`, `pnpm exec ...`) without `cmd /c` because `nvm` shims it as `pnpm.exe` (run `nvm reshim` if `pnpm` is newly installed for a Node version). Use `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` when running local `.ps1` scripts.
- **Proxy Logic:** `src/proxy.ts` is the source of truth for routing and role-based redirects.
- **Database Seeding:** Use the built-in Go seeder for local development data.

## Project Memory & Rules
- **Memory Index:** ดูรายละเอียดกฎและสถานะโปรเจกต์ได้ที่ [MEMORY.md](MEMORY.md)
- **Versioning:** [Project Versioning](project_versioning.md) (Current: v0.59 — Session scope, file recovery and atomic submissions)
- **Critical Rules:** [Feedback Patterns](feedback_patterns.md) (ห้ามใช้ arbitrary grid, focus trap deps, staging state, active hover contrast)
- **Technical Specs:** [Project Assign Panels](project_assign_panels.md) (Auto-save & Layout patterns)

### Mandatory Update Rule
เมื่อมีการวิเคราะห์งานเพิ่มเติม แจ้งให้ "บันทึกความคืบหน้า" หรืออัปเดต "@CHANGELOG.md" ต้องดำเนินการอัปเดตไฟล์ดังต่อไปนี้ให้สอดคล้องกันเสมอ:
1. **TASKLIST_TODO.md (บังคับทุกงานที่วิเคราะห์และดำเนินการ)**: ทุกครั้งที่มีการวิเคราะห์งานเพิ่มเติม ต้องแตก tasklist ลงใน `TASKLIST_TODO.md` และเมื่อทำ task ใดเสร็จแล้วต้องขีดฆ่า (`- [x] ~~...~~`) พร้อมระบุวันที่และ branch (`— ✅ ดำเนินการแล้ว YYYY-MM-DD (branch: <branch>)`) ควบคู่กับการอัปเดต `CHANGELOG.md` เสมอ
2. **CHANGELOG.md**: บันทึกรายละเอียดการเปลี่ยนแปลงตามรูปแบบเวอร์ชันที่กำหนด
3. **project_versioning.md**: อัปเดตเวอร์ชันและสถานะล่าสุด
4. **feedback_patterns.md**: เพิ่มกฎหรือบทเรียนใหม่ที่พบจากการพัฒนา (ถ้ามี)
5. **project_assign_panels.md**: ปรับปรุง specs หากมีการแก้ไขระบบ Assign Panels
6. **MEMORY.md**: ตรวจสอบว่าลิงก์และคำอธิบายดัชนียังถูกต้อง
7. **GEMINI.md**: อัปเดตส่วนสรุปใน Project Memory & Rules ให้ตรงกับปัจจุบัน
*ดำเนินการต่อเนื่องจนกว่าจะจบโปรเจกต์ทั้งหมด*
