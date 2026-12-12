"use client";

import { useToast } from "@/hooks/use-toast";
import { Building2, Check, ChevronsLeft, ChevronsRight, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface Agency {
  id: string;
  unitName: string;
  affiliationCode: string;
  shortName: string;
  groupId: string | null;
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

export default function AssignAgenciesPage() {
  const { success, error } = useToast();
  const [agencies, setAgencies] = useState<Agency[]>([]);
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

  const fetchAgencies = useCallback(() => {
    setLoading(true);
    fetch("/api/admin/agencies", {
      headers: { "X-Requested-With": "XMLHttpRequest" },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) setAgencies(data.data);
      })
      .finally(() => setLoading(false));
  }, []);

  const getGroupColor = (index: number) => GROUP_COLORS[index % GROUP_COLORS.length];

  useEffect(() => {
    fetchGroups();
    fetchAgencies();
  }, [fetchGroups, fetchAgencies]);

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
  const assignedAgencies = agencies.filter((a) => a.groupId === selectedGroup);
  const unassignedAgencies = agencies.filter((a) => a.groupId === null);

  const filteredLeft = unassignedAgencies.filter(
    (a) =>
      a.unitName.toLowerCase().includes(searchLeft.toLowerCase()) ||
      a.affiliationCode.toLowerCase().includes(searchLeft.toLowerCase()) ||
      a.shortName.toLowerCase().includes(searchLeft.toLowerCase())
  );

  const filteredRight = assignedAgencies.filter(
    (a) =>
      a.unitName.toLowerCase().includes(searchRight.toLowerCase()) ||
      a.affiliationCode.toLowerCase().includes(searchRight.toLowerCase()) ||
      a.shortName.toLowerCase().includes(searchRight.toLowerCase())
  );

  // Move items (auto-save)
  const performAssign = async (agencyIds: string[], action: "assign" | "unassign") => {
    if (agencyIds.length === 0) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/agencies/bulk-assign", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
        body: JSON.stringify({ agencyIds, groupId: selectedGroup, action }),
      });
      const data = await res.json();
      if (data.success) {
        success("ระบบได้บันทึกรายการเสร็จสิ้นแล้ว");
        fetchAgencies();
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
      const allAssignedIds = assignedAgencies.map((a) => a.id);
      const res = await fetch("/api/admin/agencies/bulk-assign", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
        body: JSON.stringify({ agencyIds: allAssignedIds, groupId: selectedGroup, action: "unassign" }),
      });
      const data = await res.json();
      if (data.success) {
        success("รีเซ็ตเรียบร้อย", `ย้าย ${data.changed} หน่วยงานกลับ`);
        fetchAgencies();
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

  const selectAllLeft = () => setCheckedLeft(new Set(filteredLeft.map((a) => a.id)));
  const selectAllRight = () => setCheckedRight(new Set(filteredRight.map((a) => a.id)));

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
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold font-display text-slate-900 tracking-tight">
              มอบหมายหน่วยงานรับผิดชอบลงกลุ่ม
            </h1>
            <p className="text-slate-500 text-xs font-semibold uppercase mt-0.5">
              จัดการหน่วยงานในความรับผิดชอบ ({agencies.length} หน่วยงาน)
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
            disabled={saving || assignedAgencies.length === 0}
            className="px-4 py-2 rounded-lg font-semibold text-sm border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            รีเซ็ตหน่วยงานทั้งหมด ({assignedAgencies.length})
          </button>
        </div>
      </div>

      {/* Split View */}
      {loading ? (
        <div className="py-40 text-center text-slate-300 font-semibold uppercase text-xs">
          กำลังโหลดข้อมูลหน่วยงาน...
        </div>
      ) : (
        <div className="flex items-stretch gap-4 min-h-[720px]">
          {/* Left Panel - Unassigned */}
          <div className="flex-1 min-w-0 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
            <div className="border-b border-slate-100 p-4 bg-slate-50">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-slate-700">
                  หน่วยงานที่ยังไม่ได้มอบหมาย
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
                  placeholder="ค้นหาหน่วยงาน..."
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
              {filteredLeft.map((agency) => (
                <div
                  key={agency.id}
                  draggable
                    onDragStart={() => {
                      if (!checkedLeft.has(agency.id)) {
                        // Add to existing selection instead of clearing it
                        setCheckedLeft((prev) => new Set(prev).add(agency.id));
                      }
                      setDragFrom("left");
                    }}
                    onDragEnd={() => { setDragFrom(null); setDragOver(null); }}
                    className={cn(
                      "flex items-center gap-3 p-3 rounded-lg border transition-all group/item",
                      checkedLeft.has(agency.id)
                        ? "bg-primary/10 border-primary ring-2 ring-primary/20 cursor-grab active:cursor-grabbing"
                        : "bg-white border-slate-100 hover:border-slate-300 hover:bg-slate-50 cursor-grab active:cursor-grabbing"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checkedLeft.has(agency.id)}
                      onChange={() => toggleLeft(agency.id)}
                      className="w-4 h-4 accent-primary cursor-pointer"
                      aria-label={`เลือกหน่วยงาน ${agency.unitName}`}
                    />
                    <div className="flex-1 min-w-0" onClick={() => toggleLeft(agency.id)}>
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {agency.unitName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {agency.shortName} • {agency.affiliationCode}
                      </p>
                    </div>
                    {/* Row-level Move Button (Shows on hover) */}
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        performAssign([agency.id], "assign");
                      }}
                      className="opacity-0 group-hover/item:opacity-100 p-1.5 bg-primary text-white rounded-md shadow-sm hover:bg-primary-dark transition-all scale-90 hover:scale-100 active:scale-95"
                      aria-label="ย้ายเข้ากลุ่ม"
                      title="ย้ายเข้ากลุ่ม"
                    >
                      <ChevronsRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
                {filteredLeft.length === 0 && (
                  <div className="py-20 text-center text-slate-400 text-sm font-medium">
                    ไม่พบหน่วยงานที่ตรงกับค้นหา
                  </div>
                )}
              </div>
            </div>

            {/* Center Actions - REMOVED redundant buttons, using auto-save */}
            <div className="flex flex-col items-center justify-center gap-3 shrink-0 w-12" aria-hidden="true">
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
                    หน่วยงานที่มอบหมายแล้ว
                  </h3>
                  <span className="text-xs font-semibold text-slate-500 bg-slate-200 px-2 py-1 rounded">
                    {filteredRight.length} รายการ
                  </span>
                </div>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
                  <input
                    type="text"
                    value={searchRight}
                    onChange={(e) => setSearchRight(e.target.value)}
                    placeholder="ค้นหาหน่วยงาน..."
                    className="shadcn-input pl-10"
                    aria-label="ค้นหาหน่วยงานที่มอบหมายแล้ว"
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
                {filteredRight.map((agency) => {
                  const agencyGroupIndex = groups.findIndex((g) => g.id === agency.groupId);
                  const agencyColors = agencyGroupIndex >= 0 ? getGroupColor(agencyGroupIndex) : GROUP_COLORS[0];
                  return (
                    <div
                      key={agency.id}
                      draggable
                      onDragStart={() => {
                        if (!checkedRight.has(agency.id)) {
                          // Add to existing selection instead of clearing it
                          setCheckedRight((prev) => new Set(prev).add(agency.id));
                        }
                        setDragFrom("right");
                      }}
                      onDragEnd={() => { setDragFrom(null); setDragOver(null); }}
                      className={cn(
                        "flex items-center gap-3 p-3 rounded-lg border transition-all group/item",
                        checkedRight.has(agency.id)
                          ? `${colors.active} text-white border-transparent ring-2 ${colors.ring} cursor-grab active:cursor-grabbing`
                          : "bg-white border-slate-100 hover:border-slate-300 hover:bg-slate-50 cursor-grab active:cursor-grabbing"
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checkedRight.has(agency.id)}
                        onChange={() => toggleRight(agency.id)}
                        className={cn(
                          "w-4 h-4 cursor-pointer",
                          checkedRight.has(agency.id) ? "accent-white" : "accent-primary"
                        )}
                        aria-label={`เลือกหน่วยงาน ${agency.unitName}`}
                      />
                      <div className="flex-1 min-w-0" onClick={() => toggleRight(agency.id)}>
                        <p className={cn("text-sm font-semibold truncate", checkedRight.has(agency.id) ? "text-white" : "text-slate-900")}>
                          {agency.unitName}
                        </p>
                        <p className={cn("text-xs", checkedRight.has(agency.id) ? "text-white/80" : "text-slate-500")}>
                          {agency.shortName} • {agency.affiliationCode}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {/* Row-level Remove Button (Shows on hover) */}
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            performAssign([agency.id], "unassign");
                          }}
                          className={cn(
                            "opacity-0 group-hover/item:opacity-100 p-1.5 rounded-md shadow-sm transition-all scale-90 hover:scale-100 active:scale-95",
                            checkedRight.has(agency.id) ? "bg-white text-primary hover:bg-slate-50" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          )}
                          aria-label="ย้ายออกจากกลุ่ม"
                          title="ย้ายออกจากกลุ่ม"
                        >
                          <ChevronsLeft className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <div className="group-hover/item:hidden flex items-center gap-2">
                          {agency.groupId && (
                            <span className={cn("text-xs font-semibold px-2 py-0.5 rounded", checkedRight.has(agency.id) ? "text-white bg-white/20" : agencyColors.bg, agencyColors.text, agencyColors.border)}>
                              {agency.group?.groupName || "มีกลุ่มแล้ว"}
                            </span>
                          )}
                          <Check className={cn("w-4 h-4", checkedRight.has(agency.id) ? "text-white" : "text-emerald-500")} aria-hidden="true" />
                        </div>
                      </div>
                    </div>
                  );
                })}
              {filteredRight.length === 0 && (
                <div className="py-20 text-center text-slate-400 text-sm">
                  {assignedAgencies.length === 0
                    ? `ยังไม่มีหน่วยงานใน${groups.find((g) => g.id === selectedGroup)?.groupName}`
                    : "ไม่พบหน่วยงานที่ตรงกับค้นหา"}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
