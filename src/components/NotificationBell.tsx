"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Bell, CheckCircle2, Clock } from "lucide-react";
import { useNotificationStore, type NotificationItem } from "@/stores/notification-store";
import { formatThaiDateTime } from "@/lib/utils/thai-date";
import { cn } from "@/lib/utils";

export function NotificationBell() {
  const router = useRouter();
  const { notifications, unreadCount, markAsRead, markAllAsRead, clearAll } =
    useNotificationStore();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const handleItemClick = (item: NotificationItem) => {
    if (!item.read) {
      void markAsRead(item.id);
    }
    setIsOpen(false);
    if (item.link) {
      router.push(item.link);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-label={`การแจ้งเตือน${unreadCount > 0 ? ` (${unreadCount} รายการใหม่)` : ""}`}
        onClick={() => setIsOpen((prev) => !prev)}
        className="relative grid h-9 w-9 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-primary-50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Bell size={18} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white tabular-nums shadow-sm">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 z-50 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white text-slate-900 shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <span className="text-xs font-bold text-slate-900">
              การแจ้งเตือน {unreadCount > 0 ? `(${unreadCount} ใหม่)` : ""}
            </span>
            <div className="flex items-center gap-3">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllAsRead()}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  อ่านทั้งหมด
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={() => void clearAll()}
                  className="text-xs font-medium text-slate-500 hover:text-rose-600 transition-colors"
                >
                  ล้าง
                </button>
              )}
            </div>
          </div>

          <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="px-4 py-10 text-center text-xs text-slate-500">
                ไม่มีการแจ้งเตือนใหม่
              </p>
            ) : (
              notifications.slice(0, 20).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className={cn(
                    "w-full text-left flex items-start gap-3 px-4 py-3 text-xs transition-colors hover:bg-slate-50",
                    !item.read && "bg-primary-50/50",
                  )}
                >
                  <span className="mt-0.5 shrink-0">
                    {item.type === "warning" ? (
                      <AlertCircle size={15} className="text-amber-600" aria-hidden="true" />
                    ) : item.type === "success" ? (
                      <CheckCircle2 size={15} className="text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Clock size={15} className="text-primary" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-slate-900 truncate">{item.title}</p>
                      {!item.read && (
                        <span
                          className="h-2 w-2 rounded-full bg-primary shrink-0"
                          aria-label="ยังไม่อ่าน"
                        />
                      )}
                    </div>
                    {item.message && (
                      <p className="mt-0.5 text-slate-600 leading-relaxed">{item.message}</p>
                    )}
                    {item.timestamp && (
                      <p className="mt-1 text-xs font-medium text-slate-400 tabular-nums">
                        {formatThaiDateTime(item.timestamp)}
                      </p>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
