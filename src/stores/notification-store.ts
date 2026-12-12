import { toast } from "@/hooks/use-toast";
import { create } from "zustand";

export interface NotificationItem {
  id: string;
  orderId?: string | null;
  eventType?: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning";
  timestamp: string;
  read: boolean;
  link?: string;
}

interface BackendNotificationRow {
  id: string;
  orderId?: string | null;
  eventType?: string;
  title: string;
  message: string;
  type?: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}

function mapBackendNotification(row: BackendNotificationRow): NotificationItem {
  const normType: NotificationItem["type"] =
    row.type === "success" || row.type === "warning" ? row.type : "info";
  return {
    id: row.id,
    orderId: row.orderId,
    eventType: row.eventType,
    title: row.title,
    message: row.message,
    type: normType,
    timestamp: row.createdAt || new Date().toISOString(),
    read: Boolean(row.isRead),
    link: row.link,
  };
}

interface NotificationState {
  notifications: NotificationItem[];
  unreadCount: number;
  loadedForUserId: string | null;
  fetchNotifications: (userId: string) => Promise<void>;
  pushRealtimeNotification: (raw: BackendNotificationRow | NotificationItem) => void;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  clearAll: () => Promise<void>;
  reset: () => void;
}

export const useNotificationStore = create<NotificationState>()((set, get) => ({
  notifications: [],
  unreadCount: 0,
  loadedForUserId: null,

  fetchNotifications: async (userId: string) => {
    if (!userId) return;
    try {
      const res = await fetch("/api/notifications?limit=30", { credentials: "include" });
      const data = await res.json();
      if (res.ok && data.success && data.data) {
        const rows: BackendNotificationRow[] = Array.isArray(data.data.items)
          ? data.data.items
          : [];
        const mapped = rows.map(mapBackendNotification);
        set({
          notifications: mapped,
          unreadCount:
            typeof data.data.unreadCount === "number"
              ? data.data.unreadCount
              : mapped.filter((n) => !n.read).length,
          loadedForUserId: userId,
        });
      }
    } catch {
      // Silent fallback on background initial load
    }
  },

  pushRealtimeNotification: (raw) => {
    const item: NotificationItem =
      "isRead" in raw ? mapBackendNotification(raw) : raw;
    set((state) => {
      if (state.notifications.some((n) => n.id === item.id)) {
        return state;
      }
      const updated = [item, ...state.notifications].slice(0, 50);
      return {
        notifications: updated,
        unreadCount: updated.filter((n) => !n.read).length,
      };
    });
  },

  markAsRead: async (id: string) => {
    const prev = get();
    const target = prev.notifications.find((n) => n.id === id);
    if (!target || target.read) return;

    set((state) => {
      const updated = state.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n,
      );
      return {
        notifications: updated,
        unreadCount: Math.max(0, state.unreadCount - 1),
      };
    });

    try {
      const res = await fetch(`/api/notifications/${id}/read`, {
        method: "PATCH",
        credentials: "include",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      if (!res.ok) throw new Error("failed");
    } catch {
      set({ notifications: prev.notifications, unreadCount: prev.unreadCount });
      toast.error("อัปเดตไม่สำเร็จ", "ไม่สามารถทำเครื่องหมายว่าอ่านแล้วได้");
    }
  },

  markAllAsRead: async () => {
    const prev = get();
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
      unreadCount: 0,
    }));

    try {
      const res = await fetch("/api/notifications/read-all", {
        method: "PATCH",
        credentials: "include",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      if (!res.ok) throw new Error("failed");
    } catch {
      set({ notifications: prev.notifications, unreadCount: prev.unreadCount });
      toast.error("อัปเดตไม่สำเร็จ", "ไม่สามารถทำเครื่องหมายว่าอ่านทั้งหมดได้");
    }
  },

  clearAll: async () => {
    const prev = get();
    set({ notifications: [], unreadCount: 0 });

    try {
      const res = await fetch("/api/notifications", {
        method: "DELETE",
        credentials: "include",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      if (!res.ok) throw new Error("failed");
    } catch {
      set({ notifications: prev.notifications, unreadCount: prev.unreadCount });
      toast.error("ล้างการแจ้งเตือนไม่สำเร็จ", "กรุณาลองใหม่อีกครั้ง");
    }
  },

  reset: () => set({ notifications: [], unreadCount: 0, loadedForUserId: null }),
}));
