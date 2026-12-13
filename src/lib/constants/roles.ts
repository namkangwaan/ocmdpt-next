import type { Role } from "@/types/enums";

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "ผู้ดูแลระบบ",
  DIRECTOR: "ผู้อำนวยการภารกิจ",
  HEAD: "หัวหน้ากลุ่ม",
  STAFF: "เจ้าหน้าที่กลุ่ม",
  CLERK: "เจ้าหน้าที่ธุรการ",
  AGENCY: "เจ้าหน้าที่หน่วยงาน",
};

export type RoutePermission = {
  path: string;
  roles: Role[];
};

export const ROUTE_PERMISSIONS: RoutePermission[] = [
  { path: "/orders/new", roles: ["CLERK", "ADMIN", "HEAD", "AGENCY"] },
  { path: "/assignments", roles: ["HEAD", "ADMIN"] },
  { path: "/tasks", roles: ["STAFF", "CLERK", "ADMIN"] },
  { path: "/users", roles: ["ADMIN"] },
  { path: "/reports", roles: ["ADMIN", "DIRECTOR", "HEAD"] },
];

export const GROUP_3_NAME = "กลุ่มงานที่ 3";

export interface RoleAwareUser {
  role?: string | null;
  roles?: ReadonlyArray<string> | null;
  extraRoles?: ReadonlyArray<string> | null;
  groupName?: string | null;
}

export function getUserRoles(user: RoleAwareUser | null | undefined): Role[] {
  if (!user) return [];
  const seen = new Set<Role>();
  const out: Role[] = [];
  const add = (r: string | null | undefined) => {
    if (!r) return;
    const role = r as Role;
    if (!seen.has(role)) {
      seen.add(role);
      out.push(role);
    }
  };
  if (Array.isArray(user.roles) && user.roles.length > 0) {
    user.roles.forEach(add);
  } else {
    add(user.role);
    if (Array.isArray(user.extraRoles)) {
      user.extraRoles.forEach(add);
    }
  }
  return out;
}

export function hasRole(
  user: RoleAwareUser | null | undefined,
  target: Role,
): boolean {
  return getUserRoles(user).includes(target);
}

export function hasAnyRole(
  user: RoleAwareUser | null | undefined,
  targets: ReadonlyArray<Role | string>,
): boolean {
  const userRoles = getUserRoles(user);
  return targets.some((t) => userRoles.includes(t as Role));
}

export function hasClerkPrivilege(
  user: RoleAwareUser | null | undefined,
): boolean {
  if (!user) return false;
  return (
    hasRole(user, "CLERK") ||
    (hasRole(user, "STAFF") && user.groupName === GROUP_3_NAME)
  );
}
