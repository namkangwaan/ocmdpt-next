"use client";

import { toast, useToast } from "@/hooks/use-toast";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import { cn } from "@/lib/utils";
import {
    Eye,
    MessageSquare,
    RefreshCw,
    Search,
    Trash2,
    X
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

interface FeedbackItem {
  id: string;
  userId: string;
  userName: string;
  userRole: string;
  message: string;
  page: string;
  category: string;
  status?: string;
  adminNote?: string;
  createdAt: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  ux: "ประสบการณ์ใช้งาน",
  search: "การค้นหา",
  workflow: "ขั้นตอนการทำงาน",
  bug: "พบปัญหา",
  other: "อื่น ๆ",
};

export default function FeedbackPage() {
  const { toasts } = useToast();
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [selectedItem, setSelectedItem] = useState<FeedbackItem | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<FeedbackItem | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const detailModalTrap = useFocusTrap(!!selectedItem, () => setSelectedItem(null));
  const deleteModalTrap = useFocusTrap(!!confirmDelete, () => setConfirmDelete(null));

  const filtered = useMemo(() => {
    let result = items;

    // Filter by status
    if (statusFilter !== "all") {
      result = result.filter((x) => (x.status || "new") === statusFilter);
    }

    // Filter by search query
    const q = query.trim().toLowerCase();
    if (q) {
      result = result.filter((x) =>
        [x.userName, x.userRole, x.page, x.category, x.message]
          .join(" ")
          .toLowerCase()
          .includes(q),
      );
    }

    return result;
  }, [items, query, statusFilter]);

  const fetchFeedback = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/feedback", { credentials: "include" });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.message || "ดึงข้อเสนอแนะไม่สำเร็จ");
        return;
      }
      setItems(data.data ?? []);
    } catch {
      toast.error("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFeedback();
  }, [fetchFeedback]);

  const handleDelete = async (item: FeedbackItem) => {
    try {
      const res = await fetch(`/api/feedback/${item.id}`, {
        method: "DELETE",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      const data = await res.json();
      if (data.success) {
        toast.success("ลบข้อเสนอแนะสำเร็จ");
        fetchFeedback();
      } else {
        toast.error("ลบไม่สำเร็จ", data.message);
      }
    } catch {
      toast.error("เกิดข้อผิดพลาด");
    } finally {
      setConfirmDelete(null);
    }
  };

  const handleUpdateStatus = async (item: FeedbackItem, newStatus: string) => {
    try {
      const res = await fetch(`/api/feedback/${item.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("อัพเดทสถานะสำเร็จ");
        fetchFeedback();
      } else {
        toast.error("อัพเดทไม่สำเร็จ", data.message);
      }
    } catch {
      toast.error("เกิดข้อผิดพลาด");
    }
  };

  const getStatusColor = (status?: string) => {
    switch (status || "new") {
      case "new":
        return "bg-blue-50 text-blue-700 border-blue-100";
      case "read":
        return "bg-slate-50 text-slate-700 border-slate-100";
      case "resolved":
        return "bg-emerald-50 text-emerald-700 border-emerald-100";
      case "archived":
        return "bg-amber-50 text-amber-700 border-amber-100";
      default:
        return "bg-slate-50 text-slate-700 border-slate-100";
    }
  };

  const getStatusLabel = (status?: string) => {
    switch (status || "new") {
      case "new":
        return "ใหม่";
      case "read":
        return "อ่านแล้ว";
      case "resolved":
        return "ดำเนินการแล้ว";
      case "archived":
        return "เก็บถาวร";
      default:
        return "ใหม่";
    }
  };

  return (
    <div className="animate-in space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-primary-600" />
          <h1 className="text-xl font-bold font-display">กล่องข้อเสนอแนะ</h1>
          <span className="text-sm text-stone-500">
            ({items.length} รายการ)
          </span>
        </div>
        <button
          onClick={fetchFeedback}
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm hover:bg-stone-50"
          style={{ borderColor: "#d1cdc5" }}
        >
          <RefreshCw className="w-4 h-4" /> รีเฟรช
        </button>
      </div>

      <div className="flex gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาข้อเสนอแนะ..."
            className="shadcn-input pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="กรองตามสถานะ"
          className="shadcn-input w-48"
        >
          <option value="all">ทุกสถานะ</option>
          <option value="new">ใหม่</option>
          <option value="read">อ่านแล้ว</option>
          <option value="resolved">ดำเนินการแล้ว</option>
          <option value="archived">เก็บถาวร</option>
        </select>
      </div>

      {loading ? (
        <div className="py-12 text-center text-stone-400">กำลังโหลด...</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-stone-200 p-10 text-center text-stone-400">
          ยังไม่มีข้อเสนอแนะ
        </div>
      ) : (
        <div className="rounded-xl border border-stone-200 overflow-hidden bg-white ">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-stone-50 border-b border-stone-200 ">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500">
                    เวลา
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500">
                    ผู้ใช้
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500">
                    หมวดหมู่
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500">
                    หน้า
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500">
                    ข้อความ
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500">
                    สถานะ
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500">
                    จัดการ
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 ">
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="group hover:bg-stone-50 align-top"
                  >
                    <td className="px-4 py-3 text-xs text-stone-500 whitespace-nowrap">
                      {new Date(item.createdAt).toLocaleString("th-TH", {
                        day: "2-digit",
                        month: "short",
                        year: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">
                        {item.userName || "ไม่ระบุ"}
                      </p>
                      <p className="text-xs text-stone-500">{item.userRole}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {CATEGORY_LABELS[item.category] ?? item.category ?? "-"}
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-500">
                      {item.page || "-"}
                    </td>
                    <td className="px-4 py-3 max-w-xl">
                      <p className="whitespace-pre-wrap break-words line-clamp-3">
                        {item.message}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={item.status || "new"}
                        onChange={(e) =>
                          handleUpdateStatus(item, e.target.value)
                        }
                        className={cn(
                          "text-xs px-2 py-1 rounded-lg border font-semibold",
                          getStatusColor(item.status),
                        )}
                      >
                        <option value="new">ใหม่</option>
                        <option value="read">อ่านแล้ว</option>
                        <option value="resolved">ดำเนินการแล้ว</option>
                        <option value="archived">เก็บถาวร</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => setSelectedItem(item)}
                          title="ดูรายละเอียด"
                          className="p-2 rounded-lg hover:bg-primary/10 text-slate-400 hover:text-primary transition-all"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setConfirmDelete(item)}
                          title="ลบ"
                          className="p-2 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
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

      {/* Detail Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-4 bg-slate-200/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="detail-modal-title">
          <div ref={detailModalTrap} className="bg-white rounded-xl p-10 w-full max-w-2xl shadow-2xl animate-in zoom-in-95 space-y-6">
            <div className="flex items-center justify-between">
              <h3 id="detail-modal-title" className="text-xl font-semibold text-slate-900">
                รายละเอียดข้อเสนอแนะ
              </h3>
              <button
                onClick={() => setSelectedItem(null)}
                className="p-2 text-slate-400 hover:text-slate-600"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-slate-500 uppercase">
                    ผู้ใช้
                  </label>
                  <p className="text-sm font-medium">{selectedItem.userName}</p>
                  <p className="text-xs text-slate-500">
                    {selectedItem.userRole}
                  </p>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500 uppercase">
                    เวลา
                  </label>
                  <p className="text-sm">
                    {new Date(selectedItem.createdAt).toLocaleString("th-TH")}
                  </p>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500 uppercase">
                    หมวดหมู่
                  </label>
                  <p className="text-sm">
                    {CATEGORY_LABELS[selectedItem.category] ||
                      selectedItem.category}
                  </p>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500 uppercase">
                    หน้า
                  </label>
                  <p className="text-sm">{selectedItem.page || "-"}</p>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-500 uppercase">
                  ข้อความ
                </label>
                <p className="text-sm whitespace-pre-wrap bg-slate-50 p-4 rounded-xl mt-2">
                  {selectedItem.message}
                </p>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-500 uppercase">
                  สถานะ
                </label>
                <div className="mt-2">
                  <span
                    className={cn(
                      "inline-block px-3 py-1 rounded-lg text-xs font-semibold border",
                      getStatusColor(selectedItem.status),
                    )}
                  >
                    {getStatusLabel(selectedItem.status)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <button
                onClick={() => setSelectedItem(null)}
                className="flex-1 py-3 font-semibold text-slate-400 hover:text-slate-600 transition-colors"
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {confirmDelete && (
        <div className="fixed inset-0 z-[600] flex items-center justify-center p-4 bg-slate-200/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="delete-dialog-title">
          <div ref={deleteModalTrap} className="bg-white rounded-xl p-10 w-full max-w-sm shadow-2xl animate-in zoom-in-95 text-center space-y-6">
            <div className="w-16 h-16 bg-rose-50 rounded-2xl flex items-center justify-center text-rose-500 mx-auto" role="img" aria-label="ลบข้อมูล">
              <Trash2 className="w-8 h-8" aria-hidden="true" />
            </div>
            <div>
              <h3 id="delete-dialog-title" className="text-xl font-semibold text-slate-900">
                ยืนยันการลบ?
              </h3>
              <p className="text-sm text-slate-500 mt-2">
                ต้องการลบข้อเสนอแนะจาก <strong>{confirmDelete.userName}</strong>{" "}
                ใช่หรือไม่?
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmDelete(null)}
                className="flex-1 py-3 font-semibold text-slate-400 hover:text-slate-600 transition-colors"
              >
                ยกเลิก
              </button>
              <button
                onClick={() => handleDelete(confirmDelete)}
                className="flex-1 py-3 bg-rose-600 text-white rounded-lg font-semibold hover:bg-rose-700 transition-colors"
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
