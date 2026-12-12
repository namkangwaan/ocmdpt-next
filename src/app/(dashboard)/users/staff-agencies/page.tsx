"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuthStore } from "@/stores/auth-store";
import { useToast } from "@/hooks/use-toast";
import { Building2, Check, ChevronsLeft, ChevronsRight, Link2, Search, UserCheck } from "lucide-react";
import { cn } from "@/lib/utils";

interface Group {
  id: string;
  groupName: string;
  description: string;
}

interface StaffUser {
  id: string;
  username: string;
  fullname: string;
  role: string;
  groupId: string | null;
  isActive: boolean;
}

interface Agency {
  id: string;
  unitName: string;
  affiliationCode: string;
  shortName: string;
  groupId: string | null;
}

interface StaffAgencyMapping {
  id: string;
  userId: string;
  agencyId: string;
  groupId: string | null;
}

export default function StaffAgenciesPage() {
  const { user } = useAuthStore();
  const { success, error } = useToast();

  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>("");
  const [staffList, setStaffList] = useState<StaffUser[]>([]);
  const [selectedStaffId, setSelectedStaffId] = useState<string>("");
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [mappings, setMappings] = useState<StaffAgencyMapping[]>([]);

  const [searchLeft, setSearchLeft] = useState("");
  const [searchRight, setSearchRight] = useState("");
  const [checkedLeft, setCheckedLeft] = useState<Set<string>>(new Set());
  const [checkedRight, setCheckedRight] = useState<Set<string>>(new Set());

  const [dragFrom, setDragFrom] = useState<"left" | "right" | null>(null);
  const [dragOver, setDragOver] = useState<"left" | "right" | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const isHead = user?.role === "HEAD";

  // Load groups
  useEffect(() => {
    const loadGroups = async () => {
      try {
        const res = await fetch("/api/config/groups", {
          headers: { "X-Requested-With": "XMLHttpRequest" },
        });
        const data = await res.json();
        if (data.success) {
          const list: Group[] = data.data || [];
          setGroups(list);
          if (isHead && user?.groupId) {
            setSelectedGroupId(user.groupId);
          } else if (list.length > 0) {
            const g2 = list.find((g) => g.groupName === "กลุ่มงานที่ 2");
            setSelectedGroupId(g2 ? g2.id : list[0].id);
          }
        } else {
          error("โหลดกลุ่มงานไม่สำเร็จ", data.message);
        }
      } catch {
        error("เกิดข้อผิดพลาดในการเชื่อมต่อ");
      }
    };
    loadGroups();
  }, [isHead, user?.groupId, error]);

  // Load staff, agencies, and mappings for selected group
  const fetchGroupData = useCallback(async () => {
    if (!selectedGroupId) return;
    setLoading(true);
    try {
      const [usersRes, agenciesRes, mappingsRes] = await Promise.all([
        fetch(`/api/users?groupId=${selectedGroupId}`, {
          headers: { "X-Requested-With": "XMLHttpRequest" },
        }),
        fetch(`/api/config/agencies?groupId=${selectedGroupId}`, {
          headers: { "X-Requested-With": "XMLHttpRequest" },
        }),
        fetch(`/api/staff-agencies?groupId=${selectedGroupId}`, {
          headers: { "X-Requested-With": "XMLHttpRequest" },
        }),
      ]);

      const [usersData, agenciesData, mappingsData] = await Promise.all([
        usersRes.json(),
        agenciesRes.json(),
        mappingsRes.json(),
      ]);

      if (usersData.success) {
        const activeStaff: StaffUser[] = (usersData.data || []).filter(
          (u: StaffUser) => u.isActive && (u.role === "STAFF" || u.role === "CLERK" || u.role === "HEAD")
        );
        setStaffList(activeStaff);
        setSelectedStaffId((prev) =>
          activeStaff.some((s) => s.id === prev) ? prev : activeStaff[0]?.id || ""
        );
      } else {
        error("โหลดรายชื่อเจ้าหน้าที่ไม่สำเร็จ", usersData.message);
      }

      if (agenciesData.success) {
        setAgencies(agenciesData.data || []);
      } else {
        error("โหลดรายชื่อหน่วยงานไม่สำเร็จ", agenciesData.message);
      }

      if (mappingsData.success) {
        setMappings(mappingsData.data || []);
      } else {
        error("โหลดข้อมูลการจับคู่ไม่สำเร็จ", mappingsData.message);
      }
    } catch {
      error("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setLoading(false);
    }
  }, [selectedGroupId, error]);

  useEffect(() => {
    fetchGroupData();
  }, [fetchGroupData]);

  // Reset selection when switching group or staff
  useEffect(() => {
    setCheckedLeft(new Set());
    setCheckedRight(new Set());
  }, [selectedGroupId, selectedStaffId]);

  const assignedAgencyIds = useMemo(() => {
    return new Set(
      mappings.filter((m) => m.userId === selectedStaffId).map((m) => m.agencyId)
    );
  }, [mappings, selectedStaffId]);

  const agencyOwnerNames = useMemo(() => {
    const staffById = new Map(staffList.map((s) => [s.id, s.fullname]));
    const map = new Map<string, string[]>();
    for (const m of mappings) {
      if (m.userId === selectedStaffId) continue;
      const name = staffById.get(m.userId);
      if (!name) continue;
      const existing = map.get(m.agencyId) || [];
      existing.push(name);
      map.set(m.agencyId, existing);
    }
    return map;
  }, [mappings, staffList, selectedStaffId]);

  const assignedAgencies = useMemo(
    () => agencies.filter((a) => assignedAgencyIds.has(a.id)),
    [agencies, assignedAgencyIds]
  );

  const availableAgencies = useMemo(
    () => agencies.filter((a) => !assignedAgencyIds.has(a.id)),
    [agencies, assignedAgencyIds]
  );

  const filteredLeft = useMemo(
    () =>
      availableAgencies.filter(
        (a) =>
          a.unitName.toLowerCase().includes(searchLeft.toLowerCase()) ||
          a.shortName.toLowerCase().includes(searchLeft.toLowerCase()) ||
          a.affiliationCode.toLowerCase().includes(searchLeft.toLowerCase())
      ),
    [availableAgencies, searchLeft]
  );

  const filteredRight = useMemo(
    () =>
      assignedAgencies.filter(
        (a) =>
          a.unitName.toLowerCase().includes(searchRight.toLowerCase()) ||
          a.shortName.toLowerCase().includes(searchRight.toLowerCase()) ||
          a.affiliationCode.toLowerCase().includes(searchRight.toLowerCase())
      ),
    [assignedAgencies, searchRight]
  );

  const performAssign = async (agencyIds: string[], action: "assign" | "unassign") => {
    if (!selectedStaffId || agencyIds.length === 0) return;
    setSaving(true);
    try {
      const res = await fetch("/api/staff-agencies/bulk-assign", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({
          userId: selectedStaffId,
          agencyIds,
          action,
        }),
      });
      const data = await res.json();
      if (data.success) {
        success("ระบบได้บันทึกรายการเสร็จสิ้นแล้ว");
        await fetchGroupData();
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

  const handleDropToRight = () => {
    setDragOver(null);
    if (dragFrom !== "left") return;
    const ids = checkedLeft.size > 0 ? Array.from(checkedLeft) : [];
    if (ids.length > 0) performAssign(ids, "assign");
    setDragFrom(null);
  };

  const handleDropToLeft = () => {
    setDragOver(null);
    if (dragFrom !== "right") return;
    const ids = checkedRight.size > 0 ? Array.from(checkedRight) : [];
    if (ids.length > 0) performAssign(ids, "unassign");
    setDragFrom(null);
  };

  const selectedStaff = staffList.find((s) => s.id === selectedStaffId);
  const selectedGroup = groups.find((g) => g.id === selectedGroupId);

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-100">
            <Link2 className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              จับคู่เจ้าหน้าที่ ก.ค.ศ. กับหน่วยงาน
            </h1>
            <p className="text-sm text-slate-500 font-medium">
              กำหนดหน่วยงาน (สพป./สพม./ส่วนราชการ) ในความรับผิดชอบของเจ้าหน้าที่แต่ละท่าน
            </p>
          </div>
        </div>
      </div>

      {/* Group & Staff Selector */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        {!isHead && (
          <div>
            <p className="text-xs font-bold text-slate-500 mb-2">เลือกกลุ่มงาน</p>
            <div className="flex flex-wrap gap-2">
              {groups.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGroupId(g.id)}
                  className={cn(
                    "px-4 py-2 rounded-xl text-xs font-bold transition-all border",
                    selectedGroupId === g.id
                      ? "bg-primary text-white border-primary shadow-sm hover:bg-primary-700"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  )}
                >
                  {g.groupName}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <p className="text-xs font-bold text-slate-500 mb-2">
            เจ้าหน้าที่ ก.ค.ศ. ใน{selectedGroup?.groupName || "กลุ่มงาน"} ({staffList.length} ท่าน)
          </p>
          {staffList.length === 0 ? (
            <p className="text-sm text-slate-400 italic">ไม่พบเจ้าหน้าที่ในกลุ่มงานนี้</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {staffList.map((s) => {
                const count = mappings.filter((m) => m.userId === s.id).length;
                const active = selectedStaffId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedStaffId(s.id)}
                    className={cn(
                      "px-4 py-2.5 rounded-xl text-xs font-bold transition-all border flex items-center gap-2",
                      active
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-sm hover:bg-emerald-700"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    )}
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>{s.fullname}</span>
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-full text-xs font-bold",
                        active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                      )}
                    >
                      {count} หน่วยงาน
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 3-Column Dual Panel (Auto-save) */}
      <div className="flex items-stretch gap-4">
        {/* Left Panel: Available Agencies in Group */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (dragFrom === "right") setDragOver("left");
          }}
          onDragLeave={() => setDragOver(null)}
          onDrop={handleDropToLeft}
          className={cn(
            "flex-1 bg-white rounded-2xl border shadow-sm flex flex-col overflow-hidden transition-colors",
            dragOver === "left" ? "border-rose-400 bg-rose-50/40" : "border-slate-200"
          )}
        >
          <div className="p-4 border-b border-slate-100 space-y-3 bg-slate-50/60">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-slate-500" />
                หน่วยงานในกลุ่มงาน ({filteredLeft.length})
              </h2>
              {checkedLeft.size > 0 && (
                <span className="text-xs font-bold text-indigo-600">
                  เลือก {checkedLeft.size} แห่ง
                </span>
              )}
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="ค้นหาชื่อหน่วยงาน / ชื่อย่อ..."
                value={searchLeft}
                onChange={(e) => setSearchLeft(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="p-3 space-y-1.5 overflow-y-auto max-h-[720px] flex-1">
            {loading ? (
              <p className="text-xs text-slate-400 text-center py-8">กำลังโหลดข้อมูล...</p>
            ) : filteredLeft.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8">ไม่มีหน่วยงานที่พร้อมจับคู่</p>
            ) : (
              filteredLeft.map((agency) => {
                const checked = checkedLeft.has(agency.id);
                const otherOwners = agencyOwnerNames.get(agency.id);
                return (
                  <div
                    key={agency.id}
                    draggable
                    onDragStart={() => {
                      setDragFrom("left");
                      if (!checked) setCheckedLeft((prev) => new Set(prev).add(agency.id));
                    }}
                    onClick={() => toggleLeft(agency.id)}
                    className={cn(
                      "p-3 rounded-xl border cursor-pointer transition-all flex items-start justify-between gap-2 select-none",
                      checked
                        ? "bg-indigo-50 border-indigo-300"
                        : "bg-white border-slate-100 hover:border-slate-300"
                    )}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {agency.shortName || agency.unitName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{agency.unitName}</p>
                      {otherOwners && otherOwners.length > 0 && (
                        <p className="text-[10px] font-bold text-amber-600 mt-1">
                          ผู้รับผิดชอบปัจจุบัน: {otherOwners.join(", ")}
                        </p>
                      )}
                    </div>
                    <div
                      className={cn(
                        "w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5",
                        checked
                          ? "bg-indigo-600 border-indigo-600 text-white"
                          : "border-slate-300 bg-white"
                      )}
                    >
                      {checked && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Center Controls */}
        <div className="shrink-0 flex flex-col justify-center gap-3">
          <button
            type="button"
            disabled={saving || checkedLeft.size === 0 || !selectedStaffId}
            onClick={handleAddSelected}
            title="เพิ่มเข้าความรับผิดชอบ"
            className="w-11 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center shadow-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronsRight className="w-5 h-5" />
          </button>
          <button
            type="button"
            disabled={saving || checkedRight.size === 0 || !selectedStaffId}
            onClick={handleRemoveSelected}
            title="นำออกจากความรับผิดชอบ"
            className="w-11 h-11 rounded-xl bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronsLeft className="w-5 h-5" />
          </button>
        </div>

        {/* Right Panel: Assigned Agencies for Selected Staff */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (dragFrom === "left") setDragOver("right");
          }}
          onDragLeave={() => setDragOver(null)}
          onDrop={handleDropToRight}
          className={cn(
            "flex-1 bg-white rounded-2xl border shadow-sm flex flex-col overflow-hidden transition-colors",
            dragOver === "right" ? "border-emerald-400 bg-emerald-50/40" : "border-slate-200"
          )}
        >
          <div className="p-4 border-b border-slate-100 space-y-3 bg-emerald-50/40">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-emerald-900 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-emerald-600" />
                รับผิดชอบโดย {selectedStaff?.fullname || "—"} ({filteredRight.length})
              </h2>
              {checkedRight.size > 0 && (
                <span className="text-xs font-bold text-rose-600">
                  เลือก {checkedRight.size} แห่ง
                </span>
              )}
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="ค้นหาหน่วยงานที่รับผิดชอบ..."
                value={searchRight}
                onChange={(e) => setSearchRight(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="p-3 space-y-1.5 overflow-y-auto max-h-[720px] flex-1">
            {loading ? (
              <p className="text-xs text-slate-400 text-center py-8">กำลังโหลดข้อมูล...</p>
            ) : filteredRight.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8">
                ยังไม่มีหน่วยงานในความรับผิดชอบของเจ้าหน้าที่ท่านนี้
              </p>
            ) : (
              filteredRight.map((agency) => {
                const checked = checkedRight.has(agency.id);
                return (
                  <div
                    key={agency.id}
                    draggable
                    onDragStart={() => {
                      setDragFrom("right");
                      if (!checked) setCheckedRight((prev) => new Set(prev).add(agency.id));
                    }}
                    onClick={() => toggleRight(agency.id)}
                    className={cn(
                      "p-3 rounded-xl border cursor-pointer transition-all flex items-start justify-between gap-2 select-none",
                      checked
                        ? "bg-rose-50 border-rose-300"
                        : "bg-white border-emerald-100 hover:border-emerald-300"
                    )}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {agency.shortName || agency.unitName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{agency.unitName}</p>
                    </div>
                    <div
                      className={cn(
                        "w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5",
                        checked
                          ? "bg-rose-600 border-rose-600 text-white"
                          : "border-emerald-300 bg-white"
                      )}
                    >
                      {checked && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
