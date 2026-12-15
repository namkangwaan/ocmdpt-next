"use client";

import { hasAnyRole } from "@/lib/constants/roles";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import type { Role } from "@/types/enums";
import {
  Building2,
  ChevronRight,
  Link2,
  UserCheck,
  Users,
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
    href: "/users/manage",
    label: "จัดการผู้ใช้งาน",
    description: "เพิ่ม แก้ไข และจัดการบัญชีผู้ใช้",
    icon: Users,
    roles: ["ADMIN", "HEAD", "STAFF"],
  },
  {
    href: "/admin/groups",
    label: "จัดการกลุ่มผู้ใช้งาน",
    description: "สร้างและจัดการกลุ่มภายในองค์กร",
    icon: Building2,
    roles: ["ADMIN"],
  },
  {
    href: "/admin/agencies",
    label: "จัดการหน่วยงาน",
    description: "ตั้งค่าข้อมูลหน่วยงานหลัก",
    icon: Building2,
    roles: ["ADMIN", "DIRECTOR"],
  },
  {
    href: "/users/assign",
    label: "มอบหมายผู้ใช้งาน",
    description: "กำหนดผู้ใช้งานลงกลุ่มงาน",
    icon: UserCheck,
    roles: ["ADMIN"],
  },
  {
    href: "/users/assign-agencies",
    label: "มอบหมายหน่วยงาน → กลุ่ม",
    description: "กำหนดหน่วยงานรับผิดชอบลงกลุ่ม",
    icon: Link2,
    roles: ["ADMIN"],
  },
];

export default function UserManagementLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user } = useAuthStore();

  const filteredNav = SUB_NAV.filter(
    (item) => user && hasAnyRole(user, item.roles),
  );

  const isHub = pathname === "/users";

  return (
    <div className="animate-in space-y-6">
      {/* Page Header */}
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-primary font-semibold flex items-center gap-1.5 mb-1">
            <Users className="w-3.5 h-3.5" />
            บริหารจัดการผู้ใช้งาน
          </p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            User Management
          </h1>
          <p className="text-slate-400 text-xs font-medium mt-0.5">
            จัดการสิทธิ์และข้อมูลผู้ใช้งานทั้งระบบ
          </p>
        </div>
        {!isHub && (
          <Link
            href="/users"
            className="flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary-dark transition-colors"
          >
            <UserCheck className="w-3.5 h-3.5" />
            สิทธิ์ผู้ดูแลระบบ
          </Link>
        )}
      </div>

      {/* 2-column layout: left sub-nav + right content */}
      <div className="flex gap-6 items-start">
        {/* Left Sub-Nav */}
        <div className="w-56 shrink-0 bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden sticky top-4">
          {/* Sub-nav header */}
          <div className="px-4 py-4 border-b border-slate-50">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-primary rounded-lg flex items-center justify-center shadow-sm">
                <Users className="w-4 h-4 text-white" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900 leading-none">
                  User Hub
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  เลือกหมวดข้อมูล
                </p>
              </div>
            </div>
          </div>

          {/* Nav Items */}
          <nav className="p-2 space-y-0.5">
            {filteredNav.map((item) => {
              const isActive =
                pathname === item.href ||
                pathname.startsWith(item.href + "/");
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3 py-3 rounded-lg transition-all duration-150 group",
                    isActive
                      ? "bg-primary/8 text-primary"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-700",
                  )}
                >
                  <Icon
                    className={cn(
                      "w-4 h-4 shrink-0 transition-colors",
                      isActive
                        ? "text-primary"
                        : "text-slate-400 group-hover:text-slate-500",
                    )}
                  />
                  <div className="flex-1 min-w-0">
                    <p
                      className={cn(
                        "text-[11px] font-semibold leading-tight truncate",
                        isActive ? "text-primary" : "text-slate-700",
                      )}
                    >
                      {item.label}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate mt-0.5 leading-tight">
                      {item.description}
                    </p>
                  </div>
                  {isActive && (
                    <ChevronRight className="w-3 h-3 text-primary shrink-0" />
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
