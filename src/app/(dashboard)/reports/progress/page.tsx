"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { STATUS_LABELS } from "@/lib/constants/statuses";
import {
  TrendingUp, Search, Download, User, Clock,
  FileText, AlertCircle, CheckCircle2,
  Layers, MapPin
} from "lucide-react";
import type { OrderStatus } from "@/types/enums";
import { formatThaiDate } from "@/lib/utils/thai-date";
import { cn } from "@/lib/utils";

interface ProgressItem {
  id: string;
  orderCode: string;
  unitName: string;
  subject: string;
  status: OrderStatus;
  statusLabel: string;
  assignedToName: string | null;
  groupName: string | null;
  createdAt: string;
  updatedAt: string;
  daysElapsed: number;
  statusHistory: {
    fromStatus: OrderStatus | null;
    toStatus: OrderStatus;
    changedAt: string;
    daysInStatus: number;
  }[];
}

interface GroupInfo {
  id: string;
  groupName: string;
}

const ORDERED_STATUSES: OrderStatus[] = [
  "RECEIVED",
  "AUDITING",
  "AUDIT_FINISHED",
  "REQUESTING_INFO",
  "INFO_RECEIVED",
  "WAITING_APPROVAL",
  "PROPOSED"
];

const STATUS_COLORS: Record<string, string> = {
  RECEIVED: "bg-slate-400",
  AUDITING: "bg-blue-500",
  AUDIT_FINISHED: "bg-cyan-500",
  REQUESTING_INFO: "bg-amber-500",
  INFO_RECEIVED: "bg-yellow-500",
  WAITING_APPROVAL: "bg-orange-500",
  PROPOSED: "bg-emerald-500 ring-2 ring-emerald-200",
};

export default function ProgressReportPage() {
  const [items, setItems] = useState<ProgressItem[]>([]);
  const [groups, setGroups] = useState<GroupInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedOrder] = useState<string | null>(null);

  const [filters, setFilters] = useState({
    groupId: "",
    status: "",
    search: "",
    from: "",
    to: "",
  });

  const fetchReport = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => { if (v) params.set(k, v); });

    try {
      const res = await fetch(`/api/reports/progress?${params}`);
      const data = await res.json();
      if (data.success) {
        setItems(data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetch("/api/config/groups").then(r => r.json()).then(d => d.success && setGroups(d.data));
    fetchReport();
  }, [fetchReport]);

  const stats = useMemo(() => {
    return {
      total: items.length,
      delayed: items.filter(i => i.daysElapsed > 14).length,
      completed: items.filter(i => i.status === "PROPOSED").length,
    };
  }, [items]);

  return (
    <div className="animate-in space-y-8 pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-primary-600 rounded-lg flex items-center justify-center shadow-sm">
            <TrendingUp className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold font-display text-slate-900">ติดตามความคืบหน้า</h1>
            <p className="text-slate-500 text-xs font-medium mt-0.5">สถานะคำสั่งแบบเรียลไทม์</p>
          </div>
        </div>

        <div className="flex gap-2">
          <button className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors flex items-center gap-2">
            <Download className="w-4 h-4" /> ส่งออกเอกสาร
          </button>
        </div>
      </div>

      {/* Mini Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { label: "รายการที่ติดตาม", value: stats.total, icon: Layers, color: "text-indigo-600", bg: "bg-indigo-50" },
          { label: "เกินกำหนด (14+ วัน)", value: stats.delayed, icon: AlertCircle, color: "text-rose-600", bg: "bg-rose-50" },
          { label: "ดำเนินการเสร็จสิ้น", value: stats.completed, icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50" },
        ].map((s, idx) => (
          <div key={idx} className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm flex items-center gap-4">
            <div className={cn("w-12 h-12 rounded-lg flex items-center justify-center", s.bg)}>
              <s.icon className={cn("w-6 h-6", s.color)} />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 leading-none">{s.value}</p>
              <p className="text-xs font-medium text-slate-500 mt-1">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters Overlay Card */}
      <div className="bg-white rounded-xl p-6 border border-slate-100 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-5 gap-4">
          <div className="relative group lg:col-span-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-primary-500 transition-colors" />
            <input
              value={filters.search}
              onChange={(e) => setFilters(f => ({ ...f, search: e.target.value }))}
              placeholder="ค้นหารหัส / เรื่อง..."
              className="shadcn-input pl-9 text-sm"
            />
          </div>
          <select
            value={filters.groupId}
            onChange={(e) => setFilters(f => ({ ...f, groupId: e.target.value }))}
            className="shadcn-input text-sm"
          >
            <option value="">ทุกกลุ่มงาน</option>
            {groups.map(g => <option key={g.id} value={g.id}>{g.groupName}</option>)}
          </select>
          <select
            value={filters.status}
            onChange={(e) => setFilters(f => ({ ...f, status: e.target.value }))}
            className="shadcn-input text-sm"
          >
            <option value="">ทุกสถานะ</option>
            {ORDERED_STATUSES.map(s => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
        </div>
      </div>

      {/* Timeline List */}
      <div className="space-y-4">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400 gap-4">
            <Clock className="w-10 h-10 animate-spin text-primary-200" />
            <p className="text-sm font-medium">กำลังรวบรวมข้อมูล...</p>
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white rounded-xl py-20 text-center border border-dashed border-slate-200">
            <FileText className="w-12 h-12 text-slate-200 mx-auto mb-4" />
            <p className="text-slate-500 font-medium">ไม่พบข้อมูลที่ตรงกับเงื่อนไข</p>
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className={cn(
                "doc-card p-6 cursor-pointer group relative transition-colors",
                expandedId === item.id ? "ring-2 ring-primary-500 ring-offset-2 shadow-sm" : "hover:shadow-sm"
              )}
              onClick={() => setExpandedOrder(expandedId === item.id ? null : item.id)}
            >
              <div className="flex flex-col lg:flex-row gap-6">
                {/* Left: Identity */}
                <div className="lg:w-1/4 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium bg-primary-50 text-primary-700 px-2 py-0.5 rounded font-mono">
                      {item.orderCode}
                    </span>
                    {item.daysElapsed > 14 && (
                      <span className="text-xs font-medium bg-rose-100 text-rose-600 px-2 py-0.5 rounded flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> เกินกำหนด
                      </span>
                    )}
                  </div>
                  <h4 className="font-semibold text-slate-900 leading-snug line-clamp-2">{item.subject}</h4>
                  <div className="flex items-center gap-2 text-xs text-slate-400 font-medium">
                    <MapPin className="w-3 h-3" /> {item.unitName}
                  </div>
                </div>

                {/* Center: Visual Progress Bar */}
                <div className="flex-1 flex flex-col justify-center gap-3">
                  <div className="flex justify-between items-end px-1">
                    <span className="text-xs font-medium text-slate-500">ความคืบหน้า</span>
                    <span className={cn(
                      "text-xs font-semibold px-3 py-1 rounded-md text-white shadow-sm",
                      STATUS_COLORS[item.status] || "bg-slate-400"
                    )}>
                      {item.statusLabel}
                    </span>
                  </div>

                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden relative">
                    <div
                      className={cn("h-full transition-all duration-700", STATUS_COLORS[item.status])}
                      style={{
                        width: `${((ORDERED_STATUSES.indexOf(item.status) + 1) / ORDERED_STATUSES.length) * 100}%`
                      }}
                    />
                  </div>

                  <div className="flex justify-between text-[11px] font-medium text-slate-400">
                    <span>รับเรื่อง</span>
                    <span>พิจารณา</span>
                    <span>เสร็จสิ้น</span>
                  </div>
                </div>

                {/* Right: Meta Info */}
                <div className="lg:w-1/5 flex flex-col justify-center items-end border-l border-slate-100 pl-6 gap-3">
                  <div className="text-right">
                    <p className="text-xs font-medium text-slate-400">วันที่รับเข้า</p>
                    <p className="text-xs font-semibold text-slate-700">{formatThaiDate(item.createdAt)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-slate-400">ระยะเวลารวม</p>
                    <div className={cn(
                      "inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold",
                      item.daysElapsed > 14 ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600"
                    )}>
                      <Clock className="w-3.5 h-3.5" />
                      {item.daysElapsed} วัน
                    </div>
                  </div>
                </div>
              </div>

              {/* Expanded Detail Layer */}
              {expandedId === item.id && (
                <div className="mt-8 pt-8 border-t border-slate-100 animate-in slide-in-from-top-4 duration-300">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                    <div className="space-y-6">
                      <h5 className="text-sm font-semibold text-slate-700">เจ้าหน้าที่ผู้รับผิดชอบ</h5>
                      <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-lg border border-slate-100">
                        <div className="w-12 h-12 bg-white rounded-lg shadow-sm flex items-center justify-center border border-slate-100 text-primary-600">
                          <User className="w-6 h-6" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{item.assignedToName || "ยังไม่มอบหมาย"}</p>
                          <p className="text-xs font-medium text-slate-400">{item.groupName || "—"}</p>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-6">
                      <h5 className="text-sm font-semibold text-slate-700">ประวัติการดำเนินการ</h5>
                      <div className="space-y-4">
                        {item.statusHistory?.map((h, i) => (
                          <div key={i} className="flex gap-4 relative">
                            {i < item.statusHistory.length - 1 && (
                              <div className="absolute left-[7px] top-6 bottom-[-16px] w-0.5 bg-slate-100" />
                            )}
                            <div className={cn("w-4 h-4 rounded-full mt-1 shrink-0 z-10", STATUS_COLORS[h.toStatus] || "bg-slate-300")} />
                            <div className="flex-1 pb-4">
                              <div className="flex justify-between items-start">
                                <p className="text-xs font-semibold text-slate-800">{STATUS_LABELS[h.toStatus]}</p>
                                <p className="text-xs font-medium text-slate-400">{formatThaiDate(h.changedAt)}</p>
                              </div>
                              <p className="text-xs font-medium text-primary-600 mt-0.5">
                                อยู่ในขั้นตอนนี้ {h.daysInStatus} วัน
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
