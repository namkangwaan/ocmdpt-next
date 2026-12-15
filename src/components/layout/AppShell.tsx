"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  KeyRound,
  LayoutDashboard,
  ListTodo,
  LockKeyhole,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  ShieldCheck,
  User,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAuthStore } from "@/stores/auth-store";
import { getUserRoles, hasAnyRole, hasClerkPrivilege } from "@/lib/constants/roles";
import { getFiscalYear } from "@/lib/constants/fiscal-year";
import type { Role } from "@/types/enums";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "@/components/NotificationBell";
import { PWAInstallButton } from "@/components/PWAInstallButton";
import { useGlobalNotifications } from "@/hooks/use-socket";
import { disconnectSocket } from "@/lib/socket/client";
import { useNotificationStore } from "@/stores/notification-store";
import {
  type MenuPermissionId,
  usePermissionStore,
} from "@/stores/permission-store";
import { toast } from "@/hooks/use-toast";

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "ผู้ดูแลระบบ",
  DIRECTOR: "ผู้อำนวยการ",
  HEAD: "หัวหน้ากลุ่ม",
  STAFF: "เจ้าหน้าที่",
  CLERK: "น้องธุรการ",
  AGENCY: "เจ้าหน้าที่หน่วยงาน",
};

interface NavItem {
  menuId: MenuPermissionId;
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
        menuId: "dashboard",
        href: "/dashboard",
        label: "แดชบอร์ด",
        icon: LayoutDashboard,
        roles: ["ADMIN", "DIRECTOR", "HEAD", "CLERK", "STAFF", "AGENCY"],
      },
      {
        menuId: "new_order",
        href: "/orders/new",
        label: "บันทึกรายการคำสั่ง / รายงานการประชุม",
        icon: Plus,
        roles: ["CLERK", "ADMIN", "HEAD", "AGENCY"],
      },
      {
        menuId: "assignments",
        href: "/assignments",
        label: "มอบหมายงาน",
        icon: ClipboardCheck,
        roles: ["ADMIN", "HEAD"],
      },
      {
        menuId: "tasks",
        href: "/tasks",
        label: "ตรวจสอบคำสั่ง",
        icon: FileText,
        roles: ["STAFF", "ADMIN"],
      },
      {
        menuId: "orders",
        href: "/orders",
        label: "รายการคำสั่งทั้งหมด",
        icon: ListTodo,
        roles: ["ADMIN", "DIRECTOR", "HEAD", "CLERK", "STAFF", "AGENCY"],
      },
      {
        menuId: "progress",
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
        menuId: "summary",
        href: "/reports/summary",
        label: "รายงานสรุปภาพรวม",
        icon: BarChart3,
        roles: ["ADMIN", "DIRECTOR", "HEAD"],
      },
      {
        menuId: "monthly_survey",
        href: "/reports/monthly-survey",
        label: "รายงานรวมเดือน",
        icon: FileSpreadsheet,
        roles: ["ADMIN", "DIRECTOR", "HEAD", "STAFF"],
      },
      {
        menuId: "users",
        href: "/users",
        label: "จัดการผู้ใช้",
        icon: Users,
        roles: ["ADMIN", "HEAD"],
      },
      {
        menuId: "system",
        href: "/admin/settings",
        label: "ตั้งค่าระบบ",
        icon: Settings,
        roles: ["ADMIN"],
      },
      {
        menuId: "feedback",
        href: "/feedback",
        label: "ข้อเสนอแนะ",
        icon: MessageSquare,
        roles: ["ADMIN", "DIRECTOR", "HEAD", "CLERK", "STAFF", "AGENCY"],
      },
      {
        menuId: "profile",
        href: "/profile",
        label: "โปรไฟล์ของฉัน",
        icon: User,
        roles: ["ADMIN", "DIRECTOR", "HEAD", "CLERK", "STAFF", "AGENCY"],
      },
    ],
  },
];

function isNavItemActive(pathname: string, href: string, allHrefs: string[]): boolean {
  if (pathname === href) return true;
  if (!pathname.startsWith(href + "/")) return false;
  // Avoid matching /orders when /orders/new is active
  return !allHrefs.some((other) => other !== href && other.startsWith(href + "/") && pathname.startsWith(other));
}

const SIDEBAR_STORAGE_KEY = "ocmd_sidebar_collapsed";
const sidebarListeners = new Set<() => void>();

function subscribeSidebarCollapsed(listener: () => void) {
  sidebarListeners.add(listener);
  return () => {
    sidebarListeners.delete(listener);
  };
}

function getSidebarCollapsedSnapshot(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function getSidebarCollapsedServerSnapshot(): boolean {
  return false;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const menuPermissions = usePermissionStore((s) => s.menuPermissions);
  const permissionsLoaded = usePermissionStore((s) => s.loaded);
  useGlobalNotifications();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isUserOpen, setIsUserOpen] = useState(false);
  const collapsed = useSyncExternalStore(
    subscribeSidebarCollapsed,
    getSidebarCollapsedSnapshot,
    getSidebarCollapsedServerSnapshot,
  );

  const toggleCollapsed = () => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(!collapsed));
    } catch {
      // Ignore storage write errors
    }
    sidebarListeners.forEach((listener) => listener());
  };

  const role = (user?.role ?? "STAFF") as Role;
  const isOtepcAffiliation = (() => {
    if (!user) return true;
    if (user.role === "AGENCY") return false;
    if (!user.agencyId || !user.agency) return true;
    const text = `${user.agency.shortName ?? ""} ${user.agency.unitName ?? ""}`;
    return (
      text.includes("ก.ค.ศ.") ||
      text.includes("ข้าราชการครูและบุคลากรทางการศึกษา")
    );
  })();
  const roleTheme = isOtepcAffiliation ? "otepc" : "agency";
  const fullName = user?.fullname || user?.username || "ผู้ใช้งาน";
  const fiscalYearBe = getFiscalYear(new Date());
  const isDocs = pathname.startsWith("/docs");

  useEffect(() => {
    document.documentElement.dataset.roleTheme = roleTheme;
    return () => {
      delete document.documentElement.dataset.roleTheme;
    };
  }, [roleTheme]);

  const visibleSections = NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => {
      const allowedRoles = menuPermissions[item.menuId] ?? item.roles;
      return (
        hasAnyRole(user, allowedRoles) ||
        (item.href === "/orders/new" && hasClerkPrivilege(user))
      );
    }),
  })).filter((section) => section.items.length > 0);

  useEffect(() => {
    if (!permissionsLoaded || !user || pathname === "/dashboard") return;
    if (
      (pathname.startsWith("/admin/groups") || pathname.startsWith("/users/groups")) &&
      !hasAnyRole(user, ["ADMIN"])
    ) {
      toast.warning("ไม่มีสิทธิ์เข้าถึงหน้านี้", "เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถจัดการกลุ่มผู้ใช้งานได้");
      router.replace("/dashboard");
      return;
    }
    const flatItems = NAV_SECTIONS.flatMap((s) => s.items);
    const matched = flatItems.find(
      (item) => pathname === item.href || pathname.startsWith(item.href + "/"),
    );
    const matchedMenuId: MenuPermissionId | null = matched
      ? matched.menuId
      : pathname.startsWith("/admin")
        ? "system"
        : null;
    if (!matchedMenuId) return;
    const allowedRoles =
      menuPermissions[matchedMenuId] ??
      matched?.roles ??
      (["ADMIN"] as Role[]);
    const allowed =
      hasAnyRole(user, allowedRoles) ||
      (matchedMenuId === "new_order" && hasClerkPrivilege(user));
    if (!allowed) {
      toast.warning("ไม่มีสิทธิ์เข้าถึงหน้านี้", "สิทธิ์การใช้งานของคุณถูกปรับปรุง ระบบพากลับหน้าหลัก");
      router.replace("/dashboard");
    }
  }, [permissionsLoaded, user, pathname, menuPermissions, router]);

  const allHrefs = visibleSections.flatMap((s) => s.items.map((i) => i.href));

  const handleLogout = async () => {
    setIsUserOpen(false);
    setIsMobileOpen(false);
    disconnectSocket();
    useNotificationStore.getState().reset();
    await logout();
    router.push("/login");
  };

  return (
    <div data-role-theme={roleTheme} className="flex h-dvh flex-col overflow-hidden bg-background text-foreground print:h-auto print:overflow-visible">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-3 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:ring-2 focus:ring-ring"
      >
        ข้ามไปเนื้อหาหลัก
      </a>

      <header className="relative z-40 flex h-[72px] shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 text-slate-800 md:px-8 print:hidden">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            aria-expanded={isMobileOpen}
            aria-label={isMobileOpen ? "ปิดเมนู" : "เปิดเมนู"}
            onClick={() => setIsMobileOpen((open) => !open)}
            className={cn(
              "rounded-md p-2 text-slate-700 hover:bg-primary-50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:hidden",
              isDocs && "hidden",
            )}
          >
            {isMobileOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>

          <Link
            href="/dashboard"
            className="flex min-w-0 items-center gap-2.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-full border border-primary-200 bg-primary-50 text-xs font-bold text-primary"
            >
              ก.ค.ศ.
            </span>
            <span className="hidden min-w-0 leading-tight sm:block">
              <span className="block truncate text-sm font-bold text-primary">oCMD Platform · ระบบตรวจสอบคำสั่ง</span>
              <span className="block text-xs text-slate-500">
                สำนักงาน ก.ค.ศ. · ภารกิจกำกับ ติดตาม และตรวจสอบ
              </span>
            </span>
          </Link>

          <span className="hidden border-l border-slate-200 pl-3 leading-tight lg:block">
            <span className="block text-xs text-slate-500">ปีงบประมาณ</span>
            <span className="block text-sm font-bold tabular-nums text-primary">{fiscalYearBe}</span>
          </span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/docs"
            className="hidden items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-primary-50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:flex"
          >
            <BookOpen size={15} aria-hidden="true" />
            คู่มือ
          </Link>

          {isOtepcAffiliation && <PWAInstallButton />}

          <NotificationBell />

          <div className="relative border-l border-slate-200 pl-4">
            <button
              type="button"
              aria-expanded={isUserOpen}
              aria-label="เมนูบัญชีผู้ใช้"
              className="flex items-center gap-2 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-primary-50"
              onClick={() => setIsUserOpen((open) => !open)}
            >
              <span className="grid h-8 w-8 place-items-center rounded-full border border-primary-200 bg-primary-50 text-xs font-bold text-primary">
                {fullName.slice(0, 1)}
              </span>
              <span className="hidden leading-tight sm:block">
                <span className="block text-xs font-semibold text-slate-900">{fullName}</span>
                <span className="block text-xs text-slate-500">
                  {getUserRoles(user).map((r) => ROLE_LABELS[r] ?? r).join(" · ")}
                </span>
              </span>
            </button>

            {isUserOpen && (
              <div className="absolute right-0 z-40 mt-2 w-56 rounded-md border border-border bg-card p-2 text-foreground shadow-md">
                <p className="px-2 py-1 text-xs font-medium text-muted-foreground">{fullName}</p>
                <Link
                  href="/docs"
                  onClick={() => setIsUserOpen(false)}
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-secondary"
                >
                  <BookOpen size={14} aria-hidden />
                  คู่มือการใช้งาน
                </Link>
                <Link
                  href="/profile"
                  onClick={() => setIsUserOpen(false)}
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-secondary"
                >
                  <User size={14} aria-hidden />
                  โปรไฟล์ของฉัน
                </Link>
                <Link
                  href="/force-change-password"
                  onClick={() => setIsUserOpen(false)}
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-secondary"
                >
                  <KeyRound size={14} aria-hidden />
                  เปลี่ยนรหัสผ่าน
                </Link>
                {role === "ADMIN" && (
                  <Link
                    href="/admin/settings"
                    onClick={() => setIsUserOpen(false)}
                    className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-secondary"
                  >
                    <ShieldCheck size={14} aria-hidden />
                    ตั้งค่าระบบ (Admin)
                  </Link>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="mt-1 w-full justify-start text-destructive hover:bg-destructive/10"
                  onClick={() => void handleLogout()}
                >
                  ออกจากระบบ
                </Button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex shrink-0 items-center justify-center gap-2 border-b border-amber-200/50 bg-amber-50/80 px-4 py-2 text-xs font-medium text-amber-800 md:px-8 print:hidden">
        <LockKeyhole size={14} className="text-amber-600" aria-hidden />
        <span>เอกสารนี้ใช้ภายในสำนักงาน ก.ค.ศ.</span>
        <span className="text-amber-400" aria-hidden>·</span>
        <span>การเข้าถึงถูกบันทึกใน audit log</span>
      </div>

      <div className="relative flex min-h-0 flex-1 w-full print:block print:overflow-visible">
        {isMobileOpen && !isDocs && (
          <button
            type="button"
            aria-label="ปิดเมนู"
            onClick={() => setIsMobileOpen(false)}
            className="fixed inset-0 top-[108px] z-20 bg-slate-200/60 backdrop-blur-sm md:hidden"
          />
        )}
        <aside
          className={cn(
            "z-30 flex w-64 shrink-0 flex-col border-r border-border bg-background px-4 py-4 transition-all duration-200 print:hidden",
            "fixed inset-y-[108px] left-0 md:static md:inset-auto md:h-full md:translate-x-0",
            collapsed ? "lg:w-[72px] lg:px-2" : "lg:w-64 lg:px-4",
            isMobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
            isDocs && "hidden",
          )}
        >
          <div
            className={cn(
              "mb-3 hidden shrink-0 items-center lg:flex",
              collapsed ? "justify-center" : "justify-end",
            )}
          >
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-expanded={!collapsed}
              aria-label={collapsed ? "ขยายแถบเมนู" : "ยุบแถบเมนู"}
              title={collapsed ? "ขยายแถบเมนู" : "ยุบแถบเมนู"}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:border-primary-200 hover:bg-primary-50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {collapsed ? (
                <PanelLeftOpen size={18} aria-hidden="true" />
              ) : (
                <PanelLeftClose size={18} aria-hidden="true" />
              )}
            </button>
          </div>

          <nav aria-label="เมนูหลัก" className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pb-4">
            {visibleSections.map((section, sectionIdx) => (
              <div key={section.title} className="flex flex-col gap-1">
                {sectionIdx > 0 && collapsed && (
                  <div className="my-1 hidden h-px bg-border lg:block" aria-hidden="true" />
                )}
                <p
                  className={cn(
                    "px-2 pb-1 text-xs font-semibold tracking-wider text-muted-foreground",
                    collapsed && "lg:hidden",
                  )}
                >
                  {section.title}
                </p>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = isNavItemActive(pathname, item.href, allHrefs);
                  const itemLabel =
                    item.href === "/orders/new"
                      ? role === "AGENCY"
                        ? "ส่งคำสั่ง / บันทึกหลักฐานคำสั่ง"
                        : "บันทึกรายการคำสั่ง / รายงานการประชุม"
                      : item.label;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={itemLabel}
                      aria-label={itemLabel}
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => setIsMobileOpen(false)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-r-lg border-l-[3px] px-3 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                        collapsed && "lg:justify-center lg:px-0",
                        isActive
                          ? "border-primary bg-primary-50 font-semibold text-primary hover:bg-primary-100"
                          : "border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                      )}
                    >
                      <Icon size={18} className="shrink-0" aria-hidden="true" />
                      <span className={cn("truncate", collapsed && "lg:hidden")}>
                        {itemLabel}
                      </span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="mt-auto shrink-0 border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={() => void handleLogout()}
              title="ออกจากระบบ"
              aria-label="ออกจากระบบ"
              className={cn(
                "flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                collapsed && "lg:px-0",
              )}
            >
              <LogOut size={16} className="shrink-0" aria-hidden="true" />
              <span className={cn(collapsed && "lg:hidden")}>ออกจากระบบ</span>
            </button>
          </div>
        </aside>

        <main id="main" className="min-w-0 flex-1 overflow-y-auto px-4 py-6 md:px-8 md:py-8 print:overflow-visible">
          {children}
        </main>
      </div>

      <p className="pointer-events-none fixed right-4 bottom-2 text-[9px] text-ink/25 print:hidden" aria-hidden>
        {fullName} · {getUserRoles(user).map((r) => ROLE_LABELS[r] ?? r).join(" · ")}
      </p>
    </div>
  );
}
