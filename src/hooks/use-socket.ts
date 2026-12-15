"use client";

import { useEffect, useRef } from "react";
import { useAuthStore } from "@/stores/auth-store";
import { usePermissionStore } from "@/stores/permission-store";
import { connectSocket, onEvent, offEvent } from "@/lib/socket/client";
import { SOCKET_EVENTS } from "@/lib/socket/events";
import { useNotificationStore } from "@/stores/notification-store";
import { toast } from "@/hooks/use-toast";

export { SOCKET_EVENTS };

type EventHandlers = Partial<Record<string, (data: unknown) => void>>;

/** Exchanges the session for a single-use, 30-second WebSocket ticket (never the JWT). */
async function fetchSocketToken(): Promise<string | null> {
  try {
    const res = await fetch("/api/auth/ws-ticket", {
      method: "POST",
      credentials: "include",
      headers: { "X-Requested-With": "XMLHttpRequest" },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { data?: { ticket?: string } };
    return body.data?.ticket ?? null;
  } catch {
    return null;
  }
}

/**
 * Global WebSocket subscription — mount ONCE in AppShell so incoming
 * `notification:new` events update the Bell store and fire toast immediately.
 */
export function useGlobalNotifications() {
  const userId = useAuthStore((s) => s.user?.id);
  const groupId = useAuthStore((s) => s.user?.groupId);

  useEffect(() => {
    if (!userId) return;

    void useNotificationStore.getState().fetchNotifications(userId);
    void usePermissionStore.getState().fetchMenuPermissions();
    connectSocket(fetchSocketToken, groupId ?? undefined);

    const handleNotificationNew = (raw: unknown) => {
      if (!raw || typeof raw !== "object") return;
      const payload = raw as {
        id: string;
        orderId?: string | null;
        eventType?: string;
        title: string;
        message: string;
        type?: string;
        link?: string;
        isRead: boolean;
        createdAt: string;
      };
      useNotificationStore.getState().pushRealtimeNotification(payload);
      if (payload.type === "success") {
        toast.success(payload.title, payload.message);
      } else if (payload.type === "warning") {
        toast.warning(payload.title, payload.message);
      } else {
        toast.info(payload.title, payload.message);
      }
    };

    const handlePermissionsUpdated = () => {
      void usePermissionStore.getState().fetchMenuPermissions();
      toast.info("อัปเดตสิทธิ์เมนู", "ผู้ดูแลระบบได้ปรับปรุงสิทธิ์เมนูแล้ว ระบบโหลดเมนูใหม่ให้อัตโนมัติ");
    };

    const handleUserUpdated = () => {
      void Promise.all([
        useAuthStore.getState().refreshMe(),
        usePermissionStore.getState().fetchMenuPermissions(),
      ]).then(([ok]) => {
        if (ok) {
          toast.info("อัปเดตสิทธิ์บัญชี", "ข้อมูลบทบาทหรือกลุ่มงานของคุณถูกอัปเดตแล้ว");
        }
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void usePermissionStore.getState().fetchMenuPermissions();
        void useAuthStore.getState().refreshMe();
      }
    };

    onEvent(SOCKET_EVENTS.NOTIFICATION_NEW, handleNotificationNew);
    onEvent(SOCKET_EVENTS.PERMISSIONS_UPDATED, handlePermissionsUpdated);
    onEvent(SOCKET_EVENTS.USER_UPDATED, handleUserUpdated);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      offEvent(SOCKET_EVENTS.NOTIFICATION_NEW, handleNotificationNew);
      offEvent(SOCKET_EVENTS.PERMISSIONS_UPDATED, handlePermissionsUpdated);
      offEvent(SOCKET_EVENTS.USER_UPDATED, handleUserUpdated);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [userId, groupId]);
}

/** Page-level WebSocket listener hook (e.g., auto-refresh orders list). */
export function useSocket(handlers?: EventHandlers) {
  const userId = useAuthStore((s) => s.user?.id);
  const groupId = useAuthStore((s) => s.user?.groupId);
  const handlersRef = useRef<EventHandlers | undefined>(handlers);

  useEffect(() => {
    handlersRef.current = handlers;
  }, [handlers]);

  useEffect(() => {
    if (!userId) return;

    connectSocket(fetchSocketToken, groupId ?? undefined);

    const registered: Array<[string, (data: unknown) => void]> = [];
    const current = handlersRef.current ?? {};
    Object.entries(current).forEach(([event, handler]) => {
      if (!handler) return;
      const stable = (data: unknown) => handlersRef.current?.[event]?.(data);
      onEvent(event, stable);
      registered.push([event, stable]);
    });

    return () => {
      registered.forEach(([event, fn]) => offEvent(event, fn));
    };
  }, [userId, groupId]);
}
