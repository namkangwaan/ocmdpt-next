<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:security-rules -->

# Security Rules — oCMD Platform (MUST ALWAYS FOLLOW)

These rules were derived from a formal security audit. Violating any MUST rule is a bug.

## Go Backend (Gin + GORM)

### Secrets & Config

- MUST use `mustGetEnv(key)` (defined in `backend/config/config.go`) for all secrets: `JWT_SECRET`, `JWT_REFRESH_SECRET`, `DATABASE_URL`, `ENCRYPTION_KEY`, `SALT_KEY`. NEVER provide a default fallback string for any secret.
- MUST NOT commit any credential, key, or password as a Go string constant or `getEnv` fallback.
- When adding a new required env var, always add it to `mustGetEnv` in `config.go` AND to `docker-compose.yml` as `${VAR_NAME}` (no hardcoded default if it is a secret).

### Randomness & Tokens

- MUST use `crypto/rand` for all tokens, file identifiers, session values, and nonces. NEVER use `math/rand`, `time.UnixNano()`, or `sha256(input+timestamp)` for security-sensitive values.
- File upload tokens: use `generateFileToken()` in `handlers/files.go` which uses `crypto/rand`. Do not create new ad-hoc token functions.

### File Upload & Download

- MUST validate uploaded file MIME type from actual file content bytes (`http.DetectContentType`) — NEVER trust the `Content-Type` request header or file extension alone as the only check.
- MUST set `Content-Disposition: attachment` on all file download endpoints. NEVER call `c.File()` without setting this header first.

### Security Headers

- The global security headers middleware in `main.go` sets `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Content-Security-Policy`. Do NOT remove it.
- When adding new route groups, verify they are covered by the global middleware (they are, as it is registered on the root router `r`).

### CSRF Origin Check

- The CSRF origin check in `main.go` uses exact string equality (`==`). NEVER change this to `strings.HasPrefix` or `strings.Contains` — that would allow bypass via `http://localhost:30000`.

### Access Control

- Every handler that modifies data MUST verify both: (1) the JWT claims are valid via `middleware.Auth()`, and (2) the requested resource belongs to the authenticated user or the user has an appropriate role.
- For `HEAD` role: always scope queries to `agencies.group_id = groupID`. NEVER allow HEAD-role users to access resources across groups.
- For `OrderNote` delete: the query MUST include `AND order_id = ?` to prevent cross-order deletion (IDOR).

### Database

- MUST check `.Error` on every GORM call that matters. NEVER ignore errors on `Create`, `Save`, `First`, `Find` when the result is returned to the client.
- MUST use parameterized queries (GORM placeholder syntax). NEVER interpolate user input into raw SQL strings.

### Soft Delete Rules (MUST FOLLOW)

- **MUST** use `deleted_by_id` field to track who/what deleted a record:
  - **AGENT/LLM/AI deletion**: If an AI agent (LLM, AGENT, or automated agent) performs deletion, set `deleted_by_id = "AGENT"`
  - **SYSTEM deletion**: If the system itself deletes (cron jobs, cleanup tasks, auto-purge), set `deleted_by_id = "SYSTEM"`
  - **USER deletion**: If a human user deletes, set `deleted_by_id = <user's UUID>` (the actual user ID who performed the action)
- **NEVER** use `db.Delete()` directly without setting `deleted_by_id` first
- **ALWAYS** update `deleted_by_id` BEFORE calling `db.Delete()`:
  ```go
  // Correct pattern:
  db.DB.Model(&record).Update("deleted_by_id", callerID) // or "AGENT" or "SYSTEM"
  db.DB.Delete(&record)
  ```
- **MUST** filter by `deleted_at IS NULL` in all queries unless explicitly querying deleted records
- **NEVER** count or include soft-deleted records in business logic (e.g., HEAD limits, active user counts)
- **MUST** preload `DeletedBy` relationship when displaying deleted records in admin interfaces


---

## Docker / Deployment

- `NODE_ENV` in `docker-compose.yml` MUST be `${NODE_ENV:-development}` — never hardcoded. Set `NODE_ENV=production` in the production `.env` file to enable `Secure` cookies and the secret validation guard.
- API port MUST be bound to `127.0.0.1:8090:8090` in `docker-compose.yml`. NEVER expose as `0.0.0.0:8090:8090` in production configurations.
- After ANY change to Go backend files, rebuild the Docker image: `docker compose build --no-cache api && docker compose up -d api`.

---

## Next.js Frontend

- MUST NOT store auth tokens or session data in `localStorage` or `sessionStorage`. Auth is handled via HttpOnly cookies set by the backend.
- MUST NOT use `dangerouslySetInnerHTML` with unsanitized user content.
- MUST NOT prefix internal backend secrets or connection strings with `NEXT_PUBLIC_`. Only safe, non-secret configuration values may use the `NEXT_PUBLIC_` prefix.
- All state-changing fetch calls MUST include the header `"X-Requested-With": "XMLHttpRequest"` to pass CSRF protection on the backend.
- All fetch calls to the backend MUST have `try/catch` blocks and show user-facing error feedback on failure (toast or inline error message).

---

## Code Review Checklist (run before every PR / Docker rebuild)

1. Did any new handler skip `middleware.Auth()` or `middleware.RequireRoles()`?
2. Does any new handler read a resource without verifying it belongs to the requesting user?
3. Does any new token/ID generation use anything other than `crypto/rand`?
4. Does any new file download call `c.File()` without `Content-Disposition: attachment`?
5. Does any new config value that is a secret use `getEnv` with a fallback? (Must use `mustGetEnv`)
6. Does any new GORM call ignore `.Error`?
7. Does any new frontend fetch lack `try/catch` and error feedback?
8. **Does any soft delete operation properly set `deleted_by_id` before calling `db.Delete()`?**
   - Check: `db.Model(&record).Update("deleted_by_id", callerID)` BEFORE `db.Delete(&record)`
   - Verify: `deleted_by_id` = "AGENT" for AI/LLM, "SYSTEM" for auto-delete, or user UUID for human deletion
9. **Does any query that counts records for business logic (e.g., HEAD limits) properly exclude:**
   - Soft-deleted records (`deleted_at IS NULL`)?
   - Inactive users (`is_active = true`) when counting active limits?
<!-- END:security-rules -->

<!-- BEGIN:swagger-documentation-rules -->

# Swagger API Documentation Update Rules

## เมื่อต้องอัปเดต Swagger Documentation

รัน `scripts\update-swagger.bat` (Windows) หรือ `./scripts/update-swagger.sh` (Linux/Mac) **ทุกครั้ง** ที่มีการเปลี่ยนแปลง:

1. ✅ เพิ่ม/ลบ/แก้ไข API endpoints ใน handlers (orders.go, users.go, auth.go, etc.)
2. ✅ เปลี่ยนแปลง request/response models (struct definitions)
3. ✅ อัปเดต Swagger annotations (@Summary, @Description, @Router, @Param, @Success, @Failure)
4. ✅ เปลี่ยนแปลง authentication/authorization requirements
5. ✅ เพิ่ม/แก้ไข query parameters หรือ path parameters
6. ✅ เปลี่ยนแปลง HTTP methods (GET → POST, etc.)
7. ✅ อัปเดต API version หรือ base path

## วิธีรัน

```bash
# Windows
cd backend
scripts\update-swagger.bat

# Linux/Mac
cd backend
./scripts/update-swagger.sh
```

## ไฟล์ที่จะถูกสร้าง/อัปเดต

- `backend/docs/swagger.json` — OpenAPI specification (JSON)
- `backend/docs/swagger.yaml` — OpenAPI specification (YAML)
- `backend/docs/docs.go` — Go embedded documentation

## ตรวจสอบหลังรัน

1. ตรวจสอบว่าไม่มี error ในการ generate
2. เปิด Swagger UI: `http://localhost:8090/swagger/index.html`
3. ทดสอบ endpoints ที่เปลี่ยนแปลง
4. **MUST commit ไฟล์ที่ generate ใหม่ทั้ง 3 ไฟล์ลง Git**

## Workflow

```
แก้ API code → รัน update-swagger → ตรวจสอบ Swagger UI → Commit ทั้ง code และ docs
```

<!-- END:swagger-documentation-rules -->

<!-- BEGIN:tasklist-workflow-rules -->

# Task List & Changelog Tracking Rules (MUST ALWAYS FOLLOW)

กฎถาวรสำหรับ Agent ทุกตัวในโปรเจกต์ oCMD Platform:

1. **วิเคราะห์และแตก Tasklist ลง `TASKLIST_TODO.md` เสมอ**:
   - ทุกงานที่มีการวิเคราะห์เพิ่มเติม (ขอบเขตงาน ขั้นตอน รายละเอียด และงานย่อย) **ต้อง**แตกเป็น tasklist และบันทึกลงใน `TASKLIST_TODO.md` เสมอ
   - ใช้ `- [ ]` สำหรับงานที่ยังไม่เริ่ม/กำลังวางแผน หรือจัดไว้ในหมวด `### Backlog (Upcoming Features)` หากเป็นงานที่รอเรียกใช้งานในอนาคต
2. **ปิดงานด้วยขีดฆ่า + วันที่ + ชื่อ Branch**:
   - เมื่อดำเนินการ task ใดเสร็จสิ้นแล้ว **ต้อง**อัปเดตรายการนั้นใน `TASKLIST_TODO.md` โดยติ๊กถูก ขีดฆ่า และระบุสัญลักษณ์ว่าดำเนินการแล้ว, วันที่ดำเนินการ (`YYYY-MM-DD`), และชื่อ git branch (ตรวจสอบด้วย `git branch --show-current`) ตามรูปแบบมาตรฐาน:
     ```markdown
     - [x] ~~ชื่องาน / รายละเอียด~~ — ✅ ดำเนินการแล้ว YYYY-MM-DD (branch: <branch-name>)
     ```
3. **อัปเดต `CHANGELOG.md` ควบคู่เสมอ**:
   - ทุกครั้งที่ปิด task ที่มีการเปลี่ยนแปลงในระบบ **ต้อง**อัปเดต `CHANGELOG.md` (พร้อมไฟล์ memory ที่เกี่ยวข้องตาม Mandatory Update Rule ใน `GEMINI.md`) เพื่อบันทึกสิ่งที่เปลี่ยนแปลงลงไปด้วยเสมอ

<!-- END:tasklist-workflow-rules -->
