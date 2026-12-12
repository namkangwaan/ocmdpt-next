"use client";

import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import type { Role } from "@/types/enums";
import {
  ChevronRight,
  Settings,
  Bell,
  Shield,
  TableProperties,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface SubNavItem {
  href: string;
  label: string;
  description: string;
  icon: React.ElementType;
  roles: Role[];
}

const SUB_NAV: SubNavItem[] = [
  {
    href: "/admin/settings/general",
    label: "ตั้งค่าทั่วไป",
    description: "ชื่อระบบ, ปีงบประมาณ, ข้อมูลทั่วไป",
    icon: Settings,
    roles: ["ADMIN"],
  },
  {
    href: "/admin/settings/permissions",
    label: "ตั้งค่าเมนูการใช้งาน",
    description: "กำหนดสิทธิ์การเข้าถึงเมนูตามบทบาท",
    icon: TableProperties,
    roles: ["ADMIN"],
  },
  {
    href: "/admin/settings/security",
    label: "ความปลอดภัย",
    description: "Session timeout, การพิสูจน์ตัวตน",
    icon: Shield,
    roles: ["ADMIN"],
  },
  {
    href: "/admin/settings/notifications",
    label: "การแจ้งเตือน",
    description: "ตั้งค่าระบบ Email และ SMTP",
    icon: Bell,
    roles: ["ADMIN"],
  },
];

export default function SystemSettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user } = useAuthStore();

  const filteredNav = SUB_NAV.filter(
    (item) => user && item.roles.includes(user.role),
  );

  return (
    <div className="animate-in space-y-6">
      {/* Page Header */}
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-primary font-semibold flex items-center gap-1.5 mb-1">
            <Settings className="w-3.5 h-3.5" aria-hidden="true" />
            บริหารจัดการระบบ
          </p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            System Settings
          </h1>
          <p className="text-slate-400 text-xs font-medium mt-0.5">
            กำหนดค่าพารามิเตอร์และการทำงานของระบบ oCMD Platform
          </p>
        </div>
      </div>

      <div className="flex gap-6 items-start">
        {/* Left Sub-Nav */}
        <div className="w-64 shrink-0 bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden sticky top-4">
          <div className="px-4 py-4 border-b border-slate-50 bg-slate-50/50">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-primary rounded-lg flex items-center justify-center shadow-sm text-white" aria-hidden="true">
                <Settings className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900 leading-none">
                  Settings Hub
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  เลือกหัวข้อตั้งค่า
                </p>
              </div>
            </div>
          </div>

          <nav className="p-2 space-y-0.5" role="navigation" aria-label="Settings Sub-navigation">
            {filteredNav.map((item) => {
              const isActive = pathname.startsWith(item.href);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3 py-3 rounded-lg transition-all duration-150 group",
                    isActive
                      ? "bg-primary text-white shadow-md"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-700",
                  )}
                  aria-current={isActive ? "page" : undefined}
                >
                  <Icon
                    className={cn(
                      "w-4 h-4 shrink-0 transition-colors",
                      isActive
                        ? "text-white"
                        : "text-slate-400 group-hover:text-slate-500",
                    )}
                    aria-hidden="true"
                  />
                  <div className="flex-1 min-w-0">
                    <p
                      className={cn(
                        "text-xs font-bold leading-tight truncate",
                        isActive ? "text-white" : "text-slate-700",
                      )}
                    >
                      {item.label}
                    </p>
                    <p className={cn(
                      "text-xs truncate mt-0.5 leading-tight",
                      isActive ? "text-white/70" : "text-slate-400"
                    )}>
                      {item.description}
                    </p>
                  </div>
                  {isActive && (
                    <ChevronRight className="w-3 h-3 text-white/50 shrink-0" aria-hidden="true" />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right Content Area */}
        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </div>
  );
}
