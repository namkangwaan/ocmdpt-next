"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Users,
} from "lucide-react";
import { useAuthStore } from "@/stores/auth-store";
import { hasClerkPrivilege } from "@/lib/constants/roles";
import { STATUS_LABELS } from "@/lib/constants/statuses";
import { formatThaiDate } from "@/lib/utils/thai-date";
import { parseOrderData } from "@/lib/utils/order-detail-parser";
import { useToast } from "@/hooks/use-toast";
import type { OrderStatus } from "@/types/enums";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/Card";
import { Button } from "@/components/ui/button";

const ResponsiveContainer = dynamic(() => import("recharts").then((mod) => mod.ResponsiveContainer), { ssr: false });
const BarChart = dynamic(() => import("recharts").then((mod) => mod.BarChart), { ssr: false });
const Bar = dynamic(() => import("recharts").then((mod) => mod.Bar), { ssr: false });
const XAxis = dynamic(() => import("recharts").then((mod) => mod.XAxis), { ssr: false });
const YAxis = dynamic(() => import("recharts").then((mod) => mod.YAxis), { ssr: false });
const CartesianGrid = dynamic(() => import("recharts").then((mod) => mod.CartesianGrid), { ssr: false });
const Tooltip = dynamic(() => import("recharts").then((mod) => mod.Tooltip), { ssr: false });

const PIPELINE_STAGES: { key: OrderStatus; short: string }[] = [
  { key: "RECEIVED", short: "รับเรื่อง" },
  { key: "AUDITING", short: "กำลังตรวจ" },
  { key: "AUDIT_FINISHED", short: "ตรวจเสร็จ" },
  { key: "REQUESTING_INFO", short: "ขอข้อมูลเพิ่ม" },
  { key: "INFO_RECEIVED", short: "ได้ข้อมูลแล้ว" },
  { key: "WAITING_APPROVAL", short: "รออนุมัติ" },
  { key: "PROPOSED", short: "เสนอ อ.ก.ค.ศ." },
];

const QUICK_LINKS = [
  {
    href: "/orders/new",
    label: "บันทึกคำสั่งใหม่",
    desc: "ลงทะเบียนรายการคำสั่งใหม่เข้าสู่ระบบ",
    icon: Plus,
    roles: ["CLERK", "ADMIN"],
  },
  {
    href: "/orders",
    label: "รายการคำสั่งทั้งหมด",
    desc: "ดูรายการทะเบียนคำสั่งทั้งหมดในกลุ่ม",
    icon: FileText,
    roles: null,
  },
  {
    href: "/assignments",
    label: "แผงมอบหมายงาน",
    desc: "กระจายภารกิจให้เจ้าหน้าที่ในทีม",
    icon: Users,
    roles: ["ADMIN", "HEAD"],
  },
  {
    href: "/reports/progress",
    label: "ติดตามความคืบหน้า",
    desc: "ดูสถานะงานแบบเรียลไทม์รายกลุ่มงาน",
    icon: Activity,
    roles: null,
  },
];

const OFFICIAL_ORDER_TYPES = [
  "บรรจุแต่งตั้ง",
  "บรรจุกลับเข้ารับราชการ",
  "แต่งตั้งครูผู้ช่วยให้ดำรงตำแหน่งครู",
  "เลื่อนเงินเดือน",
  "ปรับอัตราเงินเดือน",
  "เปลี่ยนตำแหน่ง",
  "ย้ายและแต่งตั้ง",
  "การโอน",
  "วิทยฐานะ",
  "ตัดโอนตำแหน่งและอัตราเงินเดือน",
  "ปรับปรุงการกำหนดตำแหน่ง",
  "ออกจากราชการ",
  "อื่นๆ",
] as const;

type OfficialOrderType = (typeof OFFICIAL_ORDER_TYPES)[number];

interface AgencyOrderRecord {
  id: string;
  orderCode: string;
  orderNo?: string | null;
  orderDate?: string | null;
  orderYear?: string | null;
  orderType?: string | null;
  subject: string;
  status: OrderStatus;
  bookNoMoe?: string | null;
  bookNoOtepc?: string | null;
  bookNoMission?: string | null;
  createdAt: string;
  data?: string | null;
}

interface NormalizedAgencyOrder {
  id: string;
  orderCode: string;
  orderNo: string;
  orderDate: string;
  beYear: string;
  orderType: OfficialOrderType;
  subject: string;
  bookNoMoe: string;
  bookNoOtepc: string;
  bookNoMission: string;
  status: OrderStatus;
  createdAt: string;
}

function normalizeOrderType(raw?: string | null): OfficialOrderType {
  const trimmed = (raw || "").trim();
  if (!trimmed || trimmed === "อื่น ๆ" || trimmed === "อื่นๆ") return "อื่นๆ";
  if (trimmed === "WITTHAYATANA") return "วิทยฐานะ";
  if (trimmed === "APPOINTMENT") return "บรรจุแต่งตั้ง";
  const matched = OFFICIAL_ORDER_TYPES.find((t) => t === trimmed);
  return matched ?? "อื่นๆ";
}

function extractBeYear(orderDate?: string | null, orderYear?: string | null, createdAt?: string | null): string {
  if (orderDate) {
    const parsed = new Date(orderDate);
    if (!Number.isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      return String(y > 2400 ? y : y + 543);
    }
  }
  if (orderYear) {
    const num = Number.parseInt(orderYear, 10);
    if (!Number.isNaN(num)) {
      return String(num > 2400 ? num : num + 543);
    }
  }
  if (createdAt) {
    const parsed = new Date(createdAt);
    if (!Number.isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      return String(y > 2400 ? y : y + 543);
    }
  }
  return String(new Date().getFullYear() + 543);
}

function normalizeAgencyOrder(o: AgencyOrderRecord): NormalizedAgencyOrder {
  const parsed = parseOrderData(o.data);
  const orderDate = o.orderDate || parsed.orderDate || "";
  const orderYear = o.orderYear || parsed.orderYear || "";
  return {
    id: o.id,
    orderCode: o.orderCode,
    orderNo: o.orderNo || parsed.orderNo || "",
    orderDate,
    beYear: extractBeYear(orderDate, orderYear, o.createdAt),
    orderType: normalizeOrderType(o.orderType || parsed.orderType),
    subject: o.subject || "",
    bookNoMoe: o.bookNoMoe || parsed.bookNoMoe || "",
    bookNoOtepc: o.bookNoOtepc || parsed.bookNoOtepc || "",
    bookNoMission: o.bookNoMission || parsed.bookNoMission || "",
    status: o.status,
    createdAt: o.createdAt,
  };
}

interface SLASummary {
  normal: number;
  nearDue: number;
  overdue: number;
}

interface DashboardData {
  total: number;
  byStatus: Record<string, number>;
  byType: Record<string, number>;
}

export default function DashboardPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { success, error } = useToast();
  const isAgency = user?.role === "AGENCY";

  const [data, setData] = useState<DashboardData | null>(null);
  const [slaSummary, setSlaSummary] = useState<SLASummary | null>(null);
  const [agencyOrders, setAgencyOrders] = useState<NormalizedAgencyOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  // AGENCY filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedType, setSelectedType] = useState<string>("");
  const [selectedYear, setSelectedYear] = useState<string>("");

  const fetchDashboardData = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    if (user.role === "AGENCY") {
      try {
        const res = await fetch("/api/orders", { credentials: "include" });
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        const json = await res.json();
        if (json.success) {
          const list = Array.isArray(json.data) ? (json.data as AgencyOrderRecord[]) : [];
          setAgencyOrders(list.map(normalizeAgencyOrder));
        } else {
          error("โหลดรายการคำสั่งไม่สำเร็จ", json.message || "กรุณาลองใหม่อีกครั้ง");
        }
      } catch {
        error("เกิดข้อผิดพลาด", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อดึงรายการคำสั่งได้");
      } finally {
        setLoading(false);
      }
      return;
    }

    const params = new URLSearchParams({
      period: "yearly",
      year: String(new Date().getFullYear() + 543),
    });

    try {
      const [resSummary, resSla] = await Promise.all([
        fetch(`/api/reports/summary?${params}`, { credentials: "include" }),
        fetch("/api/orders/sla", { credentials: "include" }),
      ]);

      if (resSummary.status === 401 || resSla.status === 401) {
        router.push("/login");
        return;
      }

      const summaryData = await resSummary.json();
      const slaData = await resSla.json();

      if (summaryData.success) setData(summaryData.data);
      if (slaData.success) setSlaSummary(slaData.data.summary);
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถโหลดข้อมูลภาพรวมได้");
    } finally {
      setLoading(false);
    }
  }, [user, router, error]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Distinct Buddhist years available for AGENCY filter
  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const o of agencyOrders) {
      if (o.beYear) years.add(o.beYear);
    }
    return Array.from(years).sort((a, b) => Number(b) - Number(a));
  }, [agencyOrders]);

  // Orders filtered by selected year (used for 13-type counts)
  const yearFilteredAgencyOrders = useMemo(() => {
    if (!selectedYear) return agencyOrders;
    return agencyOrders.filter((o) => o.beYear === selectedYear);
  }, [agencyOrders, selectedYear]);

  // Counts per 13 official order types
  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const t of OFFICIAL_ORDER_TYPES) counts[t] = 0;
    for (const o of yearFilteredAgencyOrders) {
      counts[o.orderType] = (counts[o.orderType] ?? 0) + 1;
    }
    return counts;
  }, [yearFilteredAgencyOrders]);

  // Filtered + searched orders for AGENCY table & Excel export
  const filteredAgencyOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return yearFilteredAgencyOrders.filter((o) => {
      if (selectedType && o.orderType !== selectedType) return false;
      if (q) {
        const matchSubject = o.subject.toLowerCase().includes(q);
        const matchOrderNo = o.orderNo.toLowerCase().includes(q);
        const matchOrderCode = o.orderCode.toLowerCase().includes(q);
        if (!matchSubject && !matchOrderNo && !matchOrderCode) return false;
      }
      return true;
    });
  }, [yearFilteredAgencyOrders, selectedType, searchQuery]);

  const handleExportAgencyExcel = async () => {
    if (filteredAgencyOrders.length === 0) return;
    setExporting(true);
    try {
      const XLSX = await import("xlsx");
      const rows = filteredAgencyOrders.map((o, idx) => ({
        ลำดับ: idx + 1,
        เลขที่คำสั่ง: o.orderNo || "-",
        วันที่ออกคำสั่ง: o.orderDate ? formatThaiDate(o.orderDate) : "-",
        ประเภทคำสั่ง: o.orderType,
        ชื่อเรื่อง: o.subject,
        "ที่ ศธ": o.bookNoMoe || "-",
        "เลขรับ ก.ค.ศ.": o.bookNoOtepc || "-",
        "เลขรับ ภต.": o.bookNoMission || "-",
        สถานะ: STATUS_LABELS[o.status] || o.status,
        รหัสติดตาม: o.orderCode,
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "รายการคำสั่ง");
      const filename = `agency-orders-${selectedYear || "all"}.xlsx`;
      XLSX.writeFile(wb, filename);
      success("ส่งออกรายงานสำเร็จ", `ดาวน์โหลดไฟล์ ${filename} เรียบร้อยแล้ว`);
    } catch {
      error("ส่งออกไม่สำเร็จ", "ไม่สามารถสร้างไฟล์ Excel ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setExporting(false);
    }
  };

  const hasActiveAgencyFilters = Boolean(searchQuery.trim() || selectedType || selectedYear);

  const clearAgencyFilters = () => {
    setSearchQuery("");
    setSelectedType("");
    setSelectedYear("");
  };

  const typeData = useMemo(() => {
    if (!data?.byType) return [];
    return Object.entries(data.byType).map(([type, count]) => ({
      name:
        type === "วิทยฐานะ" || type === "WITTHAYATANA"
          ? "วิทยฐานะ"
          : type === "บรรจุแต่งตั้ง" || type === "APPOINTMENT"
            ? "บรรจุแต่งตั้ง"
            : "อื่น ๆ",
      count,
    }));
  }, [data]);

  const tallies = useMemo(() => {
    if (!data) return { total: 0, active: 0, completed: 0 };
    const active = (
      ["RECEIVED", "AUDITING", "AUDIT_FINISHED", "REQUESTING_INFO", "INFO_RECEIVED", "WAITING_APPROVAL"] as OrderStatus[]
    ).reduce((sum, s) => sum + (data.byStatus[s] ?? 0), 0);
    return { total: data.total, active, completed: data.byStatus["PROPOSED"] ?? 0 };
  }, [data]);

  const fiscalYear = new Date().getFullYear() + 543;

  if (loading && (isAgency ? agencyOrders.length === 0 : !data)) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-32">
        <Loader2 className="h-10 w-10 animate-spin text-accent-teal" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">กำลังเตรียมข้อมูลภาพรวม…</p>
      </div>
    );
  }

  if (isAgency) {
    const agencyLabel = user?.agency?.shortName || user?.agency?.unitName || "หน่วยงาน";
    return (
      <div className="space-y-6 pb-12">
        <PageHeader
          title="ภาพรวมการดำเนินงาน"
          description={
            <span className="flex flex-wrap items-center gap-2">
              <span>ปีงบประมาณ {fiscalYear}</span>
              <span aria-hidden="true">·</span>
              <span>{agencyLabel}</span>
            </span>
          }
          actions={
            <>
              <Link href="/orders/new">
                <Button type="button">
                  <Plus size={16} aria-hidden="true" />
                  ส่งคำสั่ง
                </Button>
              </Link>
              <Button
                type="button"
                variant="secondary"
                onClick={handleExportAgencyExcel}
                disabled={exporting || filteredAgencyOrders.length === 0}
              >
                {exporting ? (
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Download size={16} aria-hidden="true" />
                )}
                ส่งออกรายงาน (Excel)
              </Button>
            </>
          }
        />

        {/* Search & Filters Bar */}
        <Card className="rounded-2xl p-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12 items-end">
            <div className="md:col-span-5 space-y-1.5">
              <label htmlFor="agency-order-search" className="text-xs font-bold text-slate-600 block">
                ค้นหาชื่อเรื่อง หรือ เลขที่คำสั่ง
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="agency-order-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="พิมพ์ชื่อเรื่อง เลขที่คำสั่ง หรือรหัสติดตาม..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
              </div>
            </div>

            <div className="md:col-span-4 space-y-1.5">
              <label htmlFor="agency-type-filter" className="text-xs font-bold text-slate-600 block">
                ประเภทคำสั่ง
              </label>
              <select
                id="agency-type-filter"
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
              >
                <option value="">ทั้งหมด (13 ประเภท)</option>
                {OFFICIAL_ORDER_TYPES.map((typeName) => (
                  <option key={typeName} value={typeName}>
                    {typeName} ({typeCounts[typeName] ?? 0})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3 flex items-end gap-2">
              <div className="flex-1 space-y-1.5">
                <label htmlFor="agency-year-filter" className="text-xs font-bold text-slate-600 block">
                  ปีที่ออกคำสั่ง (พ.ศ.)
                </label>
                <select
                  id="agency-year-filter"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                >
                  <option value="">ทั้งหมด</option>
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      พ.ศ. {yr}
                    </option>
                  ))}
                </select>
              </div>
              {hasActiveAgencyFilters && (
                <button
                  type="button"
                  onClick={clearAgencyFilters}
                  aria-label="ล้างตัวกรองทั้งหมด"
                  className="inline-flex h-[42px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-rose-600 transition-colors"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </Card>

        {/* 13 Official Order Types Summary Grid */}
        <section aria-labelledby="agency-order-types-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="agency-order-types-heading" className="flex items-center gap-2 text-base font-bold text-slate-900">
              <FileText size={18} className="text-indigo-600" aria-hidden="true" />
              สรุปจำนวนคำสั่งแยกตามประเภทคำสั่ง (13 ประเภท)
            </h2>
            <span className="text-xs font-medium text-slate-500">
              รวม {yearFilteredAgencyOrders.length} รายการ{selectedYear ? ` ในปี พ.ศ. ${selectedYear}` : ""} · คลิกประเภทเพื่อกรอง
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {OFFICIAL_ORDER_TYPES.map((typeName, idx) => {
              const count = typeCounts[typeName] ?? 0;
              const isSelected = selectedType === typeName;
              return (
                <button
                  key={typeName}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedType(isSelected ? "" : typeName)}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl border-2 p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
                    isSelected
                      ? "border-primary bg-primary-50 text-primary ring-2 ring-primary-200 hover:bg-primary-100"
                      : "border-slate-200 bg-white text-slate-800 hover:border-primary-200 hover:bg-slate-50",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "text-xs font-semibold",
                        isSelected ? "text-primary" : "text-slate-500",
                      )}
                    >
                      ประเภทที่ {idx + 1}
                    </p>
                    <p
                      className={cn(
                        "mt-1 text-sm font-bold leading-snug",
                        isSelected ? "text-primary" : "text-slate-900",
                      )}
                    >
                      {typeName}
                    </p>
                  </div>
                  <div
                    className={cn(
                      "flex h-10 min-w-10 shrink-0 items-center justify-center rounded-xl px-2.5 text-base font-bold tabular-nums",
                      isSelected
                        ? "bg-primary text-white"
                        : count > 0
                          ? "bg-primary-50 text-primary"
                          : "bg-slate-100 text-slate-500",
                    )}
                  >
                    {count}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Filtered Orders Table */}
        <Card className="overflow-hidden rounded-2xl p-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <h2 className="text-sm font-bold text-slate-900">
              รายการคำสั่งของหน่วยงาน ({filteredAgencyOrders.length} รายการ)
            </h2>
            {selectedType && (
              <span className="inline-flex items-center rounded-lg bg-indigo-100 px-2.5 py-1 text-xs font-bold text-indigo-700">
                กรองประเภท: {selectedType}
              </span>
            )}
          </div>

          {filteredAgencyOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
              <FileText className="h-10 w-10 text-slate-300" aria-hidden="true" />
              <p className="text-sm font-bold text-slate-700">ไม่พบรายการคำสั่งที่ตรงกับเงื่อนไข</p>
              <p className="text-xs text-slate-500">
                {hasActiveAgencyFilters
                  ? "ลองปรับคำค้นหาหรือล้างตัวกรองเพื่อดูรายการทั้งหมด"
                  : "เริ่มต้นส่งคำสั่งและบันทึกหลักฐานคำสั่งเข้าระบบได้ทันที"}
              </p>
              {hasActiveAgencyFilters ? (
                <Button type="button" variant="secondary" onClick={clearAgencyFilters}>
                  ล้างตัวกรองทั้งหมด
                </Button>
              ) : (
                <Link href="/orders/new">
                  <Button type="button">
                    <Plus size={16} aria-hidden="true" />
                    ส่งคำสั่ง
                  </Button>
                </Link>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-white text-xs font-bold text-slate-500">
                    <th className="px-5 py-3">เลขที่คำสั่ง / รหัสติดตาม</th>
                    <th className="px-4 py-3">วันที่ออกคำสั่ง</th>
                    <th className="px-4 py-3">ประเภทคำสั่ง</th>
                    <th className="px-4 py-3">ชื่อเรื่อง</th>
                    <th className="px-4 py-3">สถานะ</th>
                    <th className="px-5 py-3 text-right">รายละเอียด</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredAgencyOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3.5 align-top">
                        <p className="font-bold text-slate-900">{o.orderNo || "—"}</p>
                        <p className="mt-0.5 font-mono text-xs text-slate-500">{o.orderCode}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top text-xs font-medium text-slate-700">
                        {o.orderDate ? formatThaiDate(o.orderDate) : "—"}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                          {o.orderType}
                        </span>
                      </td>
                      <td className="max-w-md px-4 py-3.5 align-top font-medium text-slate-900">
                        <Link
                          href={`/orders/${o.id}`}
                          className="line-clamp-2 hover:text-indigo-600 hover:underline"
                        >
                          {o.subject}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top">
                        <span
                          className={cn(
                            "inline-flex rounded-lg px-2.5 py-1 text-xs font-bold",
                            o.status === "PROPOSED"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : o.status === "DRAFT"
                                ? "bg-amber-50 text-amber-800 border border-amber-200"
                                : "bg-indigo-50 text-indigo-700 border border-indigo-200",
                          )}
                        >
                          {STATUS_LABELS[o.status] || o.status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 align-top text-right">
                        <Link
                          href={`/orders/${o.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 transition-colors"
                        >
                          ดูข้อมูล
                          <ChevronRight size={14} aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="ภาพรวมการดำเนินงาน"
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span>ปีงบประมาณ {fiscalYear}</span>
            <span>·</span>
            <span>
              {user?.role === "HEAD"
                ? `กลุ่มงานที่บริหารจัดการ: ${user.groupName ?? "-"}`
                : "ระบบควบคุมการตรวจสอบส่วนกลาง สำนักงาน ก.ค.ศ."}
            </span>
          </span>
        }
        actions={
          <>
            {(hasClerkPrivilege(user) || user?.role === "ADMIN") && (
              <Link href="/orders/new">
                <Button type="button">
                  <Plus size={16} aria-hidden />
                  บันทึกคำสั่งใหม่
                </Button>
              </Link>
            )}
            <Link href="/reports/summary">
              <Button type="button" variant="secondary">
                <BarChart3 size={16} aria-hidden />
                ส่งออกรายงาน
              </Button>
            </Link>
          </>
        }
      />

      {/* Metric Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <Card className="bg-primary text-white border-primary">
          <p className="text-xs font-medium text-on-ink-muted">ทะเบียนคำสั่งทั้งหมด</p>
          <p className="mt-3 text-4xl font-bold tabular-nums">{tallies.total}</p>
          <p className="mt-2 text-xs text-on-ink-muted">รายการในปีงบประมาณ {fiscalYear}</p>
        </Card>

        <Card>
          <p className="text-xs font-medium text-muted-foreground">อยู่ระหว่างดำเนินการ</p>
          <p className="mt-3 text-4xl font-bold text-ink tabular-nums">{tallies.active}</p>
          <p className="mt-2 text-xs text-muted-foreground">กำลังตรวจสอบ / รอดำเนินการ</p>
        </Card>

        <Card className="bg-accent-teal text-accent-teal-foreground border-accent-teal">
          <p className="text-xs font-medium text-white/90">เสนอ อ.ก.ค.ศ. แล้ว</p>
          <div className="mt-3 flex items-center justify-between">
            <p className="text-4xl font-bold tabular-nums">{tallies.completed}</p>
            <CheckCircle2 size={24} className="text-white" aria-hidden />
          </div>
          <p className="mt-2 text-xs text-white/90">ดำเนินการเสร็จสิ้น</p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">สถานะ SLA</p>
            <Clock size={16} className="text-muted-foreground" aria-hidden />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded border border-border bg-paper p-2">
              <p className="text-lg font-bold text-accent-teal tabular-nums">
                {slaSummary?.normal ?? 0}
              </p>
              <p className="text-[11px] text-muted-foreground">ปกติ</p>
            </div>
            <div className="rounded border border-accent-yellow bg-amber-50 p-2">
              <p className="text-lg font-bold text-ink tabular-nums">
                {slaSummary?.nearDue ?? 0}
              </p>
              <p className="text-[11px] text-ink">ใกล้ครบ</p>
            </div>
            <div className="rounded border border-destructive/40 bg-red-50 p-2">
              <p className="text-lg font-bold text-destructive tabular-nums">
                {slaSummary?.overdue ?? 0}
              </p>
              <p className="text-[11px] text-destructive">เกินกำหนด</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Pipeline View */}
      <Card className="p-0 overflow-hidden">
        <div className="flex items-center justify-between border-b border-border bg-secondary px-5 py-3.5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Layers size={16} className="text-accent-teal" aria-hidden />
            ลำดับขั้นตอนการดำเนินงาน (Pipeline)
          </h2>
          <span className="text-xs text-muted-foreground">สถานะเรียลไทม์</span>
        </div>
        <div className="overflow-x-auto">
          <div className="grid min-w-[840px] grid-cols-7 divide-x divide-border p-5">
            {PIPELINE_STAGES.map((stage) => {
              const count = data?.byStatus[stage.key] ?? 0;
              const pct = Math.min(100, (count / (data?.total || 1)) * 100);
              const isProposed = stage.key === "PROPOSED";

              return (
                <div key={stage.key} className="px-4 text-center first:pl-0 last:pr-0">
                  <p
                    className={cn(
                      "text-2xl font-bold tabular-nums",
                      isProposed
                        ? "text-accent-teal"
                        : count > 0
                          ? "text-ink"
                          : "text-muted-foreground",
                    )}
                  >
                    {count}
                  </p>
                  <p className="mt-1 mb-3 text-xs font-medium text-muted-foreground">{stage.short}</p>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className={cn(
                        "h-full transition-all duration-500",
                        isProposed ? "bg-accent-teal" : "bg-primary",
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Charts & Quick Access */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
              <BarChart3 size={18} className="text-accent-teal" aria-hidden />
              สถิติแยกตามประเภทคำสั่ง
            </h2>
          </div>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={typeData} margin={{ top: 12, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e6ed" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fontWeight: 500, fill: "#1b2540" }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: "#5c6879" }}
                />
                <Tooltip
                  cursor={{ fill: "#eef1f5" }}
                  contentStyle={{
                    borderRadius: "6px",
                    border: "1px solid #e2e6ed",
                    boxShadow: "none",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="count" fill="#1d7c78" radius={[4, 4, 0, 0]} barSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-4">
          <h2 className="mb-4 text-base font-semibold text-ink">เมนูเข้าถึงด่วน</h2>
          <div className="flex flex-col gap-2.5">
            {QUICK_LINKS.filter(
              (item) =>
                !item.roles ||
                item.roles.includes(user?.role ?? "") ||
                (item.href === "/orders/new" && hasClerkPrivilege(user)),
            ).map(
              (item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-3 rounded-md border border-border bg-paper p-3 transition-colors hover:bg-secondary"
                >
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-primary-200 bg-primary-50 text-primary">
                    <item.icon size={16} aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink">{item.label}</p>
                    <p className="truncate text-xs text-muted-foreground">{item.desc}</p>
                  </div>
                  <ChevronRight size={16} className="shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              ),
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
