# API Conventions — oCMD Platform

## Response Format (MUST be consistent across ALL handlers)

Every API response MUST follow this JSON shape:

```json
{ "success": true,  "data": <payload> }
{ "success": false, "message": "คำอธิบาย error เป็นภาษาไทย" }
```

- NEVER return a bare object without `success`.
- NEVER use `"error"` as a top-level key — always use `"message"`.
- Pagination responses wrap inside `data`: `{ "success": true, "data": { "items": [], "total": 0 } }`.

## HTTP Status Codes

| Situation | Code |
|-----------|------|
| Created a resource | 201 |
| Read / Updated / Deleted | 200 |
| Bad input / validation fail | 400 |
| Not authenticated | 401 |
| Forbidden (authenticated but no permission) | 403 |
| Resource not found | 404 |
| Server error | 500 |

NEVER return 200 for an error. NEVER return 500 for a user input error.

## Route Naming

- Resource collection: `GET /api/orders`
- Single resource: `GET /api/orders/:id`
- Sub-resource: `GET /api/orders/:id/notes`
- State transition: `PATCH /api/orders/:id/status`
- Action on resource: `POST /api/users/:id/reset-password`
- Admin-only scope: `/api/admin/...`

## Thai Language in Error Messages

All user-facing `"message"` values MUST be in Thai. Internal log messages may be in English.

## Middleware Order for New Route Groups

Every new route group that touches user data MUST follow this order:
```go
group := api.Group("/resource",
    middleware.Auth(),                        // 1. Authenticate
    middleware.RequireRoles(models.RoleAdmin), // 2. Authorize (if role-restricted)
)
```
Never skip step 1. Never put RequireRoles before Auth.
