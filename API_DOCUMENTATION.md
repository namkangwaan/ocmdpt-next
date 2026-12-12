# oCMD Platform API Documentation
## REST API Reference — v1.0

**Last Updated:** 2026-04-13  
**Base URL:** `https://api.ocmd.ksp.go.th/api` (Production)  
**Base URL:** `http://localhost:8090/api` (Development)  
**Swagger UI:** `/swagger/index.html`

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

All authenticated endpoints require a JWT token in the `Authorization` header:
```
Authorization: Bearer <access_token>
```

### POST `/auth/login`
Login to the system and receive JWT tokens via HTTP-only cookies.

**Request Body:**
```json
{
  "username": "admin",
  "password": "password123"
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
- `access_token` (HTTP-only, 15 min expiry)
- `refresh_token` (HTTP-only, 7 days expiry)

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
- `search` (string) — Search by order code or subject
- `status` (OrderStatus) — Filter by status
- `groupId` (uuid) — Filter by group (ADMIN/DIRECTOR only)
- `agencyId` (uuid) — Filter by agency
- `slaStatus` (string) — Filter by SLA status (NORMAL, NEAR_DUE, OVERDUE)
- `startDate` (date) — Filter by start date
- `endDate` (date) — Filter by end date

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
      "slaStatus": "NORMAL",
      "dueDate": "2026-05-01T00:00:00Z",
      "createdAt": "2026-04-13T10:00:00Z",
      "unit": {
        "id": "uuid",
        "name": "กรมส่งเสริมการปกครองท้องถิ่น"
      }
    }
  ]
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

### GET `/reports/summary`
Get summary statistics.

**Query Parameters:**
- `period` (string) — monthly, quarterly, yearly
- `year` (int) — Buddhist year (e.g., 2569)
- `month` (int) — 1-12
- `quarter` (int) — 1-4

**Response:**
```json
{
  "success": true,
  "data": {
    "label": "เดือนเมษายน 2569",
    "total": 150,
    "byStatus": {
      "RECEIVED": 30,
      "AUDITING": 25,
      "PROPOSED": 50
    },
    "byGroup": [
      {
        "groupId": "uuid",
        "groupName": "กลุ่ม 1",
        "count": 75
      }
    ],
    "byType": {
      "บรรจุและแต่งตั้ง": 80,
      "โอน": 40,
      "เลื่อนระดับ": 30
    }
  }
}
```

---

### GET `/reports/dashboard`
Get dashboard statistics.

**Query Parameters:**
- `period` (string) — monthly, quarterly, yearly
- `year` (int)
- `month` (int)

**Response:**
```json
{
  "success": true,
  "data": {
    "total": 150,
    "byStatus": { ... },
    "byType": { ... }
  }
}
```

---

### GET `/analytics/strategic`
Get strategic analytics (bottlenecks, revisions).

**Roles:** ADMIN, DIRECTOR

**Response:**
```json
{
  "success": true,
  "data": {
    "bottlenecks": [
      {
        "group_name": "กลุ่ม 1",
        "avg_days": 15.5
      }
    ],
    "topRevisions": [
      {
        "unit_name": "กรมส่งเสริม...",
        "revision_count": 5
      }
    ]
  }
}
```

---

### GET `/analytics/sla`
Get SLA monitoring data.

**Response:**
```json
{
  "success": true,
  "data": {
    "normal": 100,
    "nearDue": 30,
    "overdue": 5
  }
}
```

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

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "key": "RECEIVED",
      "label": "รับเรื่อง",
      "color": "slate"
    },
    {
      "key": "AUDITING",
      "label": "ตรวจสอบ",
      "color": "blue"
    }
  ]
}
```

---

## 📁 File Management

### POST `/files/upload`
Upload a file.

**Roles:** Authenticated users

**Request:** `multipart/form-data`
- `file` — File to upload (PDF, DOCX, XLSX, max 10MB)

**Response:**
```json
{
  "success": true,
  "data": {
    "fileToken": "abc123def456",
    "fileName": "document.pdf",
    "fileSize": 1024000,
    "mimeType": "application/pdf"
  }
}
```

---

### GET `/files/:token`
Download a file.

**Security:** Sets `Content-Disposition: attachment`

---

### DELETE `/files/:token`
Delete a file.

**Roles:** ADMIN, or file owner

---

## 🔔 Notifications

### GET `/notifications`
Get user notifications.

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "type": "ORDER_ASSIGNED",
      "title": "มอบหมายงานใหม่",
      "message": "คุณได้รับมอบหมายงาน ORD-2569-001",
      "read": false,
      "createdAt": "2026-04-13T10:00:00Z"
    }
  ]
}
```

---

### PUT `/notifications/:id/read`
Mark notification as read.

---

### DELETE `/notifications/:id`
Delete notification.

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
  "error": "Error message in Thai or English"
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
- Access token: 15 minutes expiry
- Refresh token: 7 days expiry
- Anti-timing attack protection

### Authorization
Role-based access control (RBAC):
- **ADMIN** — Full system access
- **DIRECTOR** — Read-only strategic access
- **HEAD** — Group management, task assignment
- **STAFF** — Assigned task processing
- **CLERK** — Order creation, basic operations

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
```
ws://localhost:8090/ws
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

### Swagger UI
Interactive API documentation available at:
- Development: `http://localhost:8090/swagger/index.html`
- Production: `https://api.ocmd.ksp.go.th/swagger/index.html`

### Regenerate Swagger Docs
```bash
cd backend
swag init
# Generates docs/swagger.json and docs/swagger.yaml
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

**Last Updated:** 2026-04-13  
**Maintained By:** Development Team  
**Review Frequency:** Monthly or after major updates
