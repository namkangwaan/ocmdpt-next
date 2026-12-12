"use client";

import { 
  Terminal, 
  Key, 
  ShieldCheck, 
  Code,
  ChevronRight
} from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const CARDS = [
  {
    href: "/admin/developer/api-clients",
    label: "ไคลเอนต์ API",
    description: "จัดการสิทธิ์การเข้าถึงข้อมูลผ่าน API (Private API Access)",
    icon: Key,
    color: "bg-primary-50 text-primary border border-primary-200",
  },
  {
    href: "/admin/developer/swagger",
    label: "เอกสาร API & Sandbox",
    description: "คู่มือการเชื่อมต่อระบบและเครื่องมือทดสอบ API (Swagger UI)",
    icon: ShieldCheck,
    color: "bg-primary-50 text-primary-600",
  },
];

export default function DeveloperHubPage() {
  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Welcome Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-slate-900 relative overflow-hidden shadow-sm">
        <div className="absolute top-0 right-0 w-1/3 h-full bg-primary-50/70 skew-x-12 -mr-10" aria-hidden="true" />
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 bg-primary-50 rounded-xl flex items-center justify-center border border-primary-200" aria-hidden="true">
              <Terminal className="w-7 h-7 text-primary" />
            </div>
            <div>
              <span className="text-xs font-bold tracking-tight uppercase text-primary block mb-0.5">Developer Console</span>
              <span className="text-lg font-bold text-slate-900">oCMD API Services</span>
            </div>
          </div>
          <h2 className="text-4xl font-bold font-display tracking-tight text-slate-900 mb-4">
            ศูนย์กลางนักพัฒนาระบบ
          </h2>
          <p className="text-slate-600 max-w-xl text-base font-medium leading-relaxed">
            บริหารจัดการการเชื่อมต่อข้อมูลระหว่างระบบ oCMD Platform กับหน่วยงานภายนอก 
            ผ่านมาตรฐาน REST API และระบบรักษาความปลอดภัยระดับสูง
          </p>
        </div>
      </div>

      {/* Grid of options */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {CARDS.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="group bg-white p-8 rounded-2xl border border-slate-100 shadow-sm hover:shadow-premium hover:border-primary/20 transition-all duration-300 flex items-start gap-6"
          >
            <div className={cn("w-16 h-16 rounded-2xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110", card.color)} aria-hidden="true">
              <card.icon className="w-8 h-8" />
            </div>
            <div className="flex-1 min-w-0 pt-1">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xl font-bold text-slate-900 group-hover:text-primary transition-colors">
                  {card.label}
                </h3>
                <ChevronRight className="w-6 h-6 text-slate-200 group-hover:text-primary group-hover:translate-x-1 transition-all" aria-hidden="true" />
              </div>
              <p className="text-sm text-slate-500 font-medium leading-relaxed">
                {card.description}
              </p>
            </div>
          </Link>
        ))}
      </div>

      {/* Info Footer */}
      <div className="bg-blue-50 border border-blue-100 rounded-2xl p-6 flex items-start gap-4">
        <div className="p-2 bg-white rounded-lg shadow-sm" aria-hidden="true">
          <Code className="w-5 h-5 text-primary" />
        </div>
        <div className="text-sm">
          <p className="font-bold text-slate-900 mb-1">Developer Notice</p>
          <p className="text-slate-600 leading-relaxed font-medium">
            การเข้าถึง API ทุกส่วนจำเป็นต้องมี API Client Key ที่ได้รับการอนุญาตจากผู้ดูแลระบบ 
            กรุณาเก็บรักษาความลับของกุญแจเข้าถึงอย่างเคร่งครัด
          </p>
        </div>
      </div>
    </div>
  );
}
