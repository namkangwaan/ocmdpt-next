"use client";

import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { getUserRoles, hasAnyRole, hasClerkPrivilege } from "@/lib/constants/roles";
import type { Role } from "@/types/enums";
import {
  Activity,
  BarChart3,
  ChevronRight,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  ListTodo,
  LogOut,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  ShieldCheck,
  User,
  Users,
  Terminal,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "ผู้ดูแลระบบ",
  DIRECTOR: "ผู้อำนวยการ",
  HEAD: "หัวหน้ากลุ่ม",
  STAFF: "เจ้าหน้าที่",
  CLERK: "น้องธุรการ",
  AGENCY: "เจ้าหน้าที่หน่วยงาน",
};

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  roles: Role[];
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: "เมนูหลัก",
    items: [
      {
        href: "/dashboard",
        label: "แดชบอร์ด",
        icon: LayoutDashboard,
        roles: ["ADMIN", "DIRECTOR", "HEAD", "CLERK", "STAFF", "AGENCY"],
      },
      {
        href: "/orders/new",
        label: "บันทึกรายการคำสั่ง / รายงานการประชุม",
        icon: Plus,
        roles: ["CLERK", "ADMIN", "HEAD", "AGENCY"],
      },
      {
        href: "/assignments",
        label: "มอบหมายงาน",
        icon: ClipboardCheck,
        roles: ["ADMIN", "HEAD"],
      },
      {
        href: "/tasks",
        label: "ตรวจสอบคำสั่ง",
        icon: FileText,
        roles: ["STAFF", "ADMIN"],
      },
      {
        href: "/orders",
        label: "รายการคำสั่งทั้งหมด",
        icon: ListTodo,
        roles: ["ADMIN", "DIRECTOR", "HEAD", "CLERK", "STAFF", "AGENCY"],
      },
      {
        href: "/reports/progress",
        label: "ติดตามสถานะ",
        icon: BarChart3,
        roles: ["ADMIN", "DIRECTOR", "HEAD", "CLERK", "STAFF"],
      },
    ],
  },
  {
    title: "รายงานและการจัดการ",
    items: [
      {
        href: "/reports/summary",
        label: "รายงานสรุปภาพรวม",
        icon: BarChart3,
        roles: ["ADMIN", "DIRECTOR", "HEAD"],
      },
      {
        href: "/reports/monthly-survey",
        label: "รายงานรวมเดือน",
        icon: FileSpreadsheet,
        roles: ["ADMIN", "DIRECTOR", "HEAD", "STAFF"],
      },
      {
        href: "/users",
        label: "จัดการผู้ใช้",
        icon: Users,
        roles: ["ADMIN", "HEAD", "STAFF"],
      },
      {
        href: "/admin/settings",
        label: "ตั้งค่าระบบ",
        icon: Settings,
        roles: ["ADMIN"],
      },
      {
        href: "/profile",
        label: "โปรไฟล์ของฉัน",
        icon: User,
        roles: ["ADMIN", "DIRECTOR", "HEAD", "CLERK", "STAFF"],
      },
    ],
  },
];

function useIsClient() {
  return useSyncExternalStore(
    () => () => { },
    () => true,
    () => false
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuthStore();
  const isClient = useIsClient();
  const [isCollapsed, setIsCollapsed] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("sidebar_collapsed") === "true";
    }
    return false;
  });

  const toggleSidebar = () => {
    const newState = !isCollapsed;
    setIsCollapsed(newState);
    localStorage.setItem("sidebar_collapsed", String(newState));
  };

  const handleLogout = async () => {
    if (confirm("ยืนยันการออกจากระบบ?")) {
      await logout();
      window.location.href = "/login";
    }
  };

  if (!isClient) return <aside className="sidebar sidebar--expanded" />;

  return (
    <aside
      className={cn(
        "sidebar shadow-sm group/sidebar z-[100]",
        isCollapsed ? "sidebar--collapsed overflow-visible" : "sidebar--expanded overflow-hidden",
      )}
    >
      {/* Brand & Toggle Header */}
      <div className={cn(
        "flex items-center justify-between px-5 py-6 mb-4 min-h-[88px] relative",
        isCollapsed ? "overflow-visible" : "overflow-hidden"
      )}>
        {!isCollapsed ? (
          <div className="flex items-center gap-4 animate-in fade-in slide-in-from-left-4 duration-300 overflow-hidden">
            <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center text-white shadow-sm shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 leading-tight tracking-tight truncate">
                oCMD Platform
              </h2>
              <p className="text-[11px] font-medium text-primary tracking-wide mt-0.5 truncate">
                OTEPC Official
              </p>
            </div>
          </div>
        ) : (
          <div className="w-full flex justify-start animate-in fade-in duration-300 px-1">
            <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center text-white shadow-sm transition-transform hover:scale-105 active:scale-95 shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
          </div>
        )}

        <button
          onClick={toggleSidebar}
          className={cn(
            "p-1.5 rounded-lg border border-slate-100 bg-white text-slate-400 hover:text-primary hover:bg-slate-50 hover:shadow-sm transition-all z-[60] shadow-sm active:scale-90",
            isCollapsed ? "absolute -right-3 top-7" : "ml-2"
          )}
          title={isCollapsed ? "ขยายเมนู" : "ย่อเมนู"}
        >
          {isCollapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Navigation */}
      <nav className={cn(
        "sidebar__nav no-scrollbar pb-8 relative z-10",
        isCollapsed ? "overflow-visible" : "overflow-y-auto"
      )}>
        <div className="space-y-6 overflow-visible">
          {NAV_SECTIONS.map((section) => {
            const filteredItems = section.items.filter(
              (item) =>
                user &&
                (hasAnyRole(user, item.roles) ||
                  (item.href === "/orders/new" && hasClerkPrivilege(user)))
            );

            if (filteredItems.length === 0) return null;

            return (
              <div key={section.title} className="space-y-1 overflow-visible">
                {!isCollapsed && (
                  <p className="text-[10px] font-bold text-slate-400 px-4 mb-3 uppercase tracking-widest animate-in fade-in duration-300">
                    {section.title}
                  </p>
                )}

                {filteredItems.map((item) => {
                  const isExact = pathname === item.href;
                  const isSubActive = item.href !== "/" && pathname.startsWith(item.href + "/");

                  // Logic for Orders: "All Orders" (/orders) should NOT be active when in "New Order" (/orders/new)
                  let finalActive = isExact;
                  if (item.href === "/orders") {
                    finalActive = pathname === "/orders"; // EXACT main list only
                  } else if (isSubActive) {
                    finalActive = true; // For other paths like /reports/summary
                  }

                  const itemLabel =
                    item.href === "/orders/new"
                      ? user?.role === "AGENCY"
                        ? "ส่งคำสั่ง"
                        : "บันทึกรายการคำสั่ง / รายงานการประชุม"
                      : item.label;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "sidebar__item relative group transition-all duration-300 ease-out",
                        isCollapsed ? "px-3 justify-start h-12 w-full overflow-visible" : "px-4",
                        finalActive
                          ? "bg-primary text-white shadow-premium hover:bg-primary-dark ring-4 ring-primary/5 scale-[1.02]"
                          : "text-slate-400 hover:bg-slate-50 hover:text-primary hover:translate-x-1",
                      )}
                    >
                      <item.icon
                        aria-hidden="true"
                        className={cn(
                          "w-5 h-5 transition-all duration-500 group-hover:scale-125 shrink-0",
                          finalActive ? "text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.3)]" : "text-slate-400 group-hover:text-primary",
                        )}
                      />
                      {!isCollapsed && (
                        <span className="flex-1 truncate animate-in fade-in slide-in-from-left-2 duration-300">
                          {itemLabel}
                        </span>
                      )}

                      {!isCollapsed && finalActive && (
                        <ChevronRight aria-hidden="true" className="w-4 h-4 text-white/50 animate-in fade-in slide-in-from-left-2 group-hover:translate-x-1 transition-transform" />
                      )}

                      {/* Tooltip for Collapsed Sidebar */}
                      {isCollapsed && (
                        <div className="absolute left-[calc(100%-4px)] ml-4 px-3 py-2 bg-white text-slate-800 text-xs font-semibold rounded-lg shadow-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-200 translate-x-[-10px] group-hover:translate-x-0 z-[1000] whitespace-nowrap border border-slate-200 flex items-center">
                          <div className="absolute top-1/2 -left-1 -translate-y-1/2 w-2 h-2 bg-white rotate-45 border-l border-b border-slate-200" />
                          {itemLabel}
                        </div>
                      )}
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </div>
      </nav>

      {/* Footer */}
      <div className={cn(
        "mt-auto border-t border-slate-50 p-4 space-y-4 relative z-20",
        isCollapsed ? "flex flex-col items-start px-3 overflow-visible" : "flex flex-col items-center"
      )}>
        <div className={cn(
          "flex items-center gap-3 bg-slate-50 rounded-lg border border-slate-100 transition-all duration-300 w-full group/user relative",
          isCollapsed ? "p-2 justify-start overflow-visible" : "px-4 py-3 overflow-hidden"
        )}>
          <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-xs font-semibold text-primary shadow-sm shrink-0">
            {user?.fullname?.[0] || "U"}
          </div>
          {!isCollapsed && (
            <div className="flex-1 min-w-0 animate-in fade-in duration-300">
              <p className="text-xs font-semibold text-slate-900 truncate leading-none">{user?.fullname}</p>
              <p className="text-[11px] font-medium text-slate-400 mt-1 truncate">
                {getUserRoles(user).map((r) => ROLE_LABELS[r] ?? r).join(" · ")}
              </p>
            </div>
          )}
        </div>

        <button
          onClick={handleLogout}
          className={cn(
            "sidebar__logout group relative active:scale-[0.97] transition-transform duration-150 w-full",
            isCollapsed && "mx-0 justify-start px-3 h-12 overflow-visible"
          )}
        >
          <LogOut className={cn("w-4 h-4 transition-transform shrink-0", !isCollapsed && "group-hover:-translate-x-1")} />
          {!isCollapsed && <span>ออกจากระบบ</span>}
        </button>
      </div>
    </aside>
  );
}
