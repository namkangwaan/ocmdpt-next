"use client";

import { STATUS_LABELS } from "@/lib/constants/statuses";
import type { OrderStatus } from "@/types/enums";
import { BarChart3, Download, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

interface ReportItem {
  id: string;
  orderCode: string;
  unitName: string;
  subject: string;
  status: OrderStatus;
  statusLabel: string;
  assignedToName: string | null;
  createdAt: string;
  updatedAt: string;
}

const STATUS_BADGE: Record<string, string> = {
  RECEIVED: "bg-slate-100 text-slate-700 ",
  AUDITING: "bg-blue-100 text-blue-700 ",
  AUDIT_FINISHED: "bg-cyan-100 text-cyan-700 ",
  REQUESTING_INFO: "bg-amber-200 text-amber-900 ",
  INFO_RECEIVED: "bg-yellow-100 text-yellow-700 ",
  WAITING_APPROVAL: "bg-orange-100 text-orange-700 ",
  PROPOSED: "bg-emerald-100 text-emerald-700 ",
};

export default function ReportsPage() {
  const [orders, setOrders] = useState<ReportItem[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/orders")
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          setOrders(data.data);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    let result = orders;
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (o) =>
          o.orderCode.toLowerCase().includes(q) ||
          o.subject.toLowerCase().includes(q) ||
          o.unitName.toLowerCase().includes(q),
      );
    }
    if (statusFilter) result = result.filter((o) => o.status === statusFilter);
    return result;
  }, [search, statusFilter, orders]);

  const handleExport = async (type: "csv" | "xlsx") => {
    const res = await fetch("/api/reports/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, reportType: "summary", filters: {} }),
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `report.${type}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="animate-in">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <BarChart3 className="w-6 h-6 text-primary-600" />
          <h1 className="text-2xl font-bold font-display">รายงาน</h1>
        </div>
        <div className="flex gap-2">
          <Link
            href="/reports/progress"
            className="px-4 py-2 text-sm font-semibold text-primary-600 border border-primary-200 rounded-lg hover:bg-primary-50 transition-colors"
          >
            Progress Report
          </Link>
          <Link
            href="/reports/summary"
            className="px-4 py-2 text-sm font-semibold text-primary-600 border border-primary-200 rounded-lg hover:bg-primary-50 transition-colors"
          >
            Summary Report
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg border border-stone-200 p-4 mb-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหารหัส, เรื่อง, หน่วยงาน..."
            className="shadcn-input pl-9 py-2 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="กรองตามสถานะ"
          className="shadcn-input w-auto py-2 text-sm"
        >
          <option value="">ทุกสถานะ</option>
          {Object.entries(STATUS_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <button
            onClick={() => handleExport("csv")}
            aria-label="ส่งออก CSV"
            className="flex items-center gap-1.5 px-3 py-2 text-sm border border-stone-300 rounded-lg hover:bg-stone-100 transition-colors"
          >
            <Download className="w-4 h-4" aria-hidden="true" /> CSV
          </button>
          <button
            onClick={() => handleExport("xlsx")}
            aria-label="ส่งออก XLSX"
            className="flex items-center gap-1.5 px-3 py-2 text-sm border border-stone-300 rounded-lg hover:bg-stone-100 transition-colors"
          >
            <Download className="w-4 h-4" aria-hidden="true" /> XLSX
          </button>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="text-center py-10 text-stone-400">กำลังโหลด...</div>
      ) : (
        <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
          <div className="px-4 py-2 text-xs text-stone-500 border-b border-stone-100 ">
            แสดง {filtered.length} จาก {orders.length} รายการ
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-stone-50 border-b border-stone-200 ">
                <tr>
                  {[
                    "รหัสคำสั่ง",
                    "หน่วยงาน / เรื่อง",
                    "ผู้รับผิดชอบ",
                    "สถานะ",
                    "อัปเดตล่าสุด",
                  ].map((h) => (
                    <th
                      key={h}
                      className="text-left px-4 py-3 font-semibold text-stone-600 text-xs"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 ">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-stone-50 ">
                    <td className="px-4 py-3 font-semibold text-primary-600 text-xs">
                      {item.orderCode}
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <p className="text-xs text-stone-500">{item.unitName}</p>
                      <p className="font-medium line-clamp-2">{item.subject}</p>
                    </td>
                    <td className="px-4 py-3 text-stone-500 text-xs">
                      {item.assignedToName || "-"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_BADGE[item.status]}`}
                      >
                        {item.statusLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-stone-500 text-xs">
                      {new Date(item.updatedAt).toLocaleDateString("th-TH")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
