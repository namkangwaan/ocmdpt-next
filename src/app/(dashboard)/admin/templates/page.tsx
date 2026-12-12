"use client";

import { useToast } from "@/hooks/use-toast";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import { cn } from "@/lib/utils";
import {
  validateTemplateCreate,
  validateTemplateUpdate,
} from "@/lib/validation/admin";
import { validateUploadFile } from "@/lib/validation/upload";
import {
  Download,
  Edit2,
  FileText,
  FileUp,
  Loader2,
  Plus,
  Power,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

interface Template {
  id: string;
  name: string;
  type: string;
  description: string;
  fileToken: string;
  version: number;
  isActive: boolean;
  createdAt: string;
}

export default function TemplateManagementPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Template | null>(null);
  const { success, error } = useToast();

  const editModalTrap = useFocusTrap(!!editingTemplate, () => setEditingTemplate(null));
  const deleteModalTrap = useFocusTrap(!!confirmDelete, () => setConfirmDelete(null));
  const addModalTrap = useFocusTrap(showAddModal, () => setShowAddModal(false));

  const [form, setForm] = useState({
    name: "",
    type: "ORDER",
    description: "",
    fileToken: "",
  });

  const fetchTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/templates");
      const data = await res.json();
      if (data.success) setTemplates(data.data);
      else error("โหลดรายการเทมเพลตไม่สำเร็จ", data.message);
    } catch {
      error("เกิดข้อผิดพลาดในการเชื่อมต่อ", "ไม่สามารถโหลดรายการเทมเพลตได้");
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validatedFile = validateUploadFile(
      { name: file.name, type: file.type, size: file.size },
      { allowedExts: [".docx", ".dotx"] },
    );
    if (!validatedFile.success) {
      error("ไฟล์ไม่ถูกต้อง", validatedFile.firstError);
      return;
    }

    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      // Re-use our generic file upload endpoint
      const res = await fetch("/api/files/upload", {
        method: "POST",
        body: formData,
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      const data = await res.json();
      if (data.success) {
        setForm((f) => ({ ...f, fileToken: data.token }));
        success("อัปโหลดไฟล์สำเร็จ", "ไฟล์พร้อมสำหรับการบันทึกเทมเพลต");
      } else {
        error("อัปโหลดไม่สำเร็จ", data.message || "ไม่สามารถอัปโหลดไฟล์ได้");
      }
    } catch {
      error("อัปโหลดไม่สำเร็จ", "เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const validated = validateTemplateCreate(form);
    if (!validated.success) {
      error("ข้อมูลไม่ถูกต้อง", validated.firstError);
      return;
    }

    try {
      const res = await fetch("/api/admin/templates", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: new URLSearchParams(validated.data).toString(),
      });
      const data = await res.json();
      if (data.success) {
        success("สร้างเทมเพลตสำเร็จ", "ข้อมูลถูกบันทึกลงในระบบแล้ว");
        setShowAddModal(false);
        setForm({ name: "", type: "ORDER", description: "", fileToken: "" });
        fetchTemplates();
      } else {
        error("บันทึกไม่สำเร็จ", data.message || "ไม่สามารถสร้างเทมเพลตได้");
      }
    } catch {
      error("บันทึกไม่สำเร็จ", "กรุณาลองใหม่อีกครั้ง");
    }
  };

  const handleDelete = async (template: Template) => {
    try {
      const res = await fetch(`/api/admin/templates/${template.id}`, {
        method: "DELETE",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      const data = await res.json();
      if (data.success) {
        success("ลบเทมเพลตสำเร็จ");
        fetchTemplates();
      } else {
        error("ลบไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาด");
    } finally {
      setConfirmDelete(null);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTemplate) return;
    const validated = validateTemplateUpdate(form);
    if (!validated.success) {
      error("ข้อมูลไม่ถูกต้อง", validated.firstError);
      return;
    }

    try {
      const res = await fetch(`/api/admin/templates/${editingTemplate.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({
          name: validated.data.name,
          description: validated.data.description,
          type: validated.data.type,
          fileToken: validated.data.fileToken || undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        success("อัพเดทข้อมูลสำเร็จ");
        setEditingTemplate(null);
        setForm({ name: "", type: "ORDER", description: "", fileToken: "" });
        fetchTemplates();
      } else {
        error("อัพเดทไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาด");
    }
  };

  const handleToggleActive = async (template: Template) => {
    try {
      const res = await fetch(`/api/admin/templates/${template.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({ isActive: !template.isActive }),
      });
      const data = await res.json();
      if (data.success) {
        success(
          template.isActive ? "ปิดการใช้งานสำเร็จ" : "เปิดการใช้งานสำเร็จ",
        );
        fetchTemplates();
      } else {
        error("อัพเดทไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาด");
    }
  };

  const openEdit = (template: Template) => {
    setEditingTemplate(template);
    setForm({
      name: template.name,
      type: template.type,
      description: template.description,
      fileToken: "",
    });
  };

  return (
    <div className="animate-in space-y-8 pb-20">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center text-white shadow-sm" aria-hidden="true">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold font-display text-slate-900">
              จัดการเทมเพลต
            </h1>
            <p className="text-slate-500 text-xs font-medium mt-0.5">
              คลังเอกสารมาตรฐานราชการ
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="px-6 py-3 bg-primary text-white rounded-lg font-semibold text-sm hover:bg-primary-dark shadow-sm transition-colors active:scale-95 flex items-center gap-2"
        >
          <Plus className="w-4 h-4" aria-hidden="true" /> เพิ่มเทมเพลตใหม่
        </button>
      </div>

      {/* Grid of Templates */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full py-40 text-center text-slate-300 font-medium text-xs">
            Loading templates...
          </div>
        ) : templates.length === 0 ? (
          <div className="col-span-full py-40 text-center bg-white rounded-2xl border-2 border-dashed border-slate-100 text-slate-300 italic">
            ยังไม่มีข้อมูลเทมเพลตในระบบ
          </div>
        ) : (
          templates.map((t) => (
            <div key={t.id} className="doc-card p-8 group">
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 bg-slate-50 rounded-xl flex items-center justify-center text-primary border border-slate-100" aria-hidden="true">
                  <FileText className="w-6 h-6" />
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => openEdit(t)}
                    title="แก้ไข"
                    className="p-2 rounded-lg hover:bg-primary/10 text-slate-300 hover:text-primary transition-all"
                    aria-label={`แก้ไขเทมเพลต ${t.name}`}
                  >
                    <Edit2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    onClick={() => handleToggleActive(t)}
                    title={t.isActive ? "ปิดการใช้งาน" : "เปิดการใช้งาน"}
                    className={cn(
                      "p-2 rounded-lg transition-all",
                      t.isActive
                        ? "hover:bg-amber-50 text-slate-300 hover:text-amber-600"
                        : "hover:bg-emerald-50 text-slate-300 hover:text-emerald-600",
                    )}
                    aria-label={t.isActive ? `ปิดการใช้งาน ${t.name}` : `เปิดการใช้งาน ${t.name}`}
                    aria-pressed={t.isActive}
                  >
                    <Power className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    onClick={() => setConfirmDelete(t)}
                    title="ลบ"
                    className="p-2 rounded-lg hover:bg-rose-50 text-slate-300 hover:text-rose-500 transition-all"
                    aria-label={`ลบเทมเพลต ${t.name}`}
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <h3 className="text-lg font-bold text-slate-900 mb-1">
                {t.name}
              </h3>
              <p className="text-xs text-slate-400 font-medium mb-4">
                {t.type}
              </p>

              <p className="text-xs text-slate-500 leading-relaxed line-clamp-2 min-h-[3em] mb-6">
                {t.description || "ไม่มีคำอธิบายเพิ่มเติม"}
              </p>

              <div className="flex items-center justify-between pt-6 border-t border-slate-50">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "text-xs font-medium px-2 py-0.5 rounded",
                      t.isActive
                        ? "bg-emerald-50 text-emerald-600"
                        : "bg-slate-100 text-slate-400",
                    )}
                  >
                    v.{t.version} {t.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
                <a
                  href={`/api/files/download/${t.fileToken}.docx`}
                  className="p-2 text-primary hover:bg-primary/5 rounded-lg transition-all"
                  title="ดาวน์โหลดต้นฉบับ"
                  aria-label={`ดาวน์โหลดเทมเพลต ${t.name}`}
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Edit Modal */}
      {editingTemplate && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="edit-modal-title">
          <div
            className="absolute inset-0 bg-slate-200/60 backdrop-blur-sm"
            onClick={() => setEditingTemplate(null)}
            aria-hidden="true"
          />
          <div
            ref={editModalTrap}
            className="relative bg-white rounded-2xl p-10 w-full max-w-lg shadow-2xl animate-in zoom-in-95 space-y-8"
          >
            <form onSubmit={handleUpdate} className="space-y-8">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <h3 id="edit-modal-title" className="text-2xl font-bold font-display text-slate-900">
                    แก้ไขเทมเพลต
                  </h3>
                  <p className="text-slate-400 text-xs font-medium">
                    Update Template Information
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingTemplate(null)}
                  className="p-2 text-slate-400 hover:text-slate-600"
                  aria-label="ปิดหน้าต่าง"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="field-label">ชื่อเทมเพลต</label>
                    <input
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="shadcn-input"
                      placeholder="เช่น คำสั่งเลื่อนวิทยฐานะ"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="field-label">รูปแบบเอกสาร / หนังสือราชการ</label>
                    <select
                      value={form.type}
                      onChange={(e) => setForm({ ...form, type: e.target.value })}
                      className="shadcn-input appearance-none"
                    >
                      <option value="ORDER">คำสั่ง (Order)</option>
                      <option value="LETTER">หนังสือภายนอก (Letter)</option>
                      <option value="CERT">ประกาศ (Notice)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="field-label">
                    อัปโหลดไฟล์เวอร์ชันใหม่ (ถ้าต้องการ)
                  </label>
                  <div
                    className={cn(
                      "border-2 border-dashed rounded-lg p-8 text-center transition-all",
                      form.fileToken
                        ? "bg-emerald-50 border-emerald-200 text-emerald-600"
                        : "bg-slate-50 border-slate-100 text-slate-400 hover:border-primary/20",
                    )}
                  >
                    {isUploading ? (
                      <Loader2 className="w-8 h-8 animate-spin mx-auto" />
                    ) : form.fileToken ? (
                      <div className="flex flex-col items-center gap-2">
                        <ShieldCheck className="w-8 h-8" />
                        <p className="text-sm font-medium">
                          New File Uploaded
                        </p>
                      </div>
                    ) : (
                      <div className="relative cursor-pointer">
                        <input
                          type="file"
                          onChange={handleFileUpload}
                          accept=".docx,.dotx"
                          className="absolute inset-0 opacity-0 cursor-pointer"
                        />
                        <FileUp className="w-8 h-8 mx-auto mb-2 opacity-20" />
                        <p className="text-xs font-medium">
                          Click to upload new version
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="field-label">คำอธิบาย</label>
                  <textarea
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    className="shadcn-input min-h-[80px]"
                  />
                </div>
              </div>

              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setEditingTemplate(null)}
                  className="flex-1 py-4 font-medium text-slate-400 hover:text-slate-600 transition-colors text-xs"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="flex-1 py-4 bg-primary text-white rounded-lg font-semibold text-sm shadow-sm hover:bg-primary-dark transition-colors"
                >
                  บันทึกการแก้ไข
                </button>
              </div>
            </form>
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
                ต้องการลบเทมเพลต <strong>{confirmDelete.name}</strong>{" "}
                ใช่หรือไม่?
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

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="add-modal-title">
          <div
            className="absolute inset-0 bg-slate-200/60 backdrop-blur-sm"
            onClick={() => setShowAddModal(false)}
            aria-hidden="true"
          />
          <div
            ref={addModalTrap}
            className="relative bg-white rounded-2xl p-10 w-full max-w-lg shadow-2xl animate-in zoom-in-95 space-y-8"
          >
            <form onSubmit={handleSave} className="space-y-8">
              <div className="space-y-1">
                <h3 id="add-modal-title" className="text-2xl font-bold font-display text-slate-900">
                  อัปโหลดเทมเพลตใหม่
                </h3>
                <p className="text-slate-400 text-xs font-medium">
                  Official Document Specification
                </p>
              </div>

              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="field-label">ชื่อเทมเพลต</label>
                    <input
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="shadcn-input"
                      placeholder="เช่น คำสั่งเลื่อนวิทยฐานะ"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="field-label">รูปแบบเอกสาร / หนังสือราชการ</label>
                    <select
                      value={form.type}
                      onChange={(e) => setForm({ ...form, type: e.target.value })}
                      className="shadcn-input appearance-none"
                    >
                      <option value="ORDER">คำสั่ง (Order)</option>
                      <option value="LETTER">หนังสือภายนอก (Letter)</option>
                      <option value="CERT">ประกาศ (Notice)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="field-label">
                    ไฟล์ต้นแบบ (.docx เท่านั้น)
                  </label>
                  <div
                    className={cn(
                      "border-2 border-dashed rounded-lg p-8 text-center transition-all",
                      form.fileToken
                        ? "bg-emerald-50 border-emerald-200 text-emerald-600"
                        : "bg-slate-50 border-slate-100 text-slate-400 hover:border-primary/20",
                    )}
                  >
                    {isUploading ? (
                      <Loader2 className="w-8 h-8 animate-spin mx-auto" />
                    ) : form.fileToken ? (
                      <div className="flex flex-col items-center gap-2">
                        <ShieldCheck className="w-8 h-8" />
                        <p className="text-sm font-medium">
                          File Uploaded & Verified
                        </p>
                      </div>
                    ) : (
                      <div className="relative cursor-pointer">
                        <input
                          type="file"
                          onChange={handleFileUpload}
                          accept=".docx,.dotx"
                          className="absolute inset-0 opacity-0 cursor-pointer"
                        />
                        <FileUp className="w-8 h-8 mx-auto mb-2 opacity-20" />
                        <p className="text-xs font-medium">
                          Click to select .docx template
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="field-label">คำอธิบาย</label>
                  <textarea
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    className="shadcn-input min-h-[80px]"
                  />
                </div>
              </div>

              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-4 font-medium text-slate-400 hover:text-slate-600 transition-colors text-xs"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={!form.fileToken}
                  className="flex-1 py-4 bg-primary text-white rounded-lg font-semibold text-sm shadow-sm hover:bg-primary-dark transition-colors disabled:opacity-50"
                >
                  ยืนยันการเพิ่ม
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
