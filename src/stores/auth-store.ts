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
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  updateUser: (patch) =>
    set((state) => ({ user: state.user ? { ...state.user, ...patch } : null })),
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
