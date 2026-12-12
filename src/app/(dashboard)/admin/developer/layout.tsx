"use client";

import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import type { Role } from "@/types/enums";
import {
  ChevronRight,
  Code,
  Key,
  ShieldCheck,
  Terminal,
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
    href: "/admin/developer/api-clients",
    label: "ไคลเอนต์ API",
    description: "จัดการกุญแจเข้าถึง (API Keys)",
    icon: Key,
    roles: ["ADMIN"],
  },
  {
    href: "/admin/developer/swagger",
    label: "เอกสาร API",
    description: "คู่มือการเชื่อมต่อและ Sandbox",
    icon: ShieldCheck,
    roles: ["ADMIN"],
  },
];

export default function DeveloperHubLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user } = useAuthStore();

  const filteredNav = SUB_NAV.filter(
    (item) => user && item.roles.includes(user.role),
  );

  const isHub = pathname === "/admin/developer";

  return (
    <div className="animate-in space-y-6">
      {/* Page Header */}
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-primary font-semibold flex items-center gap-1.5 mb-1">
            <Terminal className="w-3.5 h-3.5" />
            สำหรับนักพัฒนาระบบ
          </p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Developer Hub
          </h1>
          <p className="text-slate-400 text-xs font-medium mt-0.5">
            เครื่องมือและเอกสารประกอบการเชื่อมต่อระบบ (API Management)
          </p>
        </div>
        {!isHub && (
          <Link
            href="/admin/developer"
            className="flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary-dark transition-colors"
          >
            <Terminal className="w-3.5 h-3.5" />
            กลับหน้าหลัก Hub
          </Link>
        )}
      </div>

      <div className="flex gap-6 items-start">
        {/* Left Sub-Nav */}
        <div className="w-60 shrink-0 bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden sticky top-4">
          <div className="px-4 py-4 border-b border-primary-100 bg-primary-50/70">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-white border border-primary-200 rounded-lg flex items-center justify-center shadow-sm text-primary">
                <Code className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900 leading-none">
                  Developer Tools
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  เลือกหัวข้อ
                </p>
              </div>
            </div>
          </div>

          <nav className="p-2 space-y-0.5">
            {filteredNav.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3 py-3 rounded-lg transition-all duration-150 group",
                    isActive
                      ? "bg-primary text-white shadow-sm hover:bg-primary-700"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-700",
                  )}
                >
                  <Icon
                    className={cn(
                      "w-4 h-4 shrink-0 transition-colors",
                      isActive
                        ? "text-white"
                        : "text-slate-400 group-hover:text-slate-500",
                    )}
                  />
                  <div className="flex-1 min-w-0">
                    <p
                      className={cn(
                        "text-[11px] font-bold leading-tight truncate",
                        isActive ? "text-white" : "text-slate-700",
                      )}
                    >
                      {item.label}
                    </p>
                    <p className={cn(
                      "text-[10px] truncate mt-0.5 leading-tight",
                      isActive ? "text-white/70" : "text-slate-400"
                    )}>
                      {item.description}
                    </p>
                  </div>
                  {isActive && (
                    <ChevronRight className="w-3 h-3 text-white/50 shrink-0" />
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
