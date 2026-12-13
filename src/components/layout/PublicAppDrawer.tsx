"use client";

import { useFocusTrap } from "@/hooks/use-focus-trap";
import { cn } from "@/lib/utils";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  Globe,
  LayoutDashboard,
  ListTodo,
  LogIn,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  Terminal,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface DrawerItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: string;
}

interface DrawerSection {
  title: string;
  items: DrawerItem[];
}

const DRAWER_SECTIONS: DrawerSection[] = [
  {
    title: "ข้อมูลสาธารณะ",
    items: [
      { href: "/", label: "แดชบอร์ดสาธารณะ", icon: Globe },
      { href: "/methodology", label: "วิธีคำนวณตัวชี้วัด", icon: BookOpen },
    ],
  },
  {
    title: "เมนูหลักของระบบ",
    items: [
      {
        href: "/dashboard",
        label: "แดชบอร์ดภายใน",
        icon: LayoutDashboard,
        badge: "เข้าสู่ระบบ",
      },
      {
        href: "/orders/new",
        label: "บันทึกรายการคำสั่ง / คำขอ",
        icon: Plus,
      },
      { href: "/orders", label: "รายการคำสั่งทั้งหมด", icon: ListTodo },
      { href: "/assignments", label: "มอบหมายงาน", icon: ClipboardCheck },
      { href: "/tasks", label: "ตรวจสอบคำสั่ง", icon: FileText },
      { href: "/reports/progress", label: "ติดตามสถานะ", icon: Activity },
    ],
  },
  {
    title: "รายงานและการจัดการ",
    items: [
      { href: "/reports/summary", label: "รายงานสรุปภาพรวม", icon: BarChart3 },
      {
        href: "/reports/monthly-survey",
        label: "รายงานรวมเดือน",
        icon: FileSpreadsheet,
      },
      { href: "/users", label: "จัดการผู้ใช้", icon: Users },
      { href: "/admin/settings", label: "ตั้งค่าระบบ", icon: Settings },
      {
        href: "/admin/developer/swagger",
        label: "เอกสาร API (Swagger)",
        icon: Terminal,
      },
    ],
  },
];

interface PublicAppDrawerProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

function DrawerNavContent({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <>
      <nav
        aria-label="เมนูเว็บแอปพลิเคชัน"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
      >
        {DRAWER_SECTIONS.map((section) => (
          <div key={section.title} className="space-y-1">
            {!collapsed && (
              <p className="px-3 pb-1 text-xs font-semibold text-slate-500">
                {section.title}
              </p>
            )}
            <ul className="space-y-1">
              {section.items.map((item) => {
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      title={collapsed ? item.label : undefined}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                        collapsed && "justify-center px-2",
                        isActive
                          ? "bg-primary text-white hover:bg-primary-700 hover:text-white shadow-sm"
                          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                      )}
                    >
                      <item.icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isActive ? "text-white" : "text-slate-500",
                        )}
                        aria-hidden="true"
                      />
                      {!collapsed && (
                        <>
                          <span className="flex-1 truncate">{item.label}</span>
                          {item.badge && !isActive && (
                            <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-xs font-medium text-slate-600">
                              {item.badge}
                            </span>
                          )}
                        </>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-200 p-3">
        <Link
          href="/login"
          onClick={onNavigate}
          title={collapsed ? "เข้าสู่ระบบเจ้าหน้าที่" : undefined}
          className={cn(
            "flex items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-sm font-semibold text-white hover:bg-primary-700 hover:text-white transition-colors shadow-sm",
            collapsed && "px-2",
          )}
        >
          <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!collapsed && (
            <>
              <span>เข้าสู่ระบบเจ้าหน้าที่</span>
              <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </>
          )}
        </Link>
      </div>
    </>
  );
}

export function PublicAppDrawer({
  mobileOpen,
  onCloseMobile,
  collapsed,
  onToggleCollapse,
}: PublicAppDrawerProps) {
  const mobileDialogRef = useFocusTrap(mobileOpen, onCloseMobile);

  return (
    <>
      {/* Desktop Sticky App Drawer */}
      <aside
        aria-label="App Drawer เมนูระบบ"
        className={cn(
          "hidden lg:flex lg:flex-col sticky top-0 h-screen shrink-0 border-r border-slate-200 bg-white transition-all duration-200 print:hidden",
          collapsed ? "w-20" : "w-72",
        )}
      >
        <div
          className={cn(
            "flex items-center border-b border-slate-200 px-4 py-4",
            collapsed ? "justify-center" : "justify-between",
          )}
        >
          {!collapsed && (
            <div className="min-w-0">
              <p
                className="text-sm font-bold text-primary-700 truncate"
                style={{ fontFamily: "var(--font-display)" }}
              >
                oCMD Platform
              </p>
              <p className="text-xs text-slate-500 truncate">
                สำนักงาน ก.ค.ศ.
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "ขยายเมนู App Drawer" : "ย่อเมนู App Drawer"}
            aria-expanded={!collapsed}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <DrawerNavContent collapsed={collapsed} />
      </aside>

      {/* Mobile / Tablet Slide-over App Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden print:hidden">
          <div
            className="fixed inset-0 bg-slate-200/60 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div
            ref={mobileDialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="เมนูหลักของระบบ"
            className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4">
              <div className="min-w-0">
                <p
                  className="text-sm font-bold text-primary-700 truncate"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  oCMD Platform
                </p>
                <p className="text-xs text-slate-500 truncate">
                  สำนักงาน ก.ค.ศ.
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="ปิดเมนูระบบ"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <DrawerNavContent collapsed={false} onNavigate={onCloseMobile} />
          </div>
        </div>
      )}
    </>
  );
}
