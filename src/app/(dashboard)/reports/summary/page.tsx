"use client";

import { getFiscalQuarter, getFiscalYear } from "@/lib/constants/fiscal-year";
import { STATUS_LABELS } from "@/lib/constants/statuses";
import { useToast } from "@/hooks/use-toast";
import { useAuthStore } from "@/stores/auth-store";
import { cn } from "@/lib/utils";
import type { OrderStatus } from "@/types/enums";
import {
    Activity,
    BarChart3,
    CheckCircle2,
    Download,
    FileText,
    Users
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

interface StaffSummaryItem {
  staffId: string;
  fullname: string;
  role?: string;
  total: number;
  totalPersons: number;
  byStatus: Record<string, { count: number; personCount: number }>;
}

interface SummaryStats {
  label: string;
  total: number;
  byStatus: Record<string, number>;
  byGroup: { groupId: string; groupName: string; count: number }[];
  byType: Record<string, number>;
  byStaff?: StaffSummaryItem[];
}

const FISCAL_QUARTERS = [
  { value: "1", label: "ไตรมาส 1 (ต.ค. – ธ.ค.)" },
  { value: "2", label: "ไตรมาส 2 (ม.ค. – มี.ค.)" },
  { value: "3", label: "ไตรมาส 3 (เม.ย. – มิ.ย.)" },
  { value: "4", label: "ไตรมาส 4 (ก.ค. – ก.ย.)" },
];

export default function SummaryReportPage() {
  const { error } = useToast();
  const { user } = useAuthStore();
  const isHead = user?.role === "HEAD";
  const [data, setData] = useState<SummaryStats | null>(null);
  const [loading, setLoading] = useState(true);

  const [period, setPeriod] = useState<"monthly" | "quarterly" | "yearly">(
    "monthly",
  );
  const [month, setMonth] = useState(() => new Date().getMonth() + 1);
  const [quarter, setQuarter] = useState(() =>
    getFiscalQuarter(new Date()).replace("Q", ""),
  );
  const [calendarYearBE, setCalendarYearBE] = useState(
    () => new Date().getFullYear() + 543,
  );
  const [fiscalYearBE, setFiscalYearBE] = useState(() =>
    getFiscalYear(new Date()),
  );

  const activeYearBE = period === "monthly" ? calendarYearBE : fiscalYearBE;

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ period, year: String(activeYearBE) });
    if (period === "monthly") params.set("month", String(month));
    if (period === "quarterly") params.set("quarter", quarter);

    try {
      const res = await fetch(`/api/reports/summary?${params}`, {
        credentials: "include",
      });
      const result = await res.json();
      if (result.success) {
        setData(result.data);
      } else {
        error("โหลดรายงานไม่สำเร็จ", result.message || "ไม่สามารถดึงข้อมูลสรุปได้");
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อโหลดรายงานได้");
    } finally {
      setLoading(false);
    }
  }, [period, month, quarter, activeYearBE, error]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const handleExportExcel = async () => {
    if (!data) return;

    const XLSX = await import("xlsx");

    const statusData = Object.entries(data.byStatus).map(([status, count]) => ({
      สถานะ: STATUS_LABELS[status as OrderStatus] || status,
      จำนวน: count,
      ร้อยละ:
        data.total > 0 ? ((count / data.total) * 100).toFixed(2) + "%" : "0%",
    }));

    const wb = XLSX.utils.book_new();
    wb.Props = {
      Title: "รายงานสรุป ก.ค.ศ.",
      Author: "oCMD Platform",
      CreatedDate: new Date(),
    };

    const wsStatus = XLSX.utils.json_to_sheet(statusData);
    XLSX.utils.book_append_sheet(wb, wsStatus, "สรุปตามสถานะ");

    if (!isHead) {
      const groupData = data.byGroup.map((g) => ({
        กลุ่มงาน: g.groupName,
        จำนวนคำสั่ง: g.count,
        ร้อยละ:
          data.total > 0 ? ((g.count / data.total) * 100).toFixed(2) + "%" : "0%",
      }));
      const wsGroup = XLSX.utils.json_to_sheet(groupData);
      XLSX.utils.book_append_sheet(wb, wsGroup, "สรุปตามกลุ่มงาน");
    }

    if (data.byStaff && data.byStaff.length > 0) {
      const staffData = data.byStaff.map((s) => ({
        "ชื่อ-นามสกุล": s.fullname,
        บทบาท: s.role === "CLERK" ? "ธุรการ (CLERK)" : s.role === "HEAD" ? "หัวหน้ากลุ่ม (HEAD)" : "เจ้าหน้าที่ (STAFF)",
        จำนวนงาน: s.total,
        จำนวนรายบุคคล: s.totalPersons,
      }));
      const wsStaff = XLSX.utils.json_to_sheet(staffData);
      XLSX.utils.book_append_sheet(wb, wsStaff, "สรุปรายเจ้าหน้าที่");
    }

    XLSX.writeFile(wb, `รายงานสรุป_${data.label || "export"}.xlsx`);
  };

  const baseYear =
    period === "monthly"
      ? new Date().getFullYear() + 543
      : getFiscalYear(new Date());
  const years = Array.from({ length: 5 }, (_, i) => baseYear - i);

  return (
    <div className="animate-in space-y-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center text-white shadow-sm">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold font-display text-slate-900">
              รายงานสรุปผลการดำเนินงาน
            </h1>
            <p className="text-slate-500 text-xs font-medium mt-0.5">
              ภาพรวมการดำเนินงานตามช่วงเวลา
            </p>
          </div>
        </div>

        <button
          onClick={handleExportExcel}
          disabled={!data || loading}
          className="px-5 py-2.5 bg-emerald-600 text-white rounded-lg font-semibold text-sm hover:bg-emerald-700 shadow-sm disabled:opacity-50 transition-colors flex items-center gap-2"
        >
          <Download className="w-4 h-4" /> ส่งออก Excel (XLSX)
        </button>
      </div>

      <div className="bg-white rounded-xl p-6 border border-slate-100 shadow-sm">
        <div className="flex flex-wrap items-end gap-6">
          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-500 ml-1">
              ช่วงเวลา
            </label>
            <div className="flex p-1 bg-slate-100 rounded-lg">
              {(["monthly", "quarterly", "yearly"] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={cn(
                    "px-4 py-2 rounded-md text-xs font-semibold transition-colors",
                    period === p
                      ? "bg-white text-primary-700 shadow-sm"
                      : "text-slate-500 hover:text-slate-700",
                  )}
                >
                  {p === "monthly"
                    ? "รายเดือน"
                    : p === "quarterly"
                      ? "ไตรมาส"
                      : "รายปี"}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-4 min-w-[300px]">
            {period === "monthly" && (
              <select
                aria-label="เลือกเดือน"
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="shadcn-input text-sm bg-white"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => (
                  <option key={m} value={m}>
                    เดือนที่ {m}
                  </option>
                ))}
              </select>
            )}
            {period === "quarterly" && (
              <select
                aria-label="เลือกไตรมาส"
                value={quarter}
                onChange={(e) => setQuarter(e.target.value)}
                className="shadcn-input text-sm bg-white"
              >
                {FISCAL_QUARTERS.map((q) => (
                  <option key={q.value} value={q.value}>
                    {q.label}
                  </option>
                ))}
              </select>
            )}
            <select
              aria-label={period === "monthly" ? "เลือกปี พ.ศ." : "เลือกปีงบประมาณ"}
              value={activeYearBE}
              onChange={(e) => {
                const next = Number(e.target.value);
                if (period === "monthly") setCalendarYearBE(next);
                else setFiscalYearBE(next);
              }}
              className="shadcn-input text-sm bg-white"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {period === "monthly" ? `พ.ศ. ${y}` : `ปีงบประมาณ ${y}`}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="bg-white rounded-xl p-6 border border-slate-100 shadow-sm">
                <div className="h-4 w-1/2 bg-slate-100 rounded animate-pulse mb-4" />
                <div className="h-8 w-3/4 bg-slate-100 rounded animate-pulse mb-2" />
                <div className="h-3 w-1/3 bg-slate-100 rounded animate-pulse" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl p-8 border border-slate-100 shadow-sm">
              <div className="h-6 w-1/3 bg-slate-100 rounded animate-pulse mb-8" />
              <div className="space-y-6">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="space-y-2">
                    <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
                    <div className="h-2 w-full bg-slate-100 rounded-full animate-pulse" />
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-white rounded-xl p-8 border border-slate-200 shadow-sm">
              <div className="h-6 w-1/3 bg-slate-100 rounded animate-pulse mb-8" />
              <div className="space-y-6">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="space-y-2">
                    <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
                    <div className="h-1.5 w-full bg-slate-100 rounded-full animate-pulse" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : !data ? (
        <div className="text-center py-20 text-slate-400">ไม่พบข้อมูล</div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-8 rounded-xl border border-slate-100 shadow-sm">
              <p className="text-xs font-medium text-slate-500 mb-4">
                ยอดรวมทั้งหมด
              </p>
              <p className="text-4xl font-bold text-slate-900 font-mono tracking-tight">
                {data.total}
              </p>
              <div className="mt-4 flex items-center gap-2 text-primary-600 font-medium text-xs bg-primary-50 w-fit px-3 py-1 rounded-md">
                <FileText className="w-3 h-3" /> {data.label}
              </div>
            </div>

            <div className="bg-white p-8 rounded-xl border border-slate-100 shadow-sm">
              <p className="text-xs font-medium text-slate-500 mb-4">
                อัตราเสร็จสิ้น
              </p>
              <p className="text-4xl font-bold text-emerald-600 font-mono tracking-tight">
                {data.total > 0
                  ? Math.round(
                      ((data.byStatus["PROPOSED"] || 0) / data.total) * 100,
                    )
                  : 0}
                %
              </p>
              <div className="mt-4 flex items-center gap-2 text-emerald-600 font-medium text-xs bg-emerald-50 w-fit px-3 py-1 rounded-md">
                <CheckCircle2 className="w-3 h-3" /> เป้าหมายประสิทธิภาพ
              </div>
            </div>

            <div className="bg-white p-8 rounded-xl border border-slate-100 shadow-sm">
              <p className="text-xs font-medium text-slate-500 mb-4">
                อยู่ระหว่างดำเนินการ
              </p>
              <p className="text-4xl font-bold text-amber-600 font-mono tracking-tight">
                {data.total - (data.byStatus["PROPOSED"] || 0)}
              </p>
              <div className="mt-4 flex items-center gap-2 text-amber-600 font-medium text-xs bg-amber-50 w-fit px-3 py-1 rounded-md">
                <Activity className="w-3 h-3" /> กำลังดำเนินการ
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl p-8 border border-slate-100 shadow-sm">
              <h3 className="text-lg font-semibold font-display text-slate-900 mb-8">
                สรุปตามลำดับขั้นตอน
              </h3>
              <div className="space-y-6">
                {Object.entries(data.byStatus).map(([status, count]) => {
                  const pct = data.total > 0 ? (count / data.total) * 100 : 0;
                  return (
                    <div key={status} className="space-y-2">
                      <div className="flex justify-between items-end">
                        <span className="text-xs font-medium text-slate-600">
                          {STATUS_LABELS[status as OrderStatus] || status}
                        </span>
                        <span className="text-xs font-semibold text-slate-900">
                          {count} รายการ ({Math.round(pct)}%)
                        </span>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary-600 rounded-full transition-[width] duration-1000"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {isHead ? (
              <div className="bg-white rounded-xl p-8 border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between gap-3 mb-6">
                  <div>
                    <h3 className="text-lg font-semibold font-display text-primary flex items-center gap-2">
                      <Users className="w-5 h-5" aria-hidden="true" />
                      ภาพรวมงานของ CLERK / STAFF ในกลุ่มของคุณ
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {user?.groupName || data.byGroup[0]?.groupName || "กลุ่มงานของคุณ"} (แสดงเฉพาะบุคลากรในกลุ่มของคุณเท่านั้น)
                    </p>
                  </div>
                </div>
                {data.byStaff && data.byStaff.length > 0 ? (
                  <div className="space-y-4">
                    {data.byStaff.map((staff) => {
                      const pct = data.total > 0 ? (staff.total / data.total) * 100 : 0;
                      const roleLabel =
                        staff.role === "CLERK"
                          ? "ธุรการ (CLERK)"
                          : staff.role === "HEAD"
                            ? "หัวหน้ากลุ่ม"
                            : "เจ้าหน้าที่ (STAFF)";
                      return (
                        <div key={staff.staffId} className="space-y-2">
                          <div className="flex justify-between items-end gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-xs font-semibold text-slate-700 truncate">
                                {staff.fullname}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-xs font-medium shrink-0">
                                {roleLabel}
                              </span>
                            </div>
                            <span className="text-xs font-semibold text-slate-900 shrink-0 tabular-nums">
                              {staff.total} งาน ({staff.totalPersons.toLocaleString("th-TH")} ราย)
                            </span>
                          </div>
                          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary rounded-full transition-[width] duration-1000"
                              style={{ width: `${Math.min(100, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400 py-8 text-center">
                    ยังไม่มีข้อมูลงานของ CLERK / STAFF ในช่วงเวลานี้
                  </p>
                )}
              </div>
            ) : (
              <div className="bg-white rounded-xl p-8 border border-slate-200 shadow-sm">
                <h3 className="text-lg font-semibold font-display mb-8 text-primary">
                  สรุปตามกลุ่มงาน
                </h3>
                <div className="space-y-6">
                  {data.byGroup.map((g) => {
                    const pct = data.total > 0 ? (g.count / data.total) * 100 : 0;
                    return (
                      <div key={g.groupId} className="space-y-2">
                        <div className="flex justify-between items-end">
                          <span className="text-xs font-medium text-slate-600">
                            {g.groupName}
                          </span>
                          <span className="text-xs font-semibold text-slate-900">
                            {g.count} งาน
                          </span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary rounded-full transition-[width] duration-1000"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
