# Project Versioning

**Current Version:** v0.56
**Last Updated:** 2026-12-13
**Status:** Phase 23 — ADMIN-Only Thai Swagger, File History Route & Dynamic Document-Term Notifications

## State at v0.56
- Repository: https://github.com/namkangwaan/ocmdpt-next (private), branch `main`
- Stack: Go (Gin/GORM, PostgreSQL) in Docker (`api` :8090 on 127.0.0.1, `db`) + Next.js 16 (`pnpm dev` :3000)
- Docker volumes: `pgdata`, `uploads`
- Verified (2026-12-13): `cd backend; go test -v ./...` passed (all packages); `pnpm test:unit` (37/37 passed), `pnpm exec tsc --noEmit` (0 errors), `pnpm lint` (0 errors, 13 warnings), `pnpm build` (50/50 static pages, 0 errors); `swag init` regenerated `backend/docs/*`; `docker compose build --no-cache api && docker compose up -d api` succeeded; live Swagger RBAC (`401`/`403`/`200`) + Thai schema + `GET /api/files/history/:orderId` verified; `node scripts/audit-role-counts.mjs` passed 100% across all 7 roles and 6 lifecycle phases; `pnpm test:e2e` (5/5 passed)
- New in v0.56:
  - Enforced `ADMIN`-only authentication on `/swagger/*` (`backend/main.go`) and `/swagger` + `/admin/developer` (`src/proxy.ts`), removing `RoleSwagger` bypass
  - Added Thai OpenAPI service and field descriptions across Reports/Analytics (`reports.go`, `public_scorecard.go`, `analytics.go`, `swagger_types.go`), Orders (`orders.go`, `orders_pagination.go`), Auth (`auth.go`), Files (`files.go`), and Document Categories (`document_categories.go`), plus Reports tab in `/admin/developer/swagger`
  - Registered `GET /api/files/history/:orderId` in `backend/main.go` and replaced hardcoded `"คำสั่ง"` in `orders.go` notifications with `documentTerm(order.DocumentCategory)` + `orders_term_test.go`

## Open items (carried from v0.50)
- Resolved in v0.55: ~~Seed files with real emails are untracked (clone will not build until replaced by sanitized seeds)~~ (`backend/db/seed_sanitized.go`)
- Resolved in v0.56: ~~Register `GET /api/files/history/:orderId` in `backend/main.go`~~
- Rotate previously-default secrets on production; add `uploads` volume to production compose
- Review rate-limit / trusted proxy before production
- Handler-level authorization tests need a test DB
- Resolved in v0.56: ~~Swagger `@Router` annotations not added for `document_categories.go`~~
- Resolved in v0.56: ~~Notification messages in `backend/handlers/orders.go` still use `"คำสั่ง"` generically~~
