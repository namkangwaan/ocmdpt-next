"use client";

import { useToast } from "@/hooks/use-toast";
import { Check, ChevronsLeft, ChevronsRight, Search, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface User {
  id: string;
  username: string;
  fullname: string;
  email: string;
  role: string;
  groupId: string | null;
  isActive: boolean;
  group?: { id: string; groupName: string } | null;
}

interface Group {
  id: string;
  groupName: string;
  description: string;
}

const GROUP_COLORS = [
  { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-100", active: "bg-emerald-500", hover: "hover:bg-emerald-600", ring: "ring-emerald-500" },
  { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-100", active: "bg-blue-500", hover: "hover:bg-blue-600", ring: "ring-blue-500" },
  { bg: "bg-violet-50", text: "text-violet-700", border: "border-violet-100", active: "bg-violet-500", hover: "hover:bg-violet-600", ring: "ring-violet-500" },
  { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-100", active: "bg-amber-500", hover: "hover:bg-amber-600", ring: "ring-amber-500" },
];

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "ผู้ดูแลระบบ",
  DIRECTOR: "ผู้อำนวยการ",
  HEAD: "หัวหน้ากลุ่ม",
  STAFF: "เจ้าหน้าที่",
  CLERK: "น้องธุรการ",
};

const ASSIGNABLE_ROLES = ["CLERK", "STAFF", "HEAD"];

export default function AssignUsersPage() {
  const { success, error } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<string>("");
  const [searchLeft, setSearchLeft] = useState("");
  const [searchRight, setSearchRight] = useState("");

  // --- Drag & Drop state ---
  const [dragFrom, setDragFrom] = useState<"left" | "right" | null>(null);
  const [dragOver, setDragOver] = useState<"left" | "right" | null>(null);

  // --- Checkbox selection state ---
  const [checkedLeft, setCheckedLeft] = useState<Set<string>>(new Set());
  const [checkedRight, setCheckedRight] = useState<Set<string>>(new Set());

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchGroups = useCallback(() => {
    fetch("/api/config/groups", {
      headers: { "X-Requested-With": "XMLHttpRequest" },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) setGroups(data.data.slice(0, 4));
      });
  }, []);

  const fetchUsers = useCallback(() => {
    setLoading(true);
    fetch("/api/users", {
      headers: { "X-Requested-With": "XMLHttpRequest" },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) setUsers(data.data);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchGroups();
    fetchUsers();
  }, [fetchGroups, fetchUsers]);

  useEffect(() => {
    if (groups.length > 0 && !selectedGroup) {
      setSelectedGroup(groups[0].id);
    }
  }, [groups, selectedGroup]);

  // Reset selection when switching groups
  useEffect(() => {
    setCheckedLeft(new Set());
    setCheckedRight(new Set());
  }, [selectedGroup]);

  // DB-level state
  const assignableUsers = users.filter((u) => ASSIGNABLE_ROLES.includes(u.role));
  const assignedUsers = assignableUsers.filter((u) => u.groupId === selectedGroup);
  const unassignedUsers = assignableUsers.filter((u) => u.groupId === null);

  const filteredLeft = unassignedUsers.filter(
    (u) =>
      u.fullname.toLowerCase().includes(searchLeft.toLowerCase()) ||
      u.username.toLowerCase().includes(searchLeft.toLowerCase()) ||
      u.email.toLowerCase().includes(searchLeft.toLowerCase())
  );

  const filteredRight = assignedUsers.filter(
    (u) =>
      u.fullname.toLowerCase().includes(searchRight.toLowerCase()) ||
      u.username.toLowerCase().includes(searchRight.toLowerCase()) ||
      u.email.toLowerCase().includes(searchRight.toLowerCase())
  );

  // Move items (auto-save)
  const performAssign = async (userIds: string[], action: "assign" | "unassign") => {
    if (userIds.length === 0) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/users/bulk-assign", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
        body: JSON.stringify({ userIds, groupId: selectedGroup, action }),
      });
      const data = await res.json();
      if (data.success) {
        success("ระบบได้บันทึกรายการเสร็จสิ้นแล้ว");
        fetchUsers();
        if (action === "assign") setCheckedLeft(new Set());
        else setCheckedRight(new Set());
      } else {
        error("บันทึกไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSaving(false);
    }
  };

  const handleAddSelected = () => performAssign(Array.from(checkedLeft), "assign");
  const handleRemoveSelected = () => performAssign(Array.from(checkedRight), "unassign");

  const handleReset = async () => {
    setSaving(true);
    try {
      const allAssignedIds = assignedUsers.map((u) => u.id);
      const res = await fetch("/api/admin/users/bulk-assign", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
        body: JSON.stringify({ userIds: allAssignedIds, groupId: selectedGroup, action: "unassign" }),
      });
      const data = await res.json();
      if (data.success) {
        success("รีเซ็ตเรียบร้อย", `ย้าย ${data.changed} ผู้ใช้งานกลับ`);
        fetchUsers();
        setCheckedLeft(new Set());
        setCheckedRight(new Set());
      } else {
        error("รีเซ็ตไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSaving(false);
    }
  };

  const selectAllLeft = () => setCheckedLeft(new Set(filteredLeft.map((u) => u.id)));
  const selectAllRight = () => setCheckedRight(new Set(filteredRight.map((u) => u.id)));

  const toggleLeft = (id: string) => {
    setCheckedLeft((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleRight = (id: string) => {
    setCheckedRight((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const groupIndex = groups.findIndex((g) => g.id === selectedGroup);
  const colors = GROUP_COLORS[groupIndex >= 0 ? groupIndex : 0];

  return (
    <div className="animate-in space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center text-white shadow-sm">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold font-display text-slate-900 tracking-tight">
              มอบหมายผู้ใช้งานลงกลุ่ม
            </h1>
            <p className="text-slate-500 text-xs font-semibold uppercase mt-0.5">
              จัดการผู้ใช้งานในแต่ละกลุ่มงาน ({users.length} รายการ)
            </p>
          </div>
        </div>
      </div>

      {/* Group Selector */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <label className="text-sm font-semibold text-slate-700">
              เลือกกลุ่มงาน:
            </label>
            <div className="flex gap-2">
              {groups.map((group, idx) => {
                const gColors = GROUP_COLORS[idx];
                const isActive = selectedGroup === group.id;
                return (
                  <button
                    key={group.id}
                    onClick={() => setSelectedGroup(group.id)}
                    className={cn(
                      "px-4 py-2 rounded-lg text-sm font-semibold transition-all",
                      isActive
                        ? `${gColors.active} text-white shadow-md ${gColors.hover}`
                        : `${gColors.bg} ${gColors.text} border ${gColors.border} hover:opacity-80`
                    )}
                  >
                    {group.groupName}
                  </button>
                );
              })}
            </div>
          </div>
          <button
            onClick={handleReset}
            disabled={saving || assignedUsers.length === 0}
            className="px-4 py-2 rounded-lg font-semibold text-sm border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            รีเซ็ตผู้ใช้งานทั้งหมด ({assignedUsers.length})
          </button>
        </div>
      </div>

      {/* Split View */}
      {loading ? (
        <div className="py-40 text-center text-slate-300 font-semibold uppercase text-xs">
          กำลังโหลดข้อมูลผู้ใช้งาน...
        </div>
      ) : (
        <div className="flex items-stretch gap-4 min-h-[720px]">
          {/* Left Panel - Unassigned */}
          <div className="flex-1 min-w-0 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
            <div className="border-b border-slate-100 p-4 bg-slate-50">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-slate-700">
                  ผู้ใช้งานที่ยังไม่ได้มอบหมาย
                </h3>
                <span className="text-xs font-semibold text-slate-500 bg-slate-200 px-2 py-1 rounded">
                  {filteredLeft.length} รายการ
                </span>
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={searchLeft}
                  onChange={(e) => setSearchLeft(e.target.value)}
                  placeholder="ค้นหาผู้ใช้งาน..."
                  className="shadcn-input pl-10"
                />
              </div>
              <div className="flex items-center gap-2 mt-3">
                <button
                  onClick={selectAllLeft}
                  className="text-xs text-primary hover:text-primary-dark font-semibold"
                >
                  เลือกทั้งหมด ({filteredLeft.length})
                </button>
                {checkedLeft.size > 0 && (
                  <button
                    onClick={() => setCheckedLeft(new Set())}
                    className="text-xs text-slate-500 hover:text-slate-700"
                  >
                    ล้างสิ่งที่เลือก
                  </button>
                )}
              </div>
            </div>
            <div
              className={cn(
                "p-4 flex-1 overflow-y-auto space-y-2 transition-colors relative",
                dragOver === "left" && dragFrom === "right" && "bg-rose-50/60 ring-4 ring-inset ring-rose-300"
              )}
              onDragOver={(e) => { if (dragFrom === "right") { e.preventDefault(); setDragOver("left"); } }}
              onDragLeave={(e) => { const r = e.relatedTarget as Node | null; if (!r || !e.currentTarget.contains(r)) setDragOver(null); }}
              onDrop={(e) => { e.preventDefault(); if (dragFrom === "right") handleRemoveSelected(); setDragFrom(null); setDragOver(null); }}
            >
              {filteredLeft.map((user) => (
                <div
                  key={user.id}
                  draggable
                  onDragStart={() => {
                    if (!checkedLeft.has(user.id)) {
                      setCheckedLeft(new Set([user.id]));
                    }
                    setDragFrom("left");
                  }}
                  onDragEnd={() => { setDragFrom(null); setDragOver(null); }}
                  className={cn(
                    "flex items-center gap-3 p-3 rounded-lg border transition-all group/item",
                    checkedLeft.has(user.id)
                      ? "bg-primary/10 border-primary ring-2 ring-primary/20 cursor-grab active:cursor-grabbing"
                      : "bg-white border-slate-100 hover:border-slate-300 hover:bg-slate-50 cursor-grab active:cursor-grabbing"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checkedLeft.has(user.id)}
                    onChange={() => toggleLeft(user.id)}
                    className="w-4 h-4 accent-primary cursor-pointer"
                  />
                  <div className="flex-1 min-w-0" onClick={() => toggleLeft(user.id)}>
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {user.fullname}
                    </p>
                    <p className="text-xs text-slate-500">
                      {user.username} • {user.email}
                    </p>
                  </div>
                  {/* Row-level Move Button (Shows on hover) */}
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      performAssign([user.id], "assign");
                    }}
                    className="opacity-0 group-hover/item:opacity-100 p-1.5 bg-primary text-white rounded-md shadow-sm hover:bg-primary-dark transition-all scale-90 hover:scale-100 active:scale-95"
                    title="ย้ายเข้ากลุ่ม"
                  >
                    <ChevronsRight className="w-4 h-4" />
                  </button>
                  <div className="group-hover/item:hidden flex items-center gap-2">
                    <span className="text-[10px] text-slate-600 font-semibold bg-slate-100 px-2 py-0.5 rounded">
                      {ROLE_LABELS[user.role] || user.role}
                    </span>
                    {user.groupId && (
                      <span className="text-[10px] text-amber-600 font-semibold bg-amber-50 px-2 py-0.5 rounded">
                        มีกลุ่มแล้ว
                      </span>
                    )}
                  </div>
                </div>
              ))}
              {filteredLeft.length === 0 && (
                <div className="py-20 text-center text-slate-400 text-sm">
                  ไม่พบผู้ใช้งานที่ตรงกับค้นหา
                </div>
              )}
            </div>
          </div>

          {/* Center Actions - REMOVED redundant buttons, using auto-save */}
          <div className="flex flex-col items-center justify-center gap-3 shrink-0 w-12">
            <div className="h-full w-px bg-slate-100 relative">
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white p-2 rounded-full border border-slate-100 shadow-sm">
                <ChevronsRight className="w-4 h-4 text-slate-300" />
              </div>
            </div>
          </div>

          {/* Right Panel - Assigned */}
          <div className="flex-1 min-w-0 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
            <div className="border-b border-slate-100 p-4 bg-slate-50">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-slate-700">
                  ผู้ใช้งานในมอบหมายแล้ว
                </h3>
                <span className="text-xs font-semibold text-slate-500 bg-slate-200 px-2 py-1 rounded">
                  {filteredRight.length} รายการ
                </span>
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={searchRight}
                  onChange={(e) => setSearchRight(e.target.value)}
                  placeholder="ค้นหาผู้ใช้งาน..."
                  className="shadcn-input pl-10"
                />
              </div>
              <div className="flex items-center gap-2 mt-3">
                <button
                  onClick={selectAllRight}
                  className="text-xs text-primary hover:text-primary-dark font-semibold"
                >
                  เลือกทั้งหมด ({filteredRight.length})
                </button>
                {checkedRight.size > 0 && (
                  <button
                    onClick={() => setCheckedRight(new Set())}
                    className="text-xs text-slate-500 hover:text-slate-700"
                  >
                    ล้างสิ่งที่เลือก
                  </button>
                )}
              </div>
            </div>
            <div
              className={cn(
                "p-4 flex-1 overflow-y-auto space-y-2 transition-colors relative",
                dragOver === "right" && dragFrom === "left" && "bg-emerald-50/60 ring-4 ring-inset ring-emerald-300"
              )}
              onDragOver={(e) => { if (dragFrom === "left") { e.preventDefault(); setDragOver("right"); } }}
              onDragLeave={(e) => { const r = e.relatedTarget as Node | null; if (!r || !e.currentTarget.contains(r)) setDragOver(null); }}
              onDrop={(e) => { e.preventDefault(); if (dragFrom === "left") handleAddSelected(); setDragFrom(null); setDragOver(null); }}
            >
              {filteredRight.map((user) => (
                <div
                  key={user.id}
                  draggable
                  onDragStart={() => {
                    if (!checkedRight.has(user.id)) {
                      setCheckedRight(new Set([user.id]));
                    }
                    setDragFrom("right");
                  }}
                  onDragEnd={() => { setDragFrom(null); setDragOver(null); }}
                  className={cn(
                    "flex items-center gap-3 p-3 rounded-lg border transition-all group/item",
                    checkedRight.has(user.id)
                      ? `${colors.active} text-white border-transparent ring-2 ${colors.ring} cursor-grab active:cursor-grabbing`
                      : "bg-white border-slate-100 hover:border-slate-300 hover:bg-slate-50 cursor-grab active:cursor-grabbing"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checkedRight.has(user.id)}
                    onChange={() => toggleRight(user.id)}
                    className={cn(
                      "w-4 h-4 cursor-pointer",
                      checkedRight.has(user.id) ? "accent-white" : "accent-primary"
                    )}
                  />
                  <div className="flex-1 min-w-0" onClick={() => toggleRight(user.id)}>
                    <p className={cn("text-sm font-semibold truncate", checkedRight.has(user.id) ? "text-white" : "text-slate-900")}>
                      {user.fullname}
                    </p>
                    <p className={cn("text-xs", checkedRight.has(user.id) ? "text-white/80" : "text-slate-500")}>
                      {user.username} • {user.email}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {/* Row-level Remove Button (Shows on hover) */}
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        performAssign([user.id], "unassign");
                      }}
                      className={cn(
                        "opacity-0 group-hover/item:opacity-100 p-1.5 rounded-md shadow-sm transition-all scale-90 hover:scale-100 active:scale-95",
                        checkedRight.has(user.id) ? "bg-white text-primary hover:bg-slate-50" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      )}
                      title="ย้ายออกจากกลุ่ม"
                    >
                      <ChevronsLeft className="w-4 h-4" />
                    </button>
                    <div className="group-hover/item:hidden flex items-center gap-2">
                      <span className={cn("text-[10px] font-semibold px-2 py-0.5 rounded", checkedRight.has(user.id) ? "text-white bg-white/20" : "text-slate-600 bg-slate-100")}>
                        {ROLE_LABELS[user.role] || user.role}
                      </span>
                      <Check className={cn("w-4 h-4", checkedRight.has(user.id) ? "text-white" : "text-emerald-500")} />
                    </div>
                  </div>
                </div>
              ))}
              {filteredRight.length === 0 && (
                <div className="py-20 text-center text-slate-400 text-sm">
                  {assignedUsers.length === 0
                    ? `ยังไม่มีผู้ใช้งานใน${groups.find((g) => g.id === selectedGroup)?.groupName}`
                    : "ไม่พบผู้ใช้งานที่ตรงกับค้นหา"}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
