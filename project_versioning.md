# Project Versioning

**Current Version:** v0.55
**Last Updated:** 2026-12-13
**Status:** Phase 18, 21 & 22 — Role-Based DB Count Audit, Fiscal Year Reconciliation, AGENCY Default Filter & `/orders` Pagination

## State at v0.55
- Repository: https://github.com/namkangwaan/ocmdpt-next (private), branch `main`, single initial commit lineage
- Stack: Go (Gin/GORM, PostgreSQL) in Docker (`api` :8090 on 127.0.0.1, `db`) + Next.js 16 (`pnpm dev` :3000)
- Docker volumes: `pgdata`, `uploads`
- Verified (2026-12-13): `cd backend; go test -v ./...` passed (all packages); `pnpm test:unit` (37/37 passed), `pnpm exec tsc --noEmit` (0 errors), `pnpm lint` (0 errors, 13 warnings), `pnpm build` (50/50 static pages, 0 errors); `docker compose build --no-cache api && docker compose up -d api` succeeded; `node scripts/audit-role-counts.mjs` passed 100% across all 7 roles and 6 lifecycle phases (`834` orders / `6590` persons baseline); `pnpm test:e2e` (5/5 passed)
- New in v0.55:
  - Fixed Thai fiscal year calculation (`getFiscalYear` / `currentThaiFiscalYearBE` = `2570` for Dec 2026), added FY/All switcher and `ASSIGNED` stage on `/dashboard`, and separated calendar vs fiscal year on `/reports/summary`
  - Unified role scoping in `scopeOrdersQuery` across `ListOrders`, `SummaryReport`, and `GetSLAOverview`, plus `scripts/audit-role-counts.mjs` DB-vs-API reconciliation harness
  - Added AGENCY `/orders` default active-orders filter (`excludeStatus=PROPOSED` with toggle), server-side pagination (`page`, `pageSize`, `all=true`), `SkeletonOrderCardGrid`, `next/dynamic` lazy loading, and full-set Excel export
  - Audited and closed Phase 8.1 (A11y P0: `header.tsx` icon `aria-hidden` / `aria-label` / `text-xs`, `src/app/layout.tsx` skip link, `base-data/page.tsx` `useFocusTrap`, `badge.tsx` contrast) and Phase 8.2 (Performance: dynamic imports in `doc-generator.ts`, Recharts loading skeleton, verified `pnpm build`)
  - Resolved code-review findings (`ListOrphanFiles` `.Error` checks, `orders/page.tsx` draft-only export guard & loading skeletons) and added `backend/db/seed_sanitized.go` (`!local_seeds`) so public clones compile without PII

## Open items (carried from v0.50)
- Resolved in v0.55: ~~Seed files with real emails are untracked (clone will not build until replaced by sanitized seeds)~~ (`backend/db/seed_sanitized.go`)
- Register `GET /api/files/history/:orderId` in `backend/main.go`
- Rotate previously-default secrets on production; add `uploads` volume to production compose
- Review rate-limit / trusted proxy before production
- Handler-level authorization tests need a test DB
- Swagger `@Router` annotations not added for `document_categories.go` (repo currently has only 4 `@Router` annotations across handlers)
- Notification messages in `backend/handlers/orders.go` still use `"คำสั่ง"` generically
