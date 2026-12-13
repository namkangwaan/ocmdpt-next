"use client";

import { useAuthStore } from "@/stores/auth-store";
import { useNotificationStore } from "@/stores/notification-store";
import { cn } from "@/lib/utils";
import { formatThaiDate } from "@/lib/utils/thai-date";
import {
  AlertCircle,
  Bell,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronDown,
  Clock,
  LogOut,
  Search,
  User,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "ผู้ดูแลระบบ",
  DIRECTOR: "ผู้อำนวยการ",
  HEAD: "หัวหน้ากลุ่ม",
  STAFF: "เจ้าหน้าที่",
  CLERK: "น้องธุรการ",
  AGENCY: "เจ้าหน้าที่หน่วยงาน",
};

function useIsClient() {
  return useSyncExternalStore(
    () => () => { },
    () => true,
    () => false
  );
}

export function Header() {
  const { user, logout } = useAuthStore();
  const { notifications, unreadCount, markAllAsRead, clearAll } = useNotificationStore();
  const isClient = useIsClient();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const today = new Date().toISOString();

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setShowUserMenu(false);
    await logout();
    window.location.href = "/login";
  };

  if (!isClient) return <header className="header shadow-sm" />;

  return (
    <header className="header shadow-sm">
      {/* Search Bar */}
      <div className="flex-1 max-w-xl">
        <div className="relative group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-primary transition-colors duration-200" aria-hidden="true" />
          <input
            type="text"
            placeholder="ค้นหาเลขที่คำสั่ง, เรื่อง หรือหน่วยงาน..."
            className="w-full bg-slate-50 border-none rounded-lg py-2.5 pl-12 pr-4 text-sm font-medium text-slate-700 focus:ring-2 focus:ring-primary/10 focus:bg-white transition-all duration-300"
            aria-label="ค้นหา"
          />
        </div>
      </div>

      {/* Right Side Actions */}
      <div className="flex items-center gap-6">
        {/* Date Display */}
        <div className="hidden xl:flex items-center gap-3 px-4 py-2 bg-slate-50 rounded-lg border border-slate-100 hover:bg-white hover:shadow-soft transition-all duration-300 cursor-default group">
          <CalendarIcon className="w-4 h-4 text-primary group-hover:scale-110 transition-transform duration-300" aria-hidden="true" />
          <span className="text-xs font-medium text-slate-600">
            {formatThaiDate(today, { long: true })}
          </span>
        </div>

        {/* Notifications Bell */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            aria-label="การแจ้งเตือน"
            aria-expanded={showNotifications}
            onClick={() => { setShowNotifications(!showNotifications); setShowUserMenu(false); }}
            className={cn(
              "relative p-2.5 rounded-lg transition-all duration-200 active:scale-90 group border-2 min-w-[44px] min-h-[44px]",
              showNotifications
                ? "bg-primary text-white border-primary shadow-premium scale-105"
                : "bg-white border-slate-100 text-slate-400 hover:text-primary hover:border-primary/20 hover:shadow-soft"
            )}
          >
            <Bell className={cn("w-5 h-5 transition-transform duration-300", !showNotifications && "group-hover:rotate-12")} aria-hidden="true" />
            <span className="sr-only">การแจ้งเตือน</span>
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 bg-rose-500 text-white text-xs font-bold rounded-full flex items-center justify-center border-2 border-white shadow-sm group-hover:scale-110 transition-transform">
                {unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-3 w-80 bg-white rounded-xl border border-slate-100 shadow-premium z-50 overflow-hidden animate-in slide-in-from-top-2">
              <div className="p-5 border-b border-slate-50 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">การแจ้งเตือน</h3>
                <button onClick={markAllAsRead} className="text-xs font-medium text-primary hover:underline">
                  อ่านทั้งหมด
                </button>
              </div>

              <div className="max-h-[400px] overflow-y-auto no-scrollbar">
                {notifications.length === 0 ? (
                  <div className="py-12 text-center text-slate-300">
                    <Clock className="w-8 h-8 mx-auto mb-2 opacity-20" aria-hidden="true" />
                    <p className="text-xs font-medium">ไม่มีการแจ้งเตือนในขณะนี้</p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-50">
                    {notifications.map((n) => (
                      <div key={n.id} className={cn("p-4 hover:bg-slate-50 transition-colors cursor-pointer group", !n.read && "bg-primary/5")}>
                        <div className="flex gap-3">
                          <div className={cn(
                            "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                            n.type === "success" ? "bg-emerald-100 text-emerald-600" : "bg-indigo-100 text-primary"
                          )}>
                            {n.type === "success" ? <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> : <AlertCircle className="w-4 h-4" aria-hidden="true" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-slate-900 mb-0.5">{n.title}</p>
                            <p className="text-xs text-slate-500 leading-relaxed line-clamp-2">{n.message}</p>
                            <p className="text-[11px] font-medium text-slate-300 mt-1.5">
                              {new Date(n.timestamp).toLocaleTimeString("th-TH")}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                onClick={clearAll}
                className="w-full py-3 bg-slate-50 text-xs font-medium text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-colors"
              >
                ล้างรายการทั้งหมด
              </button>
            </div>
          )}
        </div>

        <div className="h-8 w-px bg-slate-100 mx-2" />

        {/* User Profile Dropdown */}
        <div className="relative" ref={userMenuRef}>
          <button
            onClick={() => { setShowUserMenu(!showUserMenu); setShowNotifications(false); }}
            className="flex items-center gap-3 group min-h-[44px] px-2 rounded-lg hover:bg-slate-50 active:scale-[0.98] transition-all duration-200"
            aria-expanded={showUserMenu}
            aria-haspopup="true"
          >
            <div className="text-right">
              <p className="text-xs font-semibold text-slate-900 leading-none">{user?.fullname}</p>
              <p className="text-[11px] font-medium text-slate-400 mt-1">
                {ROLE_LABELS[user?.role ?? ""] ?? user?.role}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center text-white shadow-sm group-hover:scale-105 group-active:scale-95 transition-all duration-300">
              <User className="w-5 h-5" aria-hidden="true" />
            </div>
            <ChevronDown
              className={cn(
                "w-4 h-4 text-slate-300 group-hover:text-slate-600 transition-all duration-300",
                showUserMenu && "rotate-180 text-slate-600"
              )}
              aria-hidden="true"
            />
          </button>

          {showUserMenu && (
            <div className="absolute right-0 mt-3 w-64 bg-white rounded-xl border border-slate-100 shadow-premium z-50 overflow-hidden animate-in slide-in-from-top-2">
              {/* User info */}
              <div className="p-4 border-b border-slate-50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-bold text-base shrink-0">
                    {user?.fullname?.[0] ?? "U"}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{user?.fullname}</p>
                    <p className="text-xs font-medium text-slate-400 truncate">@{user?.username}</p>
                  </div>
                </div>
                <span className="mt-3 inline-block text-xs font-medium px-2.5 py-1 rounded-full bg-primary-50 text-primary-700">
                  {ROLE_LABELS[user?.role ?? ""] ?? user?.role}
                </span>
              </div>

              {/* Menu items */}
              <div className="py-1">
                <Link
                  href="/profile"
                  onClick={() => setShowUserMenu(false)}
                  className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <User className="w-4 h-4 text-slate-400" aria-hidden="true" />
                  โปรไฟล์ของฉัน
                </Link>
              </div>

              <div className="border-t border-slate-50 py-1">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  ออกจากระบบ
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
