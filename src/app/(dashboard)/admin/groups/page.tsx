"use client";

import { useToast } from "@/hooks/use-toast";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import { validateGroupForm } from "@/lib/validation/admin";
import { useAuthStore } from "@/stores/auth-store";
import { AlertTriangle, Bot, Building2, Edit2, Plus, Trash2, Users, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

interface Group {
  id: string;
  groupName: string;
  description: string;
  createdAt?: string;
  updatedAt?: string;
}

const EMPTY_FORM = {
  groupName: "",
  description: "",
};

export default function GroupsPage() {
  const router = useRouter();
  const { user: currentUser } = useAuthStore();
  const { success, error } = useToast();
  const isAdmin = currentUser?.role === "ADMIN";
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingGroup, setEditingGroup] = useState<Group | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Group | null>(null);

  const [showCleanupConfirm, setShowCleanupConfirm] = useState(false);
  const [cleaning, setCleaning] = useState(false);

  const showModalTrap = useFocusTrap(showModal, () => setShowModal(false));
  const confirmDeleteTrap = useFocusTrap(!!confirmDelete, () => setConfirmDelete(null));
  const cleanupTrap = useFocusTrap(showCleanupConfirm, () => setShowCleanupConfirm(false));

  useEffect(() => {
    if (currentUser && !isAdmin) {
      router.replace("/dashboard");
    }
  }, [currentUser, isAdmin, router]);

  const fetchGroups = useCallback(() => {
    if (!isAdmin) return;
    setLoading(true);
    fetch("/api/config/groups", {
      headers: { "X-Requested-With": "XMLHttpRequest" },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) setGroups(data.data || []);
        else error("โหลดข้อมูลกลุ่มไม่สำเร็จ", data.message);
      })
      .catch(() => {
        error("เกิดข้อผิดพลาดในการเชื่อมต่อ", "ไม่สามารถโหลดข้อมูลกลุ่มผู้ใช้งานได้");
      })
      .finally(() => setLoading(false));
  }, [error, isAdmin]);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  const openCreate = () => {
    setEditingGroup(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEdit = (group: Group) => {
    setEditingGroup(group);
    setForm({
      groupName: group.groupName,
      description: group.description,
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const validated = validateGroupForm(form);
    if (!validated.success) {
      error("ข้อมูลไม่ถูกต้อง", validated.firstError);
      return;
    }
    setSaving(true);
    try {
      const url = editingGroup
        ? `/api/admin/groups/${editingGroup.id}`
        : "/api/admin/groups";
      const method = editingGroup ? "PUT" : "POST";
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
        success(editingGroup ? "อัปเดตกลุ่มเรียบร้อย" : "สร้างกลุ่มเรียบร้อย");
        setShowModal(false);
        fetchGroups();
      } else {
        error("บันทึกไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSaving(false);
    }
  };

  const handleAgentCleanup = async () => {
    setCleaning(true);
    try {
      const res = await fetch("/api/admin/groups/agent-cleanup", {
        method: "POST",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      const data = await res.json();
      if (data.success) {
        success(`Agent ล้างข้อมูลสำเร็จ (${data.affected} รายการ)`);
        fetchGroups();
      } else {
        error("ล้างข้อมูลไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setCleaning(false);
      setShowCleanupConfirm(false);
    }
  };

  const handleDelete = async (group: Group) => {
    try {
      const res = await fetch(`/api/admin/groups/${group.id}`, {
        method: "DELETE",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      const data = await res.json();
      if (data.success) {
        success("ลบกลุ่มเรียบร้อย");
        fetchGroups();
      } else error("ลบไม่สำเร็จ", data.message);
    } catch {
      error("เกิดข้อผิดพลาด");
    } finally {
      setConfirmDelete(null);
    }
  };

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="animate-in space-y-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center text-white shadow-sm" aria-hidden="true">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold font-display text-slate-900 tracking-tight">
              จัดการกลุ่มผู้ใช้งาน
            </h1>
            <p className="text-slate-500 text-xs font-medium mt-0.5">
              Department Management ({groups.length})
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowCleanupConfirm(true)}
            className="flex items-center gap-2 px-4 py-3 bg-amber-50 text-amber-700 border border-amber-200 rounded-lg font-semibold text-xs hover:bg-amber-100 transition-colors active:scale-95"
            title="Agent จะตั้ง is_deleted = AGENT สำหรับกลุ่มที่ไม่อยู่ในรายการที่กำหนด"
          >
            <Bot className="w-4 h-4" aria-hidden="true" /> Agent Cleanup
          </button>
          <button
            onClick={openCreate}
            className="flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-lg font-semibold text-xs hover:bg-primary-dark shadow-sm transition-colors active:scale-95"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> เพิ่มกลุ่มใหม่
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-40 text-center text-slate-300 font-medium text-xs">
          Loading groups...
        </div>
      ) : groups.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-20 text-center">
          <div className="w-20 h-20 bg-slate-50 rounded-xl flex items-center justify-center text-slate-300 mx-auto mb-6" aria-hidden="true">
            <Building2 className="w-10 h-10" />
          </div>
          <h3 className="text-lg font-semibold text-slate-400 mb-2">
            ยังไม่มีกลุ่มผู้ใช้งาน
          </h3>
          <p className="text-sm text-slate-400 mb-6">
            เริ่มต้นสร้างกลุ่มผู้ใช้งานเพื่อจัดการองค์กร
          </p>
          <button
            onClick={openCreate}
            className="px-6 py-3 bg-primary text-white rounded-lg font-semibold text-xs hover:bg-primary-dark shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4 inline mr-2" aria-hidden="true" /> สร้างกลุ่มแรก
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {groups.map((group) => (
            <div
              key={group.id}
              className="group bg-white rounded-xl border border-slate-100 shadow-sm hover:shadow-md hover:border-primary/20 transition-shadow p-6 space-y-4"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center text-primary">
                    <Building2 className="w-6 h-6" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-base font-semibold text-slate-900 truncate">
                      {group.groupName}
                    </h3>
                    <p className="text-xs font-medium text-slate-400">
                      Department
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => openEdit(group)}
                    title="แก้ไข"
                    className="p-2 rounded-lg hover:bg-primary/10 text-slate-400 hover:text-primary transition-colors"
                    aria-label={`แก้ไขกลุ่ม ${group.groupName}`}
                  >
                    <Edit2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    onClick={() => setConfirmDelete(group)}
                    title="ลบ"
                    className="p-2 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors"
                    aria-label={`ลบกลุ่ม ${group.groupName}`}
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-50">
                <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">
                  {group.description || "ไม่มีคำอธิบาย"}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <div className="flex items-center gap-1.5 text-slate-400">
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="text-xs font-semibold">
                    ID: {group.id.slice(0, 8)}...
                  </span>
                </div>
              </div>
            </div>
          ))}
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
            className="relative bg-white rounded-xl p-10 w-full max-w-xl shadow-2xl animate-in zoom-in-95 overflow-y-auto max-h-[90vh] space-y-8"
          >
            <form onSubmit={handleSave} className="space-y-8">
              <div className="flex items-center justify-between">
                <div>
                  <h3 id="modal-title" className="font-semibold text-2xl text-slate-900 tracking-tight">
                    {editingGroup ? "แก้ไขกลุ่มผู้ใช้งาน" : "เพิ่มกลุ่มใหม่"}
                  </h3>
                  <p className="text-xs font-medium text-slate-400 mt-1">
                    Department Information
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="p-2 text-slate-300 hover:text-slate-600 transition-colors"
                  aria-label="ปิดหน้าต่าง"
                >
                  <X className="w-6 h-6" aria-hidden="true" />
                </button>
              </div>

            <div className="space-y-6">
              <div className="space-y-1">
                <label className="field-label">
                  ชื่อกลุ่ม (Department Name) *
                </label>
                <input
                  required
                  value={form.groupName}
                  onChange={(e) =>
                    setForm({ ...form, groupName: e.target.value })
                  }
                  className="shadcn-input"
                  placeholder="เช่น กลุ่มงานที่ 1, ฝ่ายบริหาร, ฝ่ายปฏิบัติการ"
                  maxLength={100}
                />
                <p className="text-xs text-slate-400 font-medium mt-1">
                  ระบุชื่อกลุ่มผู้ใช้งานหรือแผนกที่ต้องการสร้าง
                </p>
              </div>

              <div className="space-y-1">
                <label className="field-label">คำอธิบาย (Description)</label>
                <textarea
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  className="shadcn-input min-h-[120px] resize-none"
                  placeholder="อธิบายรายละเอียดเกี่ยวกับกลุ่มนี้..."
                  maxLength={500}
                />
                <p className="text-xs text-slate-400 font-medium mt-1">
                  ระบุรายละเอียดหรือหน้าที่ความรับผิดชอบของกลุ่มนี้
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="flex-1 py-4 font-medium text-slate-400 hover:text-slate-600 transition-colors text-xs"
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
                  : editingGroup
                    ? "ยืนยันการแก้ไข"
                    : "ยืนยันการสร้างกลุ่ม"}
              </button>
            </div>
            </form>
          </div>
        </div>
      )}

      {/* Agent Cleanup Confirmation Dialog */}
      {showCleanupConfirm && (
        <div className="fixed inset-0 z-[600] flex items-center justify-center p-4 bg-slate-200/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="cleanup-dialog-title">
          <div ref={cleanupTrap} className="bg-white rounded-xl border border-amber-200 shadow-2xl p-10 w-full max-w-sm animate-in zoom-in-95 text-center space-y-6">
            <div className="w-16 h-16 bg-amber-50 rounded-xl flex items-center justify-center text-amber-500 mx-auto">
              <AlertTriangle className="w-8 h-8" aria-hidden="true" />
            </div>
            <div>
              <h3 id="cleanup-dialog-title" className="font-semibold text-xl text-slate-900 tracking-tight">
                Agent Cleanup กลุ่มผู้ใช้งาน
              </h3>
              <p className="text-sm text-slate-500 font-medium mt-2 leading-relaxed">
                Agent จะตั้งค่า <code className="bg-slate-100 px-1 rounded text-xs">is_deleted = &ldquo;AGENT&rdquo;</code> สำหรับกลุ่มที่ไม่ใช่:
              </p>
              <ul className="mt-3 space-y-1 text-xs text-slate-600 font-semibold">
                <li>กลุ่ม 1 · กลุ่ม 2 · กลุ่ม 3 · กลุ่ม 4</li>
                <li>กลุ่มเทคโนฯ</li>
              </ul>
              <p className="text-xs text-amber-600 font-semibold mt-3">
                ⚠️ กลุ่มที่ถูกล้างจะไม่แสดงในระบบอีกต่อไป
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowCleanupConfirm(false)}
                className="flex-1 py-3 font-medium text-slate-400 hover:text-slate-600 transition-colors text-xs"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleAgentCleanup}
                disabled={cleaning}
                className="flex-1 py-3 bg-amber-500 text-white rounded-lg font-semibold text-xs hover:bg-amber-600 shadow-sm transition-colors disabled:opacity-50"
              >
                {cleaning ? "กำลังล้างข้อมูล..." : "ยืนยัน Agent Cleanup"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Dialog */}
      {confirmDelete && (
        <div className="fixed inset-0 z-[600] flex items-center justify-center p-4 bg-slate-200/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="delete-dialog-title">
          <div ref={confirmDeleteTrap} className="bg-white rounded-xl border border-slate-100 shadow-2xl p-10 w-full max-w-sm animate-in zoom-in-95 text-center space-y-6">
            <div className="w-16 h-16 bg-rose-50 rounded-xl flex items-center justify-center text-rose-500 mx-auto" role="img" aria-label="ลบข้อมูล">
              <Trash2 className="w-8 h-8" aria-hidden="true" />
            </div>
            <div>
              <h3 id="delete-dialog-title" className="font-semibold text-xl text-slate-900 tracking-tight">
                ยืนยันการลบกลุ่ม?
              </h3>
              <p className="text-sm text-slate-500 font-medium mt-2 leading-relaxed">
                ต้องการลบกลุ่ม <strong>{confirmDelete.groupName}</strong>{" "}
                ใช่หรือไม่?
              </p>
              <p className="text-xs text-rose-500 font-semibold mt-3">
                ⚠️ การลบจะส่งผลต่อผู้ใช้ที่อยู่ในกลุ่มนี้
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmDelete(null)}
                className="flex-1 py-3 font-medium text-slate-400 hover:text-slate-600 transition-colors text-xs"
              >
                ยกเลิก
              </button>
              <button
                onClick={() => handleDelete(confirmDelete)}
                className="flex-1 py-3 bg-rose-600 text-white rounded-lg font-semibold text-xs hover:bg-rose-700 shadow-sm transition-colors"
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
