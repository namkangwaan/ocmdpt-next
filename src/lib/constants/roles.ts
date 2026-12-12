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

export function hasClerkPrivilege(
  user: { role?: string; groupName?: string | null } | null | undefined,
): boolean {
  if (!user) return false;
  return user.role === "CLERK" || (user.role === "STAFF" && user.groupName === GROUP_3_NAME);
}
