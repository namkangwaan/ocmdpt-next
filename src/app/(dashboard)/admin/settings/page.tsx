"use client";

import { 
  Settings, 
  TableProperties, 
  Shield, 
  Bell,
  ChevronRight,
  ShieldCheck
} from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const CARDS = [
  {
    href: "/admin/settings/general",
    label: "ตั้งค่าทั่วไป",
    description: "ชื่อระบบ, ชื่อหน่วยงาน และปีงบประมาณ",
    icon: Settings,
    color: "bg-indigo-50 text-indigo-600",
  },
  {
    href: "/admin/settings/base-data",
    label: "ตั้งค่าข้อมูลพื้นฐาน",
    description: "จัดการประเภทคำสั่ง และข้อมูลอ้างอิงพื้นฐานของระบบ",
    icon: TableProperties,
    color: "bg-rose-50 text-rose-600",
  },
  {
    href: "/admin/settings/permissions",
    label: "ตั้งค่าเมนูการใช้งาน",
    description: "กำหนดว่าบทบาทใดบ้างที่สามารถเห็นเมนูใน Sidebar",
    icon: ShieldCheck,
    color: "bg-amber-50 text-amber-600",
  },
  {
    href: "/admin/settings/security",
    label: "ความปลอดภัย",
    description: "กำหนดเวลา Session และการยืนยันตัวตน",
    icon: Shield,
    color: "bg-emerald-50 text-emerald-600",
  },
  {
    href: "/admin/settings/notifications",
    label: "การแจ้งเตือน Email",
    description: "ตั้งค่า SMTP และระบบการส่งเมลแจ้งเตือน",
    icon: Bell,
    color: "bg-sky-50 text-sky-600",
  },
];

export default function SettingsHubPage() {
  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Welcome Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-slate-900 relative overflow-hidden shadow-sm">
        <div className="absolute top-0 right-0 w-1/3 h-full bg-primary-50/70 skew-x-12 -mr-10" aria-hidden="true" />
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-primary-50 rounded-xl flex items-center justify-center border border-primary-200" aria-hidden="true">
              <ShieldCheck className="w-6 h-6 text-primary" />
            </div>
            <span className="text-sm font-bold tracking-tight uppercase text-primary">System Administrator</span>
          </div>
          <h2 className="text-3xl font-bold font-display tracking-tight text-slate-900 mb-2">
            ยินดีต้อนรับเข้าสู่ศูนย์กลางการตั้งค่า
          </h2>
          <p className="text-slate-600 max-w-lg text-sm font-medium leading-relaxed">
            เลือกหมวดหมู่ที่ต้องการจัดการเพื่อปรับแต่งการทำงานของระบบ oCMD Platform ให้ตรงตามความต้องการของหน่วยงาน
          </p>
        </div>
      </div>

      {/* Grid of options */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {CARDS.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="group bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-premium hover:border-primary/20 transition-all duration-300 flex items-start gap-5"
          >
            <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110", card.color)} aria-hidden="true">
              <card.icon className="w-7 h-7" />
            </div>
            <div className="flex-1 min-w-0 pt-1">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-lg font-bold text-slate-900 group-hover:text-primary transition-colors">
                  {card.label}
                </h3>
                <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-primary group-hover:translate-x-1 transition-all" aria-hidden="true" />
              </div>
              <p className="text-sm text-slate-500 font-medium leading-relaxed line-clamp-2">
                {card.description}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
