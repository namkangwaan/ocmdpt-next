"use client";

import React, { useEffect, useState } from "react";
import {
  Settings,
  ShieldCheck,
  Check,
  X,
  LayoutDashboard,
  FileText,
  FileSpreadsheet,
  ClipboardCheck,
  BarChart3,
  Users,
  Plus,
  ListTodo,
  User,
  MessageSquare,
  Loader2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  DEFAULT_MENU_PERMISSIONS,
  type MenuPermissionId,
  usePermissionStore,
} from "@/stores/permission-store";
import type { Role } from "@/stores/auth-store";
import { cn } from "@/lib/utils";

const ROLES: Role[] = ["ADMIN", "DIRECTOR", "HEAD", "STAFF", "CLERK", "AGENCY"];

const MENUS: Array<{
  id: MenuPermissionId;
  label: string;
  icon: typeof LayoutDashboard;
  category: string;
}> = [
  // หมวดเมนูหลัก
  { id: "dashboard", label: "แดชบอร์ด", icon: LayoutDashboard, category: "เมนูหลัก" },
  { id: "new_order", label: "บันทึกคำสั่งใหม่", icon: Plus, category: "เมนูหลัก" },
  { id: "assignments", label: "มอบหมายงาน", icon: ClipboardCheck, category: "เมนูหลัก" },
  { id: "tasks", label: "ตรวจสอบคำสั่ง", icon: FileText, category: "เมนูหลัก" },
  { id: "orders", label: "รายการคำสั่งทั้งหมด", icon: ListTodo, category: "เมนูหลัก" },
  { id: "progress", label: "ติดตามสถานะ", icon: BarChart3, category: "เมนูหลัก" },

  // หมวดรายงานและการจัดการ
  { id: "summary", label: "รายงานสรุปภาพรวม", icon: BarChart3, category: "รายงานและการจัดการ" },
  { id: "monthly_survey", label: "รายงานรวมเดือน", icon: FileSpreadsheet, category: "รายงานและการจัดการ" },
  { id: "users", label: "จัดการผู้ใช้", icon: Users, category: "รายงานและการจัดการ" },
  { id: "system", label: "ตั้งค่าระบบ", icon: Settings, category: "รายงานและการจัดการ" },
  { id: "feedback", label: "ข้อเสนอแนะ", icon: MessageSquare, category: "รายงานและการจัดการ" },
  { id: "profile", label: "โปรไฟล์ของฉัน", icon: User, category: "รายงานและการจัดการ" },
];

export default function MenuPermissionsPage() {
  const { success, error } = useToast();
  const setGlobalMenuPermissions = usePermissionStore((s) => s.setMenuPermissions);
  const [permissions, setPermissions] = useState<Record<MenuPermissionId, Role[]>>({
    ...DEFAULT_MENU_PERMISSIONS,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch("/api/config/menu-permissions", {
          credentials: "include",
        });
        const body = (await res.json()) as {
          success?: boolean;
          data?: Partial<Record<MenuPermissionId, Role[]>>;
        };
        if (active && body.success && body.data) {
          setPermissions({ ...DEFAULT_MENU_PERMISSIONS, ...body.data });
        }
      } catch {
        if (active) error("โหลดสิทธิ์เมนูไม่สำเร็จ", "กำลังแสดงค่าเริ่มต้นของระบบ");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [error]);

  const togglePermission = (menuId: MenuPermissionId, role: Role) => {
    if (menuId === "system" && role === "ADMIN") return;
    setPermissions((prev) => {
      const current = prev[menuId] || [];
      if (current.includes(role)) {
        return { ...prev, [menuId]: current.filter((r) => r !== role) };
      }
      return { ...prev, [menuId]: [...current, role] };
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/menu-permissions", {
        method: "PUT",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({ permissions }),
      });
      const body = (await res.json()) as {
        success?: boolean;
        message?: string;
        data?: Partial<Record<MenuPermissionId, Role[]>>;
      };
      if (!res.ok || !body.success) {
        error("บันทึกสิทธิ์เมนูไม่สำเร็จ", body.message || "กรุณาลองใหม่อีกครั้ง");
        return;
      }
      if (body.data) {
        setPermissions({ ...DEFAULT_MENU_PERMISSIONS, ...body.data });
        setGlobalMenuPermissions(body.data);
      }
      success("บันทึกการตั้งค่าสิทธิ์เรียบร้อยแล้ว", "สิทธิ์เมนูใหม่ถูกส่งไปยังผู้ใช้งานทุกหน้าจอทันที");
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setSaving(false);
    }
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
                              type="button"
                              aria-pressed={isChecked}
                              disabled={menu.id === "system" && role === "ADMIN"}
                              onClick={() => togglePermission(menu.id, role)}
                              className={cn(
                                "w-10 h-10 rounded-2xl inline-flex items-center justify-center transition-all active:scale-90 disabled:opacity-60 disabled:cursor-not-allowed",
                                isChecked
                                  ? "bg-emerald-500 text-white shadow-sm ring-4 ring-emerald-50"
                                  : "bg-slate-100 text-slate-400 hover:bg-slate-200",
                              )}
                              aria-label={`Toggle ${menu.label} for ${role}`}
                            >
                              {isChecked ? <Check className="w-5 h-5 stroke-[3px]" aria-hidden="true" /> : <X className="w-4 h-4" aria-hidden="true" />}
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
          type="button"
          onClick={() => setPermissions({ ...DEFAULT_MENU_PERMISSIONS })}
          disabled={loading || saving}
          className="px-8 py-4 bg-white border border-slate-200 text-slate-600 rounded-2xl font-bold text-xs uppercase tracking-wider hover:bg-slate-50 transition-all active:scale-95 disabled:opacity-50"
        >
          Reset to Default
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={loading || saving}
          className="px-10 py-4 bg-primary text-white rounded-2xl font-bold text-xs uppercase tracking-wider shadow-sm hover:bg-primary-700 transition-all active:scale-95 flex items-center gap-3 disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <ShieldCheck className="w-4 h-4" aria-hidden="true" />}
          Update Permissions
        </button>
      </div>
    </div>
  );
}
