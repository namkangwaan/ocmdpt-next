import { disconnectSocket } from "@/lib/socket/client";
import { create } from "zustand";

export type Role = "ADMIN" | "DIRECTOR" | "HEAD" | "STAFF" | "CLERK" | "AGENCY";

export interface AuthUser {
  id: string;
  username: string;
  fullname: string;
  role: Role;
  roles?: Role[];
  extraRoles?: Role[];
  groupId: string | null;
  groupName: string | null;
  agencyId?: string | null;
  agency?: { id: string; shortName: string; unitName: string } | null;
  affiliationSource?: "MANUAL" | "EDUID";
  email: string;
  phone?: string | null;
  mustChangePassword: boolean;
}

interface AuthState {
  user: AuthUser | null;
  setUser: (user: AuthUser | null) => void;
  updateUser: (patch: Partial<AuthUser>) => void;
  refreshMe: () => Promise<boolean>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  updateUser: (patch) =>
    set((state) => ({ user: state.user ? { ...state.user, ...patch } : null })),
  refreshMe: async () => {
    try {
      const res = await fetch("/api/auth/me", { credentials: "include" });
      if (res.status === 401) {
        disconnectSocket();
        set({ user: null });
        if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
          window.location.href = "/login";
        }
        return false;
      }
      if (!res.ok) return false;
      const body = (await res.json()) as { success?: boolean; user?: AuthUser };
      if (body.success && body.user) {
        set({ user: body.user });
        return true;
      }
      return false;
    } catch {
      return false;
    }
  },
  logout: async () => {
    try {
      // 1. Call backend to clear HTTP-only cookies
      await fetch("/api/auth/logout", { 
        method: "POST",
        headers: { "X-Requested-With": "XMLHttpRequest" } 
      });
    } catch (err) {
      console.error("Logout API failed", err);
    } finally {
      // 2. Clean up local resources regardless of API success
      disconnectSocket(); 
      set({ user: null });
    }
  },
}));
