"use client";

import { useToast } from "@/hooks/use-toast";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import { cn } from "@/lib/utils";
import { Building2, Edit2, Layers, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

interface Group {
  id: string;
  groupName: string;
  description: string;
}

interface Agency {
  id: string;
  unitName: string;
  affiliationCode: string;
  shortName: string;
  groupId: string | null;
  group?: Group;
}

export default function OrganizationsPage() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [loading, setLoading] = useState(true);
  const { success, error } = useToast();

  const [activeTab, setActiveTab] = useState<"agencies" | "groups">("agencies");
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<Agency | Group | null>(null);

  const showModalTrap = useFocusTrap(showModal, () => setShowModal(false));

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [gRes, aRes] = await Promise.all([
        fetch("/api/config/groups"),
        fetch("/api/config/agencies"),
      ]);
      const gData = await gRes.json();
      const aData = await aRes.json();
      if (gData.success) setGroups(gData.data);
      if (aData.success) setAgencies(aData.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleDelete = async (type: string, id: string) => {
    if (!confirm("ยืนยันการลบข้อมูลนี้?")) return;
    try {
      const res = await fetch(`/api/admin/${type}/${id}`, {
        method: "DELETE",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      if (res.ok) {
        success("ลบสำเร็จ");
        fetchAll();
      }
    } catch {
      error("ลบไม่สำเร็จ");
    }
  };

  return (
    <div className="animate-in space-y-8 pb-20">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center text-white shadow-sm">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold font-display text-slate-900 tracking-tight">
              บริหารโครงสร้างองค์กร
            </h1>
            <p className="text-slate-500 text-xs font-medium mt-0.5">
              Master Data Management (Agencies & Groups)
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            setEditingItem(null);
            setShowModal(true);
          }}
          className="px-6 py-3 bg-primary text-white rounded-lg font-semibold text-sm hover:bg-primary-dark shadow-sm transition-colors active:scale-95 flex items-center gap-2"
        >
          <Plus className="w-4 h-4" aria-hidden="true" /> เพิ่ม
          {activeTab === "agencies" ? "หน่วยงาน" : "กลุ่มงาน"}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-slate-100 rounded-lg w-fit" role="tablist">
        <button
          role="tab"
          aria-selected={activeTab === "agencies"}
          onClick={() => setActiveTab("agencies")}
          className={cn(
            "px-6 py-2.5 rounded-lg text-xs font-medium transition-colors",
            activeTab === "agencies"
              ? "bg-white text-primary shadow-sm hover:bg-slate-50"
              : "text-slate-400 hover:text-slate-600",
          )}
        >
          หน่วยงาน (Agencies)
        </button>
        <button
          role="tab"
          aria-selected={activeTab === "groups"}
          onClick={() => setActiveTab("groups")}
          className={cn(
            "px-6 py-2.5 rounded-lg text-xs font-medium transition-colors",
            activeTab === "groups"
              ? "bg-white text-primary shadow-sm hover:bg-slate-50"
              : "text-slate-400 hover:text-slate-600",
          )}
        >
          กลุ่มบริหารงานบุคคล (Groups)
        </button>
      </div>

      {loading ? (
        <div className="py-40 text-center text-slate-300 font-medium text-xs">
          Synchronizing Data...
        </div>
      ) : activeTab === "agencies" ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="px-8 py-4 text-xs font-medium text-slate-400">
                  หน่วยงาน
                </th>
                <th className="px-8 py-4 text-xs font-medium text-slate-400">
                  สังกัดกลุ่มงาน
                </th>
                <th className="px-8 py-4 text-xs font-medium text-slate-400">
                  รหัสย่อ
                </th>
                <th className="px-8 py-4 text-xs font-medium text-slate-400 text-right">
                  จัดการ
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 font-medium">
              {agencies.map((a) => (
                <tr
                  key={a.id}
                  className="hover:bg-slate-50/50 transition-colors group"
                >
                  <td className="px-8 py-5">
                    <p className="text-sm font-semibold text-slate-900">
                      {a.unitName}
                    </p>
                    <p className="text-xs font-medium text-slate-400">
                      {a.affiliationCode}
                    </p>
                  </td>
                  <td className="px-8 py-5">
                    <span className="text-xs font-semibold text-primary bg-primary/5 px-2 py-1 rounded-lg">
                      {a.group?.groupName || "ยังไม่สังกัด"}
                    </span>
                  </td>
                  <td className="px-8 py-5 font-mono text-xs font-semibold text-slate-400">
                    {a.shortName}
                  </td>
                  <td className="px-8 py-5 text-right opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => {
                        setEditingItem(a);
                        setShowModal(true);
                      }}
                      className="p-2 text-slate-400 hover:text-primary transition-colors"
                      aria-label={`แก้ไขข้อมูลหน่วยงาน ${a.unitName}`}
                    >
                      <Edit2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      onClick={() => handleDelete("agencies", a.id)}
                      className="p-2 text-slate-400 hover:text-rose-500 transition-colors"
                      aria-label={`ลบหน่วยงาน ${a.unitName}`}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {groups.map((g) => (
            <div key={g.id} className="doc-card p-8 group">
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 bg-slate-50 rounded-xl flex items-center justify-center text-primary border border-slate-100" aria-hidden="true">
                  <Layers className="w-6 h-6" />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setEditingItem(g);
                      setShowModal(true);
                    }}
                    className="p-2 text-slate-300 hover:text-primary transition-colors"
                    aria-label={`แก้ไขกลุ่มงาน ${g.groupName}`}
                  >
                    <Edit2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    onClick={() => handleDelete("groups", g.id)}
                    className="p-2 text-slate-300 hover:text-rose-500 transition-colors"
                    aria-label={`ลบกลุ่มงาน ${g.groupName}`}
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-1">
                {g.groupName}
              </h3>
              <p className="text-xs text-slate-400 font-medium leading-relaxed line-clamp-2">
                {g.description}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Modal Placeholder - Simplification for brevity, assume CRUD logic similar to Users page */}
      {showModal && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <div
            className="absolute inset-0 bg-slate-200/60 backdrop-blur-sm"
            onClick={() => setShowModal(false)}
            aria-hidden="true"
          />
          <div ref={showModalTrap} className="relative bg-white rounded-2xl p-10 w-full max-w-lg shadow-2xl animate-in zoom-in-95 space-y-8">
            <h3 id="modal-title" className="text-2xl font-bold text-slate-900">
              {editingItem ? "แก้ไข" : "เพิ่ม"}
              {activeTab === "agencies" ? "หน่วยงาน" : "กลุ่มงาน"}
            </h3>
            <p className="text-sm text-slate-500">
              ฟังก์ชันสำหรับ ADMIN ในการเพิ่มหรือแก้ไข Master Data ของระบบ
            </p>
            <button
              onClick={() => setShowModal(false)}
              className="w-full py-4 bg-primary text-white rounded-lg font-semibold shadow-sm"
            >
              บันทึกข้อมูล (Demo Mode)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
