"use client";

import { useToast } from "@/hooks/use-toast";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import { Building2, Edit2, Plus, Search, Trash2, X, CheckCircle2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { validateAgencyForm } from "@/lib/validation/admin";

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
  { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-100", active: "bg-emerald-500", hoverActive: "hover:bg-emerald-600", hoverInactive: "hover:bg-emerald-100", shadow: "shadow-emerald-200" },
  { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-100", active: "bg-blue-500", hoverActive: "hover:bg-blue-600", hoverInactive: "hover:bg-blue-100", shadow: "shadow-blue-200" },
  { bg: "bg-violet-50", text: "text-violet-700", border: "border-violet-100", active: "bg-violet-500", hoverActive: "hover:bg-violet-600", hoverInactive: "hover:bg-violet-100", shadow: "shadow-violet-200" },
  { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-100", active: "bg-amber-500", hoverActive: "hover:bg-amber-600", hoverInactive: "hover:bg-amber-100", shadow: "shadow-amber-200" },
];

export default function AgenciesPage() {
  const { success, error } = useToast();
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingAgency, setEditingAgency] = useState<Agency | null>(null);
  const [form, setForm] = useState({
    unitName: "",
    affiliationCode: "",
    shortName: "",
    groupId: "",
  });
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Agency | null>(null);
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState<string | "">("");

  const showModalTrap = useFocusTrap(showModal, () => setShowModal(false));
  const confirmDeleteTrap = useFocusTrap(!!confirmDelete, () => setConfirmDelete(null));

  const fetchGroups = useCallback(() => {
    fetch("/api/config/groups", {
      headers: { "X-Requested-With": "XMLHttpRequest" },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) setGroups(data.data.slice(0, 4));
        else error("โหลดข้อมูลกลุ่มงานไม่สำเร็จ", data.message);
      })
      .catch(() => {
        error("เกิดข้อผิดพลาดในการเชื่อมต่อ", "ไม่สามารถโหลดข้อมูลกลุ่มงานได้");
      });
  }, [error]);

  const fetchAgencies = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (groupFilter) params.set("groupId", groupFilter);

    fetch(`/api/config/agencies?${params}`, {
      headers: { "X-Requested-With": "XMLHttpRequest" },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) setAgencies(data.data);
        else error("โหลดรายชื่อหน่วยงานไม่สำเร็จ", data.message);
      })
      .catch(() => {
        error("เกิดข้อผิดพลาดในการเชื่อมต่อ", "ไม่สามารถโหลดรายชื่อหน่วยงานได้");
      })
      .finally(() => setLoading(false));
  }, [search, groupFilter, error]);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  useEffect(() => {
    fetchAgencies();
  }, [fetchAgencies]);

  const openCreate = () => {
    setEditingAgency(null);
    setForm({
      unitName: "",
      affiliationCode: "",
      shortName: "",
      groupId: "",
    });
    setShowModal(true);
  };

  const openEdit = (agency: Agency) => {
    setEditingAgency(agency);
    setForm({
      unitName: agency.unitName,
      affiliationCode: agency.affiliationCode,
      shortName: agency.shortName,
      groupId: agency.groupId || "",
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const validated = validateAgencyForm(form);
    if (!validated.success) {
      error("ข้อมูลไม่ถูกต้อง", validated.firstError);
      return;
    }
    setSaving(true);
    try {
      const url = editingAgency
        ? `/api/admin/agencies/${editingAgency.id}`
        : "/api/admin/agencies";
      const method = editingAgency ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify(validated.data),
      });
      const data = await res.json();
      if (data.success) {
        success(editingAgency ? "อัปเดตหน่วยงานเรียบร้อย" : "สร้างหน่วยงานเรียบร้อย");
        setShowModal(false);
        fetchAgencies();
      } else {
        error("บันทึกไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (agency: Agency) => {
    try {
      const res = await fetch(`/api/admin/agencies/${agency.id}`, {
        method: "DELETE",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      const data = await res.json();
      if (data.success) {
        success("ลบหน่วยงานเรียบร้อย");
        fetchAgencies();
      } else error("ลบไม่สำเร็จ", data.message);
    } catch {
      error("เกิดข้อผิดพลาด");
    } finally {
      setConfirmDelete(null);
    }
  };

  const getGroupColor = (index: number) => {
    return GROUP_COLORS[index % GROUP_COLORS.length];
  };

  return (
    <div className="animate-in space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center text-white shadow-sm" aria-hidden="true">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold font-display text-slate-900 tracking-tight">
              จัดการหน่วยงานที่รับผิดชอบ
            </h1>
            <p className="text-slate-500 text-xs font-semibold uppercase mt-0.5">
              Agency Assignment Management ({agencies.length})
            </p>
          </div>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-lg font-semibold text-xs hover:bg-primary-dark shadow-sm transition-colors active:scale-95"
        >
          <Plus className="w-4 h-4" aria-hidden="true" /> เพิ่มหน่วยงาน
        </button>
      </div>

      {/* Group Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {groups.map((group, index) => {
          const colors = getGroupColor(index);
          const count = agencies.filter((a) => a.groupId === group.id).length;
          const isActive = groupFilter === group.id;

          return (
            <button
              key={group.id}
              onClick={() => setGroupFilter(isActive ? "" : group.id)}
              className={cn(
                `text-left bg-white rounded-xl border ${colors.border} p-5 shadow-sm hover:shadow-md transition-all cursor-pointer`,
                isActive
                  ? `${colors.active} text-white shadow-lg ${colors.shadow} ring-2 ring-offset-2 ring-${colors.text.replace('text-', '')} ${colors.hoverActive}`
                  : `${colors.hoverInactive}`
              )}
              aria-pressed={isActive}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className={`text-xs font-semibold uppercase tracking-wider ${isActive ? 'text-white' : colors.text}`}>
                    {group.groupName}
                  </p>
                  <p className={`text-3xl font-bold mt-2 ${isActive ? 'text-white' : 'text-slate-900'}`}>
                    {count}
                  </p>
                  <p className={`text-xs font-medium mt-1 ${isActive ? 'text-white/80' : 'text-slate-500'}`}>
                    หน่วยงานที่รับผิดชอบ
                  </p>
                </div>
                <div className={`w-12 h-12 ${isActive ? 'bg-white/20' : colors.bg} rounded-lg flex items-center justify-center`} aria-hidden="true">
                  <CheckCircle2 className={`w-6 h-6 ${isActive ? 'text-white' : colors.text}`} />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Search & Filter */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-slate-600">
          <Search className="w-5 h-5" aria-hidden="true" />
          <h3 className="font-semibold text-sm">ค้นหาและกรองหน่วยงาน</h3>
        </div>

        <div className="flex gap-4">
          <div className="flex-[6]">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาด้วยชื่อหน่วยงาน, รหัส, หรือชื่อย่อ..."
              className="shadcn-input w-full"
              aria-label="ค้นหาหน่วยงาน"
            />
          </div>

          <div className="flex-[2]">
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="shadcn-input w-full"
              aria-label="กรองตามกลุ่มงาน"
            >
              <option value="">-- ทุกกลุ่ม --</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.groupName}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => {
              setSearch("");
              setGroupFilter("");
            }}
            className="px-4 py-2 text-slate-500 hover:text-slate-700 transition-colors"
            title="ล้างการค้นหา"
            aria-label="ล้างการค้นหา"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Agencies Table */}
      {loading ? (
        <div className="py-40 text-center text-slate-300 font-semibold uppercase text-xs">
          Loading agencies...
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  {[
                    "หน่วยงานที่รับผิดชอบ",
                    "รหัสหน่วยงาน",
                    "ชื่อย่อ",
                    "กลุ่มที่รับผิดชอบ",
                    "",
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-8 py-4 text-xs font-semibold uppercase text-slate-400"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 font-medium">
                {agencies.map((agency) => {
                  const groupIndex = groups.findIndex((g) => g.id === agency.groupId);
                  const colors = groupIndex >= 0 ? getGroupColor(groupIndex) : GROUP_COLORS[0];

                  return (
                    <tr
                      key={agency.id}
                      className="group hover:bg-slate-50/50 transition-colors"
                    >
                      <td className="px-8 py-5">
                        <p className="text-sm font-semibold text-slate-900">
                          {agency.unitName}
                        </p>
                      </td>
                      <td className="px-8 py-5 text-slate-500 font-mono text-xs">
                        {agency.affiliationCode}
                      </td>
                      <td className="px-8 py-5 text-slate-500 text-xs font-semibold">
                        {agency.shortName}
                      </td>
                      <td className="px-8 py-5">
                        {agency.group ? (
                          <span
                            className={cn(
                              "inline-block px-3 py-1 rounded-lg text-xs font-semibold uppercase tracking-wider border",
                              colors.bg,
                              colors.text,
                              colors.border
                            )}
                          >
                            {agency.group.groupName}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-8 py-5">
                        <div className="flex items-center gap-1 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => openEdit(agency)}
                            title="แก้ไข"
                            className="p-2 rounded-lg hover:bg-white hover:shadow-md text-slate-400 hover:text-primary transition-colors"
                            aria-label={`แก้ไขหน่วยงาน ${agency.unitName}`}
                          >
                            <Edit2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            onClick={() => setConfirmDelete(agency)}
                            title="ลบ"
                            className="p-2 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors"
                            aria-label={`ลบหน่วยงาน ${agency.unitName}`}
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <div
            className="absolute inset-0 bg-slate-200/60 backdrop-blur-sm animate-in fade-in"
            onClick={() => setShowModal(false)}
            aria-hidden="true"
          />
          <div
            ref={showModalTrap}
            className="relative bg-white rounded-2xl p-10 w-full max-w-xl shadow-2xl animate-in zoom-in-95 overflow-y-auto max-h-[90vh] space-y-8"
          >
            <form onSubmit={handleSave} className="space-y-8">
              <div className="flex items-center justify-between">
                <div>
                  <h3 id="modal-title" className="font-semibold text-2xl text-slate-900 tracking-tight">
                    {editingAgency ? "แก้ไขหน่วยงาน" : "เพิ่มหน่วยงานใหม่"}
                  </h3>
                  <p className="text-xs font-medium text-slate-400 uppercase mt-1">
                    Agency Information
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="p-2 text-slate-300 hover:text-slate-600 transition-colors"
                  aria-label="ปิดหน้าต่าง"
                  tabIndex={-1}
                >
                  <X className="w-6 h-6" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-6">
                <div className="space-y-1">
                  <label className="field-label">ชื่อหน่วยงาน (Unit Name) *</label>
                  <input
                    required
                    autoFocus
                    value={form.unitName}
                    onChange={(e) =>
                      setForm({ ...form, unitName: e.target.value })
                    }
                    className="shadcn-input"
                    placeholder="เช่น สำนักงานเขตพื้นที่การศึกษาประถมศึกษา..."
                    maxLength={255}
                  />
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-1">
                    <label className="field-label">รหัสหน่วยงาน (Affiliation Code) *</label>
                    <input
                      required
                      value={form.affiliationCode}
                      onChange={(e) =>
                        setForm({ ...form, affiliationCode: e.target.value })
                      }
                      className="shadcn-input"
                      placeholder="เช่น สพป.-001"
                      maxLength={50}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="field-label">ชื่อย่อ (Short Name) *</label>
                    <input
                      required
                      value={form.shortName}
                      onChange={(e) =>
                        setForm({ ...form, shortName: e.target.value })
                      }
                      className="shadcn-input"
                      placeholder="เช่น สพป. กทม."
                      maxLength={100}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="field-label">กลุ่มที่รับผิดชอบ (Group) *</label>
                  <select
                    required
                    value={form.groupId}
                    onChange={(e) =>
                      setForm({ ...form, groupId: e.target.value })
                    }
                    className="shadcn-input appearance-none"
                  >
                    <option value="">-- เลือกกลุ่ม --</option>
                    {groups.map((group) => {
                      return (
                        <option key={group.id} value={group.id}>
                          {group.groupName}
                        </option>
                      );
                    })}
                  </select>
                  <p className="text-xs text-slate-500 mt-1">
                    กำหนดกลุ่มที่รับผิดชอบหน่วยงานนี้ (กลุ่มที่ 1-4)
                  </p>
                </div>
              </div>

              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-4 font-semibold text-slate-400 hover:text-slate-600 transition-colors uppercase text-xs"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-4 bg-primary text-white rounded-lg font-semibold text-sm shadow-sm hover:bg-primary-dark transition-colors disabled:opacity-50"
                >
                  {saving
                    ? "กำลังบันทึกข้อมูล..."
                    : editingAgency
                    ? "ยืนยันการแก้ไข"
                    : "ยืนยันการสร้างหน่วยงาน"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete Dialog */}
      {confirmDelete && (
        <div className="fixed inset-0 z-[600] flex items-center justify-center p-4 bg-slate-200/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="delete-dialog-title">
          <div ref={confirmDeleteTrap} className="bg-white rounded-2xl border border-slate-100 shadow-2xl p-10 w-full max-w-sm animate-in zoom-in-95 text-center space-y-6">
            <div className="w-16 h-16 bg-rose-50 rounded-2xl flex items-center justify-center text-rose-500 mx-auto" role="img" aria-label="ลบข้อมูล">
              <Trash2 className="w-8 h-8" aria-hidden="true" />
            </div>
            <div>
              <h3 id="delete-dialog-title" className="font-semibold text-xl text-slate-900 tracking-tight">
                ยืนยันการลบหน่วยงาน?
              </h3>
              <p className="text-sm text-slate-500 font-medium mt-2 leading-relaxed">
                ต้องการลบหน่วยงาน <strong>{confirmDelete.unitName}</strong>{" "}
                ใช่หรือไม่?
              </p>
              <p className="text-xs text-rose-500 font-semibold mt-3">
                ⚠️ การลบจะส่งผลต่อคำสั่งที่อยู่ในหน่วยงานนี้
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmDelete(null)}
                className="flex-1 py-3 font-semibold text-slate-400 hover:text-slate-600 transition-colors uppercase text-xs"
              >
                ยกเลิก
              </button>
              <button
                onClick={() => handleDelete(confirmDelete)}
                className="flex-1 py-3 bg-rose-600 text-white rounded-lg font-semibold text-xs hover:bg-rose-700 shadow-lg shadow-rose-100 transition-colors"
              >
                ยืนยันการลบ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
