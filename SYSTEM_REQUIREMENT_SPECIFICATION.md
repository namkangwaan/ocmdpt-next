# System Requirement Specification (SRS)
## oCMD Platform — สำนักงาน ก.ค.ศ.

**Version:** v0.06  
**Date:** 2026-04-13  
**Status:** Production Ready

---

## 1. Introduction

### 1.1 Purpose

This document describes the functional and non-functional requirements for the oCMD Platform (Office of the Khurusapha Management and Digital Platform) — a comprehensive management information system for the Office of the Khurusapha (สำนักงาน ก.ค.ศ.).

### 1.2 Scope

The oCMD Platform is a web-based application that enables:
- Document tracking and workflow management
- Task assignment and monitoring
- Organizational management
- Reporting and analytics
- Strategic planning oversight
- API management for integrations

### 1.3 Definitions and Acronyms

| Term | Definition |
|------|------------|
| oCMD | Office of the Khurusapha Management and Digital Platform |
| ก.ค.ศ. | Khurusapha (Teachers Council of Thailand) |
| oCMD Platform | The complete system described in this document |
| Order | Official document/command (คำสั่ง) |
| Petition | Request document (คำร้อง) |
| Agency | Educational institution or organization |
| Group | Administrative grouping of agencies |
| HEAD | Head of group role |
| CLERK | Clerk/Coordinator role |
| ADMIN | System administrator role |
| STAFF | Staff/Officer role |
| DIRECTOR | Director role |

### 1.4 References

- Next.js 16.2.2 Documentation
- React 19.2.4 Documentation
- Go 1.21+ Documentation
- Gin Web Framework Documentation
- GORM Library Documentation
- PostgreSQL 15+ Documentation
- WCAG 2.1 AA Guidelines

---

## 2. Overall Description

### 2.1 Product Perspective

The oCMD Platform is a standalone web application with the following architecture:

**Frontend:**
- Next.js 16.2.2 (React 19.2.4)
- TypeScript 5.x
- Tailwind CSS 4.x
- Zustand (state management)
- Recharts (data visualization)
- React PDF (PDF viewing)
- XLSX (Excel export)
- Docxtemplater (Word generation)

**Backend:**
- Go 1.21+
- Gin Web Framework
- GORM (ORM library)
- PostgreSQL (database)
- JWT (authentication)

**Infrastructure:**
- Docker & Docker Compose
- Nginx (reverse proxy)
- Node.js runtime (frontend)
- Go runtime (backend)

### 2.2 Product Functions

#### Core Functions

1. **Document Management**
   - Create, read, update, delete orders/petitions
   - Track document status through workflow stages
   - Upload and attach PDF documents
   - Generate official documents (Word, Excel, PDF)

2. **Workflow Management**
   - 7-stage pipeline: RECEIVED → AUDITING → AUDIT_FINISHED → REQUESTING_INFO → INFO_RECEIVED → WAITING_APPROVAL → PROPOSED
   - Status tracking and history
   - Task assignment to staff
   - Approval routing

3. **User & Access Management**
   - Role-based access control (RBAC)
   - 5 roles: ADMIN, DIRECTOR, HEAD, CLERK, STAFF
   - Group-based data scoping
   - Authentication via JWT

4. **Organizational Management**
   - Manage agencies and institutions
   - Create and manage groups
   - Define roles and permissions
   - Configure system settings

5. **Reporting & Analytics**
   - Real-time progress tracking
   - Summary reports (by status, type, period)
   - Data export (Excel, PDF, Word)
   - Dashboard with KPIs and charts

6. **Strategic Planning**
   - Define strategic goals
   - Track KPIs
   - Monitor progress
   - Generate strategic reports

7. **System Administration**
   - API client management
   - Audit logs
   - SLA monitoring
   - Template management
   - Metrics dashboard

### 2.3 User Classes and Characteristics

#### ADMIN (Administrator)

**Characteristics:**
- Technical proficiency: High
- System access: Full
- Responsibilities: System configuration, user management, oversight

**Permissions:**
- Full access to all features
- Manage users, roles, groups
- Configure system settings
- View all data across groups
- Manage API clients

#### DIRECTOR (ผู้บริหาร)

**Characteristics:**
- Technical proficiency: Medium
- System access: Executive view
- Responsibilities: Strategic oversight, approval

**Permissions:**
- View all data across groups
- Approve high-level decisions
- Access strategic planning
- View reports and analytics

#### HEAD (หัวหน้ากลุ่ม)

**Characteristics:**
- Technical proficiency: Medium-High
- System access: Group-level
- Responsibilities: Group management, task assignment

**Permissions:**
- Manage agencies in group
- Assign tasks to staff
- View group data only
- Create orders for group agencies
- Monitor group progress

#### CLERK (เจ้าหน้าที่ประสานงาน)

**Characteristics:**
- Technical proficiency: Medium
- System access: Operational
- Responsibilities: Document processing, coordination

**Permissions:**
- Create and process orders
- Update document status
- Communicate with agencies
- View assigned work
- Generate reports

#### STAFF (เจ้าหน้าที่)

**Characteristics:**
- Technical proficiency: Medium
- System access: Task-specific
- Responsibilities: Task execution

**Permissions:**
- View assigned tasks
- Update task status
- Add notes and comments
- Upload documents

---

## 3. System Features and Requirements

### 3.1 Authentication & Authorization

#### 3.1.1 Login

**Description:** Users authenticate with username and password

**Inputs:**
- Username (email)
- Password

**Outputs:**
- JWT access token (httpOnly cookie)
- User profile data

**Processing:**
1. Validate credentials against database
2. Generate JWT tokens
3. Set httpOnly cookies
4. Return user profile

**Security:**
- Password hashing (bcrypt)
- JWT with expiration
- CSRF protection
- Rate limiting

#### 3.1.2 Role-Based Access Control

**Description:** Access controlled by role and group membership

**Implementation:**
```go
// Middleware checks
middleware.Auth()              // Valid JWT required
middleware.RequireRoles(ADMIN, HEAD)  // Role check
checkOrderAccess(order, user)  // Resource ownership
```

**Access Matrix:**

| Feature | ADMIN | DIRECTOR | HEAD | CLERK | STAFF |
|---------|-------|----------|------|-------|-------|
| User Management | ✅ | ❌ | ❌ | ❌ | ❌ |
| Group Management | ✅ | ❌ | ❌ | ❌ | ❌ |
| Create Order | ✅ | ❌ | ✅ | ✅ | ❌ |
| View All Orders | ✅ | ✅ | ❌ | ❌ | ❌ |
| View Group Orders | ✅ | ✅ | ✅ | ✅ | ❌ |
| Assign Tasks | ✅ | ❌ | ✅ | ❌ | ❌ |
| Update Status | ✅ | ❌ | ✅ | ✅ | ✅ |
| Generate Reports | ✅ | ✅ | ✅ | ✅ | ✅ |

### 3.2 Document Management

#### 3.2.1 Create Order

**Description:** Create new official document

**Inputs:**
- Order number
- Order date
- Order type
- Agency ID
- Content (JSON structure)
- PDF attachment (optional)

**Processing:**
1. Validate agency belongs to user's group (CLERK/HEAD)
2. Validate agency has GroupID assigned
3. Create order record
4. Upload PDF if provided
5. Auto-transition status if assigned (RECEIVED → AUDITING)
6. Log creation in StatusHistory

**Outputs:**
- Created order with ID
- Success/error response

#### 3.2.2 Update Order Status

**Description:** Move order through workflow pipeline

**Valid Transitions:**
```
RECEIVED → AUDITING
AUDITING → AUDIT_FINISHED
AUDIT_FINISHED → REQUESTING_INFO
REQUESTING_INFO → INFO_RECEIVED
INFO_RECEIVED → WAITING_APPROVAL
WAITING_APPROVAL → PROPOSED
```

**Processing:**
1. Verify user has permission
2. Validate status transition
3. Update order status
4. Create StatusHistory entry
5. Send notification (if applicable)

#### 3.2.3 Document Attachment

**Description:** Upload and manage PDF attachments

**Constraints:**
- File type: PDF only
- Max size: 10MB
- Validation: MIME type check from content bytes
- Storage: Token-based file references

**Security:**
- Content-Disposition: attachment on download
- Validate actual file type (not just extension)
- Crypto-random token generation

### 3.3 Task Management

#### 3.3.1 Assign Task

**Description:** Assign order to staff member

**Inputs:**
- Order ID
- Staff user ID
- Task description (optional)

**Processing:**
1. Verify order exists
2. Verify staff exists
3. Verify staff.GroupID == order.Unit.GroupID
4. Create task assignment
5. Update order status if needed

**Constraints:**
- HEAD can only assign within their group
- Staff must belong to same group as order

#### 3.3.2 View Unassigned Tasks

**Description:** Get list of orders without assignment

**Endpoint:** `GET /api/tasks/unassigned`

**Scope:**
- HEAD: Only orders from their group
- ADMIN: All orders

**Filters:**
- Status: RECEIVED, AUDITING
- Group: (for ADMIN)

### 3.4 Reporting

#### 3.4.1 Summary Report

**Description:** Generate comprehensive summary

**Inputs:**
- Period type (yearly, quarterly, monthly)
- Year (Buddhist Era)
- Group ID (optional, for ADMIN)

**Outputs:**
- Total count
- Count by status (7 stages)
- Count by type
- Count by group (if multi-group)

**Format:** JSON for chart rendering

#### 3.4.2 Progress Report

**Description:** Track individual order progress

**Features:**
- Real-time status updates
- Timeline view
- Responsible person
- Days in current status

#### 3.4.3 Export Functions

**Supported Formats:**
- Excel (.xlsx) — Data tables
- Word (.docx) — Official documents
- PDF — Final reports

**Implementation:**
- Lazy-loaded export libraries
- Server-side generation for large datasets

### 3.5 Strategic Planning

#### 3.5.1 Define Strategic Goals

**Description:** Set organizational objectives

**Fields:**
- Goal name
- Description
- Target KPIs
- Timeline
- Responsible unit

#### 3.5.2 Track KPIs

**Description:** Monitor key performance indicators

**Metrics:**
- Processing time per stage
- Completion rate
- Backlog count
- SLA compliance

### 3.6 Administration

#### 3.6.1 User Management

**CRUD Operations:**
- Create user with role and group
- Update user details
- Deactivate user
- Reset password

**Constraints:**
- Email must be unique
- Password requirements enforced
- Role must be valid enum value

#### 3.6.2 Group Management

**CRUD Operations:**
- Create group
- Update group name
- Delete group (if no agencies)
- List all groups

**Constraints:**
- Group name must be unique
- Cannot delete group with assigned agencies

#### 3.6.3 Agency Management

**CRUD Operations:**
- Create agency
- Assign to group
- Update agency details
- Deactivate agency

**Constraints:**
- Agency code must be unique
- GroupID required for active agencies

#### 3.6.4 API Client Management

**Description:** Manage external API integrations

**Features:**
- Generate API keys
- Set rate limits
- Define allowed endpoints
- Monitor usage

#### 3.6.5 Audit Logs

**Description:** System activity logging

**Logged Events:**
- User login/logout
- Data modifications
- Permission changes
- API requests
- Errors and exceptions

**Retention:** Configurable (default: 90 days)

---

## 4. External Interface Requirements

### 4.1 User Interfaces

#### Dashboard

**Layout:**
- Header with search and notifications
- Pipeline state bar (7 stages)
- Analytics grid (Tally + Bar chart)
- Quick navigation cards

**Responsive:**
- Mobile: Single column
- Tablet: 2 columns
- Desktop: 3-4 columns

#### Admin Pages

**Common Pattern:**
- Header with action buttons
- Filter bar (search, dropdowns)
- Data table or card grid
- Pagination

### 4.2 API Interfaces

#### RESTful API

**Base URL:** `/api`

**Authentication:**
```
Header: Cookie: access_token=<jwt>
Header: X-Requested-With: XMLHttpRequest (for CSRF)
```

**Response Format:**
```json
{
  "success": true,
  "data": { },
  "message": "Success"
}
```

**Error Format:**
```json
{
  "success": false,
  "error": "ERROR_CODE",
  "message": "Human-readable message"
}
```

#### Key Endpoints

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | /auth/login | Login | ❌ |
| POST | /auth/logout | Logout | ✅ |
| GET | /orders | List orders | ✅ |
| POST | /orders | Create order | ✅ |
| GET | /orders/:id | Get order | ✅ |
| PUT | /orders/:id | Update order | ✅ |
| DELETE | /orders/:id | Delete order | ✅ |
| GET | /api/tasks/unassigned | Unassigned tasks | ✅ |
| POST | /api/tasks/assign | Assign task | ✅ |
| GET | /api/reports/summary | Summary report | ✅ |
| GET | /api/admin/users | List users | ✅ |
| POST | /api/admin/users | Create user | ✅ |

### 4.3 Database Schema

#### Core Tables

**users**
```sql
id, email, password_hash, fullname, role, group_id,
created_at, updated_at, deleted_at
```

**orders**
```sql
id, order_number, order_date, order_type, unit_id,
data (JSONB), status, created_by_id, head_assigned_by_id,
created_at, updated_at, deleted_at
```

**status_history**
```sql
id, order_id, from_status, to_status, changed_by_id,
changed_at, notes
```

**agencies**
```sql
id, name, code, group_id, created_at, updated_at, deleted_at
```

**groups**
```sql
id, name, created_at, updated_at, deleted_at
```

### 4.4 Communications

**Protocols:**
- HTTPS (production)
- HTTP (development)
- WebSocket (future: real-time notifications)

**Ports:**
- Frontend: 3000
- Backend: 8090
- Database: 5432

---

## 5. Non-Functional Requirements

### 5.1 Performance

**Response Times:**
- Page load: < 2s
- API response: < 500ms
- Database query: < 100ms
- File upload: < 5s (10MB)

**Concurrent Users:**
- Supported: 100+ concurrent users
- Peak capacity: 500+ concurrent users

**Database:**
- Query optimization: Indexes on foreign keys
- Connection pooling: 20 connections max

### 5.2 Security

**Authentication:**
- JWT with 24h expiration
- Refresh tokens: 7 days
- Password hashing: bcrypt (cost 10)

**Authorization:**
- Role-based access control
- Resource ownership verification
- Group-based data scoping

**Data Protection:**
- HTTPS in production
- Encrypted database connections
- No secrets in source code
- Environment variables for config

**CSRF Protection:**
- Origin header validation
- X-Requested-With header check
- SameSite cookies

### 5.3 Reliability

**Availability:**
- Target: 99.5% uptime
- Maintenance window: Sunday 02:00-04:00

**Backup:**
- Database: Daily full backup
- Files: Continuous sync
- Retention: 30 days

**Recovery:**
- RTO (Recovery Time Objective): 4 hours
- RPO (Recovery Point Objective): 24 hours

### 5.4 Scalability

**Horizontal Scaling:**
- Frontend: Stateless, auto-scale
- Backend: Stateless, auto-scale
- Database: Read replicas (future)

**Vertical Scaling:**
- Minimum: 2 CPU, 4GB RAM
- Recommended: 4 CPU, 8GB RAM

### 5.5 Usability

**Accessibility:**
- Target: WCAG 2.1 AA (78/100 current)
- Keyboard navigation: Full support
- Screen reader: NVDA, VoiceOver compatible

**Localization:**
- Language: Thai (primary)
- Date format: Buddhist Era (พ.ศ.)
- Timezone: Asia/Bangkok (UTC+7)

**Responsive Design:**
- Mobile: 320px - 640px
- Tablet: 640px - 1024px
- Desktop: 1024px+

### 5.6 Maintainability

**Code Quality:**
- TypeScript strict mode
- ESLint rules enforced
- Go vet + gofmt

**Documentation:**
- API documentation (Swagger)
- Code comments (Go doc)
- User manuals (Thai)

**Testing:**
- Unit tests: 60% coverage target
- Integration tests: Critical paths
- E2E tests: Key user flows

---

## 6. Appendix

### 6.1 Order Status Pipeline

```
1. RECEIVED (รับเรื่อง)
   ↓
2. AUDITING (ตรวจสอบ)
   ↓
3. AUDIT_FINISHED (ตรวจสอบแล้ว)
   ↓
4. REQUESTING_INFO (ขอข้อมูล)
   ↓
5. INFO_RECEIVED (ได้ข้อมูล)
   ↓
6. WAITING_APPROVAL (รอเห็นชอบ)
   ↓
7. PROPOSED (เสนอแล้ว)
```

### 6.2 Order Types

- **WITTHAYATANA** (วิทยฐานะ) — Academic position
- **APPOINTMENT** (บรรจุแต่งตั้ง) — Appointment
- **OTHER** (อื่น ๆ) — Other types

### 6.3 Role Hierarchy

```
ADMIN (ผู้ดูแลระบบ)
  └─ Full system access

DIRECTOR (ผู้บริหาร)
  └─ Executive view, approvals

HEAD (หัวหน้ากลุ่ม)
  └─ Group management, task assignment

CLERK (เจ้าหน้าที่ประสานงาน)
  └─ Document processing

STAFF (เจ้าหน้าที่)
  └─ Task execution
```

### 6.4 Environment Variables

**Backend:**
```
DATABASE_URL=postgresql://user:pass@localhost:5432/db
JWT_SECRET=<32-char-random>
JWT_REFRESH_SECRET=<32-char-random>
ENCRYPTION_KEY=<32-char-random>
SALT_KEY=<32-char-random>
PORT=8090
```

**Frontend:**
```
NEXT_PUBLIC_API_URL=http://localhost:8090
NODE_ENV=development|production
```

---

**Document Control:**
- **Author:** Development Team
- **Reviewers:** Project Stakeholders
- **Approval:** Project Manager
- **Last Updated:** 2026-04-13
- **Version:** v0.06
