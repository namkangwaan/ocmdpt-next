"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  Activity,
  ArrowRightLeft,
  Award,
  BarChart3,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Forward,
  GraduationCap,
  Layers,
  Loader2,
  Plus,
  Repeat,
  RotateCcw,
  Scissors,
  Search,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import ActionCenter from "@/components/ActionCenter";
import { useAuthStore } from "@/stores/auth-store";
import { getFiscalYear } from "@/lib/constants/fiscal-year";
import { getDocumentCategoryTerm } from "@/lib/constants/document-categories";
import { hasAnyRole, hasClerkPrivilege, hasRole } from "@/lib/constants/roles";
import { STATUS_LABELS } from "@/lib/constants/statuses";
import { formatThaiDate } from "@/lib/utils/thai-date";
import { parseOrderData } from "@/lib/utils/order-detail-parser";
import { useToast } from "@/hooks/use-toast";
import type { OrderStatus } from "@/types/enums";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/Card";
import { Button } from "@/components/ui/button";

const ResponsiveContainer = dynamic(
  () => import("recharts").then((mod) => mod.ResponsiveContainer),
  {
    ssr: false,
    loading: () => (
      <div
        className="h-full w-full rounded-xl bg-slate-100 animate-pulse"
        aria-label="กำลังโหลดกราฟ"
      />
    ),
  },
);
const BarChart = dynamic(() => import("recharts").then((mod) => mod.BarChart), { ssr: false });
const Bar = dynamic(() => import("recharts").then((mod) => mod.Bar), { ssr: false });
const XAxis = dynamic(() => import("recharts").then((mod) => mod.XAxis), { ssr: false });
const YAxis = dynamic(() => import("recharts").then((mod) => mod.YAxis), { ssr: false });
const CartesianGrid = dynamic(() => import("recharts").then((mod) => mod.CartesianGrid), { ssr: false });
const Tooltip = dynamic(() => import("recharts").then((mod) => mod.Tooltip), { ssr: false });

const PIPELINE_STAGES: { key: OrderStatus | "ASSIGNED"; short: string }[] = [
  { key: "DRAFT", short: "รอลงทะเบียนรับ" },
  { key: "RECEIVED", short: "รับเรื่อง" },
  { key: "ASSIGNED", short: "มอบหมายแล้ว" },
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

const ORDER_TYPE_ICONS: Record<OfficialOrderType, LucideIcon> = {
  "บรรจุแต่งตั้ง": UserPlus,
  "บรรจุกลับเข้ารับราชการ": UserCheck,
  "แต่งตั้งครูผู้ช่วยให้ดำรงตำแหน่งครู": GraduationCap,
  "เลื่อนเงินเดือน": TrendingUp,
  "ปรับอัตราเงินเดือน": SlidersHorizontal,
  "เปลี่ยนตำแหน่ง": Repeat,
  "ย้ายและแต่งตั้ง": ArrowRightLeft,
  "การโอน": Forward,
  "วิทยฐานะ": Award,
  "ตัดโอนตำแหน่งและอัตราเงินเดือน": Scissors,
  "ปรับปรุงการกำหนดตำแหน่ง": Briefcase,
  "ออกจากราชการ": UserMinus,
  "อื่นๆ": FileText,
};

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

interface OrderDraftSummary {
  id: string;
  documentCategory: string;
  orderType: string;
  bookNoMoe: string;
  dateMoe: string;
  bookNoMission?: string;
  dateMission?: string;
  summarySubject: string;
  setCount: number;
  totalPersons: number;
  updatedAt: string;
  updatedBy?: { fullname: string };
  unit?: { shortName?: string; unitName?: string };
}

interface CategoryStat {
  category: string;
  label: string;
  count: number;
  personCount: number;
}

interface TypeStat {
  orderType: string;
  count: number;
  personCount: number;
}

interface StaffStatusStat {
  count: number;
  personCount: number;
}

interface StaffStat {
  staffId: string;
  fullname: string;
  total: number;
  totalPersons: number;
  byStatus: Record<string, StaffStatusStat>;
}

interface MyAssignedStat {
  total: number;
  totalPersons: number;
  byStatus: Record<string, StaffStatusStat>;
}

interface DashboardData {
  total: number;
  totalPersons?: number;
  byStatus: Record<string, number>;
  byStatusPersons?: Record<string, number>;
  byCategory?: CategoryStat[];
  byType: Record<string, number>;
  byTypeStats?: TypeStat[];
  byStaff?: StaffStat[];
  myAssigned?: MyAssignedStat;
}

export default function DashboardPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { success, error } = useToast();
  const isAgency = user?.role === "AGENCY";

  const [data, setData] = useState<DashboardData | null>(null);
  const [slaSummary, setSlaSummary] = useState<SLASummary | null>(null);
  const [agencyOrders, setAgencyOrders] = useState<NormalizedAgencyOrder[]>([]);
  const [agencyDrafts, setAgencyDrafts] = useState<OrderDraftSummary[]>([]);
  const [draftToDelete, setDraftToDelete] = useState<OrderDraftSummary | null>(null);
  const [deletingDraft, setDeletingDraft] = useState(false);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const currentFiscalYear = useMemo(() => getFiscalYear(new Date()), []);
  const [selectedFiscalYear, setSelectedFiscalYear] = useState<string>(() =>
    String(getFiscalYear(new Date())),
  );

  // AGENCY filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedType, setSelectedType] = useState<string>("");
  const [selectedYear, setSelectedYear] = useState<string>("");

  const fetchDashboardData = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    if (user.role === "AGENCY") {
      try {
        const [ordersRes, draftsRes] = await Promise.all([
          fetch("/api/orders", { credentials: "include" }),
          fetch("/api/order-drafts", { credentials: "include" }),
        ]);
        if (ordersRes.status === 401 || draftsRes.status === 401) {
          router.push("/login");
          return;
        }
        const [json, draftsJson] = await Promise.all([ordersRes.json(), draftsRes.json()]);
        if (json.success) {
          const list = Array.isArray(json.data) ? (json.data as AgencyOrderRecord[]) : [];
          setAgencyOrders(list.map(normalizeAgencyOrder));
        } else {
          error("โหลดรายการคำสั่งไม่สำเร็จ", json.message || "กรุณาลองใหม่อีกครั้ง");
        }
        if (draftsJson.success) {
          setAgencyDrafts(Array.isArray(draftsJson.data) ? draftsJson.data : []);
        } else {
          setAgencyDrafts([]);
          error("โหลดร่างไม่สำเร็จ", draftsJson.message || "กรุณาลองใหม่อีกครั้ง");
        }
      } catch {
        error("เกิดข้อผิดพลาด", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อดึงรายการคำสั่งได้");
      } finally {
        setLoading(false);
      }
      return;
    }

    const params = new URLSearchParams(
      selectedFiscalYear === "all"
        ? { period: "all" }
        : { period: "yearly", year: selectedFiscalYear },
    );

    const canAccessOtepcDrafts =
      user.role === "ADMIN" || user.role === "HEAD" || hasClerkPrivilege(user);
    const canViewSla =
      user.role === "ADMIN" || user.role === "DIRECTOR" || user.role === "HEAD";

    try {
      const [resSummary, resSla, resDrafts] = await Promise.all([
        fetch(`/api/reports/summary?${params}`, { credentials: "include" }),
        canViewSla
          ? fetch("/api/orders/sla", { credentials: "include" })
          : Promise.resolve(null),
        canAccessOtepcDrafts
          ? fetch("/api/order-drafts", { credentials: "include" })
          : Promise.resolve(null),
      ]);

      if (resSummary.status === 401 || resSla?.status === 401) {
        router.push("/login");
        return;
      }

      const [summaryData, slaData, draftsJson] = await Promise.all([
        resSummary.json(),
        resSla ? resSla.json() : Promise.resolve(null),
        resDrafts ? resDrafts.json() : Promise.resolve(null),
      ]);

      if (summaryData.success) setData(summaryData.data);
      if (slaData?.success) setSlaSummary(slaData.data.summary);
      if (draftsJson?.success) {
        setAgencyDrafts(Array.isArray(draftsJson.data) ? draftsJson.data : []);
      } else if (canAccessOtepcDrafts) {
        setAgencyDrafts([]);
        error("โหลดร่างไม่สำเร็จ", draftsJson?.message || "กรุณาลองใหม่อีกครั้ง");
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถโหลดข้อมูลภาพรวมได้");
    } finally {
      setLoading(false);
    }
  }, [user, router, error, selectedFiscalYear]);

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

  const handleDeleteDraft = async () => {
    if (!draftToDelete) return;
    setDeletingDraft(true);
    try {
      const res = await fetch(`/api/order-drafts/${draftToDelete.id}`, {
        method: "DELETE",
        headers: { "X-Requested-With": "XMLHttpRequest" },
        credentials: "include",
      });
      const json = await res.json();
      if (json.success) {
        success("ลบรายการร่างสำเร็จ", "ลบข้อมูลร่างออกจากระบบเรียบร้อยแล้ว");
        setAgencyDrafts((prev) => prev.filter((d) => d.id !== draftToDelete.id));
        setDraftToDelete(null);
      } else {
        error("ลบไม่สำเร็จ", json.message || "ไม่สามารถลบรายการร่างได้");
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setDeletingDraft(false);
    }
  };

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
    if (data?.byTypeStats && data.byTypeStats.length > 0) {
      return data.byTypeStats.map((t) => ({
        name: t.orderType,
        count: t.count,
        personCount: t.personCount,
      }));
    }
    if (!data?.byType) return [];
    return Object.entries(data.byType).map(([name, count]) => ({
      name,
      count,
      personCount: 0,
    }));
  }, [data]);

  const tallies = useMemo(() => {
    if (!data) {
      return {
        total: 0,
        totalPersons: 0,
        draft: 0,
        draftPersons: 0,
        received: 0,
        receivedPersons: 0,
        active: 0,
        activePersons: 0,
        completed: 0,
        completedPersons: 0,
      };
    }
    const activeStatuses: Array<OrderStatus | "ASSIGNED"> = [
      "RECEIVED",
      "ASSIGNED",
      "AUDITING",
      "AUDIT_FINISHED",
      "REQUESTING_INFO",
      "INFO_RECEIVED",
      "WAITING_APPROVAL",
    ];
    const active = activeStatuses.reduce((sum, s) => sum + (data.byStatus[s] ?? 0), 0);
    const activePersons = activeStatuses.reduce(
      (sum, s) => sum + (data.byStatusPersons?.[s] ?? 0),
      0,
    );
    return {
      total: data.total,
      totalPersons: data.totalPersons ?? 0,
      draft: data.byStatus["DRAFT"] ?? 0,
      draftPersons: data.byStatusPersons?.["DRAFT"] ?? 0,
      received: data.byStatus["RECEIVED"] ?? 0,
      receivedPersons: data.byStatusPersons?.["RECEIVED"] ?? 0,
      active,
      activePersons,
      completed: data.byStatus["PROPOSED"] ?? 0,
      completedPersons: data.byStatusPersons?.["PROPOSED"] ?? 0,
    };
  }, [data]);

  const fiscalYear = currentFiscalYear;
  const periodDisplayLabel =
    selectedFiscalYear === "all"
      ? "ทั้งหมดทุกปีงบประมาณ"
      : `ปีงบประมาณ ${selectedFiscalYear}`;
  const fiscalYearOptions = useMemo(
    () => Array.from({ length: 5 }, (_, i) => currentFiscalYear - i),
    [currentFiscalYear],
  );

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

        <ActionCenter key={user.id} drafts={agencyDrafts} />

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
            {OFFICIAL_ORDER_TYPES.map((typeName) => {
              const count = typeCounts[typeName] ?? 0;
              const isSelected = selectedType === typeName;
              const Icon = ORDER_TYPE_ICONS[typeName];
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
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                        isSelected
                          ? "bg-primary text-white"
                          : "bg-primary-50 text-primary",
                      )}
                    >
                      <Icon size={18} aria-hidden="true" />
                    </div>
                    <p
                      className={cn(
                        "text-base font-bold leading-snug",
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

        {/* Active Drafts (Staging table — not yet committed to orders) */}
        {agencyDrafts.length > 0 && (
          <Card className="overflow-hidden rounded-2xl p-0 border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center rounded-lg border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                  บันทึกร่าง
                </span>
                <h2 className="text-sm font-bold text-slate-900">
                  รายการบันทึกร่าง (ยังไม่ส่งคำสั่งเข้าระบบ · {agencyDrafts.length} รายการ)
                </h2>
              </div>
              <span className="text-xs text-slate-500">
                สามารถกลับมาแก้ไขและกดส่งคำสั่งเข้าระบบได้ทุกเมื่อ
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-white text-xs font-bold text-slate-500">
                    <th className="px-5 py-3">ที่ ศธ.</th>
                    <th className="px-4 py-3">ประเภท / จำนวนชุด</th>
                    <th className="px-4 py-3">ชื่อเรื่อง (ร่าง)</th>
                    <th className="px-4 py-3">สถานะ</th>
                    <th className="px-4 py-3">แก้ไขล่าสุด</th>
                    <th className="px-5 py-3 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {agencyDrafts.map((draft) => (
                    <tr key={draft.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3.5 align-top font-semibold text-slate-800">
                        {draft.bookNoMoe || "—"}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                          {draft.orderType || "ยังไม่ระบุประเภท"}
                        </span>
                        <p className="mt-1 text-xs text-slate-500">
                          {draft.setCount} {getDocumentCategoryTerm(draft.documentCategory)} • {draft.totalPersons} ราย
                        </p>
                      </td>
                      <td className="max-w-md px-4 py-3.5 align-top font-medium text-slate-900">
                        <Link
                          href={`/orders/new?draftId=${draft.id}`}
                          className="line-clamp-2 hover:text-primary hover:underline"
                        >
                          {draft.summarySubject || "(ฉบับร่าง — ยังไม่ระบุเรื่อง)"}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top">
                        <span className="inline-flex rounded-lg border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                          บันทึกร่าง
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top text-xs text-slate-600">
                        {draft.updatedAt ? formatThaiDate(draft.updatedAt) : "—"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 align-top text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            href={`/orders/new?draftId=${draft.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-primary-200 bg-primary-50 px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary hover:text-white transition-colors"
                          >
                            แก้ไขร่าง
                            <ChevronRight size={14} aria-hidden="true" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDraftToDelete(draft)}
                            title="ลบรายการร่าง"
                            aria-label="ลบรายการร่าง"
                            className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 transition-colors"
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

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

        <ConfirmationDialog
          isOpen={Boolean(draftToDelete)}
          onClose={() => !deletingDraft && setDraftToDelete(null)}
          onConfirm={handleDeleteDraft}
          title="ยืนยันการลบรายการร่าง?"
          message={`ต้องการลบรายการร่าง ${draftToDelete?.bookNoMoe || draftToDelete?.summarySubject || ""} ออกจากระบบหรือไม่?`}
          confirmLabel={deletingDraft ? "กำลังลบ..." : "ยืนยันลบร่าง"}
          variant="danger"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="ภาพรวมการดำเนินงาน"
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span>{periodDisplayLabel}</span>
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
            <select
              aria-label="เลือกปีงบประมาณ"
              value={selectedFiscalYear}
              onChange={(e) => setSelectedFiscalYear(e.target.value)}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 focus:border-primary focus:outline-none"
            >
              {fiscalYearOptions.map((y) => (
                <option key={y} value={String(y)}>
                  ปีงบประมาณ {y}
                </option>
              ))}
              <option value="all">ทั้งหมดทุกปีงบประมาณ</option>
            </select>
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

      {user && <ActionCenter key={user.id} drafts={agencyDrafts} />}

      {(hasClerkPrivilege(user) || user?.role === "ADMIN" || user?.role === "HEAD") &&
        agencyDrafts.length > 0 && (
          <Card className="overflow-hidden rounded-2xl p-0 border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center rounded-lg border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                  บันทึกร่าง
                </span>
                <h2 className="text-sm font-bold text-slate-900">
                  รายการบันทึกร่าง ({agencyDrafts.length} รายการ)
                </h2>
              </div>
              <span className="text-xs text-slate-500">
                สามารถกลับมาแก้ไขและกดยืนยันบันทึกข้อมูลได้ทุกเมื่อ
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-white text-xs font-bold text-slate-500">
                    <th className="px-5 py-3">เลขรับ ภต. / ที่ ศธ.</th>
                    <th className="px-4 py-3">หน่วยงาน / ประเภท</th>
                    <th className="px-4 py-3">ชื่อเรื่อง (ร่าง)</th>
                    <th className="px-4 py-3">แก้ไขล่าสุด</th>
                    <th className="px-5 py-3 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {agencyDrafts.map((draft) => (
                    <tr key={draft.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3.5 align-top font-semibold text-slate-800">
                        {draft.bookNoMission || draft.bookNoMoe || "—"}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        {draft.unit?.unitName && (
                          <p className="text-xs font-semibold text-primary mb-1 truncate max-w-[200px]">
                            {draft.unit.shortName ? `${draft.unit.shortName} · ` : ""}
                            {draft.unit.unitName}
                          </p>
                        )}
                        <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                          {draft.orderType || "ยังไม่ระบุประเภท"}
                        </span>
                      </td>
                      <td className="max-w-md px-4 py-3.5 align-top font-medium text-slate-900">
                        <Link
                          href={`/orders/new?draftId=${draft.id}`}
                          className="line-clamp-2 hover:text-primary hover:underline"
                        >
                          {draft.summarySubject || "(ฉบับร่าง — ยังไม่ระบุเรื่อง)"}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top text-xs text-slate-600">
                        {draft.updatedAt ? formatThaiDate(draft.updatedAt) : "—"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 align-top text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            href={`/orders/new?draftId=${draft.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-primary-200 bg-primary-50 px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary hover:text-white transition-colors"
                          >
                            แก้ไขร่าง
                            <ChevronRight size={14} aria-hidden="true" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDraftToDelete(draft)}
                            title="ลบรายการร่าง"
                            aria-label="ลบรายการร่าง"
                            className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 transition-colors"
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

      <ConfirmationDialog
        isOpen={Boolean(draftToDelete)}
        onClose={() => !deletingDraft && setDraftToDelete(null)}
        onConfirm={handleDeleteDraft}
        title="ยืนยันการลบรายการร่าง?"
        message={`ต้องการลบรายการร่าง ${draftToDelete?.bookNoMission || draftToDelete?.bookNoMoe || draftToDelete?.summarySubject || ""} ออกจากระบบหรือไม่?`}
        confirmLabel={deletingDraft ? "กำลังลบ..." : "ยืนยันลบร่าง"}
        variant="danger"
      />

      {/* Metric Cards */}
      <div
        className={cn(
          "grid grid-cols-1 gap-4 sm:grid-cols-2",
          slaSummary ? "xl:grid-cols-5" : "lg:grid-cols-4",
        )}
      >
        <Card className="bg-primary text-white border-primary">
          <p className="text-xs font-medium text-on-ink-muted">รายการนำส่งทั้งหมด</p>
          <p className="mt-3 text-4xl font-bold tabular-nums">{tallies.total.toLocaleString("th-TH")}</p>
          <p className="mt-2 text-xs text-on-ink-muted">
            {tallies.totalPersons.toLocaleString("th-TH")} ราย · {periodDisplayLabel}
          </p>
        </Card>

        <Link href="/orders" className="block group">
          <Card className="h-full border-amber-200 bg-amber-50/70 transition-colors group-hover:border-amber-300">
            <p className="text-xs font-bold text-amber-800">รอลงทะเบียนรับ (จาก AGENCY)</p>
            <p className="mt-3 text-4xl font-bold text-amber-900 tabular-nums">
              {tallies.draft.toLocaleString("th-TH")}
            </p>
            <p className="mt-2 text-xs font-medium text-amber-800">
              {tallies.draftPersons.toLocaleString("th-TH")} ราย · รอกดยืนยันรับหนังสือ
            </p>
          </Card>
        </Link>

        <Card>
          <p className="text-xs font-medium text-muted-foreground">ลงทะเบียนรับ / กำลังดำเนินการ</p>
          <p className="mt-3 text-4xl font-bold text-ink tabular-nums">
            {tallies.active.toLocaleString("th-TH")}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            {tallies.activePersons.toLocaleString("th-TH")} ราย · รับเรื่องแล้ว {tallies.received.toLocaleString("th-TH")} ({tallies.receivedPersons.toLocaleString("th-TH")} ราย)
          </p>
        </Card>

        <Card className="bg-accent-teal text-accent-teal-foreground border-accent-teal">
          <p className="text-xs font-medium text-white/90">เสนอ อ.ก.ค.ศ. แล้ว</p>
          <div className="mt-3 flex items-center justify-between">
            <p className="text-4xl font-bold tabular-nums">{tallies.completed.toLocaleString("th-TH")}</p>
            <CheckCircle2 size={24} className="text-white" aria-hidden />
          </div>
          <p className="mt-2 text-xs text-white/90">
            {tallies.completedPersons.toLocaleString("th-TH")} ราย · ดำเนินการเสร็จสิ้น
          </p>
        </Card>

        {slaSummary && (
          <Card>
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">สถานะ SLA</p>
              <Clock size={16} className="text-muted-foreground" aria-hidden />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded border border-border bg-paper p-2">
                <p className="text-lg font-bold text-accent-teal tabular-nums">
                  {slaSummary.normal ?? 0}
                </p>
                <p className="text-[11px] text-muted-foreground">ปกติ</p>
              </div>
              <div className="rounded border border-accent-yellow bg-amber-50 p-2">
                <p className="text-lg font-bold text-ink tabular-nums">
                  {slaSummary.nearDue ?? 0}
                </p>
                <p className="text-[11px] text-ink">ใกล้ครบ</p>
              </div>
              <div className="rounded border border-destructive/40 bg-red-50 p-2">
                <p className="text-lg font-bold text-destructive tabular-nums">
                  {slaSummary.overdue ?? 0}
                </p>
                <p className="text-[11px] text-destructive">เกินกำหนด</p>
              </div>
            </div>
          </Card>
        )}
      </div>

      {/* Pipeline View */}
      <Card className="p-0 overflow-hidden">
        <div className="flex items-center justify-between border-b border-border bg-secondary px-5 py-3.5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Layers size={16} className="text-accent-teal" aria-hidden />
            ลำดับขั้นตอนการดำเนินงาน (Pipeline)
          </h2>
          <span className="text-xs text-muted-foreground">สถานะเรียลไทม์ (คำสั่ง / ราย)</span>
        </div>
        <div className="overflow-x-auto">
          <div className="grid min-w-[1040px] grid-cols-9 divide-x divide-border p-5">
            {PIPELINE_STAGES.map((stage) => {
              const count = data?.byStatus[stage.key] ?? 0;
              const personCount = data?.byStatusPersons?.[stage.key] ?? 0;
              const pct = Math.min(100, (count / (data?.total || 1)) * 100);
              const isProposed = stage.key === "PROPOSED";
              const isDraft = stage.key === "DRAFT";

              return (
                <div key={stage.key} className="px-3 text-center first:pl-0 last:pr-0">
                  <p
                    className={cn(
                      "text-2xl font-bold tabular-nums",
                      isDraft && count > 0
                        ? "text-amber-700"
                        : isProposed
                          ? "text-accent-teal"
                          : count > 0
                            ? "text-ink"
                            : "text-muted-foreground",
                    )}
                  >
                    {count.toLocaleString("th-TH")}
                  </p>
                  <p className="text-[11px] font-medium text-muted-foreground tabular-nums">
                    {personCount.toLocaleString("th-TH")} ราย
                  </p>
                  <p className={cn("mt-1 mb-3 text-xs font-medium", isDraft && count > 0 ? "text-amber-800 font-bold" : "text-muted-foreground")}>
                    {stage.short}
                  </p>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className={cn(
                        "h-full transition-all duration-500",
                        isDraft ? "bg-amber-500" : isProposed ? "bg-accent-teal" : "bg-primary",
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

      {/* Document Category Summary */}
      {data?.byCategory && data.byCategory.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {data.byCategory.map((cat) => (
            <Card key={cat.category} className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-muted-foreground">รูปแบบเอกสาร: {cat.label}</p>
                <p className="mt-1.5 text-2xl font-bold text-ink tabular-nums">
                  {cat.count.toLocaleString("th-TH")} <span className="text-sm font-semibold text-muted-foreground">คำสั่ง</span>
                </p>
              </div>
              <div className="rounded-xl bg-primary-50 border border-primary-200 px-3.5 py-2 text-right">
                <p className="text-lg font-extrabold text-primary tabular-nums">
                  {cat.personCount.toLocaleString("th-TH")}
                </p>
                <p className="text-[11px] font-semibold text-primary">ราย</p>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* STAFF: My Assigned Orders & Status Breakdown */}
      {hasRole(user, "STAFF") && data?.myAssigned && (
        <Card className="p-0 overflow-hidden border-primary-200">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-primary-100 bg-primary-50/70 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <Users size={16} className="text-primary" aria-hidden="true" />
              <h2 className="text-sm font-bold text-primary">
                รายการที่ได้รับมอบหมายของฉัน ({data.myAssigned.total.toLocaleString("th-TH")} คำสั่ง · {data.myAssigned.totalPersons.toLocaleString("th-TH")} ราย)
              </h2>
            </div>
            <Link href="/tasks" className="text-xs font-bold text-primary hover:underline flex items-center gap-1">
              <span>ไปหน้างานของฉัน</span>
              <ChevronRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 divide-y sm:divide-y-0 sm:divide-x divide-border p-4 gap-y-3">
            {PIPELINE_STAGES.filter((s) => s.key !== "DRAFT").map((stage) => {
              const st = data.myAssigned?.byStatus?.[stage.key];
              const cnt = st?.count ?? 0;
              const persons = st?.personCount ?? 0;
              return (
                <div key={stage.key} className="px-3 text-center">
                  <p className={cn("text-xl font-bold tabular-nums", cnt > 0 ? "text-primary" : "text-muted-foreground")}>
                    {cnt.toLocaleString("th-TH")}
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular-nums">{persons.toLocaleString("th-TH")} ราย</p>
                  <p className="mt-1 text-xs font-medium text-slate-600">{stage.short}</p>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* HEAD / ADMIN / DIRECTOR: Per-Staff Assignment & Status Breakdown */}
      {(user?.role === "HEAD" || user?.role === "ADMIN" || user?.role === "DIRECTOR") &&
        data?.byStaff &&
        data.byStaff.length > 0 && (
          <Card className="p-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary px-5 py-3.5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
                <Users size={16} className="text-primary" aria-hidden="true" />
                สรุปการมอบหมายงานรายเจ้าหน้าที่ ({data.byStaff.length} คน)
              </h2>
              {user?.role === "HEAD" && (
                <Link href="/assignments" className="text-xs font-bold text-primary hover:underline flex items-center gap-1">
                  <span>ไปหน้ามอบหมายงาน</span>
                  <ChevronRight size={14} aria-hidden="true" />
                </Link>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-white font-bold text-slate-600">
                    <th className="py-3 px-4">เจ้าหน้าที่</th>
                    <th className="py-3 px-3 text-right">มอบหมายรวม (คำสั่ง / ราย)</th>
                    {PIPELINE_STAGES.filter((s) => s.key !== "DRAFT").map((s) => (
                      <th key={s.key} className="py-3 px-2.5 text-center whitespace-nowrap">
                        {s.short}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {data.byStaff.map((staff) => (
                    <tr key={staff.staffId} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-bold text-slate-800 whitespace-nowrap">
                        {staff.fullname}
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-primary tabular-nums whitespace-nowrap">
                        {staff.total.toLocaleString("th-TH")} คำสั่ง ({staff.totalPersons.toLocaleString("th-TH")} ราย)
                      </td>
                      {PIPELINE_STAGES.filter((s) => s.key !== "DRAFT").map((s) => {
                        const st = staff.byStatus?.[s.key];
                        const cnt = st?.count ?? 0;
                        const persons = st?.personCount ?? 0;
                        return (
                          <td key={s.key} className="py-3 px-2.5 text-center tabular-nums whitespace-nowrap">
                            {cnt > 0 ? (
                              <div>
                                <span className="font-bold text-slate-800">{cnt}</span>
                                <span className="block text-xs text-slate-500">{persons} ราย</span>
                              </div>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

      {/* Charts & Quick Access */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
              <BarChart3 size={18} className="text-accent-teal" aria-hidden />
              สถิติแยกตามประเภทคำสั่ง
            </h2>
            <span className="text-xs text-muted-foreground">
              รวม {tallies.total.toLocaleString("th-TH")} คำสั่ง ({tallies.totalPersons.toLocaleString("th-TH")} ราย)
            </span>
          </div>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={typeData} margin={{ top: 12, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e6ed" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fontWeight: 500, fill: "#1b2540" }}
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
                <Bar dataKey="count" name="คำสั่ง" fill="#1d7c78" radius={[4, 4, 0, 0]} barSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {typeData.length > 0 && (
            <div className="mt-4 pt-4 border-t border-border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {typeData.map((t) => (
                <div
                  key={t.name}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border bg-paper px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-slate-700 truncate">{t.name}</span>
                  <span className="font-bold text-primary tabular-nums whitespace-nowrap">
                    {t.count.toLocaleString("th-TH")} คำสั่ง · {t.personCount.toLocaleString("th-TH")} ราย
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-4">
          <h2 className="mb-4 text-base font-semibold text-ink">เมนูเข้าถึงด่วน</h2>
          <div className="flex flex-col gap-2.5">
            {QUICK_LINKS.filter(
              (item) =>
                !item.roles ||
                hasAnyRole(user, item.roles) ||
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
