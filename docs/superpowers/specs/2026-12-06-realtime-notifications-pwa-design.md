# Real-Time Workflow Notifications & PWA Install Design

**Date:** 2026-12-06  
**Project:** oCMD Platform (`ocmdpt-next`)

## 1. Intent, Goals & Non-Goals

### Goals
1. Dispatch real-time workflow notifications and handoffs immediately after database transactions commit across the entire lifecycle: **AGENCY → CLERK → STAFF → Proposed (`PROPOSED`)**.
2. Support per-group assignment workflows:
   - **Groups 1, 2, 4 (`AUTO_STAFF` — Mode A):** When `CLERK` registers receipt (`ReceiveOrder`), auto-assign `assigned_to_id` to the primary linked `STAFF` in `staff_agencies` (`ORDER BY created_at ASC`), transition `DRAFT → RECEIVED → ASSIGNED`, and notify **all** linked `STAFF` of that agency plus the group `HEAD`.
   - **Group 3 (`HEAD_ASSIGN` — Mode B):** Keep `RECEIVED` status after receipt registration and notify `HEAD` of Group 3 to assign a `STAFF` via `/assignments`.
   - **CLERK direct paper-intake (`CreateOrder` with `status = RECEIVED`):** Route via `HEAD_ASSIGN` mode first so `HEAD` receives an assignment notification.
3. Deliver persistent real-time notifications via the topbar Bell (`NotificationBell`) with Thai timestamp (`dd MMM yyyy HH:mm น.`), agency/order details, unread badge, and click-through to `/orders/[id]` without page refresh.
4. Make the web app browser-installable as a PWA for ก.ค.ศ. staff (`isOtepcAffiliation`) with real PNG icons and a topbar Install button.

### Non-Goals
- External outbound webhooks, LINE Notify, or email push notifications (reserved for future phases).

## 2. Chosen Approaches
- **Real-time Notifications:** Go Post-Commit Dispatcher + PostgreSQL `notifications` table + Global WebSocket (`/ws`) mounted in `AppShell.tsx`.
- **PWA Install:** Real 192px/512px PNG icons in `public/`, `manifest.json` linked in `app/layout.tsx`, network-only pass-through for `/_next/` and `/api/` in `sw.js` (preventing stale chunks), and `PWAInstallButton` on Topbar for ก.ค.ศ. staff.

## 3. Database & API Design
- `groups.assignment_mode` (`varchar(20)`, default `'AUTO_STAFF'`; `กลุ่มงานที่ 3` set to `'HEAD_ASSIGN'`).
- `notifications` table (`id`, `user_id`, `order_id`, `event_type`, `title`, `message`, `type`, `link`, `is_read`, `read_at`, `created_at`, `updated_at`, `deleted_at`, `deleted_by_id`).
- Endpoints under `middleware.Auth()`:
  - `GET /api/notifications?limit=30`
  - `PATCH /api/notifications/:id/read`
  - `PATCH /api/notifications/read-all`
  - `DELETE /api/notifications` (soft-deletes with `deleted_by_id = userID` first per `AGENTS.md`).

## 4. Post-Commit Notification Matrix

| Trigger | Transition | Recipients |
|---|---|---|
| `CreateOrder` (`AGENCY`) | `DRAFT` | Linked `CLERK` in `staff_agencies` (fallback: group `CLERK`, or Group 3 `STAFF`) |
| `CreateOrder` (`CLERK` direct paper intake) | `RECEIVED` | Group `HEAD` (`HEAD_ASSIGN` mode first) |
| `ReceiveOrder` (`AUTO_STAFF`) | `DRAFT → RECEIVED → ASSIGNED` | `AGENCY` users, **all** linked `STAFF` (first becomes `assigned_to_id`), group `HEAD` |
| `ReceiveOrder` (`HEAD_ASSIGN` or no linked `STAFF`) | `DRAFT → RECEIVED` | `AGENCY` users, group `HEAD` (`/assignments`) |
| `AssignOrder` (`HEAD`) | `RECEIVED → ASSIGNED` | Assigned `STAFF` |
| `AcceptTask` (`STAFF`) | `ASSIGNED → AUDITING` | Group `HEAD`, `AGENCY` users |
| `UpdateOrder` (`INFO_RECEIVED`) | `REQUESTING_INFO → INFO_RECEIVED` | Assigned `STAFF` + all linked `STAFF` |
| `UpdateOrderStatus` | Various | `REQUESTING_INFO` → `AGENCY` + linked `CLERK`; `INFO_RECEIVED` → assigned + linked `STAFF`; `AUDIT_FINISHED` → `HEAD`; `WAITING_APPROVAL` → `HEAD` + `DIRECTOR`; `PROPOSED` → `AGENCY` + linked `CLERK` + `HEAD` |

## 5. Frontend & PWA Design
- Fix `src/lib/socket/client.ts` default port (`:8080` → `:8090`) and fetch fresh `/api/auth/token` on reconnect.
- Split `useGlobalNotifications()` (mounted once in `AppShell.tsx`) from page-level `useSocket()`.
- Replace `localStorage` notification store with backend-synced Zustand store + Thai timestamp `formatThaiDateTime`.
- Generate `icon-192.png`, `icon-512.png`, `icon-maskable-192.png`, `icon-maskable-512.png` in `public/`, configure `manifest` in `layout.tsx`, keep `/_next/` & `/api/` uncached in `sw.js`, and surface `PWAInstallButton` in `AppShell.tsx` for ก.ค.ศ. staff.
