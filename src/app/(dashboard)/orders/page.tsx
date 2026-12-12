"use client";

import { ThaiDatePicker } from "@/components/ui/thai-date-picker";
import { SkeletonTable } from "@/components/ui/skeleton";
import { SOCKET_EVENTS, useSocket } from "@/hooks/use-socket";
import { STATUS_LABELS } from "@/lib/constants/statuses";
import { cn } from "@/lib/utils";
import { formatThaiDate } from "@/lib/utils/thai-date";
import { useAuthStore } from "@/stores/auth-store";
import type { OrderStatus } from "@/types/enums";
import type { OrderListItem } from "@/types/order";
import { saveAs } from "file-saver";
import {
    Calendar,
    ChevronRight,
    Download,
    FileText,
    Filter,
    MapPin,
    RefreshCw,
    Search,
    X,
    Inbox,
    ShieldCheck
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { EmptyState } from "@/components/ui";

const STATUS_SEMANTIC: Record<string, string> = {
  RECEIVED: "doc-card--received",
  AUDITING: "doc-card--auditing",
  AUDIT_FINISHED: "doc-card--finished",
  REQUESTING_INFO: "doc-card--warning",
  INFO_RECEIVED: "doc-card--info",
  WAITING_APPROVAL: "doc-card--warning",
  PROPOSED: "doc-card--proposed",
};

export default function OrdersPage() {
  const { user } = useAuthStore();
  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Search & Filter States
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "">("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [groupFilter, setGroupFilter] = useState("");
  const [groups, setGroups] = useState<{ id: string; groupName: string }[]>([]);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (user?.role === "ADMIN" || user?.role === "DIRECTOR") {
      fetch("/api/config/groups")
        .then((r) => r.json())
        .then((data) => {
          if (data.success) setGroups(data.data);
        })
        .catch(() => {});
    }
  }, [user?.role]);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set("search", debouncedSearch);
      if (statusFilter) params.set("status", statusFilter);
      if (dateFrom) params.set("from", dateFrom);
      if (dateTo) params.set("to", dateTo);
      if (groupFilter) params.set("groupId", groupFilter);

      const res = await fetch(`/api/orders?${params}`, {
        credentials: "include",
      });
      const data = await res.json();
      if (data.success) setOrders(data.data ?? []);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, dateFrom, dateTo, groupFilter]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("");
    setDateFrom("");
    setDateTo("");
    setGroupFilter("");
  };

  const handleExportExcel = async () => {
    if (orders.length === 0) return;
    const XLSX = await import("xlsx");
    const rows = orders.map((o) => ({
      เลขที่คำสั่ง: o.orderCode,
      เรื่อง: o.subject,
      หน่วยงาน: o.unitName ?? "",
      สถานะ: STATUS_LABELS[o.status as OrderStatus] || o.status,
      ผู้รับผิดชอบ: o.assignedTo?.fullname ?? "ยังไม่มอบหมาย",
      วันที่ลงรับ: formatThaiDate(o.createdAt),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "ทะเบียนคำสั่ง");
    const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    saveAs(new Blob([buf], { type: "application/octet-stream" }), `ทะเบียนคำสั่ง_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  useSocket({
    [SOCKET_EVENTS.ORDER_CREATED]: () => fetchOrders(),
    [SOCKET_EVENTS.STATUS_CHANGED]: () => fetchOrders(),
  });

  return (
    <div className="animate-in space-y-8 pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-primary-50 text-primary border border-primary-200 rounded-2xl flex items-center justify-center shadow-sm">
            <FileText className="w-7 h-7" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-primary tracking-tight leading-none mb-2">รายการคำสั่งทั้งหมด</h1>
            <p className="text-slate-500 text-sm font-medium flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-primary" aria-hidden="true" /> ทะเบียนรายการคำสั่งกลาง
            </p>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={loading}
            className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:text-primary hover:border-primary-200 hover:bg-primary-50 transition-colors shadow-sm flex items-center gap-2.5 font-bold text-xs tracking-wider disabled:opacity-40"
          >
            <Download className="w-4 h-4" aria-hidden="true" /> ส่งออก Excel
          </button>
          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            className={cn(
              "px-5 py-2.5 rounded-xl transition-colors shadow-sm flex items-center gap-2.5 font-bold text-xs tracking-wider border",
              showFilters ? "bg-primary text-white border-primary hover:bg-primary-700" : "bg-white text-slate-700 border-slate-300 hover:border-primary-200 hover:text-primary",
            )}
          >
            <Filter className="w-4 h-4" aria-hidden="true" /> {showFilters ? "ปิดตัวกรอง" : "ตัวกรอง"}
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white rounded-[2rem] p-6 border border-slate-100 shadow-xl shadow-slate-900/5">
        <div className="relative group">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-6 h-6 text-slate-300 group-focus-within:text-primary transition-colors" />
          <input
            type="text"
            placeholder="ค้นหาเลขที่คำสั่ง, ชื่อเรื่อง หรือหน่วยงาน..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-50 border-none rounded-2xl py-5 pl-14 pr-6 text-sm font-bold focus:ring-4 focus:ring-primary/5 transition-all placeholder:text-slate-300"
          />
          {loading && (
            <div className="absolute right-5 top-1/2 -translate-y-1/2">
              <RefreshCw className="w-5 h-5 animate-spin text-primary/20" />
            </div>
          )}
        </div>
      </div>

      {/* Advanced Filters */}
      {showFilters && (
        <div className="bg-white rounded-[2rem] p-10 border border-slate-100 shadow-2xl animate-in slide-in-from-top-4 duration-500">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="space-y-3">
              <label className="text-xs font-bold text-slate-600 tracking-wider">สถานะคำสั่ง</label>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as OrderStatus | "")} className="shadcn-input bg-white">
                <option value="">ทั้งหมด</option>
                {Object.entries(STATUS_LABELS).map(([k, v]) => ( <option key={k} value={k}>{v}</option> ))}
              </select>
            </div>
            <div className="space-y-3 lg:col-span-2">
              <label className="text-xs font-bold text-slate-600 tracking-wider">ช่วงวันที่ลงรับ</label>
              <div className="flex items-center gap-4">
                <ThaiDatePicker value={dateFrom} onChange={setDateFrom} placeholder="เริ่มต้น" />
                <span className="text-slate-400 font-bold text-xs">ถึง</span>
                <ThaiDatePicker value={dateTo} onChange={setDateTo} placeholder="สิ้นสุด" />
              </div>
            </div>
            {(user?.role === "ADMIN" || user?.role === "DIRECTOR") && groups.length > 0 && (
              <div className="space-y-3">
                <label className="text-xs font-bold text-slate-600 tracking-wider">กลุ่มงาน</label>
                <select value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)} className="shadcn-input bg-white">
                  <option value="">ทุกกลุ่ม</option>
                  {groups.map((g) => ( <option key={g.id} value={g.id}>{g.groupName}</option> ))}
                </select>
              </div>
            )}
          </div>
          <div className="mt-8 pt-6 border-t border-slate-100 flex justify-end">
            <button type="button" onClick={clearFilters} className="text-xs font-bold tracking-wider text-rose-600 hover:text-rose-700 transition-colors flex items-center gap-2">
              <X className="w-4 h-4" aria-hidden="true" /> ล้างตัวกรองทั้งหมด
            </button>
          </div>
        </div>
      )}

      {/* Grid Content */}
      {loading && orders.length === 0 ? (
        <SkeletonTable rows={8} />
      ) : orders.length === 0 ? (
        <EmptyState icon={Inbox} title="ไม่พบรายการคำสั่ง" description="ไม่พบรายการที่ตรงตามเงื่อนไขการค้นหา" action={<button type="button" onClick={clearFilters} className="px-6 py-3 bg-primary text-white rounded-xl font-bold text-xs tracking-wider hover:bg-primary-700 transition-colors">ล้างตัวกรอง</button>} className="bg-white rounded-2xl border border-slate-200 shadow-sm" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {orders.map((order, idx) => (
            <Link key={order.id} href={`/orders/${order.id}`} className={cn("doc-card group block p-6 rounded-2xl border border-slate-200 shadow-sm hover:border-primary-200 transition-all", idx < 10 ? `stagger-${(idx % 5) + 1}` : "animate-in", STATUS_SEMANTIC[order.status])}>
              <div className="space-y-5">
                <div className="flex justify-between items-start gap-2">
                  <span className="text-xs font-bold bg-primary-50 text-primary border border-primary-200 px-3 py-1 rounded-full font-mono tracking-tight"> {order.orderCode} </span>
                  <span className={cn("px-3 py-1 rounded-lg text-xs font-bold", order.status === "PROPOSED" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-primary-50 text-primary border border-primary-200")}>
                    {STATUS_LABELS[order.status as OrderStatus]}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900 leading-snug line-clamp-2 min-h-[2.75rem] group-hover:text-primary transition-colors"> {order.subject} </h3>
                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-500">หน่วยงาน</p>
                    <p className="text-xs font-bold text-slate-700 truncate">{order.unitName || "—"}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-500">วันที่ลงรับ</p>
                    <p className="text-xs font-bold text-slate-700">{formatThaiDate(order.createdAt)}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-primary-50 text-primary border border-primary-200 flex items-center justify-center text-xs font-bold"> {order.assignedTo?.fullname?.[0] || "?"} </div>
                    <span className="text-xs font-semibold text-slate-600">{order.assignedTo?.fullname || "ยังไม่ได้มอบหมาย"}</span>
                  </div>
                  <div className="w-9 h-9 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-primary group-hover:text-white transition-colors">
                    <ChevronRight className="w-5 h-5" aria-hidden="true" />
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
