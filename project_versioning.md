# Project Versioning

**Current Version:** v0.54
**Last Updated:** 2026-12-13
**Status:** Phase 20 — Agency-Scoped Orders & Requests Survey Reports, Multi-Sheet Excel Export & Public Open Data API

## State at v0.54
- Repository: https://github.com/namkangwaan/ocmdpt-next (private), branch `main`, single initial commit lineage
- Stack: Go (Gin/GORM, PostgreSQL) in Docker (`api` :8090 on 127.0.0.1, `db`) + Next.js 16 (`pnpm dev` :3000)
- Docker volumes: `pgdata`, `uploads`
- Verified (2026-12-13): `pnpm exec tsc --noEmit` (0 errors), `pnpm lint` (0 errors, 13 warnings), `go test ./...` passed; `docker compose build api && docker compose up -d api` succeeded; live `GET /api/public/reports/monthly-survey?year=2570` (JSON, `piiContained: false`, `totalRequests: 301`, `totalPersons: 2362`) and `&format=csv` (`200 OK`, `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment`) verified
- New in v0.54:
  - Expanded `GET /api/reports/monthly-survey` & `/reports/monthly-survey` with 4 report tabs (Orders Monthly, Orders by Agency, Requests Monthly, Requests by Agency), group/staff filters, agency search, and 5-sheet `.xlsx` export
  - Added `GET /api/public/reports/monthly-survey` (`PublicMonthlySurveyReport`) for Zero-PII Open Data / Data Governance (JSON + CSV)
  - Enabled `Card Grid` / `Data Table` switcher on `/orders` for `AGENCY` (hiding internal assignee column) and polished 13 order-type cards on `/dashboard` (removed "ประเภทที่ 1–13", added icons, larger text)
  - Queued next planned phases in `TASKLIST_TODO.md`: Phase 18 (Role-Based DB Count Audit & Fiscal Year Fix), Phase 21 (AGENCY `/orders` Initial Load & Auto-Filter Policy), Phase 22 (`/orders` Skeleton Loading, Server-Side Pagination & Lazy Loading)

## Open items (carried from v0.50)
- Seed files with real emails are untracked (clone will not build until replaced by sanitized seeds)
- Register `GET /api/files/history/:orderId` in `backend/main.go`
- Rotate previously-default secrets on production; add `uploads` volume to production compose
- Review rate-limit / trusted proxy before production
- Handler-level authorization tests need a test DB
- Swagger `@Router` annotations not added for `document_categories.go` (repo currently has only 4 `@Router` annotations across handlers)
- Notification messages in `backend/handlers/orders.go` still use `"คำสั่ง"` generically
