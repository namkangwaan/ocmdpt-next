# oCMD Platform API Documentation
## REST API Reference — v0.56 (OpenAPI 1.55)

**Last Updated:** 2026-12-13  
**Base URL:** `https://api.ocmd.ksp.go.th/api` (Production)  
**Base URL:** `http://localhost:8090/api` (Development)  
**Swagger UI:** `/swagger/index.html` *(ADMIN-only — ต้องล็อกอินด้วยบทบาท `ADMIN` ก่อนเท่านั้น)*

---

## 📋 Table of Contents

1. [Authentication](#authentication)
2. [Orders Management](#orders-management)
3. [Tasks & Assignments](#tasks--assignments)
4. [Users & Profiles](#users--profiles)
5. [Admin Endpoints](#admin-endpoints)
6. [Reports & Analytics](#reports--analytics)
7. [Configuration](#configuration)
8. [File Management](#file-management)
9. [Notifications](#notifications)
10. [Error Handling](#error-handling)

---

## 🔐 Authentication

All authenticated endpoints use **HTTP-only cookies** (`access_token`, `refresh_token`) issued by `/api/auth/login`.
State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) must include the CSRF header:
```
X-Requested-With: XMLHttpRequest
```

### POST `/auth/login`
Login to the system and receive JWT tokens via HTTP-only cookies.

**Request Body:**
```json
{
  "username": "admin",
  "password": "password_admin"
}
```

**Response:**
```json
{
  "success": true,
  "user": {
    "id": "uuid",
    "username": "admin",
    "fullName": "ผู้ดูแลระบบ",
    "role": "ADMIN",
    "groupId": "uuid",
    "agencyId": "uuid"
  }
}
```

**Cookies Set:**
- `access_token` (HTTP-only, 8 hours / 28800s expiry)
- `refresh_token` (HTTP-only, 7 days expiry)

---

### GET `/auth/me`
Get the current authenticated user's profile and role claims.

---

### POST `/auth/ws-ticket`
Issue a single-use WebSocket ticket (30s TTL) used to connect to `ws://localhost:8090/ws?ticket=<ticket>`.

---

### POST `/auth/refresh`
Refresh access token using refresh token cookie.

**Response:**
```json
{
  "success": true,
  "message": "Token refreshed"
}
```

---

### POST `/auth/logout`
Logout and clear authentication cookies.

**Response:**
```json
{
  "success": true,
  "message": "Logged out"
}
```

---

## 📄 Orders Management

### GET `/orders`
List all orders with filtering and pagination.

**Query Parameters:**
- `search` (string) — Search by tracking code, order number, subject, agency, or citizen ID
- `status` (OrderStatus) — Filter by status (supports comma-separated values)
- `excludeStatus` (OrderStatus) — Hide specific status (e.g., `PROPOSED` for AGENCY default view)
- `documentCategory` (string) — Filter by category (`ORDER`, `REQUEST`, `MEETING_MINUTES`, `OTHER`, or custom code)
- `orderType` (string) — Filter by order type (e.g., `วิทยฐานะ`)
- `groupId` (uuid) — Filter by group (ADMIN/DIRECTOR only)
- `agencyId` (uuid) — Filter by agency
- `slaStatus` (string) — Filter by SLA status (`NORMAL`, `NEAR_DUE`, `OVERDUE`)
- `startDate` (date) — Filter by start date
- `endDate` (date) — Filter by end date
- `page` (int) — Page number (1-based; omit for legacy unpaginated response)
- `pageSize` / `limit` (int) — Items per page (default `24`, max `100`)
- `all` (bool) — Pass `true` to return all matching records without pagination (used by Excel export)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "orderCode": "oCMD-C-70-OBEC01-0001",
      "subject": "ขออนุมัติเลื่อนวิทยฐานะ",
      "status": "RECEIVED",
      "slaStatus": "NORMAL",
      "dueDate": "2026-05-01T00:00:00Z",
      "createdAt": "2026-12-13T10:00:00Z",
      "unit": {
        "id": "uuid",
        "name": "สพม.กรุงเทพมหานคร เขต 1"
      }
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 24,
    "total": 834,
    "totalPages": 35,
    "hasNext": true,
    "hasPrev": false
  }
}
```

---

### GET `/orders/:id`
Get order details by ID.

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "orderCode": "ORD-2569-001",
    "subject": "บรรจุและแต่งตั้ง",
    "status": "RECEIVED",
    "data": {
      "orderType": "บรรจุและแต่งตั้ง",
      "priority": "ปกติ",
      "description": "รายละเอียด..."
    },
    "unit": { ... },
    "assignedStaff": { ... },
    "createdBy": { ... },
    "statusHistory": [ ... ],
    "notes": [ ... ],
    "documents": [ ... ]
  }
}
```

---

### POST `/orders`
Create a new order.

**Roles:** ADMIN, HEAD, CLERK

**Request Body:**
```json
{
  "orderCode": "ORD-2569-001",
  "subject": "บรรจุและแต่งตั้ง",
  "agencyId": "uuid",
  "data": {
    "orderType": "บรรจุและแต่งตั้ง",
    "priority": "ปกติ",
    "description": "รายละเอียด..."
  },
  "dueDate": "2026-05-01"
}
```

**Response:**
```json
{
  "success": true,
  "data": { /* order object */ }
}
```

---

### PUT `/orders/:id`
Update order details.

**Roles:** ADMIN, HEAD (own group), STAFF (assigned)

**Request Body:**
```json
{
  "subject": "Updated subject",
  "data": { ... },
  "dueDate": "2026-05-15"
}
```

---

### PUT `/orders/:id/status`
Update order status.

**Request Body:**
```json
{
  "status": "AUDITING",
  "note": "เริ่มตรวจสอบเอกสาร"
}
```

---

### DELETE `/orders/:id`
Delete an order.

**Roles:** ADMIN only

---

## 📋 Tasks & Assignments

### GET `/tasks/assignable`
Get orders available for assignment (HEAD role).

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "orderCode": "ORD-2569-001",
      "subject": "บรรจุและแต่งตั้ง",
      "status": "RECEIVED",
      "unit": { ... }
    }
  ]
}
```

---

### GET `/tasks/unassigned`
Get unassigned orders in user's group (HEAD role).

---

### POST `/tasks/assign`
Assign order to staff member.

**Roles:** ADMIN, HEAD

**Request Body:**
```json
{
  "orderId": "uuid",
  "staffId": "uuid",
  "note": "มอบหมายให้ตรวจสอบ"
}
```

---

### GET `/tasks/my`
Get tasks assigned to current user (STAFF role).

---

## 👥 Users & Profiles

### GET `/users`
List all users.

**Roles:** ADMIN, HEAD (own group)

**Query Parameters:**
- `role` (string) — Filter by role
- `groupId` (uuid) — Filter by group
- `search` (string) — Search by name/username

---

### GET `/users/:id`
Get user details.

---

### POST `/users`
Create new user.

**Roles:** ADMIN only

**Request Body:**
```json
{
  "username": "user001",
  "password": "SecurePass123!",
  "fullName": "นายทดสอบ ระบบ",
  "role": "STAFF",
  "groupId": "uuid",
  "agencyId": "uuid",
  "email": "user@example.com"
}
```

---

### PUT `/users/:id`
Update user details.

**Roles:** ADMIN, or self (limited fields)

---

### DELETE `/users/:id`
Delete user.

**Roles:** ADMIN only

---

### GET `/profile`
Get current user profile.

---

### PUT `/profile`
Update current user profile.

**Request Body:**
```json
{
  "fullName": "นายทดสอบ ระบบ",
  "email": "newemail@example.com"
}
```

---

### PUT `/profile/password`
Change password.

**Request Body:**
```json
{
  "currentPassword": "OldPass123!",
  "newPassword": "NewPass123!"
}
```

---

## 🔧 Admin Endpoints

### Groups

#### GET `/admin/groups`
List all groups.

#### POST `/admin/groups`
Create new group.

**Request Body:**
```json
{
  "name": "กลุ่มบริหารงานบุคคล 1",
  "description": "รับผิดชอบงานบรรจุและแต่งตั้ง"
}
```

#### PUT `/admin/groups/:id`
Update group.

#### DELETE `/admin/groups/:id`
Delete group.

---

### Organizations

#### GET `/admin/organizations`
List all agencies/organizations.

#### POST `/admin/organizations`
Create new organization.

**Request Body:**
```json
{
  "name": "กรมส่งเสริมการปกครองท้องถิ่น",
  "code": "DEPT001",
  "groupId": "uuid"
}
```

---

### Templates

#### GET `/admin/templates`
List document templates.

#### POST `/admin/templates`
Create document template.

#### PUT `/admin/templates/:id`
Update template.

#### DELETE `/admin/templates/:id`
Delete template.

---

### Settings

#### GET `/admin/settings`
Get system settings.

#### PUT `/admin/settings`
Update system settings.

**Request Body:**
```json
{
  "slaDefaultDays": 30,
  "enableNotifications": true,
  "maintenanceMode": false
}
```

---

### Logs

#### GET `/admin/logs`
Get system audit logs.

**Query Parameters:**
- `action` (string) — Filter by action type
- `userId` (uuid) — Filter by user
- `startDate` (date)
- `endDate` (date)

---

## 📊 Reports & Analytics

> ดูรายละเอียด Request/Response Schema ภาษาไทยของบริการรายงานทั้งหมดได้ที่ Swagger UI (`/swagger/index.html`, เฉพาะ `ADMIN`)

### GET `/reports/summary`
Get summary statistics scoped by the caller's role (`scopeOrdersQuery`).

**Query Parameters:**
- `period` (string) — `monthly`, `quarterly`, `yearly`, or `all`
- `year` (int) — Buddhist year (fiscal year for `quarterly`/`yearly`, calendar year for `monthly`, e.g., `2570`)
- `month` (int) — `1`–`12`
- `quarter` (int) — `1`–`4` (Q1 = ต.ค.–ธ.ค.)
- `groupId` (uuid) — Filter by group (`ADMIN`/`DIRECTOR` only)
- `agencyId` (uuid) — Filter by agency
- `orderType` (string) — Filter by order type
- `documentCategory` (string) — Filter by document category

---

### GET `/reports/progress`
Get order-by-order progress tracking report with status history.

**Query Parameters:**
- `search` (string) — Search by order code, subject, or agency
- `status` (string) — Filter by status
- `groupId` (uuid) — Filter by group
- `agencyId` (uuid) — Filter by agency
- `documentCategory` (string) — Filter by document category

---

### GET `/reports/monthly-survey`
Get fiscal-year monthly & agency survey report (`STAFF`, `HEAD`, `DIRECTOR`, `ADMIN`).

**Query Parameters:**
- `year` (int) — Fiscal year in BE (default: current Thai fiscal year, e.g., `2570`)
- `groupId` (uuid) — Filter by group (`DIRECTOR`/`ADMIN`)
- `documentCategory` (string) — Filter by document category
- `orderType` (string) — Filter by order type

---

### GET `/public/reports/monthly-survey`
Public Open Data / Data Governance API (Zero PII).

**Query Parameters:**
- `year` (int) — Fiscal year in BE
- `format` (string) — `json` (default) or `csv`

---

### GET `/public/scorecard`
Public scorecard summary, monthly trends, and governance metrics (Zero PII).

**Query Parameters:**
- `range` (string) — `6m` (default), `12m`, or `ytd`

---

### GET `/public/orders`
Public order drilldown list (Zero PII).

**Query Parameters:**
- `range` (string) — `6m`, `12m`, or `ytd`
- `segment` (string) — `all`, `completed`, `in_progress`, or `waiting_approval`
- `search` (string) — Search term
- `limit` (int) — Max items (`1`–`100`, default `20`)

---

### GET `/orders/sla`
Get SLA summary counts (`normal`, `nearDue`, `overdue`) and top 50 urgent open orders (`ADMIN`, `DIRECTOR`, `HEAD`).

**Response:**
```json
{
  "success": true,
  "data": {
    "summary": {
      "normal": 120,
      "nearDue": 8,
      "overdue": 3
    },
    "orders": []
  }
}
```

---

### GET `/analytics/strategic`
Get strategic analytics (`bottlenecks`, `topRevisions`).

**Roles:** `ADMIN`, `DIRECTOR`

---

## ⚙️ Configuration

### GET `/config/groups`
Get public groups list (no auth required).

---

### GET `/config/agencies`
Get agencies list.

**Query Parameters:**
- `groupId` (uuid) — Filter by group

---

### GET `/config/statuses`
Get available order statuses.

---

### GET `/config/document-categories`
Get active document categories (`ORDER`, `REQUEST`, `MEETING_MINUTES`, `OTHER`, and custom admin categories).

### Admin Document Categories (`/admin/document-categories`)
- `GET /admin/document-categories` — List all categories (including inactive)
- `POST /admin/document-categories` — Create category (or restore soft-deleted code)
- `PUT /admin/document-categories/:id` — Update category
- `DELETE /admin/document-categories/:id` — Soft-delete custom unused category

---

## 📁 File Management

### POST `/files/upload`
Upload a file (`multipart/form-data`, field `file`, max 10MB, MIME validated via content bytes + Magika).

### POST `/files/:token/clear`
Remove a staged uploaded file before order submission.

### GET `/files/download/:token`
Download a file after verifying order/template/uploader access.

**Security:** Always sets `Content-Disposition: attachment`.

### GET `/files/history/:orderId`
Get version history (`FileLog`) for an order (requires order access).

---

## 🔔 Notifications

### GET `/notifications`
Get user notifications.

### PATCH `/notifications/:id/read`
Mark a notification as read.

### PATCH `/notifications/read-all`
Mark all user notifications as read.

### DELETE `/notifications`
Clear user notifications.

### POST `/notifications/subscribe`
Save Web Push subscription for the authenticated user.

---

## 📝 Order Notes

### GET `/orders/:orderId/notes`
Get notes for an order.

---

### POST `/orders/:orderId/notes`
Add a note to an order.

**Request Body:**
```json
{
  "content": "เพิ่มหมายเหตุ...",
  "isInternal": true
}
```

---

### DELETE `/orders/:orderId/notes/:noteId`
Delete a note.

**Roles:** ADMIN, or note author

---

## ❌ Error Handling

### Standard Error Response

```json
{
  "success": false,
  "message": "คำอธิบายข้อผิดพลาดภาษาไทย"
}
```

### HTTP Status Codes

| Code | Meaning | Description |
|------|---------|-------------|
| 200 | OK | Request successful |
| 201 | Created | Resource created |
| 400 | Bad Request | Invalid request data |
| 401 | Unauthorized | Missing or invalid token |
| 403 | Forbidden | Insufficient permissions |
| 404 | Not Found | Resource not found |
| 409 | Conflict | Duplicate resource |
| 422 | Unprocessable Entity | Validation error |
| 500 | Internal Server Error | Server error |

---

## 🔒 Security

### Authentication
- JWT tokens via HTTP-only cookies
- Access token: 8 hours expiry (`28800` seconds)
- Refresh token: 7 days expiry
- Anti-timing attack protection

### Authorization
Role-based access control (RBAC):
- **ADMIN** — Full system access (including `/swagger/*` and `/admin/developer/*`)
- **DIRECTOR** — Read-only strategic access
- **HEAD** — Group management, task assignment
- **STAFF** — Assigned task processing
- **CLERK** — Order creation, basic operations
- **AGENCY** — External agency officer (submit/track own agency orders)

### CSRF Protection
All state-changing requests require:
```
X-Requested-With: XMLHttpRequest
```

### File Upload Security
- MIME type validation from file content
- File size limit: 10MB
- Allowed types: PDF, DOCX, XLSX
- Virus scanning (if configured)

---

## 🚀 Rate Limiting

- **General endpoints:** 100 requests/minute
- **Login endpoint:** 5 requests/minute
- **File upload:** 10 requests/minute

---

## 📡 WebSocket Events

### Connection
Obtain a single-use ticket via `POST /api/auth/ws-ticket`, then connect within 30 seconds:
```
ws://localhost:8090/ws?ticket=<single-use-ticket>
```

### Events

#### `order:created`
```json
{
  "event": "order:created",
  "data": { /* order object */ }
}
```

#### `order:updated`
```json
{
  "event": "order:updated",
  "data": { /* order object */ }
}
```

#### `order:status_changed`
```json
{
  "event": "order:status_changed",
  "data": {
    "orderId": "uuid",
    "oldStatus": "RECEIVED",
    "newStatus": "AUDITING"
  }
}
```

#### `notification:new`
```json
{
  "event": "notification:new",
  "data": { /* notification object */ }
}
```

---

## 📚 Additional Resources

### Swagger UI (ADMIN-only, ภาษาไทย)
Interactive API documentation (Thai service & schema field descriptions) is restricted to authenticated `ADMIN` users (`401` unauthenticated, `403` non-admin):
- Development: `http://localhost:8090/swagger/index.html` or `http://localhost:3000/admin/developer/swagger`
- Production: `https://api.ocmd.ksp.go.th/swagger/index.html`

### Regenerate Swagger Docs
```bash
cd backend
go run github.com/swaggo/swag/cmd/swag@v1.16.4 init
# Generates docs/swagger.json, docs/swagger.yaml, and docs/docs.go
```

### Postman Collection
Import the Swagger JSON into Postman for testing:
1. Open Postman
2. Import → Link
3. Enter: `http://localhost:8090/swagger/doc.json`

---

## 🔄 API Versioning

Current version: **v1.0**

Future versions will be prefixed:
- `/api/v1/...` (current, no prefix)
- `/api/v2/...` (future)

---

## 📞 Support

**API Issues:** support@otepc.go.th  
**Documentation:** https://docs.ocmd.ksp.go.th  
**Status Page:** https://status.ocmd.ksp.go.th

---

**Last Updated:** 2026-12-13  
**Maintained By:** Development Team  
**Review Frequency:** Monthly or after major updates
