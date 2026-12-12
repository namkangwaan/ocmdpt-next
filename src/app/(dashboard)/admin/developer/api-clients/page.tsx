"use client";

import { useToast } from "@/hooks/use-toast";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import { cn } from "@/lib/utils";
import { formatThaiDate } from "@/lib/utils/thai-date";
import {
  validateApiClientCreate,
  validateApiClientRenew,
  validateApiClientUpdate,
} from "@/lib/validation/admin";
import {
    Clock,
    Copy,
    Edit2,
    Key,
    Plus,
    Power,
    RefreshCw,
    ShieldAlert,
    Trash2,
    X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

interface APIClient {
  id: string;
  clientId: string;
  name: string;
  description: string;
  expiredAt: string;
  isActive: boolean;
  createdAt: string;
}

export default function APIClientsPage() {
  const [clients, setClients] = useState<APIClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewModal, setShowNewModal] = useState(false);
  const [newCredentials, setNewCredentials] = useState<{
    cid: string;
    secret: string;
  } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<APIClient | null>(null);
  const [editingClient, setEditingClient] = useState<APIClient | null>(null);
  const [showRenewModal, setShowRenewModal] = useState<APIClient | null>(null);
  const { success, error, info } = useToast();

  const [form, setForm] = useState({
    name: "",
    description: "",
    daysValid: 365,
  });

  const [renewDays, setRenewDays] = useState(365);

  const editModalTrap = useFocusTrap(!!editingClient, () => setEditingClient(null));
  const renewModalTrap = useFocusTrap(!!showRenewModal, () => { setShowRenewModal(null); setRenewDays(365); });
  const deleteModalTrap = useFocusTrap(!!confirmDelete, () => setConfirmDelete(null));
  const newModalTrap = useFocusTrap(showNewModal, () => setShowNewModal(false));

  const fetchClients = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/api-clients");
      const data = await res.json();
      if (data.success) setClients(data.data);
      else error("โหลดข้อมูล API Clients ไม่สำเร็จ", data.message);
    } catch {
      error("เกิดข้อผิดพลาดในการเชื่อมต่อ", "ไม่สามารถโหลดข้อมูล API Clients ได้");
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    fetchClients();
  }, [fetchClients]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const validated = validateApiClientCreate(form);
    if (!validated.success) {
      error("ข้อมูลไม่ถูกต้อง", validated.firstError);
      return;
    }
    try {
      const res = await fetch("/api/admin/api-clients", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify(validated.data),
      });
      const data = await res.json();
      if (data.success) {
        setNewCredentials({ cid: data.clientId, secret: data.secretKey });
        setShowNewModal(false);
        fetchClients();
        success(
          "สร้าง Credentials สำเร็จ",
          "กรุณาคัดลอก Secret Key เก็บไว้ในที่ปลอดภัย",
        );
      } else {
        error("สร้างไม่สำเร็จ", data.message || "ไม่สามารถสร้าง API Client ได้");
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถสร้าง API Client ได้");
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    info("คัดลอกแล้ว", `${label} ถูกคัดลอกไปยัง Clipboard`);
  };

  const handleDelete = async (client: APIClient) => {
    try {
      const res = await fetch(`/api/admin/api-clients/${client.id}`, {
        method: "DELETE",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      const data = await res.json();
      if (data.success) {
        success("ลบ API Client สำเร็จ");
        fetchClients();
      } else {
        error("ลบไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาด");
    } finally {
      setConfirmDelete(null);
    }
  };

  const handleToggleActive = async (client: APIClient) => {
    try {
      const res = await fetch(`/api/admin/api-clients/${client.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({ isActive: !client.isActive }),
      });
      const data = await res.json();
      if (data.success) {
        success(client.isActive ? "ปิดการใช้งานสำเร็จ" : "เปิดการใช้งานสำเร็จ");
        fetchClients();
      } else {
        error("อัพเดทไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาด");
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient) return;
    const validated = validateApiClientUpdate({
      name: form.name,
      description: form.description,
    });
    if (!validated.success) {
      error("ข้อมูลไม่ถูกต้อง", validated.firstError);
      return;
    }

    try {
      const res = await fetch(`/api/admin/api-clients/${editingClient.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify(validated.data),
      });
      const data = await res.json();
      if (data.success) {
        success("อัพเดทข้อมูลสำเร็จ");
        setEditingClient(null);
        fetchClients();
      } else {
        error("อัพเดทไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาด");
    }
  };

  const handleRenew = async () => {
    if (!showRenewModal) return;
    const validated = validateApiClientRenew({ daysValid: renewDays });
    if (!validated.success) {
      error("ข้อมูลไม่ถูกต้อง", validated.firstError);
      return;
    }

    try {
      const res = await fetch(
        `/api/admin/api-clients/${showRenewModal.id}/renew`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Requested-With": "XMLHttpRequest",
          },
          body: JSON.stringify(validated.data),
        },
      );
      const data = await res.json();
      if (data.success) {
        success("ต่ออายุสำเร็จ");
        setShowRenewModal(null);
        setRenewDays(365);
        fetchClients();
      } else {
        error("ต่ออายุไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาด");
    }
  };

  const openEdit = (client: APIClient) => {
    setEditingClient(client);
    setForm({
      name: client.name,
      description: client.description,
      daysValid: 365,
    });
  };

  const isExpired = (expiredAt: string) => {
    return new Date(expiredAt) < new Date();
  };

  return (
    <div className="animate-in space-y-8 pb-20">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-primary-50 border border-primary-200 rounded-lg flex items-center justify-center text-primary shadow-sm">
            <Key className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold font-display text-slate-900 tracking-tight">
              ไคลเอนต์ API
            </h1>
            <p className="text-slate-500 text-xs font-medium mt-0.5">
              รหัสเชื่อมต่อสำหรับระบบภายนอก
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowNewModal(true)}
          className="px-6 py-3 bg-primary text-white rounded-lg font-semibold text-sm hover:bg-primary-dark shadow-sm transition-colors active:scale-95 flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> สร้างรหัสเชื่อมต่อใหม่
        </button>
      </div>

      {/* New Credentials Warning (Show only once) */}
      {newCredentials && (
        <div className="bg-emerald-50 border-2 border-emerald-100 rounded-xl p-8 space-y-6 animate-in zoom-in-95">
          <div className="flex items-center gap-3 text-emerald-700">
            <ShieldAlert className="w-6 h-6" />
            <h3 className="text-lg font-bold font-display">
              คัดลอกรหัสเข้าใช้งาน (รหัสนี้จะแสดงเพียงครั้งเดียว)
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="field-label text-emerald-600/60">
                Client ID
              </label>
              <div className="flex bg-white rounded-xl border border-emerald-100 overflow-hidden">
                <code className="flex-1 p-4 text-sm font-mono font-bold text-slate-700 truncate">
                  {newCredentials.cid}
                </code>
                <button
                  type="button"
                  onClick={() =>
                    copyToClipboard(newCredentials.cid, "Client ID")
                  }
                  aria-label="คัดลอก Client ID"
                  className="p-4 hover:bg-emerald-50 text-emerald-600 border-l border-emerald-50 transition-colors"
                >
                  <Copy className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <label className="field-label text-emerald-600/60">
                Secret Key
              </label>
              <div className="flex bg-white rounded-xl border border-emerald-100 overflow-hidden">
                <code className="flex-1 p-4 text-sm font-mono font-bold text-slate-700 truncate">
                  {newCredentials.secret}
                </code>
                <button
                  type="button"
                  onClick={() =>
                    copyToClipboard(newCredentials.secret, "Secret Key")
                  }
                  aria-label="คัดลอก Secret Key"
                  className="p-4 hover:bg-emerald-50 text-emerald-600 border-l border-emerald-50 transition-colors"
                >
                  <Copy className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-between items-center">
            <p className="text-xs font-bold text-emerald-600 italic">
              * โปรดเก็บรักษารหัสเหล่านี้ไว้เป็นความลับสูงสุด
            </p>
            <button
              onClick={() => setNewCredentials(null)}
              className="px-6 py-2 bg-emerald-600 text-white rounded-lg font-semibold text-xs hover:bg-emerald-700 transition-colors"
            >
              รับทราบและปิดหน้าต่างนี้
            </button>
          </div>
        </div>
      )}

      {/* Clients List */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100">
              <th className="px-8 py-4 text-xs font-medium text-slate-400">
                Application Name
              </th>
              <th className="px-8 py-4 text-xs font-medium text-slate-400">
                Client ID
              </th>
              <th className="px-8 py-4 text-xs font-medium text-slate-400">
                Status
              </th>
              <th className="px-8 py-4 text-xs font-medium text-slate-400">
                Expired At
              </th>
              <th className="px-8 py-4 text-xs font-medium text-slate-400 text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50 font-medium">
            {loading ? (
              <tr>
                <td
                  colSpan={5}
                  className="p-20 text-center text-slate-300 font-medium text-xs"
                >
                  Loading credentials...
                </td>
              </tr>
            ) : clients.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="p-20 text-center text-slate-300 font-medium text-xs"
                >
                  ยังไม่มีไคลเอนต์ API
                </td>
              </tr>
            ) : (
              clients.map((client) => (
                <tr
                  key={client.id}
                  className="hover:bg-slate-50/50 transition-colors"
                >
                  <td className="px-8 py-5">
                    <p className="text-sm font-semibold text-slate-900">
                      {client.name}
                    </p>
                    <p className="text-xs text-slate-400 truncate max-w-[200px]">
                      {client.description}
                    </p>
                  </td>
                  <td className="px-8 py-5 font-mono text-xs text-slate-500">
                    {client.clientId}
                  </td>
                  <td className="px-8 py-5">
                    <div
                      className={cn(
                        "badge",
                        client.isActive ? "badge--success" : "badge--danger",
                      )}
                    >
                      {client.isActive ? "Active" : "Revoked"}
                    </div>
                  </td>
                  <td className="px-8 py-5">
                    <p className="text-xs text-slate-600 font-bold">
                      {formatThaiDate(client.expiredAt)}
                    </p>
                    {isExpired(client.expiredAt) && (
                      <p className="text-xs text-rose-600 font-medium mt-1">
                        Expired
                      </p>
                    )}
                  </td>
                  <td className="px-8 py-5">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(client)}
                        title="แก้ไข"
                        aria-label={`แก้ไข ${client.name}`}
                        className="p-2 rounded-lg hover:bg-primary/10 text-slate-400 hover:text-primary transition-all"
                      >
                        <Edit2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(client)}
                        title={
                          client.isActive ? "ปิดการใช้งาน" : "เปิดการใช้งาน"
                        }
                        aria-label={`${client.isActive ? "ปิดการใช้งาน" : "เปิดการใช้งาน"} ${client.name}`}
                        className={cn(
                          "p-2 rounded-lg transition-all",
                          client.isActive
                            ? "hover:bg-amber-50 text-slate-400 hover:text-amber-600"
                            : "hover:bg-emerald-50 text-slate-400 hover:text-emerald-600",
                        )}
                      >
                        <Power className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowRenewModal(client)}
                        title="ต่ออายุ"
                        aria-label={`ต่ออายุ ${client.name}`}
                        className="p-2 rounded-lg hover:bg-blue-50 text-slate-400 hover:text-blue-600 transition-all"
                      >
                        <RefreshCw className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(client)}
                        title="ลบ"
                        aria-label={`ลบ ${client.name}`}
                        className="p-2 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-all"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Edit Modal */}
      {editingClient && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="edit-modal-title">
          <div
            className="absolute inset-0 bg-slate-200/60 backdrop-blur-sm"
            onClick={() => setEditingClient(null)}
            aria-hidden="true"
          />
          <div
            ref={editModalTrap}
            className="relative bg-white rounded-2xl p-10 w-full max-w-md shadow-2xl animate-in zoom-in-95 space-y-6"
          >
            <form onSubmit={handleUpdate} className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 id="edit-modal-title" className="text-xl font-bold font-display text-slate-900">
                  แก้ไข API Client
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingClient(null)}
                  className="p-2 text-slate-400 hover:text-slate-600"
                  aria-label="ปิดหน้าต่าง"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="field-label">ชื่อแอปพลิเคชันเชื่อมต่อ</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="เช่น HR System (External)"
                    className="shadcn-input"
                  />
                </div>
                <div className="space-y-1">
                  <label className="field-label">คำอธิบายเพิ่มเติม</label>
                  <textarea
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    className="shadcn-input min-h-[100px]"
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setEditingClient(null)}
                  className="flex-1 py-3 font-medium text-slate-400 hover:text-slate-600 transition-colors text-xs"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-primary text-white rounded-lg font-semibold text-xs shadow-sm hover:bg-primary-dark transition-colors"
                >
                บันทึกการแก้ไข
              </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Renew Modal */}
      {showRenewModal && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-4 bg-slate-200/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="renew-modal-title">
          <div ref={renewModalTrap} className="bg-white rounded-2xl p-10 w-full max-w-md shadow-2xl animate-in zoom-in-95 space-y-6">
            <div className="flex items-center gap-3 text-blue-600">
              <div className="w-12 h-12 bg-blue-50 rounded-lg flex items-center justify-center">
                <Clock className="w-6 h-6" aria-hidden="true" />
              </div>
              <div>
                <h3 id="renew-modal-title" className="text-xl font-bold text-slate-900">
                  ต่ออายุ API Client
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {showRenewModal.name}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="bg-slate-50 rounded-xl p-4">
                <p className="text-xs font-medium text-slate-500 mb-2">
                  วันหมดอายุปัจจุบัน
                </p>
                <p className="text-sm font-semibold text-slate-900">
                  {formatThaiDate(showRenewModal.expiredAt)}
                </p>
                {isExpired(showRenewModal.expiredAt) && (
                  <p className="text-xs text-rose-600 font-medium mt-1">
                    ⚠️ หมดอายุแล้ว
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="field-label">ต่ออายุเพิ่ม (วัน)</label>
                <input
                  type="number"
                  required
                  min="1"
                  max="3650"
                  value={renewDays}
                  onChange={(e) => setRenewDays(Number(e.target.value))}
                  className="shadcn-input"
                />
                <p className="text-xs text-slate-400 mt-1">
                  วันหมดอายุใหม่จะเป็น:{" "}
                  <strong>
                    {new Date(
                      new Date(showRenewModal.expiredAt).getTime() +
                        renewDays * 24 * 60 * 60 * 1000,
                    ).toLocaleDateString("th-TH")}
                  </strong>
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowRenewModal(null);
                  setRenewDays(365);
                }}
                className="flex-1 py-3 font-medium text-slate-400 hover:text-slate-600 transition-colors text-xs"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleRenew}
                className="flex-1 py-3 bg-blue-600 text-white rounded-lg font-semibold text-xs hover:bg-blue-700 transition-colors"
              >
                ยืนยันการต่ออายุ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {confirmDelete && (
        <div className="fixed inset-0 z-[600] flex items-center justify-center p-4 bg-slate-200/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="delete-dialog-title">
          <div ref={deleteModalTrap} className="bg-white rounded-2xl p-10 w-full max-w-sm shadow-2xl animate-in zoom-in-95 text-center space-y-6">
            <div className="w-16 h-16 bg-rose-50 rounded-2xl flex items-center justify-center text-rose-500 mx-auto" role="img" aria-label="ลบข้อมูล">
              <Trash2 className="w-8 h-8" aria-hidden="true" />
            </div>
            <div>
              <h3 id="delete-dialog-title" className="text-xl font-bold text-slate-900">
                ยืนยันการลบ?
              </h3>
              <p className="text-sm text-slate-500 mt-2">
                ต้องการลบ API Client <strong>{confirmDelete.name}</strong>{" "}
                ใช่หรือไม่?
              </p>
              <p className="text-xs text-rose-500 font-bold mt-3">
                ⚠️ การลบจะทำให้ระบบภายนอกไม่สามารถเชื่อมต่อได้อีก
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
                className="flex-1 py-3 bg-rose-600 text-white rounded-lg font-semibold text-xs hover:bg-rose-700 transition-colors"
              >
                ยืนยันการลบ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="create-modal-title">
          <div
            className="absolute inset-0 bg-slate-200/60 backdrop-blur-sm"
            onClick={() => setShowNewModal(false)}
            aria-hidden="true"
          />
          <div
            ref={newModalTrap}
            className="relative bg-white rounded-2xl p-10 w-full max-w-md shadow-2xl animate-in zoom-in-95 space-y-6"
          >
            <form onSubmit={handleCreate} className="space-y-6">
              <h3 id="create-modal-title" className="text-xl font-bold font-display text-slate-900">
                สร้าง Private API Client
              </h3>

              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="field-label">ชื่อแอปพลิเคชันเชื่อมต่อ</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="เช่น HR System (External)"
                    className="shadcn-input"
                  />
                </div>
                <div className="space-y-1">
                  <label className="field-label">อายุการใช้งาน (วัน)</label>
                  <input
                    type="number"
                    required
                    value={form.daysValid}
                    onChange={(e) =>
                      setForm({ ...form, daysValid: Number(e.target.value) })
                    }
                    className="shadcn-input"
                  />
                </div>
                <div className="space-y-1">
                  <label className="field-label">คำอธิบายเพิ่มเติม</label>
                  <textarea
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    className="shadcn-input min-h-[100px]"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="flex-1 py-3 font-medium text-slate-400 hover:text-slate-600 transition-colors text-xs"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="flex-1 py-3 bg-primary text-white rounded-lg font-semibold text-xs shadow-sm hover:bg-primary-dark transition-colors"
              >
                สร้างรหัสผ่าน
              </button>
            </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
