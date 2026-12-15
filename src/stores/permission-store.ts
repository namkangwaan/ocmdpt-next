import { create } from "zustand";
import type { Role } from "./auth-store";

export type MenuPermissionId =
  | "dashboard"
  | "new_order"
  | "assignments"
  | "tasks"
  | "orders"
  | "progress"
  | "summary"
  | "monthly_survey"
  | "users"
  | "system"
  | "feedback"
  | "profile";

export type MenuPermissionsMatrix = Record<MenuPermissionId, Role[]>;

export const DEFAULT_MENU_PERMISSIONS: MenuPermissionsMatrix = {
  dashboard: ["ADMIN", "DIRECTOR", "HEAD", "CLERK", "STAFF", "AGENCY"],
  new_order: ["CLERK", "ADMIN", "HEAD", "AGENCY"],
  assignments: ["ADMIN", "HEAD"],
  tasks: ["STAFF", "ADMIN"],
  orders: ["ADMIN", "DIRECTOR", "HEAD", "CLERK", "STAFF", "AGENCY"],
  progress: ["ADMIN", "DIRECTOR", "HEAD", "CLERK", "STAFF"],
  summary: ["ADMIN", "DIRECTOR", "HEAD"],
  monthly_survey: ["ADMIN", "DIRECTOR", "HEAD", "STAFF"],
  users: ["ADMIN", "HEAD"],
  system: ["ADMIN"],
  feedback: ["ADMIN", "DIRECTOR", "HEAD", "CLERK", "STAFF", "AGENCY"],
  profile: ["ADMIN", "DIRECTOR", "HEAD", "CLERK", "STAFF", "AGENCY"],
};

interface PermissionState {
  menuPermissions: MenuPermissionsMatrix;
  loaded: boolean;
  setMenuPermissions: (matrix: Partial<Record<string, Role[]>>) => void;
  fetchMenuPermissions: () => Promise<void>;
}

function mergeMatrix(
  incoming?: Partial<Record<string, Role[]>> | null,
): MenuPermissionsMatrix {
  const next: MenuPermissionsMatrix = { ...DEFAULT_MENU_PERMISSIONS };
  if (!incoming) return next;
  for (const key of Object.keys(DEFAULT_MENU_PERMISSIONS) as MenuPermissionId[]) {
    if (Array.isArray(incoming[key])) {
      next[key] = incoming[key];
    }
  }
  return next;
}

export const usePermissionStore = create<PermissionState>((set) => ({
  menuPermissions: { ...DEFAULT_MENU_PERMISSIONS },
  loaded: false,
  setMenuPermissions: (matrix) =>
    set({ menuPermissions: mergeMatrix(matrix), loaded: true }),
  fetchMenuPermissions: async () => {
    try {
      const res = await fetch("/api/config/menu-permissions", {
        credentials: "include",
      });
      if (!res.ok) return;
      const body = (await res.json()) as {
        success?: boolean;
        data?: Partial<Record<string, Role[]>>;
      };
      if (body.success && body.data) {
        set({ menuPermissions: mergeMatrix(body.data), loaded: true });
      }
    } catch {
      // Keep current permissions on transient network error
    }
  },
}));
