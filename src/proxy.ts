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

const ROUTE_ROLE_MAP: ReadonlyArray<[string, ReadonlySet<Role>]> = [
  ["/swagger", new Set<Role>(["ADMIN"])],
  ["/admin/developer", new Set<Role>(["ADMIN"])],
  ["/orders/new", new Set<Role>(["CLERK", "ADMIN", "HEAD", "AGENCY"])],
  ["/assignments", new Set<Role>(["HEAD", "ADMIN"])],
  ["/tasks", new Set<Role>(["STAFF", "CLERK", "ADMIN"])],
  ["/users", new Set<Role>(["ADMIN", "HEAD"])],
  ["/admin/groups", new Set<Role>(["ADMIN", "HEAD"])],
  [
    "/reports",
    new Set<Role>(["ADMIN", "DIRECTOR", "HEAD", "CLERK", "STAFF"]),
  ],
];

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

  for (const [route, roles] of ROUTE_ROLE_MAP) {
    const allowed =
      userRoles.some((r) => roles.has(r)) ||
      (route === "/orders/new" && isGroup3Staff);
    if (pathname.startsWith(route) && !allowed) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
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
