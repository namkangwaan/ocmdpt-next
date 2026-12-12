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
