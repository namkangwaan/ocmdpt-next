# Project Versioning

**Current Version:** v0.57
**Last Updated:** 2026-12-13
**Status:** Phase 24 — Public Home Page Aggregate-Only Dimensions & Left App Drawer

## State at v0.57
- Repository: https://github.com/namkangwaan/ocmdpt-next (private), branch `main`
- Stack: Go (Gin/GORM, PostgreSQL) in Docker (`api` :8090 on 127.0.0.1, `db`) + Next.js 16 (`pnpm dev` :3000)
- Docker volumes: `pgdata`, `uploads`
- Verified (2026-12-13): `pnpm test:unit` (37/37 passed), `pnpm exec tsc --noEmit` (0 errors), `pnpm lint` (0 errors, 13 warnings), `pnpm build` (50/50 static pages, 0 errors); live home page `/` rendered on `:3000` with `PublicAppDrawer`, zero Drill-down table, and dimensional aggregate APIs (`orderTypes=13`, `requestTypes=5`)
- New in v0.57:
  - Removed the individual-order Drill-down table from `/` (`src/app/page.tsx`) and replaced it with aggregate dimensional counts only (overview, compare mode, status breakdown, monthly trend, document categories, 13 order types, 5 request types, governance metrics)
  - Added responsive Left App Drawer (`src/components/layout/PublicAppDrawer.tsx`) with desktop collapse/expand and mobile focus-trapped slide-over menu

## Open items (carried from v0.50)
- Resolved in v0.55: ~~Seed files with real emails are untracked (clone will not build until replaced by sanitized seeds)~~ (`backend/db/seed_sanitized.go`)
- Resolved in v0.56: ~~Register `GET /api/files/history/:orderId` in `backend/main.go`~~
- Rotate previously-default secrets on production; add `uploads` volume to production compose
- Review rate-limit / trusted proxy before production
- Handler-level authorization tests need a test DB
- Resolved in v0.56: ~~Swagger `@Router` annotations not added for `document_categories.go`~~
- Resolved in v0.56: ~~Notification messages in `backend/handlers/orders.go` still use `"คำสั่ง"` generically~~
