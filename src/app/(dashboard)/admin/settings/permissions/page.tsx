"use client";

import React, { useState } from "react";
import { 
  Settings, 
  ShieldCheck, 
  Check, 
  X,
  LayoutDashboard,
  FileText,
  ClipboardCheck,
  BarChart3,
  Users,
  Plus,
  ListTodo,
  User,
  Shield,
  TableProperties,
  Loader2
} from "lucide-react";
import { cn } from "@/lib/utils";

const ROLES = ["ADMIN", "DIRECTOR", "HEAD", "STAFF", "CLERK"];

const MENUS = [
  // หมวดเมนูหลัก
  { id: "dashboard", label: "แดชบอร์ด", icon: LayoutDashboard, category: "เมนูหลัก" },
  { id: "new_order", label: "บันทึกคำสั่งใหม่", icon: Plus, category: "เมนูหลัก" },
  { id: "assignments", label: "มอบหมายงาน", icon: ClipboardCheck, category: "เมนูหลัก" },
  { id: "tasks", label: "ตรวจสอบคำสั่ง", icon: FileText, category: "เมนูหลัก" },
  { id: "orders", label: "รายการคำสั่งทั้งหมด", icon: ListTodo, category: "เมนูหลัก" },
  { id: "progress", label: "ติดตามสถานะ", icon: BarChart3, category: "เมนูหลัก" },
  
  // หมวดรายงานและการจัดการ
  { id: "summary", label: "รายงานสรุปภาพรวม", icon: BarChart3, category: "รายงานและการจัดการ" },
  { id: "users", label: "จัดการผู้ใช้", icon: Users, category: "รายงานและการจัดการ" },
  { id: "system", label: "ตั้งค่าระบบ", icon: Settings, category: "รายงานและการจัดการ" },
  { id: "profile", label: "โปรไฟล์ของฉัน", icon: User, category: "รายงานและการจัดการ" },
];

// สิทธิ์การเข้าถึงเมนูตามบทบาทหน้าที่ (RBAC Matrix) - อัปเดตล่าสุดตามกระบวนการทำงานใหม่
const INITIAL_PERMISSIONS: Record<string, string[]> = {
  dashboard: ["ADMIN", "DIRECTOR", "HEAD", "STAFF", "CLERK"],
  new_order: ["ADMIN", "CLERK"],
  assignments: ["ADMIN", "HEAD"],
  tasks: ["ADMIN", "STAFF"],
  orders: ["ADMIN", "DIRECTOR", "HEAD", "STAFF", "CLERK"],
  progress: ["ADMIN", "DIRECTOR", "HEAD", "STAFF", "CLERK"],
  summary: ["ADMIN", "DIRECTOR", "HEAD"],
  users: ["ADMIN", "HEAD"],
  system: ["ADMIN"],
  profile: ["ADMIN", "DIRECTOR", "HEAD", "STAFF", "CLERK"],
};

export default function MenuPermissionsPage() {
  const [permissions, setPermissions] = useState<Record<string, string[]>>(INITIAL_PERMISSIONS);
  const [saving, setSaving] = useState(false);

  const togglePermission = (menuId: string, role: string) => {
    setPermissions(prev => {
      const current = prev[menuId] || [];
      if (current.includes(role)) {
        return { ...prev, [menuId]: current.filter(r => r !== role) };
      }
      return { ...prev, [menuId]: [...current, role] };
    });
  };

  const handleSave = () => {
    setSaving(true);
    // Simulate API call
    setTimeout(() => {
      setSaving(false);
      alert("บันทึกการตั้งค่าสิทธิ์เรียบร้อยแล้ว (จำลอง)");
    }, 1000);
  };

  return (
    <div className="animate-in space-y-8 pb-20">
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-slate-900 relative overflow-hidden shadow-sm">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary-50 rounded-full -mr-32 -mt-32 blur-3xl" aria-hidden="true" />
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-primary-50 rounded-xl flex items-center justify-center border border-primary-200" aria-hidden="true">
              <ShieldCheck className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-primary">Access Control Matrix</h2>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 mb-2">ตั้งค่าสิทธิ์การเข้าถึงเมนู</h1>
          <p className="text-slate-600 max-w-xl text-sm font-medium leading-relaxed">
            กำหนดว่าบทบาทใดในระบบสามารถมองเห็นและเข้าใช้งานเมนูต่างๆ ได้บ้าง โดยจะอ้างอิงตามกระบวนการทำงาน (Workflow) ล่าสุดของระบบ
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-slate-50">
                <th className="px-10 py-6 text-left text-xs font-bold uppercase tracking-wider text-slate-500">
                  หมวดหมู่ และ รายการเมนู
                </th>
                {ROLES.map(role => (
                  <th key={role} className="px-6 py-6 text-center text-xs font-bold uppercase tracking-wider text-slate-500 border-l border-slate-100">
                    {role}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {["เมนูหลัก", "รายงานและการจัดการ"].map(cat => (
                <React.Fragment key={cat}>
                  <tr className="bg-primary-50/40">
                    <td colSpan={ROLES.length + 1} className="px-10 py-3 text-xs font-bold text-primary uppercase tracking-wider">
                      {cat}
                    </td>
                  </tr>
                  {MENUS.filter(m => m.category === cat).map((menu) => (
                    <tr key={menu.id} className="hover:bg-slate-50/80 transition-all group">
                      <td className="px-10 py-6">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center text-slate-400 group-hover:text-indigo-600 group-hover:shadow-md transition-all border border-slate-100">
                            <menu.icon className="w-5 h-5" />
                          </div>
                          <span className="text-sm font-bold text-slate-700">{menu.label}</span>
                        </div>
                      </td>
                      {ROLES.map(role => {
                        const isChecked = permissions[menu.id]?.includes(role);
                        return (
                          <td key={role} className="px-6 py-6 text-center border-l border-slate-50">
                            <button
                              onClick={() => togglePermission(menu.id, role)}
                              className={cn(
                                "w-10 h-10 rounded-2xl inline-flex items-center justify-center transition-all active:scale-90",
                                isChecked 
                                  ? "bg-emerald-500 text-white shadow-lg shadow-emerald-100 ring-4 ring-emerald-50" 
                                  : "bg-slate-100 text-slate-300 hover:bg-slate-200"
                              )}
                              aria-label={`Toggle ${menu.label} for ${role}`}
                            >
                              {isChecked ? <Check className="w-5 h-5 stroke-[3px]" /> : <X className="w-4 h-4" />}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex justify-end gap-4">
        <button 
          onClick={() => setPermissions(INITIAL_PERMISSIONS)}
          className="px-8 py-4 bg-white border border-slate-200 text-slate-600 rounded-2xl font-bold text-xs uppercase tracking-wider hover:bg-slate-50 transition-all active:scale-95"
        >
          Reset to Default
        </button>
        <button 
          onClick={handleSave}
          disabled={saving}
          className="px-10 py-4 bg-primary text-white rounded-2xl font-bold text-xs uppercase tracking-wider shadow-sm hover:bg-primary-700 transition-all active:scale-95 flex items-center gap-3"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
          Update Permissions
        </button>
      </div>
    </div>
  );
}
