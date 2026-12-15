"use client";

import { hasAnyRole } from "@/lib/constants/roles";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import type { Role } from "@/types/enums";
import {
  ArrowRight,
  Building2,
  Link2,
  UserCheck,
  Users,
} from "lucide-react";
import Link from "next/link";

interface HubCard {
  href: string;
  label: string;
  description: string;
  icon: React.ElementType;
  color: string;
  roles: Role[];
}

const HUB_CARDS: HubCard[] = [
  {
    href: "/users/manage",
    label: "จัดการผู้ใช้งาน",
    description: "เพิ่ม แก้ไข ลบ และจัดการบัญชีผู้ใช้ รวมถึงรีเซ็ตรหัสผ่าน",
    icon: Users,
    color: "bg-blue-50 text-blue-600 border-blue-100",
    roles: ["ADMIN", "HEAD", "STAFF"],
  },
  {
    href: "/users/groups",
    label: "จัดการกลุ่มผู้ใช้งาน",
    description: "สร้าง แก้ไข และจัดการกลุ่มงานภายในองค์กร",
    icon: Building2,
    color: "bg-violet-50 text-violet-600 border-violet-100",
    roles: ["ADMIN"],
  },
  {
    href: "/users/assign",
    label: "มอบหมายผู้ใช้งาน",
    description: "กำหนดผู้ใช้งานเข้าสู่กลุ่มงานที่เหมาะสม",
    icon: UserCheck,
    color: "bg-emerald-50 text-emerald-600 border-emerald-100",
    roles: ["ADMIN"],
  },
  {
    href: "/users/agencies",
    label: "จัดการหน่วยงาน → กลุ่ม",
    description: "ดูแลหน่วยงานที่รับผิดชอบในแต่ละกลุ่มงาน",
    icon: Building2,
    color: "bg-amber-50 text-amber-600 border-amber-100",
    roles: ["ADMIN", "DIRECTOR"],
  },
  {
    href: "/users/assign-agencies",
    label: "มอบหมายหน่วยงาน → กลุ่ม",
    description: "กำหนดความรับผิดชอบของหน่วยงานลงในกลุ่มงาน",
    icon: Link2,
    color: "bg-rose-50 text-rose-600 border-rose-100",
    roles: ["ADMIN"],
  },
  {
    href: "/users/staff-agencies",
    label: "จับคู่เจ้าหน้าที่ ↔ หน่วยงาน",
    description: "กำหนดหน่วยงาน (สพป./สพม.) ในความรับผิดชอบของเจ้าหน้าที่ ก.ค.ศ.",
    icon: Link2,
    color: "bg-cyan-50 text-cyan-600 border-cyan-100",
    roles: ["ADMIN", "HEAD"],
  },
];

export default function UsersHubPage() {
  const { user } = useAuthStore();

  const visibleCards = HUB_CARDS.filter(
    (card) => user && hasAnyRole(user, card.roles),
  );

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center shadow-sm shrink-0">
            <Users className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              บริหารจัดการผู้ใช้งาน
            </h2>
            <p className="text-sm text-slate-500 mt-1 leading-relaxed">
              ระบบจัดการสิทธิ์และข้อมูลผู้ใช้งานทั้งหมด ครอบคลุมการจัดกลุ่ม
              มอบหมายงาน และกำหนดหน่วยงานที่รับผิดชอบ
            </p>
          </div>
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {visibleCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="group bg-white rounded-xl border border-slate-100 shadow-sm p-5 flex items-start gap-4 hover:border-primary/30 hover:shadow-md transition-all duration-200"
            >
              <div
                className={cn(
                  "w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-110",
                  card.color,
                )}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-900 group-hover:text-primary transition-colors truncate">
                  {card.label}
                </p>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed line-clamp-2">
                  {card.description}
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-300 shrink-0 mt-0.5 group-hover:text-primary group-hover:translate-x-1 transition-all duration-200" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
