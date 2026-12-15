"use client";

import { useFocusTrap } from "@/hooks/use-focus-trap";
import { useToast } from "@/hooks/use-toast";
import { hasRole, ROLE_LABELS } from "@/lib/constants/roles";
import { cn } from "@/lib/utils";
import {
  validateImportUserRow,
  validateUserForm,
  type NormalizedImportUser,
} from "@/lib/validation/admin";
import { useAuthStore } from "@/stores/auth-store";
import type { Role } from "@/types/enums";
import {
  Download,
  Edit2,
  KeyRound,
  Plus,
  Search,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

interface User {
  id: string;
  username: string;
  fullname: string;
  role: Role;
  extraRoles?: Role[];
  roleLabel: string;
  groupId: string | null;
  groupName: string | null;
  agencyId?: string | null;
  agencyName: string | null;
  email: string;
  phone: string | null;
  isActive: boolean;
  mustChangePassword?: boolean;
  group?: { id: string; groupName: string } | null;
  agency?: { id: string; shortName: string; unitName: string } | null;
}

type UserScopeFilter = "all" | "internal" | "agency";

interface Group {
  id: string;
  groupName: string;
  description: string;
}

interface GroupStats {
  id: string;
  groupName: string;
  activeCount: number;
  color: string;
  icon: LucideIcon;
}

const EMPTY_FORM = {
  username: "",
  fullname: "",
  role: "STAFF" as Role,
  extraRoles: [] as Role[],
  email: "",
  phone: "",
  groupId: "",
  isActive: true,
  mustChangePassword: false,
};

const GROUP_COLORS = [
  {
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    border: "border-emerald-100",
    icon: "text-emerald-600",
    active: "bg-emerald-500",
    hoverActive: "hover:bg-emerald-600",
    hoverInactive: "hover:bg-emerald-100",
    shadow: "shadow-emerald-200",
  },
  {
    bg: "bg-blue-50",
    text: "text-blue-700",
    border: "border-blue-100",
    icon: "text-blue-600",
    active: "bg-blue-500",
    hoverActive: "hover:bg-blue-600",
    hoverInactive: "hover:bg-blue-100",
    shadow: "shadow-blue-200",
  },
  {
    bg: "bg-violet-50",
    text: "text-violet-700",
    border: "border-violet-100",
    icon: "text-violet-600",
    active: "bg-violet-500",
    hoverActive: "hover:bg-violet-600",
    hoverInactive: "hover:bg-violet-100",
    shadow: "shadow-violet-200",
  },
  {
    bg: "bg-amber-50",
    text: "text-amber-700",
    border: "border-amber-100",
    icon: "text-amber-600",
    active: "bg-amber-500",
    hoverActive: "hover:bg-amber-600",
    hoverInactive: "hover:bg-amber-100",
    shadow: "shadow-amber-200",
  },
];

const GROUP_ICONS = [UserCheck, UserCheck, UserCheck, UserCheck];

const ROLE_COLORS: Record<Role, string> = {
  ADMIN: "bg-rose-50 text-rose-700 border-rose-100",
  DIRECTOR: "bg-indigo-50 text-primary border-primary/10",
  HEAD: "bg-blue-50 text-blue-700 border-blue-100",
  STAFF: "bg-emerald-50 text-emerald-700 border-emerald-100",
  CLERK: "bg-amber-50 text-amber-700 border-amber-100",
  AGENCY: "bg-teal-50 text-teal-700 border-teal-100",
};

export default function UsersManagePage() {
  const router = useRouter();
  const { success, error } = useToast();
  const { user: currentUser } = useAuthStore();
  const isAdmin = hasRole(currentUser, "ADMIN");
  const isHeadUser = !isAdmin && hasRole(currentUser, "HEAD");
  const isStaffUser = !isAdmin && !isHeadUser && hasRole(currentUser, "STAFF");
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<User | null>(null);
  const [confirmReset, setConfirmReset] = useState<User | null>(null);

  const [groups, setGroups] = useState<Group[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<Role | "">("");
  const [groupFilter, setGroupFilter] = useState<string | "">("");
  const [scopeFilter, setScopeFilter] = useState<UserScopeFilter>("all");
  const showModalTrap = useFocusTrap(showModal, () => setShowModal(false));
  const confirmDeleteTrap = useFocusTrap(!!confirmDelete, () =>
    setConfirmDelete(null),
  );
  const confirmResetTrap = useFocusTrap(!!confirmReset, () =>
    setConfirmReset(null),
  );

  const groupStats = useMemo<GroupStats[]>(() => {
    const activeByGroup = new Map<string, number>();
    for (const u of users) {
      if (u.groupId && u.isActive) {
        activeByGroup.set(u.groupId, (activeByGroup.get(u.groupId) ?? 0) + 1);
      }
    }
    const baseGroups = groups.slice(0, 4).map((group, index) => ({
      id: group.id,
      groupName: group.groupName,
      activeCount: activeByGroup.get(group.id) ?? 0,
      color: GROUP_COLORS[index].bg,
      icon: GROUP_ICONS[index],
      colorIndex: index,
    }));
    if (isHeadUser && currentUser?.groupId) {
      return baseGroups.filter((g) => g.id === currentUser.groupId);
    }
    if (isHeadUser) {
      return [];
    }
    return baseGroups;
  }, [groups, users, isHeadUser, currentUser?.groupId]);

  const fetchGroups = useCallback(() => {
    fetch("/api/config/groups", {
      headers: { "X-Requested-With": "XMLHttpRequest" },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) setGroups(data.data);
        else error("โหลดข้อมูลกลุ่มงานไม่สำเร็จ", data.message);
      })
      .catch(() => {
        error("เกิดข้อผิดพลาดในการเชื่อมต่อ", "ไม่สามารถโหลดข้อมูลกลุ่มงานได้");
      });
  }, [error]);

  const fetchUsers = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (roleFilter) params.set("role", roleFilter);
    if (groupFilter) params.set("groupId", groupFilter);

    fetch(`/api/users?${params}`, {
      headers: { "X-Requested-With": "XMLHttpRequest" },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          // Dynamic sorting based on filter
          const roleOrder: Record<string, number> = groupFilter
            ? {
                HEAD: 1,
                STAFF: 2,
                CLERK: 3,
                DIRECTOR: 4,
                ADMIN: 5,
              }
            : {
                ADMIN: 1,
                DIRECTOR: 2,
                HEAD: 3,
                STAFF: 4,
                CLERK: 5,
              };

          const sortedUsers = [...data.data].sort((a, b) => {
            const orderA = roleOrder[a.role] || 99;
            const orderB = roleOrder[b.role] || 99;
            if (orderA !== orderB) return orderA - orderB;
            return a.fullname.localeCompare(b.fullname, "th");
          });

          const usersWithLabels = sortedUsers.map((u: User) => ({
            ...u,
            roleLabel: ROLE_LABELS[u.role as Role] || u.role,
            groupName: u.group?.groupName || null,
            agencyName: u.agency?.shortName || u.agency?.unitName || null,
          }));
          setUsers(usersWithLabels);
        } else {
          error("โหลดรายชื่อผู้ใช้งานไม่สำเร็จ", data.message);
        }
      })
      .catch(() => {
        error("เกิดข้อผิดพลาดในการเชื่อมต่อ", "ไม่สามารถโหลดรายชื่อผู้ใช้งานได้");
      })
      .finally(() => setLoading(false));
  }, [search, roleFilter, groupFilter, error]);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleDownloadTemplate = async () => {
    const templateData = [
      {
        "ชื่อผู้ใช้ (Username)": "example_user",
        "ชื่อ-นามสกุล (Fullname)": "สมชาย ใจดี",
        "บทบาท (Role)": "STAFF",
        "อีเมล (Email)": "somchai@example.go.th",
        "เบอร์โทรศัพท์ (Phone)": "0812345678",
        "ID กลุ่มงาน (GroupId)": "ระบุ ID กลุ่ม หรือเว้นว่างสำหรับ ADMIN/DIRECTOR",
      },
    ];

    const infoSheet = [
      ["คำแนะนำการกรอกข้อมูล"],
      ["บทบาทที่รองรับ: ADMIN, DIRECTOR, HEAD, STAFF, CLERK"],
      ["* ADMIN และ DIRECTOR ไม่ต้องระบุ ID กลุ่มงาน"],
      ["* HEAD และ STAFF จำเป็นต้องระบุ ID กลุ่มงาน"],
      ["", ""],
      ["รายชื่อกลุ่มงานและ ID ในระบบ:"],
      ...groups.map((g) => [g.groupName, g.id]),
    ];

    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(templateData);
    const wsInfo = XLSX.utils.aoa_to_sheet(infoSheet);

    XLSX.utils.book_append_sheet(wb, ws, "Template");
    XLSX.utils.book_append_sheet(wb, wsInfo, "Group IDs Reference");
    XLSX.writeFile(wb, "user_import_template.xlsx");
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const XLSX = await import("xlsx");
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: "binary" });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data: unknown[] = XLSX.utils.sheet_to_json(ws);

        if (data.length === 0) {
          error("ไม่พบข้อมูลในไฟล์");
          return;
        }

        setSaving(true);
        success(`กำลังนำเข้าข้อมูล ${data.length} รายการ...`);

        const validUsers: NormalizedImportUser[] = [];
        let invalidCount = 0;
        for (const item of data) {
          const parsed = validateImportUserRow(item);
          if (parsed.success) validUsers.push(parsed.data);
          else invalidCount++;
        }

        if (validUsers.length === 0) {
          error("ข้อมูลในไฟล์ไม่ถูกต้อง", "ไม่พบแถวที่ผ่านการตรวจสอบรูปแบบข้อมูล");
          return;
        }

        let successCount = 0;
        const BATCH_SIZE = 5;
        for (let i = 0; i < validUsers.length; i += BATCH_SIZE) {
          const batch = validUsers.slice(i, i + BATCH_SIZE);
          const results = await Promise.allSettled(
            batch.map(async (userForm) => {
              const res = await fetch("/api/users", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "X-Requested-With": "XMLHttpRequest",
                },
                body: JSON.stringify(userForm),
              });
              const resData = await res.json();
              return Boolean(resData.success);
            }),
          );
          for (const r of results) {
            if (r.status === "fulfilled" && r.value) successCount++;
          }
        }

        const summary =
          invalidCount > 0
            ? `นำเข้าผู้ใช้สำเร็จ ${successCount} รายการ (ข้ามข้อมูลไม่ถูกต้อง ${invalidCount} รายการ)`
            : `นำเข้าผู้ใช้สำเร็จ ${successCount} จาก ${data.length} รายการ`;
        success(summary);
        fetchUsers();
      } catch {
        error("เกิดข้อผิดพลาดในการอ่านไฟล์");
      } finally {
        setSaving(false);
        e.target.value = ""; // Reset input
      }
    };
    reader.readAsBinaryString(file);
  };

  const openCreate = () => {
    setEditingUser(null);
    const isHead = currentUser?.role === "HEAD";
    setForm({
      ...EMPTY_FORM,
      groupId: isHead && currentUser?.groupId ? currentUser.groupId : "",
    });
    setShowModal(true);
  };

  const openEdit = (user: User) => {
    setEditingUser(user);
    setForm({
      username: user.username,
      fullname: user.fullname,
      role: user.role,
      extraRoles: (user.extraRoles ?? []).filter((r) => r !== user.role),
      email: user.email,
      phone: user.phone || "",
      groupId: user.groupId || "",
      isActive: user.isActive,
      mustChangePassword: Boolean(user.mustChangePassword),
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const validated = validateUserForm(form, { isEdit: Boolean(editingUser) });
    if (!validated.success) {
      error("ข้อมูลไม่ถูกต้อง", validated.firstError);
      return;
    }
    setSaving(true);
    try {
      const url = editingUser ? `/api/users/${editingUser.id}` : "/api/users";
      const method = editingUser ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({
          ...validated.data,
          extraRoles: form.extraRoles.filter((r) => r !== form.role),
        }),
      });
      const data = await res.json();
      if (data.success) {
        success(editingUser ? "อัปเดตเรียบร้อย" : "สร้างผู้ใช้เรียบร้อย");
        setShowModal(false);
        fetchUsers();
      } else {
        error("บันทึกไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (user: User) => {
    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: "DELETE",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      const data = await res.json();
      if (data.success) {
        success("ลบผู้ใช้เรียบร้อย");
        fetchUsers();
      } else error("ลบไม่สำเร็จ", data.message);
    } catch {
      error("เกิดข้อผิดพลาด");
    } finally {
      setConfirmDelete(null);
    }
  };

  const handleResetPassword = async (user: User) => {
    try {
      const res = await fetch(`/api/users/${user.id}/reset-password`, {
        method: "POST",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      const data = await res.json();
      if (data.success)
        success("รีเซ็ตรหัสผ่านเรียบร้อย", "ส่งรหัสผ่านชั่วคราวทางอีเมลแล้ว");
      else error("ไม่สามารถรีเซ็ตได้", data.message);
    } catch {
      error("เกิดข้อผิดพลาด");
    } finally {
      setConfirmReset(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center text-white shadow-sm">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold font-display text-slate-900 tracking-tight">
              จัดการผู้ใช้งานระบบ
            </h1>
            <p className="text-slate-500 text-xs font-semibold uppercase mt-0.5">
              User Access Control Center ({users.length})
            </p>
          </div>
        </div>
        {!isStaffUser && (
        <div className="flex items-center gap-3">
          <button
            onClick={handleDownloadTemplate}
            className="flex items-center gap-2 px-4 py-3 bg-white border border-slate-200 text-slate-600 rounded-lg font-semibold text-xs hover:bg-slate-50 transition-colors active:scale-95"
          >
            <Download className="w-4 h-4" /> เทมเพลต
          </button>
          <div className="relative">
            <input
              type="file"
              accept=".csv, .xlsx, .xls"
              onChange={handleImportFile}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              title="นำเข้าไฟล์ CSV/Excel"
            />
            <button className="flex items-center gap-2 px-4 py-3 bg-emerald-50 border border-emerald-100 text-emerald-700 rounded-lg font-semibold text-xs hover:bg-emerald-100 transition-colors active:scale-95">
              <Upload className="w-4 h-4" /> นำเข้า (Bulk)
            </button>
          </div>
          <button
            onClick={openCreate}
            className="flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-lg font-semibold text-xs hover:bg-primary-dark shadow-sm transition-colors active:scale-95"
          >
            <Plus className="w-4 h-4" /> เพิ่มบัญชีผู้ใช้
          </button>
        </div>
        )}
      </div>

      {/* STAFF sees ONLY 1 card: assigned agencies (AGENCY) <= HEAD */}
      {isStaffUser && (
        <div className="grid grid-cols-1 max-w-md gap-4">
          <div className="text-left bg-white rounded-xl border border-teal-200 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                  หน่วยงานในพื้นที่ที่รับผิดชอบ (AGENCY)
                </p>
                <p className="text-3xl font-bold mt-2 tabular-nums text-slate-900">
                  {users.filter((u) => u.role === "AGENCY" && u.isActive).length}
                </p>
                <p className="text-xs font-medium mt-1 text-slate-500">
                  ผู้ใช้งานหน่วยงานที่ได้รับมอบหมายให้ดูแล
                </p>
              </div>
              <div className="w-12 h-12 bg-teal-50 rounded-lg flex items-center justify-center">
                <Users className="w-6 h-6 text-teal-600" aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Group Stats Score Cards (ADMIN sees all 4 filterable group cards; HEAD sees 2 clickable scope cards: own group vs assigned AGENCY) */}
      {!isStaffUser && groupStats.length > 0 && (
        <div
          className={cn(
            "grid gap-4",
            isHeadUser ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1 md:grid-cols-2 lg:grid-cols-4",
          )}
        >
          {groupStats.map((stat, idx) => {
            const IconComponent = stat.icon;
            const colorIdx = "colorIndex" in stat ? (stat as GroupStats & { colorIndex: number }).colorIndex : idx;
            const colors = GROUP_COLORS[colorIdx] ?? GROUP_COLORS[0];

            if (isHeadUser) {
              const internalActive = scopeFilter === "internal";
              const agencyActive = scopeFilter === "agency";
              const internalCount = users.filter((u) => u.role !== "AGENCY" && u.isActive).length;
              const agencyCount = users.filter((u) => u.role === "AGENCY" && u.isActive).length;

              return (
                <div key={stat.id} className="contents">
                  <button
                    type="button"
                    aria-pressed={internalActive}
                    onClick={() => setScopeFilter(internalActive ? "all" : "internal")}
                    className={cn(
                      `text-left bg-white rounded-xl border ${colors.border} p-5 shadow-sm hover:shadow-md transition-all cursor-pointer`,
                      internalActive
                        ? `${colors.active} text-white shadow-lg ${colors.shadow} ring-2 ring-offset-2 ${colors.hoverActive}`
                        : `${colors.hoverInactive}`,
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p
                          className={`text-xs font-semibold uppercase tracking-wider ${internalActive ? "text-white" : colors.text}`}
                        >
                          {stat.groupName} · ผู้ใช้งานในกลุ่มงาน
                        </p>
                        <p
                          className={`text-3xl font-bold mt-2 tabular-nums ${internalActive ? "text-white" : "text-slate-900"}`}
                        >
                          {internalCount}
                        </p>
                        <p
                          className={`text-xs font-medium mt-1 ${internalActive ? "text-white/90" : "text-slate-500"}`}
                        >
                          {internalActive ? "กำลังแสดงเฉพาะผู้ใช้งานในกลุ่ม (คลิกอีกครั้งเพื่อแสดงทั้งหมด)" : "คลิกเพื่อกรองผู้ใช้งานในกลุ่ม (ก.ค.ศ.)"}
                        </p>
                      </div>
                      <div
                        className={`w-12 h-12 ${internalActive ? "bg-white/20" : colors.bg} rounded-lg flex items-center justify-center`}
                      >
                        <IconComponent
                          className={`w-6 h-6 ${internalActive ? "text-white" : colors.icon}`}
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    aria-pressed={agencyActive}
                    onClick={() => setScopeFilter(agencyActive ? "all" : "agency")}
                    className={cn(
                      "text-left bg-white rounded-xl border border-teal-200 p-5 shadow-sm hover:shadow-md transition-all cursor-pointer",
                      agencyActive
                        ? "bg-teal-600 text-white shadow-lg shadow-teal-500/20 ring-2 ring-teal-500 ring-offset-2 hover:bg-teal-700"
                        : "hover:bg-teal-50/70",
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p
                          className={`text-xs font-semibold uppercase tracking-wider ${agencyActive ? "text-white" : "text-teal-700"}`}
                        >
                          หน่วยงานในพื้นที่ที่รับผิดชอบ (AGENCY)
                        </p>
                        <p
                          className={`text-3xl font-bold mt-2 tabular-nums ${agencyActive ? "text-white" : "text-slate-900"}`}
                        >
                          {agencyCount}
                        </p>
                        <p
                          className={`text-xs font-medium mt-1 ${agencyActive ? "text-white/90" : "text-slate-500"}`}
                        >
                          {agencyActive ? "กำลังแสดงเฉพาะผู้ใช้งาน AGENCY (คลิกอีกครั้งเพื่อแสดงทั้งหมด)" : "คลิกเพื่อกรองผู้ใช้งานหน่วยงานในพื้นที่"}
                        </p>
                      </div>
                      <div
                        className={`w-12 h-12 ${agencyActive ? "bg-white/20" : "bg-teal-50"} rounded-lg flex items-center justify-center`}
                      >
                        <Users
                          className={`w-6 h-6 ${agencyActive ? "text-white" : "text-teal-600"}`}
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </button>
                </div>
              );
            }

            const isActive = groupFilter === stat.id;
            return (
              <button
                key={stat.id}
                onClick={() => setGroupFilter(isActive ? "" : stat.id)}
                className={cn(
                  `text-left bg-white rounded-xl border ${colors.border} p-5 shadow-sm hover:shadow-md transition-all cursor-pointer`,
                  isActive
                    ? `${colors.active} text-white shadow-lg ${colors.shadow} ring-2 ring-offset-2 ring-${colors.text.replace("text-", "")} ${colors.hoverActive}`
                    : `${colors.hoverInactive}`,
                )}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p
                      className={`text-xs font-semibold uppercase tracking-wider ${isActive ? "text-white" : colors.text}`}
                    >
                      {stat.groupName}
                    </p>
                    <p
                      className={`text-3xl font-bold mt-2 ${isActive ? "text-white" : "text-slate-900"}`}
                    >
                      {stat.activeCount}
                    </p>
                    <p
                      className={`text-xs font-medium mt-1 ${isActive ? "text-white/80" : "text-slate-500"}`}
                    >
                      ผู้ใช้งาน Active
                    </p>
                  </div>
                  <div
                    className={`w-12 h-12 ${isActive ? "bg-white/20" : colors.bg} rounded-lg flex items-center justify-center`}
                  >
                    <IconComponent
                      className={`w-6 h-6 ${isActive ? "text-white" : colors.icon}`}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Search & Filter */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-slate-600">
          <Search className="w-5 h-5" />
          <h3 className="font-semibold text-sm">ค้นหาและกรองผู้ใช้งาน</h3>
        </div>
        <div className="flex gap-4">
          <div className="flex-[6]">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาด้วยชื่อ, นามสกุล, หรือชื่อผู้ใช้..."
              className="shadcn-input w-full"
            />
          </div>
          {isAdmin && (
            <>
              <div className="flex-[2]">
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as Role | "")}
                  className="shadcn-input w-full"
                >
                  <option value="">-- ทุกบทบาท --</option>
                  {Object.entries(ROLE_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex-[2]">
                <select
                  value={groupFilter}
                  onChange={(e) => setGroupFilter(e.target.value)}
                  className="shadcn-input w-full"
                >
                  <option value="">-- ทุกกลุ่ม --</option>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.groupName}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
          <button
            onClick={() => {
              setSearch("");
              setRoleFilter("");
              setGroupFilter("");
              setScopeFilter("all");
            }}
            className="px-4 py-2 text-slate-500 hover:text-slate-700 transition-colors"
            title="ล้างการค้นหา"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {(
              [
                {
                  key: "all" as const,
                  label: "ทั้งหมด",
                  count: users.length,
                },
                {
                  key: "internal" as const,
                  label: "ผู้ใช้งานในกลุ่มงาน (ก.ค.ศ.)",
                  count: users.filter((u) => u.role !== "AGENCY").length,
                },
                {
                  key: "agency" as const,
                  label: "ผู้ใช้งานหน่วยงานในพื้นที่ที่รับผิดชอบ (AGENCY)",
                  count: users.filter((u) => u.role === "AGENCY").length,
                },
              ] as const
            ).map((btn) => {
              const active = scopeFilter === btn.key;
              return (
                <button
                  key={btn.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setScopeFilter(btn.key)}
                  className={cn(
                    "inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors",
                    active
                      ? "bg-primary text-white border-primary shadow-sm hover:bg-primary-700"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100",
                  )}
                >
                  <span>{btn.label}</span>
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded-md text-xs font-bold tabular-nums",
                      active ? "bg-white/20 text-white" : "bg-white text-slate-600 border border-slate-200",
                    )}
                  >
                    {btn.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        {currentUser?.role === "HEAD" && (
          <p className="text-xs text-slate-500">
            หัวหน้ากลุ่มสามารถจัดการผู้ใช้งานในกลุ่มงานของตนเอง และผู้ใช้งานหน่วยงาน (AGENCY) ในพื้นที่ที่กลุ่มรับผิดชอบ
          </p>
        )}
        {currentUser?.role === "STAFF" && (
          <p className="text-xs text-slate-500">
            เจ้าหน้าที่กลุ่มเห็นเฉพาะผู้ใช้งานหน่วยงาน (AGENCY) ในพื้นที่ที่ได้รับมอบหมาย
          </p>
        )}
      </div>

      {loading ? (
        <div className="py-40 text-center text-slate-300 font-semibold uppercase text-xs">
          Loading accounts...
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  {["ชื่อ-นามสกุล", "ชื่อผู้ใช้", "บทบาท", "กลุ่มงาน / หน่วยงาน", "อีเมล", "สถานะ", ""].map((h) => (
                    <th key={h} className="px-8 py-4 text-xs font-semibold uppercase text-slate-400">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 font-medium">
                {users
                  .filter((u) => {
                    if (scopeFilter === "internal") return u.role !== "AGENCY";
                    if (scopeFilter === "agency") return u.role === "AGENCY";
                    return true;
                  })
                  .map((u) => (
                  <tr
                    key={u.id}
                    onClick={() => router.push(`/users/manage/${u.id}`)}
                    className="group cursor-pointer hover:bg-primary-50/75 transition-colors"
                  >
                    <td className="px-8 py-5">
                      <p className="text-sm font-semibold text-slate-900 group-hover:text-primary transition-colors">
                        {u.fullname}
                      </p>
                    </td>
                    <td className="px-8 py-5 text-slate-600 font-mono text-xs">{u.username}</td>
                    <td className="px-8 py-5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={cn("inline-block px-3 py-1 rounded-lg text-xs font-semibold uppercase tracking-wider border", ROLE_COLORS[u.role])}>
                          {u.roleLabel}
                        </span>
                        {(u.extraRoles ?? [])
                          .filter((r) => r !== u.role)
                          .map((r) => (
                            <span
                              key={r}
                              className={cn(
                                "inline-block px-2.5 py-0.5 rounded-lg text-xs font-semibold border",
                                ROLE_COLORS[r] ?? "bg-slate-50 text-slate-700 border-slate-200",
                              )}
                            >
                              +{ROLE_LABELS[r] ?? r}
                            </span>
                          ))}
                      </div>
                    </td>
                    <td className="px-8 py-5 text-slate-600 text-xs font-semibold">
                      {u.role === "AGENCY" ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-teal-50 text-teal-700 border border-teal-100">
                          {u.agencyName || "หน่วยงานภายนอก"}
                        </span>
                      ) : (
                        u.groupName || "—"
                      )}
                    </td>
                    <td className="px-8 py-5 text-slate-500 text-xs">{u.email || "—"}</td>
                    <td className="px-8 py-5">
                      <div className="flex items-center gap-2">
                        <span className={cn("w-2 h-2 rounded-full", u.isActive ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)] ring-2 ring-emerald-200" : "bg-slate-300")} />
                        <span className="text-xs font-semibold text-slate-600 uppercase">
                          {u.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                    </td>
                    <td className="px-8 py-5" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-1 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                        <button type="button" onClick={() => openEdit(u)} aria-label={`แก้ไข ${u.fullname}`} title="แก้ไข" className="p-2 rounded-lg hover:bg-white hover:shadow-md text-slate-500 hover:text-primary transition-colors">
                          <Edit2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => u.email ? setConfirmReset(u) : undefined}
                          disabled={!u.email}
                          aria-label={`รีเซ็ตรหัสผ่าน ${u.fullname}`}
                          title={u.email ? "รีเซ็ตรหัสผ่าน" : "ต้องระบุอีเมลก่อนจึงจะรีเซ็ตได้"}
                          className={cn("p-2 rounded-lg transition-colors", u.email ? "hover:bg-white hover:shadow-md text-slate-500 hover:text-warning cursor-pointer" : "text-slate-300 cursor-not-allowed")}
                        >
                          <KeyRound className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button type="button" onClick={() => setConfirmDelete(u)} aria-label={`ลบ ${u.fullname}`} title="ลบ" className="p-2 rounded-lg hover:bg-rose-50 text-slate-500 hover:text-rose-600 transition-colors">
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <div className="absolute inset-0 bg-slate-200/60 backdrop-blur-sm animate-in fade-in" onClick={() => setShowModal(false)} aria-hidden="true" />
          <div ref={showModalTrap} className="relative bg-white rounded-2xl p-10 w-full max-w-xl shadow-2xl animate-in zoom-in-95 overflow-y-auto max-h-[90vh] space-y-8">
            <form onSubmit={handleSave} className="space-y-8">
              <div className="flex items-center justify-between">
                <div>
                  <h3 id="modal-title" className="font-semibold text-2xl text-slate-900 tracking-tight">
                    {editingUser ? "แก้ไขข้อมูลผู้ใช้" : "เพิ่มผู้ใช้งานใหม่"}
                  </h3>
                  <p className="text-xs font-medium text-slate-400 uppercase mt-1">Identity & Access Management</p>
                </div>
                <button type="button" onClick={() => setShowModal(false)} className="p-2 text-slate-300 hover:text-slate-600 transition-colors" aria-label="ปิดหน้าต่าง" tabIndex={-1}>
                  <X className="w-6 h-6" aria-hidden="true" />
                </button>
              </div>
              <div className="space-y-6">
                {!editingUser && (
                  <div className="space-y-1">
                    <label className="field-label">ชื่อผู้ใช้ (Username) *</label>
                    <input required autoFocus value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="shadcn-input" placeholder="ตัวอย่าง: otepc_admin" />
                    <p className="text-xs text-slate-500 mt-1">ชื่อผู้ใช้ไม่สามารถแก้ไขได้หลังจากสร้างแล้ว</p>
                  </div>
                )}
                {editingUser && (
                  <div className="space-y-1">
                    <label className="field-label">ชื่อผู้ใช้ (Username)</label>
                    <input value={form.username} disabled className="shadcn-input bg-slate-50 text-slate-500 cursor-not-allowed" />
                    <p className="text-xs text-slate-500 mt-1">ไม่สามารถแก้ไขชื่อผู้ใช้ได้ หากต้องการเปลี่ยนต้องสร้างผู้ใช้ใหม่เท่านั้น</p>
                  </div>
                )}
                <div className="space-y-1">
                  <label className="field-label">อีเมลสำหรับรับแจ้งเตือน *</label>
                  <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="shadcn-input" placeholder="name@example.go.th" />
                  <p className="text-xs text-slate-500 mt-1">อีเมลนี้จะใช้สำหรับรับข้อมูลและการแจ้งเตือนจากระบบ</p>
                </div>
                <div className="space-y-1">
                  <label className="field-label">ชื่อ-นามสกุลจริง *</label>
                  <input required value={form.fullname} onChange={(e) => setForm({ ...form, fullname: e.target.value })} className="shadcn-input" placeholder="กรอกชื่อและนามสกุล..." />
                </div>
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-1">
                    <label className="field-label">บทบาทหน้าที่ (Role) *</label>
                    <select
                      value={form.role}
                      onChange={(e) => {
                        const newRole = e.target.value as Role;
                        setForm({
                          ...form,
                          role: newRole,
                          extraRoles: form.extraRoles.filter((r) => r !== newRole),
                          groupId:
                            newRole === "ADMIN" || newRole === "DIRECTOR" || newRole === "AGENCY"
                              ? ""
                              : form.groupId,
                        });
                      }}
                      className="shadcn-input appearance-none"
                    >
                      {Object.entries(ROLE_LABELS)
                        .filter(([key]) => !(currentUser?.role === "HEAD" && key === "AGENCY"))
                        .map(([key, label]) => (
                          <option key={key} value={key}>
                            {label}
                          </option>
                        ))}
                    </select>
                  </div>
                  {form.role !== "AGENCY" && (
                  <div className="space-y-1">
                    <label className="field-label">
                      กลุ่มงาน (Department)
                      {(form.role === "HEAD" || form.role === "STAFF" || form.role === "CLERK") && (
                        <span className="text-rose-500 ml-1">*</span>
                      )}
                    </label>
                    <select
                      value={form.groupId}
                      onChange={(e) =>
                        setForm({ ...form, groupId: e.target.value })
                      }
                      className="shadcn-input appearance-none disabled:bg-slate-50 disabled:text-slate-400"
                      disabled={
                        currentUser?.role === "HEAD"
                      }
                      required={form.role === "HEAD" || form.role === "STAFF" || form.role === "CLERK"}
                    >
                      <option value="">
                        {form.role === "ADMIN" || form.role === "DIRECTOR"
                          ? "-- เลือกกลุ่ม (ไม่บังคับ) --"
                          : "-- เลือกกลุ่มงาน --"}
                      </option>
                      {groups.map((group) => (
                        <option key={group.id} value={group.id}>
                          {group.groupName}
                        </option>
                      ))}
                    </select>
                    {currentUser?.role === "HEAD" && (
                      <p className="text-xs text-slate-500 mt-1">
                        หัวหน้ากลุ่มสามารถจัดการผู้ใช้งานในกลุ่มของตัวเองเท่านั้น
                      </p>
                    )}
                    {isAdmin && (form.role === "ADMIN" || form.role === "DIRECTOR") && (
                      <p className="text-xs text-primary-600 mt-1 font-medium italic">
                        * ปลดล็อคพิเศษสำหรับแอดมิน: สามารถกำหนดกลุ่มให้ผู้บริหารได้หากจำเป็น
                      </p>
                    )}
                  </div>
                  )}
                </div>
                <div className="space-y-2">
                  <label className="field-label">บทบาทเพิ่มเติม (ถือได้หลายบทบาท)</label>
                  <div className="flex flex-wrap gap-2">
                    {(Object.entries(ROLE_LABELS) as [Role, string][])
                      .filter(([key]) => key !== form.role)
                      .map(([key, label]) => {
                        const active = form.extraRoles.includes(key);
                        const disabledByHead =
                          currentUser?.role === "HEAD" &&
                          (key === "ADMIN" || key === "DIRECTOR" || key === "AGENCY");
                        return (
                          <button
                            key={key}
                            type="button"
                            disabled={disabledByHead}
                            aria-pressed={active}
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                extraRoles: prev.extraRoles.includes(key)
                                  ? prev.extraRoles.filter((r) => r !== key)
                                  : [...prev.extraRoles, key],
                              }))
                            }
                            className={cn(
                              "px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors",
                              active
                                ? "bg-emerald-50 border-emerald-500 text-emerald-800"
                                : "bg-white border-slate-200 text-slate-600 hover:border-slate-300",
                              disabledByHead && "opacity-40 cursor-not-allowed",
                            )}
                          >
                            {active ? `✓ ${label}` : `+ ${label}`}
                          </button>
                        );
                      })}
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="field-label">เบอร์โทรศัพท์</label>
                  <input value={form.phone || ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="shadcn-input" placeholder="0XXXXXXXXX" />
                </div>
                {editingUser && (
                  <div className="space-y-2">
                    <label className="flex items-center gap-3 cursor-pointer group p-4 bg-slate-50 rounded-lg border border-slate-100">
                      <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="w-5 h-5 accent-primary" />
                      <span className="text-sm font-semibold text-slate-600">เปิดใช้งานบัญชีผู้ใช้นี้ (Active Status)</span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer group p-4 bg-slate-50 rounded-lg border border-slate-100">
                      <input type="checkbox" checked={form.mustChangePassword} onChange={(e) => setForm({ ...form, mustChangePassword: e.target.checked })} className="w-5 h-5 accent-primary" />
                      <span className="text-sm font-semibold text-slate-600">บังคับเปลี่ยนรหัสผ่านเมื่อเข้าสู่ระบบ (Must Change Password)</span>
                    </label>
                  </div>
                )}
              </div>
              <div className="flex gap-4">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 py-4 font-semibold text-slate-400 hover:text-slate-600 transition-colors uppercase text-xs">ยกเลิก</button>
                <button type="submit" disabled={saving} className="flex-1 py-4 bg-primary text-white rounded-lg font-semibold text-sm shadow-sm hover:bg-primary-dark transition-colors disabled:opacity-50">
                  {saving ? "กำลังบันทึกข้อมูล..." : editingUser ? "ยืนยันการแก้ไข" : "ยืนยันการสร้างบัญชี"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete */}
      {confirmDelete && (
        <div className="fixed inset-0 z-[600] flex items-center justify-center p-4 bg-slate-200/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="delete-dialog-title">
          <div ref={confirmDeleteTrap} className="bg-white rounded-2xl border border-slate-100 shadow-2xl p-10 w-full max-w-sm animate-in zoom-in-95 text-center space-y-6">
            <div className="w-16 h-16 bg-rose-50 rounded-2xl flex items-center justify-center text-rose-500 mx-auto"><Trash2 className="w-8 h-8" /></div>
            <div>
              <h3 id="delete-dialog-title" className="font-semibold text-xl text-slate-900 tracking-tight">ยืนยันการลบบัญชี?</h3>
              <p className="text-sm text-slate-500 font-medium mt-2 leading-relaxed">ต้องการลบผู้ใช้ <strong>{confirmDelete.fullname}</strong> บัญชีจะถูกระงับการใช้งานแต่ข้อมูลเดิมยังถูกเก็บไว้ตามระเบียบ</p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setConfirmDelete(null)} className="flex-1 py-3 font-semibold text-slate-400 hover:text-slate-600 transition-colors uppercase text-xs">ยกเลิก</button>
              <button onClick={() => handleDelete(confirmDelete)} className="flex-1 py-3 bg-rose-600 text-white rounded-lg font-semibold text-xs hover:bg-rose-700 shadow-lg shadow-rose-100 transition-colors">ยืนยันการลบ</button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Reset */}
      {confirmReset && (
        <div className="fixed inset-0 z-[600] flex items-center justify-center p-4 bg-slate-200/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="reset-dialog-title">
          <div ref={confirmResetTrap} className="bg-white rounded-2xl border border-slate-100 shadow-2xl p-10 w-full max-w-sm animate-in zoom-in-95 text-center space-y-6">
            <div className="w-16 h-16 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-500 mx-auto"><KeyRound className="w-8 h-8" /></div>
            <div>
              <h3 id="reset-dialog-title" className="font-semibold text-xl text-slate-900 tracking-tight">รีเซ็ตรหัสผ่าน?</h3>
              <p className="text-sm text-slate-500 font-medium mt-2 leading-relaxed">สร้างรหัสผ่านใหม่และส่งไปยังอีเมลของ <strong>{confirmReset.fullname}</strong> ใช่หรือไม่?</p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setConfirmReset(null)} className="flex-1 py-3 font-semibold text-slate-400 hover:text-slate-600 transition-colors uppercase text-xs">ยกเลิก</button>
              <button onClick={() => handleResetPassword(confirmReset)} className="flex-1 py-3 bg-amber-500 text-white rounded-lg font-semibold text-xs hover:bg-amber-600 shadow-lg shadow-amber-100 transition-colors">ยืนยันรีเซ็ต</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
