import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { parseJwtPayload } from "@/lib/validation/jwt";
import type { Role } from "@/types/enums";

const PUBLIC_PATHS = [
  "/login",
  "/forgot-password",
  "/reset-password",
  "/methodology",
];
const FORCE_CHANGE_PATH = "/force-change-password";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8090";

const STATIC_ROUTE_MENU_MAP: ReadonlyArray<[string, string, ReadonlySet<Role>]> = [
  ["/orders/new", "new_order", new Set<Role>(["CLERK", "ADMIN", "HEAD", "AGENCY"])],
  ["/assignments", "assignments", new Set<Role>(["HEAD", "ADMIN"])],
  ["/tasks", "tasks", new Set<Role>(["STAFF", "CLERK", "ADMIN"])],
  ["/users/groups", "system", new Set<Role>(["ADMIN"])],
  ["/users", "users", new Set<Role>(["ADMIN", "HEAD", "STAFF"])],
  ["/admin/groups", "system", new Set<Role>(["ADMIN"])],
  ["/admin", "system", new Set<Role>(["ADMIN"])],
  ["/reports/progress", "progress", new Set<Role>(["ADMIN", "DIRECTOR", "HEAD", "CLERK", "STAFF"])],
  ["/reports/summary", "summary", new Set<Role>(["ADMIN", "DIRECTOR", "HEAD"])],
  ["/reports/monthly-survey", "monthly_survey", new Set<Role>(["ADMIN", "DIRECTOR", "HEAD", "STAFF"])],
];

const SYSTEM_ADMIN_ONLY_PATHS = ["/swagger", "/admin/developer", "/admin/groups", "/users/groups"];

let cachedMenuPermissions: Record<string, Role[]> | null = null;
let cachedPermissionsExpiresAt = 0;

async function getLiveMenuPermissions(token: string): Promise<Record<string, Role[]> | null> {
  const now = Date.now();
  if (cachedMenuPermissions && now < cachedPermissionsExpiresAt) {
    return cachedMenuPermissions;
  }
  try {
    const res = await fetch(`${API_URL}/api/config/menu-permissions`, {
      headers: { Cookie: `access_token=${token}` },
      cache: "no-store",
    });
    if (!res.ok) return cachedMenuPermissions;
    const body = (await res.json()) as {
      success?: boolean;
      data?: Record<string, Role[]>;
    };
    if (body.success && body.data) {
      cachedMenuPermissions = body.data;
      cachedPermissionsExpiresAt = now + 5000;
      return cachedMenuPermissions;
    }
  } catch {
    // Fallback to cached or static map when backend is unreachable
  }
  return cachedMenuPermissions;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/favicon") ||
    (pathname !== "/login" && PUBLIC_PATHS.some((p) => pathname.startsWith(p)))
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get("access_token")?.value;
  const payload = token ? parseJwtPayload(token) : null;
  const isValid = payload !== null && Date.now() / 1000 <= payload.exp;

  if (pathname === "/") {
    return isValid
      ? NextResponse.redirect(new URL("/dashboard", request.url))
      : NextResponse.next();
  }

  if (pathname === "/login") {
    return isValid
      ? NextResponse.redirect(new URL("/dashboard", request.url))
      : NextResponse.next();
  }

  if (!token || !payload || !isValid) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (payload.mustChangePassword && pathname !== FORCE_CHANGE_PATH) {
    return NextResponse.redirect(new URL(FORCE_CHANGE_PATH, request.url));
  }

  const userRoles: Role[] =
    payload.roles && payload.roles.length > 0
      ? payload.roles
      : payload.role
        ? [payload.role]
        : [];
  const isGroup3Staff =
    userRoles.includes("STAFF") && payload.groupName === "กลุ่มงานที่ 3";

  if (SYSTEM_ADMIN_ONLY_PATHS.some((p) => pathname.startsWith(p))) {
    if (!userRoles.includes("ADMIN")) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  const livePermissions = await getLiveMenuPermissions(token);
  for (const [route, menuId, fallbackRoles] of STATIC_ROUTE_MENU_MAP) {
    if (!pathname.startsWith(route)) continue;
    const configured = livePermissions?.[menuId];
    const allowedSet = configured ? new Set<Role>(configured) : fallbackRoles;
    const allowed =
      userRoles.some((r) => allowedSet.has(r)) ||
      (route === "/orders/new" && isGroup3Staff);
    if (!allowed) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    break;
  }

  const response = NextResponse.next();
  response.headers.set("x-user-id", payload.userId || "");
  response.headers.set("x-user-role", payload.role || "");
  response.headers.set("x-user-group", payload.groupId || "");
  return response;
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
