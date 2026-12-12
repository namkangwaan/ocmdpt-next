# Next.js / React Patterns — oCMD Platform

## Fetch Pattern (standard template for ALL backend calls)

```ts
// State-changing (POST / PUT / PATCH / DELETE)
const res = await fetch("/api/resource", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-Requested-With": "XMLHttpRequest", // REQUIRED — passes CSRF check
  },
  body: JSON.stringify(payload),
});
const data = await res.json();
if (data.success) {
  success("บันทึกสำเร็จ");
} else {
  error("บันทึกไม่สำเร็จ", data.message);
}

// Read-only (GET) — must still have try/catch
try {
  const res  = await fetch("/api/resource");
  const data = await res.json();
  if (data.success) setState(data.data);
} catch {
  error("โหลดข้อมูลไม่สำเร็จ");
}
```

Rules:
- MUST include `"X-Requested-With": "XMLHttpRequest"` on ALL non-GET requests.
- MUST wrap ALL fetch calls in `try/catch`.
- MUST show toast feedback (`error(...)`) on failure — never silently swallow errors.
- MUST NOT use `token` in query string — auth is via HttpOnly cookies automatically.

## Toast Notifications

Import from the project's toast hook — do NOT use `alert()` or `console.error` for user-facing messages:
```ts
import { useToast } from "@/hooks/use-toast";
const { success, error, warning } = useToast();
```

## Auth Store

```ts
import { useAuthStore } from "@/stores/auth-store";
const { user, setUser, clearUser } = useAuthStore();
```

- NEVER read auth state from cookies or localStorage directly.
- `user` may be `null` on first render (hydration) — always guard with `user?.field ?? ""`.
- When user data updates server-side, call `/api/auth/me` and `setUser(data.user)` to sync.

## useEffect + Data Sync

When a form is initialized from server state, MUST use `useEffect` to sync:
```ts
const [form, setForm] = useState({ name: user?.name ?? "" });

useEffect(() => {
  if (user) setForm({ name: user.name ?? "" });
}, [user]); // re-sync when user loads or changes
```
NEVER rely on `useState` initializer alone for server-derived data.

## Component Structure

- `"use client"` pages: keep data fetching in `useCallback` + `useEffect`, not inline.
- Loading states: always set `setLoading(true)` before fetch, `setLoading(false)` in `finally`.
- NEVER import server-only modules (db clients, config secrets) inside `"use client"` components.

## Role-Based UI

Check roles for showing UI elements — but REMEMBER this is UI-only, NOT a security boundary:
```ts
const { user } = useAuthStore();
const isAdmin = user?.role === "ADMIN";
```
Backend MUST enforce the same check independently.

## New Feature Checklist

Before completing any new frontend feature:
1. Does every non-GET fetch have `"X-Requested-With": "XMLHttpRequest"`?
2. Does every fetch have `try/catch` and a toast on failure?
3. Is form state synced with server state via `useEffect`?
4. Are loading/submitting states set correctly with `finally` blocks?
5. Is no auth token stored in `localStorage` or `sessionStorage`?
