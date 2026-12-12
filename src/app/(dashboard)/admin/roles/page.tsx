"use client";

import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { parseStringArrayJson } from "@/lib/validation/runtime";
import {
    AlertCircle,
    BarChart3,
    CheckCircle2,
    ChevronRight,
    ClipboardCheck,
    FileText,
    LayoutDashboard,
    ListTodo,
    Settings,
    ShieldCheck,
    Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

interface RoleGroup {
  id: string;
  roleName: string;
  description: string;
  permissions: string; // JSON string of menu IDs
}

const MENU_LIST = [
  { id: "DASHBOARD", label: "แดชบอร์ด", icon: LayoutDashboard },
  { id: "ORDERS", label: "รายการคำสั่ง", icon: FileText },
  { id: "ASSIGNMENTS", label: "มอบหมายงาน", icon: ClipboardCheck },
  { id: "MY_TASKS", label: "งานของฉัน", icon: ListTodo },
  { id: "PROGRESS", label: "ติดตามสถานะ", icon: BarChart3 },
  { id: "SUMMARY", label: "รายงานสรุป", icon: BarChart3 },
  { id: "USERS", label: "จัดการผู้ใช้", icon: Users },
  { id: "SWAGGER", label: "API Docs", icon: ShieldCheck },
];

type FetchRolesResult =
  | { ok: true; roles: RoleGroup[] }
  | { ok: false; message?: string };

async function fetchRolesList(signal?: AbortSignal): Promise<FetchRolesResult> {
  const res = await fetch("/api/admin/roles", { signal });
  const data = await res.json();
  if (data.success && Array.isArray(data.data)) {
    return { ok: true, roles: data.data as RoleGroup[] };
  }
  return { ok: false, message: data.message };
}

export default function RoleGroupPage() {
  const [roles, setRoles] = useState<RoleGroup[]>([]);
  const [selectedRole, setSelectedRole] = useState<RoleGroup | null>(null);
  const [rolePermissions, setRolePermissions] = useState<string[]>([]);
  const { success, error } = useToast();

  const rolePermissionsSet = useMemo(
    () => new Set(rolePermissions),
    [rolePermissions],
  );

  const handleSelectRole = useCallback((role: RoleGroup) => {
    setSelectedRole(role);
    setRolePermissions(parseStringArrayJson(role.permissions));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchRolesList(controller.signal)
      .then((res) => {
        if (!res.ok) {
          error("โหลดข้อมูลกลุ่มสิทธิ์ไม่สำเร็จ", res.message || "เกิดข้อผิดพลาด");
          return;
        }
        setRoles(res.roles);
        if (res.roles.length > 0) {
          setSelectedRole(res.roles[0]);
          setRolePermissions(parseStringArrayJson(res.roles[0].permissions));
        }
      })
      .catch((err) => {
        if (err instanceof Error && err.name === "AbortError") return;
        error("เกิดข้อผิดพลาดในการเชื่อมต่อ", "ไม่สามารถโหลดรายการกลุ่มสิทธิ์ได้");
      });
    return () => controller.abort();
  }, [error]);

  const togglePermission = (menuId: string) => {
    setRolePermissions((prev) =>
      prev.includes(menuId)
        ? prev.filter((id) => id !== menuId)
        : [...prev, menuId],
    );
  };

  const handleSave = async () => {
    if (!selectedRole) return;
    try {
      const res = await fetch(
        `/api/admin/roles/${selectedRole.id}/permissions`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-Requested-With": "XMLHttpRequest",
          },
          body: JSON.stringify({
            permissions: JSON.stringify(rolePermissions),
          }),
        },
      );
      if (res.ok) {
        success(
          "บันทึกสำเร็จ",
          `ปรับปรุงสิทธิ์ของกลุ่ม ${selectedRole.roleName} เรียบร้อยแล้ว`,
        );
        const refreshed = await fetchRolesList();
        if (refreshed.ok) {
          setRoles(refreshed.roles);
          const updated = refreshed.roles.find((r) => r.id === selectedRole.id);
          if (updated) setSelectedRole(updated);
        }
      } else {
        const data = await res.json().catch(() => ({}));
        error("บันทึกไม่สำเร็จ", data.message || "ไม่สามารถปรับปรุงสิทธิ์ได้");
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถบันทึกข้อมูลได้");
    }
  };

  return (
    <div className="animate-in space-y-8 pb-20">
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center text-white shadow-sm" aria-hidden="true">
          <Users className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold font-display text-slate-900 tracking-tight">
            Role Group & Menu Mapping
          </h1>
          <p className="text-slate-500 text-xs font-medium mt-0.5">
            Permission Management System
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Role Selection (4/12) */}
        <div className="lg:col-span-4 space-y-4">
          <h3 className="text-xs font-medium text-slate-400 ml-2 uppercase tracking-wider">
            Available Groups
          </h3>
          <div className="space-y-2">
            {roles.map((role) => (
              <button
                key={role.id}
                onClick={() => handleSelectRole(role)}
                className={cn(
                  "w-full flex items-center justify-between p-5 rounded-lg border transition-colors active:scale-[0.98]",
                  selectedRole?.id === role.id
                    ? "bg-primary text-white border-transparent shadow-sm"
                    : "bg-white border-slate-100 text-slate-600 hover:border-primary/20",
                )}
                aria-pressed={selectedRole?.id === role.id}
              >
                <div className="text-left">
                  <p className="text-sm font-semibold">{role.roleName}</p>
                  <p className={cn("text-xs font-medium mt-1 opacity-60")}>
                    {role.description || "System default role"}
                  </p>
                </div>
                <ChevronRight
                  className={cn(
                    "w-4 h-4 opacity-40",
                    selectedRole?.id === role.id && "opacity-100",
                  )}
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        </div>

        {/* Menu Mapping (8/12) */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white rounded-xl p-8 border border-slate-100 shadow-sm relative overflow-hidden">
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">
                    Menu Permissions:{" "}
                    <span className="text-primary">
                      {selectedRole?.roleName}
                    </span>
                  </h3>
                  <p className="text-slate-400 text-xs font-medium mt-1">
                    Assign accessible modules
                  </p>
                </div>
                <button
                  onClick={handleSave}
                  className="px-8 py-3 bg-primary text-white rounded-lg font-semibold text-xs hover:bg-primary-700 shadow-sm transition-colors active:scale-95 flex items-center gap-2"
                >
                  <Settings className="w-4 h-4" aria-hidden="true" /> บันทึกการเปลี่ยนแปลง
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {MENU_LIST.map((menu) => {
                  const hasPermission = rolePermissionsSet.has(menu.id);
                  return (
                  <button
                    key={menu.id}
                    onClick={() => togglePermission(menu.id)}
                    className={cn(
                      "flex items-center gap-4 p-4 rounded-lg border-2 transition-colors group",
                      hasPermission
                        ? "bg-primary/5 border-primary/20"
                        : "bg-white border-slate-50 hover:border-slate-100",
                    )}
                    aria-pressed={hasPermission}
                  >
                    <div
                      className={cn(
                        "w-10 h-10 rounded-lg flex items-center justify-center transition-colors",
                        hasPermission
                          ? "bg-primary text-white"
                          : "bg-slate-50 text-slate-400 group-hover:text-primary",
                      )}
                      aria-hidden="true"
                    >
                      <menu.icon className="w-5 h-5" />
                    </div>
                    <div className="text-left flex-1">
                      <p
                        className={cn(
                          "text-sm font-semibold",
                          hasPermission
                            ? "text-primary"
                            : "text-slate-600",
                        )}
                      >
                        {menu.label}
                      </p>
                      <p className="text-xs font-medium text-slate-300">
                        {menu.id}
                      </p>
                    </div>
                    {hasPermission ? (
                      <CheckCircle2 className="w-5 h-5 text-primary" aria-hidden="true" />
                    ) : (
                      <div className="w-5 h-5 rounded-full border-2 border-slate-100" aria-hidden="true" />
                    )}
                  </button>
                  );
                })}
              </div>
            </div>

            <div className="absolute top-0 right-0 w-40 h-40 bg-primary-light/5 rounded-full -mt-20 -mr-20 blur-3xl" aria-hidden="true" />
          </div>

          <div className="bg-amber-50 border border-amber-100 rounded-lg p-4 flex gap-3">
            <AlertCircle className="w-5 h-5 text-amber-500 shrink-0" aria-hidden="true" />
            <p className="text-xs font-semibold text-amber-700 leading-relaxed">
              การแก้ไขสิทธิ์จะมีผลทันทีหลังจากที่ผู้ใช้งานในกลุ่มนี้ทำการ
              Refresh หน้าจอ หรือเข้าสู่ระบบใหม่
              กรุณาตรวจสอบความถูกต้องก่อนบันทึกเพื่อป้องกันการเข้าถึงข้อมูลที่ไม่ได้รับอนุญาต
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
