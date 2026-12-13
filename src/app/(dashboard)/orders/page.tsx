"use client";

import { SkeletonOrderCardGrid, SkeletonTable } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { SOCKET_EVENTS, useSocket } from "@/hooks/use-socket";
import {
  DEFAULT_DOCUMENT_CATEGORIES,
  getDocumentCategoryTerm,
  type DocumentCategoryOption,
} from "@/lib/constants/document-categories";
import { PILOT_REQUEST_TYPES } from "@/lib/constants/request-types";
import { hasClerkPrivilege } from "@/lib/constants/roles";
import { STATUS_LABELS } from "@/lib/constants/statuses";
import { cn } from "@/lib/utils";
import { parseOrderData } from "@/lib/utils/order-detail-parser";
import {
  buildOrdersQueryParams,
  calculatePageRange,
  DEFAULT_ORDER_PAGE_SIZE,
  filterAgencyActiveOrders,
  getPageWindow,
  hasCommittedStatusSelection,
  ORDER_PAGE_SIZE_OPTIONS,
  resolveOrdersPagination,
  shouldHideAgencyProposed,
  type OrdersPaginationMeta,
} from "@/lib/utils/orders-pagination";
import { formatThaiDate } from "@/lib/utils/thai-date";
import { useAuthStore } from "@/stores/auth-store";
import type { DocumentCategory, OrderStatus } from "@/types/enums";
import type { OrderListItem } from "@/types/order";
import { saveAs } from "file-saver";
import {
  AlertCircle,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Filter,
  LayoutGrid,
  MapPin,
  RefreshCw,
  Search,
  Table2,
  Trash2,
  X,
  Inbox,
  ShieldCheck
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyState } from "@/components/ui";

const ConfirmationDialog = dynamic(
  () => import("@/components/ui/confirmation-dialog").then((m) => m.ConfirmationDialog),
  { ssr: false },
);

const ThaiDateRangePicker = dynamic(
  () => import("@/components/ui/thai-date-range-picker").then((m) => m.ThaiDateRangePicker),
  { ssr: false },
);

interface OrderTypeOption {
  id: string;
  typeName: string;
}

interface ResponsibleAgencyOption {
  id: string;
  shortName?: string;
  unitName: string;
}

/** Filter options for document category. Empty selection means all categories. */
const DOCUMENT_CATEGORY_RADIOS: ReadonlyArray<{
  code: DocumentCategory;
  fallbackName: string;
}> = [
    { code: "ORDER", fallbackName: "คำสั่ง" },
    { code: "REQUEST", fallbackName: "คำขอ" },
    { code: "MEETING_MINUTES", fallbackName: "รายงานการประชุม" },
  ];

type StatusFilterValue = OrderStatus | "ORDER_DRAFT";

const AGENCY_STATUS_OPTIONS: ReadonlyArray<{ key: StatusFilterValue; label: string }> = [
  { key: "ORDER_DRAFT", label: "สถานะร่าง" },
  { key: "DRAFT", label: "รอลงทะเบียนรับ" },
  { key: "RECEIVED", label: "รับเรื่อง" },
  { key: "REQUESTING_INFO", label: "อยู่ระหว่างขอข้อมูล" },
  { key: "INFO_RECEIVED", label: "เสร็จสิ้นการขอข้อมูล" },
];

const STATUS_SEMANTIC: Record<string, string> = {
  RECEIVED: "doc-card--received",
  AUDITING: "doc-card--auditing",
  AUDIT_FINISHED: "doc-card--finished",
  REQUESTING_INFO: "doc-card--warning",
  INFO_RECEIVED: "doc-card--info",
  WAITING_APPROVAL: "doc-card--warning",
  PROPOSED: "doc-card--proposed",
};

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
  unit?: { shortName?: string; unitName?: string };
}

export default function OrdersPage() {
  const { user } = useAuthStore();
  const { success, error } = useToast();
  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [drafts, setDrafts] = useState<OrderDraftSummary[]>([]);
  const [draftToDelete, setDraftToDelete] = useState<OrderDraftSummary | null>(null);
  const [deletingDraft, setDeletingDraft] = useState(false);
  const [loading, setLoading] = useState(true);

  // Search & Filter States
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilters, setStatusFilters] = useState<StatusFilterValue[]>([]);
  const [documentCategoryFilters, setDocumentCategoryFilters] = useState<DocumentCategory[]>([]);
  const [orderTypeFilters, setOrderTypeFilters] = useState<string[]>([]);
  const [agencyFilters, setAgencyFilters] = useState<string[]>([]);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [groupFilter, setGroupFilter] = useState("");
  const [groups, setGroups] = useState<{ id: string; groupName: string }[]>([]);
  const [responsibleAgencies, setResponsibleAgencies] = useState<ResponsibleAgencyOption[]>([]);
  const [documentCategories, setDocumentCategories] = useState<DocumentCategoryOption[]>(
    DEFAULT_DOCUMENT_CATEGORIES,
  );
  const [orderTypes, setOrderTypes] = useState<OrderTypeOption[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [agencyHideCompleted, setAgencyHideCompleted] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(DEFAULT_ORDER_PAGE_SIZE);
  const [pagination, setPagination] = useState<OrdersPaginationMeta>({
    page: 1,
    pageSize: DEFAULT_ORDER_PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [exportingExcel, setExportingExcel] = useState(false);
  const isAgency = user?.role === "AGENCY";
  const canSwitchViewMode = Boolean(
    user &&
      (user.role === "AGENCY" ||
        user.role === "CLERK" ||
        user.role === "STAFF" ||
        user.role === "HEAD" ||
        hasClerkPrivilege(user)),
  );
  const canFilterByAgency = Boolean(
    user && (user.role === "CLERK" || user.role === "STAFF" || user.role === "HEAD"),
  );
  const canAccessDrafts = Boolean(
    user &&
    (user.role === "AGENCY" ||
      user.role === "ADMIN" ||
      user.role === "HEAD" ||
      hasClerkPrivilege(user)),
  );

  const statusFilterOptions = useMemo(() => {
    if (isAgency) return [...AGENCY_STATUS_OPTIONS];
    const options: Array<{ key: StatusFilterValue; label: string }> = [];
    if (canAccessDrafts) {
      options.push({ key: "ORDER_DRAFT", label: "สถานะร่าง" });
    }
    for (const [key, label] of Object.entries(STATUS_LABELS) as Array<[OrderStatus, string]>) {
      options.push({ key, label });
    }
    return options;
  }, [isAgency, canAccessDrafts]);

  const orderTypeOptions = useMemo(() => {
    const official = orderTypes.map((ot) => ot.typeName);
    const selected = new Set(documentCategoryFilters);
    if (selected.size === 0) {
      return Array.from(new Set([...official, ...PILOT_REQUEST_TYPES, "รายงานการประชุม"]));
    }
    const opts: string[] = [];
    if (selected.has("ORDER")) opts.push(...official);
    if (selected.has("REQUEST")) opts.push(...PILOT_REQUEST_TYPES);
    if (selected.has("MEETING_MINUTES")) opts.push("รายงานการประชุม");
    return Array.from(new Set(opts));
  }, [documentCategoryFilters, orderTypes]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setStatusFilters((prev) => {
      const allowed = new Set(statusFilterOptions.map((o) => o.key));
      const next = prev.filter((s) => allowed.has(s));
      return next.length === prev.length ? prev : next;
    });
  }, [statusFilterOptions]);

  useEffect(() => {
    setOrderTypeFilters((prev) => {
      const next = prev.filter((name) => orderTypeOptions.includes(name));
      return next.length === prev.length ? prev : next;
    });
  }, [orderTypeOptions]);

  useEffect(() => {
    if (user?.role === "ADMIN" || user?.role === "DIRECTOR") {
      fetch("/api/config/groups")
        .then((r) => r.json())
        .then((data) => {
          if (data.success) setGroups(data.data);
        })
        .catch(() => { });
    }
  }, [user?.role]);

  useEffect(() => {
    if (!canFilterByAgency || !user?.id) {
      setResponsibleAgencies([]);
      setAgencyFilters([]);
      return;
    }

    let cancelled = false;
    const loadResponsibleAgencies = async () => {
      try {
        const [mappingRes, agenciesRes] = await Promise.all([
          fetch(`/api/staff-agencies?userId=${encodeURIComponent(user.id)}`, {
            credentials: "include",
          }).then((r) => r.json()),
          fetch("/api/config/agencies", { credentials: "include" }).then((r) => r.json()),
        ]);

        if (cancelled) return;

        const fromMappings: ResponsibleAgencyOption[] = [];
        const seen = new Set<string>();
        if (mappingRes.success && Array.isArray(mappingRes.data)) {
          for (const row of mappingRes.data) {
            const agency = row.agency as ResponsibleAgencyOption | undefined;
            if (!agency?.id || seen.has(agency.id)) continue;
            seen.add(agency.id);
            fromMappings.push({
              id: agency.id,
              shortName: agency.shortName,
              unitName: agency.unitName,
            });
          }
        }

        if (fromMappings.length > 0) {
          fromMappings.sort((a, b) =>
            (a.shortName || a.unitName).localeCompare(b.shortName || b.unitName, "th"),
          );
          setResponsibleAgencies(fromMappings);
          return;
        }

        const fromConfig: ResponsibleAgencyOption[] = Array.isArray(agenciesRes.data)
          ? agenciesRes.data.map((a: ResponsibleAgencyOption) => ({
            id: a.id,
            shortName: a.shortName,
            unitName: a.unitName,
          }))
          : [];
        fromConfig.sort((a, b) =>
          (a.shortName || a.unitName).localeCompare(b.shortName || b.unitName, "th"),
        );
        setResponsibleAgencies(fromConfig);
      } catch {
        if (!cancelled) setResponsibleAgencies([]);
      }
    };

    void loadResponsibleAgencies();
    return () => {
      cancelled = true;
    };
  }, [canFilterByAgency, user?.id]);

  useEffect(() => {
    setAgencyFilters((prev) => {
      if (responsibleAgencies.length === 0) return prev.length === 0 ? prev : [];
      const allowed = new Set(responsibleAgencies.map((a) => a.id));
      const next = prev.filter((id) => allowed.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [responsibleAgencies]);

  useEffect(() => {
    Promise.all([
      fetch("/api/config/document-categories", { credentials: "include" }).then((r) => r.json()),
      fetch("/api/config/order-types", { credentials: "include" }).then((r) => r.json()),
    ])
      .then(([categoriesData, orderTypesData]) => {
        if (categoriesData.success && Array.isArray(categoriesData.data) && categoriesData.data.length > 0) {
          setDocumentCategories(categoriesData.data);
        }
        if (orderTypesData.success && Array.isArray(orderTypesData.data)) {
          setOrderTypes(orderTypesData.data);
        }
      })
      .catch(() => { });
  }, []);

  const buildOrdersFilterParams = useCallback(
    (extra?: { page?: number; pageSize?: number; all?: boolean }) => {
      const committedStatuses = statusFilters.filter((s): s is OrderStatus => s !== "ORDER_DRAFT");
      return buildOrdersQueryParams({
        search: debouncedSearch,
        committedStatuses,
        hasExplicitStatusFilter: statusFilters.length > 0,
        documentCategories: documentCategoryFilters,
        orderTypes: orderTypeFilters,
        unitIds: agencyFilters,
        from: dateFrom,
        to: dateTo,
        groupId: groupFilter,
        isAgency,
        agencyHideCompleted,
        ...extra,
      });
    },
    [
      debouncedSearch,
      statusFilters,
      documentCategoryFilters,
      orderTypeFilters,
      agencyFilters,
      dateFrom,
      dateTo,
      groupFilter,
      isAgency,
      agencyHideCompleted,
    ],
  );

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const wantsDraft =
        statusFilters.length === 0 || statusFilters.includes("ORDER_DRAFT");
      const fetchCommitted = hasCommittedStatusSelection(statusFilters);
      const fetchDrafts = canAccessDrafts && wantsDraft;
      const hideAgencyProposed = shouldHideAgencyProposed(
        isAgency,
        agencyHideCompleted,
        statusFilters.length,
      );

      const params = buildOrdersFilterParams({ page, pageSize });

      const draftParams = new URLSearchParams();
      if (debouncedSearch) draftParams.set("search", debouncedSearch);
      for (const cat of documentCategoryFilters) draftParams.append("documentCategory", cat);
      for (const ot of orderTypeFilters) draftParams.append("orderType", ot);
      for (const unitId of agencyFilters) draftParams.append("unitId", unitId);

      const [ordersData, draftsData] = await Promise.all([
        fetchCommitted
          ? fetch(`/api/orders?${params}`, { credentials: "include" }).then((r) => r.json())
          : Promise.resolve({ success: true, data: [] }),
        fetchDrafts
          ? fetch(`/api/order-drafts?${draftParams}`, { credentials: "include" }).then((r) => r.json())
          : Promise.resolve({ success: true, data: [] }),
      ]);

      if (ordersData.success) {
        const rawOrders: OrderListItem[] = ordersData.data ?? [];
        const filteredOrders = filterAgencyActiveOrders(rawOrders, hideAgencyProposed);
        const resolved = resolveOrdersPagination(
          filteredOrders,
          ordersData.pagination,
          page,
          pageSize,
        );
        setOrders(resolved.items);
        setPagination(resolved.pagination);
      } else if (fetchCommitted) {
        error("โหลดข้อมูลไม่สำเร็จ", ordersData.message || "ไม่สามารถโหลดรายการคำสั่งได้");
      }

      if (draftsData.success) setDrafts(draftsData.data ?? []);
      else if (!fetchDrafts) setDrafts([]);

      if (!fetchCommitted) {
        setOrders([]);
        setPagination({ page: 1, pageSize, total: 0, totalPages: 1 });
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setLoading(false);
    }
  }, [
    canAccessDrafts,
    debouncedSearch,
    statusFilters,
    documentCategoryFilters,
    orderTypeFilters,
    agencyFilters,
    buildOrdersFilterParams,
    isAgency,
    agencyHideCompleted,
    page,
    pageSize,
    error,
  ]);

  const handleDeleteDraft = async () => {
    if (!draftToDelete) return;
    setDeletingDraft(true);
    try {
      const res = await fetch(`/api/order-drafts/${draftToDelete.id}`, {
        method: "DELETE",
        headers: { "X-Requested-With": "XMLHttpRequest" },
        credentials: "include",
      });
      const data = await res.json();
      if (data.success) {
        success("ลบรายการร่างสำเร็จ", "ลบข้อมูลร่างออกจากระบบเรียบร้อยแล้ว");
        setDrafts((prev) => prev.filter((d) => d.id !== draftToDelete.id));
        setDraftToDelete(null);
      } else {
        error("ลบไม่สำเร็จ", data.message || "ไม่สามารถลบรายการร่างได้");
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setDeletingDraft(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const clearFilters = () => {
    setSearch("");
    setStatusFilters([]);
    setDocumentCategoryFilters([]);
    setOrderTypeFilters([]);
    setAgencyFilters([]);
    setDateFrom("");
    setDateTo("");
    setGroupFilter("");
    setPage(1);
  };

  const toggleStatusFilter = (key: StatusFilterValue) => {
    setPage(1);
    setStatusFilters((prev) =>
      prev.includes(key) ? prev.filter((s) => s !== key) : [...prev, key],
    );
  };

  const toggleDocumentCategory = (code: DocumentCategory) => {
    setPage(1);
    setDocumentCategoryFilters((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  const toggleOrderType = (name: string) => {
    setPage(1);
    setOrderTypeFilters((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name],
    );
  };

  const toggleAgencyFilter = (id: string) => {
    setPage(1);
    setAgencyFilters((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id],
    );
  };

  const handleExportExcel = async () => {
    if (exportingExcel) return;
    if (!hasCommittedStatusSelection(statusFilters)) {
      error("ไม่สามารถส่งออกรายการร่างได้", "กรุณาเลือกสถานะคำสั่งที่ส่งเข้าระบบแล้ว หรือแสดงทั้งหมดเพื่อส่งออก Excel");
      return;
    }
    setExportingExcel(true);
    try {
      const hideAgencyProposed = shouldHideAgencyProposed(
        isAgency,
        agencyHideCompleted,
        statusFilters.length,
      );
      const exportParams = buildOrdersFilterParams({ all: true });

      const res = await fetch(`/api/orders?${exportParams}`, { credentials: "include" });
      if (!res.ok) {
        error("ส่งออกข้อมูลไม่สำเร็จ", "ไม่สามารถดึงรายการทั้งหมดสำหรับส่งออก Excel ได้");
        return;
      }
      const data = await res.json();
      if (!data.success) {
        error("ส่งออกข้อมูลไม่สำเร็จ", data.message || "ไม่สามารถดึงรายการทั้งหมดสำหรับส่งออก Excel ได้");
        return;
      }

      const exportOrders = filterAgencyActiveOrders(
        (data.data ?? []) as OrderListItem[],
        hideAgencyProposed,
      );
      if (exportOrders.length === 0) {
        error("ไม่มีข้อมูลสำหรับส่งออก", "ไม่พบรายการคำสั่งที่ตรงตามตัวกรองปัจจุบัน");
        return;
      }

      const XLSX = await import("xlsx");
      const rows = exportOrders.map((o) => {
        const docLabel = [
          getDocumentCategoryTerm(o.documentCategory, documentCategories),
          o.orderType,
        ].filter(Boolean).join(" · ");
        const orderNoDate = [
          o.orderNo || "—",
          o.orderDate ? `(${formatThaiDate(o.orderDate)})` : null,
        ].filter(Boolean).join(" ");
        const parsed = parseOrderData(o.data);
        const bookNoMoe = parsed.bookNoMoe || o.bookNoMoe || "";
        const dateMoe = parsed.dateMoe || o.dateMoe || "";
        const receivedAt = o.statusHistory?.find((h) => h.toStatus === "RECEIVED")?.createdAt || null;
        const dispatchNoDate = [
          bookNoMoe || "—",
          dateMoe ? `(${formatThaiDate(dateMoe)})` : null,
        ].filter(Boolean).join(" ");
        const base: Record<string, string> = {
          รหัสติดตาม: o.orderCode,
          เรื่อง: o.subject,
          หน่วยงาน: o.unit?.shortName || o.unit?.unitName || o.unitName || "—",
          "รูปแบบเอกสาร / ประเภท": docLabel || "—",
          "เลขที่ / วันที่ (หนังสือนำส่ง)": dispatchNoDate,
          "เลขที่ / วันที่ (ออกคำสั่ง)": orderNoDate,
          สถานะ: STATUS_LABELS[o.status as OrderStatus] || o.status,
        };
        if (isAgency) {
          return {
            ...base,
            วันที่รับเข้าสู่ระบบ: receivedAt ? formatThaiDate(receivedAt) : "",
          };
        }
        return {
          ...base,
          วันที่รับเข้าสู่ระบบ: receivedAt ? formatThaiDate(receivedAt) : "รอลงทะเบียนรับ",
          ผู้รับผิดชอบ: o.assignedTo?.fullname ?? "ยังไม่มอบหมาย",
        };
      });
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "ทะเบียนคำสั่ง");
      const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" });
      saveAs(new Blob([buf], { type: "application/octet-stream" }), `ทะเบียนคำสั่ง_${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถส่งออกไฟล์ Excel ได้");
    } finally {
      setExportingExcel(false);
    }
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

        <div className="flex flex-wrap items-center gap-3">
          {canSwitchViewMode && (
            <div
              role="group"
              aria-label="รูปแบบการแสดงผลรายการคำสั่ง"
              className="inline-flex items-center rounded-xl border border-slate-300 bg-white p-1 shadow-sm"
            >
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-pressed={viewMode === "grid"}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors",
                  viewMode === "grid"
                    ? "bg-primary text-white shadow-xs"
                    : "text-slate-600 hover:text-primary hover:bg-primary-50",
                )}
              >
                <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Card Grid</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-pressed={viewMode === "table"}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors",
                  viewMode === "table"
                    ? "bg-primary text-white shadow-xs"
                    : "text-slate-600 hover:text-primary hover:bg-primary-50",
                )}
              >
                <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Data Table</span>
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={loading || exportingExcel}
            className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:text-primary hover:border-primary-200 hover:bg-primary-50 transition-colors shadow-sm flex items-center gap-2.5 font-bold text-xs tracking-wider disabled:opacity-40"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            {exportingExcel ? "กำลังส่งออก..." : "ส่งออก Excel"}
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

      {/* Advanced Filters */}
      {showFilters && (
        <div className="bg-white rounded-[2rem] p-10 border border-slate-100 shadow-2xl animate-in slide-in-from-top-4 duration-500">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            <fieldset className="p-5 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3 md:col-span-2 lg:col-span-4">
              <legend className="text-xs font-bold text-slate-600 tracking-wider px-1" id="status-filter-label">
                สถานะคำสั่ง
              </legend>
              <div
                role="group"
                aria-labelledby="status-filter-label"
                className="flex flex-wrap gap-3"
              >
                {statusFilterOptions.map((opt) => {
                  const checked = statusFilters.includes(opt.key);
                  return (
                    <label
                      key={opt.key}
                      className={cn(
                        "min-h-12 px-5 py-3 rounded-xl border-2 cursor-pointer transition-all flex items-center gap-2 font-bold text-xs shadow-sm select-none has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary has-[:focus-visible]:ring-offset-2",
                        checked
                          ? "bg-primary-50 text-primary border-primary ring-2 ring-primary-200 hover:bg-primary-100"
                          : "bg-white border-slate-200 text-slate-700 hover:border-primary-200 hover:text-primary",
                      )}
                    >
                      <input
                        type="checkbox"
                        name="statusFilters"
                        value={opt.key}
                        checked={checked}
                        onChange={() => toggleStatusFilter(opt.key)}
                        className="sr-only"
                      />
                      {checked && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>
              <p className="text-[11px] font-medium text-slate-400">
                เลือกได้มากกว่า 1 รายการ · ไม่เลือก = แสดงทุกรายการ
              </p>
            </fieldset>
            <fieldset className="p-5 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3 md:col-span-2 lg:col-span-4">
              <legend className="text-xs font-bold text-slate-600 tracking-wider px-1" id="document-category-filter-label">
                รูปแบบเอกสาร / หนังสือราชการ
              </legend>
              <div
                role="group"
                aria-labelledby="document-category-filter-label"
                className="grid grid-cols-1 sm:grid-cols-3 gap-3"
              >
                {DOCUMENT_CATEGORY_RADIOS.map((opt) => {
                  const cat = documentCategories.find((c) => c.code === opt.code);
                  const label = cat?.name?.replace(/ฯ+$/, "").trim() || opt.fallbackName;
                  const description = cat?.description?.trim() || "";
                  const checked = documentCategoryFilters.includes(opt.code);
                  return (
                    <label
                      key={opt.code}
                      title={description || label}
                      className={cn(
                        "min-h-12 px-4 py-3 rounded-xl border-2 cursor-pointer transition-all flex flex-col items-center justify-center gap-1 text-center select-none has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary has-[:focus-visible]:ring-offset-2",
                        checked
                          ? "bg-primary-50 text-primary border-primary ring-2 ring-primary-200 hover:bg-primary-100"
                          : "bg-white border-slate-200 text-slate-700 hover:border-primary-200 hover:text-primary",
                      )}
                    >
                      <input
                        type="checkbox"
                        name="documentCategoryFilters"
                        value={opt.code}
                        checked={checked}
                        onChange={() => toggleDocumentCategory(opt.code)}
                        className="sr-only"
                      />
                      <div className="flex items-center justify-center gap-1.5 font-bold text-sm">
                        {checked && <Check className="w-4 h-4 shrink-0" aria-hidden="true" />}
                        <span>{label}</span>
                      </div>
                      {description && (
                        <span className="text-xs font-normal text-slate-500 line-clamp-2 leading-snug">
                          {description}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
              <p className="text-[11px] font-medium text-slate-400">
                เลือกได้มากกว่า 1 รายการ · ไม่เลือก = แสดงทุกรายการ
              </p>
            </fieldset>
            <fieldset className="p-5 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3 md:col-span-2 lg:col-span-4">
              <legend className="text-xs font-bold text-slate-600 tracking-wider px-1" id="order-type-filter-label">
                ประเภทคำสั่ง
              </legend>
              <div
                role="group"
                aria-labelledby="order-type-filter-label"
                className="flex flex-wrap gap-3"
              >
                {orderTypeOptions.map((name) => {
                  const checked = orderTypeFilters.includes(name);
                  return (
                    <label
                      key={name}
                      className={cn(
                        "min-h-12 px-5 py-3 rounded-xl border-2 cursor-pointer transition-all flex items-center gap-2 font-bold text-xs shadow-sm select-none has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary has-[:focus-visible]:ring-offset-2",
                        checked
                          ? "bg-primary-50 text-primary border-primary ring-2 ring-primary-200 hover:bg-primary-100"
                          : "bg-white border-slate-200 text-slate-700 hover:border-primary-200 hover:text-primary",
                      )}
                    >
                      <input
                        type="checkbox"
                        name="orderTypeFilters"
                        value={name}
                        checked={checked}
                        onChange={() => toggleOrderType(name)}
                        className="sr-only"
                      />
                      {checked && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                      <span>{name}</span>
                    </label>
                  );
                })}
              </div>
              <p className="text-[11px] font-medium text-slate-400">
                เลือกได้มากกว่า 1 รายการ · ไม่เลือก = แสดงทุกรายการ
              </p>
            </fieldset>
            {canFilterByAgency && responsibleAgencies.length > 0 && (
              <fieldset className="p-5 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3 md:col-span-2 lg:col-span-4">
                <legend className="text-xs font-bold text-slate-600 tracking-wider px-1" id="agency-filter-label">
                  หน่วยงานที่รับผิดชอบ
                </legend>
                <div
                  role="group"
                  aria-labelledby="agency-filter-label"
                  className="flex flex-wrap gap-3"
                >
                  {responsibleAgencies.map((agency) => {
                    const checked = agencyFilters.includes(agency.id);
                    const label = agency.shortName || agency.unitName;
                    return (
                      <label
                        key={agency.id}
                        title={agency.unitName}
                        className={cn(
                          "min-h-12 px-5 py-3 rounded-xl border-2 cursor-pointer transition-all flex items-center gap-2 font-bold text-xs shadow-sm select-none has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary has-[:focus-visible]:ring-offset-2",
                          checked
                            ? "bg-primary-50 text-primary border-primary ring-2 ring-primary-200 hover:bg-primary-100"
                            : "bg-white border-slate-200 text-slate-700 hover:border-primary-200 hover:text-primary",
                        )}
                      >
                        <input
                          type="checkbox"
                          name="agencyFilters"
                          value={agency.id}
                          checked={checked}
                          onChange={() => toggleAgencyFilter(agency.id)}
                          className="sr-only"
                        />
                        {checked && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                        <span>{label}</span>
                      </label>
                    );
                  })}
                </div>
                <p className="text-[11px] font-medium text-slate-400">
                  เลือกได้มากกว่า 1 รายการ · ไม่เลือก = แสดงทุกรายการ
                </p>
              </fieldset>
            )}
            <div className="space-y-3 lg:col-span-2">
              <label className="text-xs font-bold text-slate-600 tracking-wider">
                {isAgency ? "ช่วงวันที่ออกหนังสือส่ง" : "ช่วงวันที่ลงรับ"}
              </label>
              <ThaiDateRangePicker
                from={dateFrom}
                to={dateTo}
                onChange={({ from, to }) => {
                  setDateFrom(from);
                  setDateTo(to);
                  setPage(1);
                }}
                placeholder={isAgency ? "เลือกช่วงวันที่ออกหนังสือส่ง..." : "เลือกช่วงวันที่ลงรับ..."}
              />
            </div>
            {(user?.role === "ADMIN" || user?.role === "DIRECTOR") && groups.length > 0 && (
              <div className="space-y-3">
                <label className="text-xs font-bold text-slate-600 tracking-wider">กลุ่มงาน</label>
                <select
                  value={groupFilter}
                  onChange={(e) => {
                    setGroupFilter(e.target.value);
                    setPage(1);
                  }}
                  className="shadcn-input bg-white"
                >
                  <option value="">ทุกกลุ่ม</option>
                  {groups.map((g) => (<option key={g.id} value={g.id}>{g.groupName}</option>))}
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

      {/* Search Bar */}
      <div className="bg-white rounded-[2rem] p-6 border border-slate-100 shadow-xl shadow-slate-900/5">
        <div className="relative group">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-6 h-6 text-slate-300 group-focus-within:text-primary transition-colors" aria-hidden="true" />
          <input
            type="text"
            placeholder="ค้นหารหัสติดตาม, เลขที่คำสั่ง, ชื่อเรื่อง หรือหน่วยงาน..."
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            className="w-full bg-slate-50 border-none rounded-2xl py-5 pl-14 pr-6 text-sm font-bold focus:ring-4 focus:ring-primary/5 transition-all placeholder:text-slate-300"
          />
          {loading && (
            <div className="absolute right-5 top-1/2 -translate-y-1/2">
              <RefreshCw className="w-5 h-5 animate-spin text-primary/20" aria-hidden="true" />
            </div>
          )}
        </div>
      </div>

      {/* Phase 21: AGENCY Default Active-Orders Filter Notice Pill */}
      {isAgency && statusFilters.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary-200 bg-primary-50 px-4 py-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-primary">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {agencyHideCompleted
                ? "ซ่อนรายการที่เสนอ อ.ก.ค.ศ. แล้วโดยอัตโนมัติ"
                : "กำลังแสดงรายการทั้งหมด (รวมรายการที่เสนอ อ.ก.ค.ศ.)"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setAgencyHideCompleted((prev) => !prev);
              setPage(1);
            }}
            aria-pressed={!agencyHideCompleted}
            className="rounded-xl border border-primary-200 bg-white px-3.5 py-1.5 font-bold text-primary hover:bg-primary hover:text-white transition-colors"
          >
            {agencyHideCompleted ? "แสดงทั้งหมด" : "ซ่อนรายการเสร็จสิ้น"}
          </button>
        </div>
      )}

      {/* Active Drafts Section (AGENCY & OTEPC Clerks) */}
      {canAccessDrafts &&
        drafts.length > 0 &&
        (statusFilters.length === 0 || statusFilters.includes("ORDER_DRAFT")) && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center rounded-lg border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                  บันทึกร่าง
                </span>
                <h2 className="text-sm font-bold text-slate-800">
                  รายการที่ยังไม่ยืนยันเข้าระบบ ({drafts.length} รายการ)
                </h2>
              </div>
              <span className="text-xs text-slate-500">
                คลิกเพื่อกลับไปแก้ไขและยืนยันข้อมูล
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
              {drafts.map((draft) => (
                <div
                  key={draft.id}
                  className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:border-primary-200 transition-all flex flex-col justify-between gap-4"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-700 font-mono">
                        {draft.bookNoMission || draft.bookNoMoe || "ยังไม่ระบุเลขหนังสือ"}
                      </span>
                      <span className="inline-flex items-center rounded-lg border border-slate-300 bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                        บันทึกร่าง
                      </span>
                    </div>
                    <div>
                      {draft.unit?.unitName && (
                        <p className="text-xs font-semibold text-primary mb-1 truncate">
                          {draft.unit.shortName ? `${draft.unit.shortName} · ` : ""}
                          {draft.unit.unitName}
                        </p>
                      )}
                      <h3 className="text-base font-bold text-slate-900 leading-snug line-clamp-2 min-h-[2.75rem]">
                        {draft.summarySubject || "(ฉบับร่าง — ยังไม่ระบุเรื่อง)"}
                      </h3>
                    </div>
                    <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-xs">
                      <div>
                        <p className="font-semibold text-slate-500">ประเภท / ชุดคำสั่ง</p>
                        <p className="font-bold text-slate-700 truncate">
                          {draft.orderType || "ยังไม่ระบุ"} ({draft.setCount} ชุด • {draft.totalPersons} ราย)
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-500">แก้ไขล่าสุด</p>
                        <p className="font-bold text-slate-700">
                          {draft.updatedAt ? formatThaiDate(draft.updatedAt) : "—"}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <Link
                      href={`/orders/new?draftId=${draft.id}`}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary-50 border border-primary-200 px-3 py-2 text-xs font-bold text-primary hover:bg-primary hover:text-white transition-colors"
                    >
                      แก้ไขร่าง / ส่ง{getDocumentCategoryTerm(draft.documentCategory, documentCategories)}
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDraftToDelete(draft)}
                      title="ลบรายการร่าง"
                      aria-label="ลบรายการร่าง"
                      className="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-rose-50 p-2 text-rose-600 hover:bg-rose-100 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      {/* Grid Content */}
      {loading ? (
        canSwitchViewMode && viewMode === "table" ? (
          <SkeletonTable rows={8} />
        ) : (
          <SkeletonOrderCardGrid count={6} />
        )
      ) : statusFilters.length === 1 && statusFilters[0] === "ORDER_DRAFT" && drafts.length === 0 ? (
        <EmptyState icon={Inbox} title="ไม่พบรายการบันทึกร่าง" description="ยังไม่มีแบบฟอร์มที่บันทึกร่างค้างไว้" action={<button type="button" onClick={clearFilters} className="px-6 py-3 bg-primary text-white rounded-xl font-bold text-xs tracking-wider hover:bg-primary-700 transition-colors">แสดงทั้งหมด</button>} className="bg-white rounded-2xl border border-slate-200 shadow-sm" />
      ) : statusFilters.length === 1 && statusFilters[0] === "ORDER_DRAFT" ? null : orders.length === 0 && drafts.length === 0 ? (
        <EmptyState icon={Inbox} title="ไม่พบรายการคำสั่ง" description="ไม่พบรายการที่ตรงตามเงื่อนไขการค้นหา" action={<button type="button" onClick={clearFilters} className="px-6 py-3 bg-primary text-white rounded-xl font-bold text-xs tracking-wider hover:bg-primary-700 transition-colors">ล้างตัวกรอง</button>} className="bg-white rounded-2xl border border-slate-200 shadow-sm" />
      ) : orders.length === 0 ? null : canSwitchViewMode && viewMode === "table" ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1040px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                  <th className="py-3.5 px-4 whitespace-nowrap">รหัสติดตาม</th>
                  <th className="py-3.5 px-4">เรื่อง</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">หน่วยงาน</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">เลขที่ / วันที่ (หนังสือนำส่ง)</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">รูปแบบเอกสาร / ประเภท</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">เลขที่ / วันที่ (ออกคำสั่ง)</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">สถานะ</th>
                  {!isAgency && (
                    <th className="py-3.5 px-4 whitespace-nowrap">ผู้รับผิดชอบ / การดำเนินการ</th>
                  )}
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">ดู</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {orders.map((order) => {
                  const parsed = parseOrderData(order.data);
                  const bookNoMoe = parsed.bookNoMoe || order.bookNoMoe || "";
                  const dateMoe = parsed.dateMoe || order.dateMoe || "";
                  const receivedAt =
                    order.statusHistory?.find((h) => h.toStatus === "RECEIVED")?.createdAt || null;
                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-primary-50/40 transition-colors group"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap align-top">
                        <Link
                          href={`/orders/${order.id}`}
                          className="inline-block font-bold bg-primary-50 text-primary border border-primary-200 px-2.5 py-1 rounded-full font-mono tracking-tight hover:bg-primary hover:text-white transition-colors"
                        >
                          {order.orderCode}
                        </Link>
                      </td>
                      <td className="py-3.5 px-4 align-top max-w-xs">
                        <Link
                          href={`/orders/${order.id}`}
                          className="font-bold text-slate-900 group-hover:text-primary transition-colors line-clamp-2"
                        >
                          {order.subject}
                        </Link>
                        {receivedAt && (
                          <p className="text-[11px] font-medium text-slate-500 mt-1">
                            รับเข้าระบบ: {formatThaiDate(receivedAt)}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-700 whitespace-nowrap align-top">
                        {order.unit?.shortName || order.unit?.unitName || order.unitName || "—"}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-700 whitespace-nowrap align-top">
                        {bookNoMoe || "—"}
                        {dateMoe ? ` (${formatThaiDate(dateMoe)})` : ""}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-700 whitespace-nowrap align-top">
                        {[
                          getDocumentCategoryTerm(order.documentCategory, documentCategories),
                          order.orderType,
                        ].filter(Boolean).join(" · ") || "—"}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-700 whitespace-nowrap align-top">
                        {order.orderNo || "—"}
                        {order.orderDate ? ` (${formatThaiDate(order.orderDate)})` : ""}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap align-top">
                        <span
                          className={cn(
                            "inline-block px-2.5 py-1 rounded-lg text-xs font-bold",
                            order.status === "PROPOSED"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : order.status === "DRAFT"
                                ? "bg-amber-50 text-amber-800 border border-amber-200"
                                : "bg-primary-50 text-primary border border-primary-200",
                          )}
                        >
                          {STATUS_LABELS[order.status as OrderStatus]}
                        </span>
                      </td>
                      {!isAgency && (
                        <td className="py-3.5 px-4 whitespace-nowrap align-top">
                          {order.status === "DRAFT" ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-bold">
                              <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
                              <span>ต้องยืนยันการลงทะเบียนรับหนังสือ</span>
                            </span>
                          ) : (
                            <span className="font-semibold text-slate-600">
                              {order.assignedTo?.fullname || "ยังไม่ได้มอบหมาย"}
                            </span>
                          )}
                        </td>
                      )}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap align-top">
                        <Link
                          href={`/orders/${order.id}`}
                          aria-label={`เปิดดู ${order.orderCode}`}
                          className="inline-flex w-8 h-8 rounded-full bg-slate-50 items-center justify-center text-slate-400 group-hover:bg-primary group-hover:text-white transition-colors"
                        >
                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {orders.map((order, idx) => {
            const parsed = parseOrderData(order.data);
            const bookNoMoe = parsed.bookNoMoe || order.bookNoMoe || "";
            const dateMoe = parsed.dateMoe || order.dateMoe || "";
            const receivedAt =
              order.statusHistory?.find((h) => h.toStatus === "RECEIVED")?.createdAt || null;
            return (
              <Link
                key={order.id}
                href={`/orders/${order.id}`}
                style={{ contentVisibility: "auto" }}
                className={cn(
                  "doc-card group block p-6 rounded-2xl border border-slate-200 shadow-sm transition-all duration-200 ease-out hover:-translate-y-1 hover:border-primary-300 hover:shadow-lg hover:shadow-primary/10 active:translate-y-0 active:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 motion-reduce:hover:translate-y-0",
                  idx < 10 ? `stagger-${(idx % 5) + 1}` : "animate-in",
                  STATUS_SEMANTIC[order.status],
                )}
              >
                <div className="space-y-5">
                  <div className="flex justify-between items-start gap-2">
                    <span className="text-xs font-bold bg-primary-50 text-primary border border-primary-200 px-3 py-1 rounded-full font-mono tracking-tight"> {order.orderCode} </span>
                    <span
                      className={cn(
                        "px-3 py-1 rounded-lg text-xs font-bold",
                        order.status === "PROPOSED"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : order.status === "DRAFT"
                            ? "bg-amber-50 text-amber-800 border border-amber-200"
                            : "bg-primary-50 text-primary border border-primary-200",
                      )}
                    >
                      {STATUS_LABELS[order.status as OrderStatus]}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 leading-snug line-clamp-2 min-h-[2.75rem] group-hover:text-primary transition-colors"> {order.subject} </h3>
                  <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-slate-500">หน่วยงาน</p>
                      <p className="text-xs font-bold text-slate-700 truncate">
                        {order.unit?.shortName || order.unit?.unitName || order.unitName || "—"}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-slate-500">เลขที่ / วันที่ (หนังสือนำส่ง)</p>
                      <p className="text-xs font-bold text-slate-700 truncate">
                        {bookNoMoe || "—"}
                        {dateMoe ? ` (${formatThaiDate(dateMoe)})` : ""}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-slate-500">รูปแบบเอกสาร / ประเภท</p>
                      <p className="text-xs font-bold text-slate-700 truncate">
                        {[
                          getDocumentCategoryTerm(order.documentCategory, documentCategories),
                          order.orderType,
                        ].filter(Boolean).join(" · ") || "—"}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-slate-500">เลขที่ / วันที่ (ออกคำสั่ง)</p>
                      <p className="text-xs font-bold text-slate-700 truncate">
                        {order.orderNo || "—"}
                        {order.orderDate ? ` (${formatThaiDate(order.orderDate)})` : ""}
                      </p>
                    </div>
                    {receivedAt && (
                      <div className="col-span-2 space-y-1">
                        <p className="text-xs font-semibold text-slate-500">วันที่รับเข้าสู่ระบบ</p>
                        <p className="text-xs font-bold text-slate-700">{formatThaiDate(receivedAt)}</p>
                      </div>
                    )}
                  </div>
                  <div className={cn("flex items-center pt-3", isAgency ? "justify-end" : "justify-between")}>
                    {!isAgency && (
                      order.status === "DRAFT" ? (
                        <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800">
                          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                          <span className="text-xs font-bold">
                            ต้องยืนยันการลงทะเบียนรับหนังสือ
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-primary-50 text-primary border border-primary-200 flex items-center justify-center text-xs font-bold">
                            {order.assignedTo?.fullname?.[0] || "?"}
                          </div>
                          <span className="text-xs font-semibold text-slate-600">
                            {order.assignedTo?.fullname || "ยังไม่ได้มอบหมาย"}
                          </span>
                        </div>
                      )
                    )}
                    <div className="w-9 h-9 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 transition-all duration-200 group-hover:bg-primary group-hover:text-white group-hover:scale-105 group-hover:shadow-sm">
                      <ChevronRight className="w-5 h-5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Phase 22.3: Accessible Pagination Bar */}
      {orders.length > 0 && !(statusFilters.length === 1 && statusFilters[0] === "ORDER_DRAFT") && (() => {
        const range = calculatePageRange(
          pagination.page,
          pagination.pageSize,
          pagination.total,
        );
        const pageWindow = getPageWindow(range.page, range.totalPages);
        return (
          <nav
            aria-label="การแบ่งหน้ารายการคำสั่ง"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm"
          >
            <p className="text-xs font-semibold text-slate-600">
              แสดง {range.start}–{range.end} จาก {range.total} รายการ
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="orders-page-size"
                  className="text-xs font-semibold text-slate-500 whitespace-nowrap"
                >
                  ต่อหน้า
                </label>
                <select
                  id="orders-page-size"
                  aria-label="จำนวนรายการต่อหน้า"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="h-9 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-700 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  {ORDER_PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="หน้าก่อนหน้า"
                  disabled={range.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-600 hover:border-primary-200 hover:bg-primary-50 hover:text-primary transition-colors disabled:opacity-40 disabled:pointer-events-none"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>

                {pageWindow.map((item, idx) =>
                  item === "ellipsis" ? (
                    <span
                      key={`ellipsis-${idx}`}
                      aria-hidden="true"
                      className="inline-flex h-9 w-7 items-center justify-center text-xs font-bold text-slate-400"
                    >
                      …
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      aria-label={`หน้า ${item}`}
                      aria-current={item === range.page ? "page" : undefined}
                      onClick={() => setPage(item)}
                      className={cn(
                        "inline-flex h-9 min-w-9 px-2.5 items-center justify-center rounded-xl text-xs font-bold transition-colors border",
                        item === range.page
                          ? "border-primary bg-primary text-white shadow-xs hover:bg-primary-700"
                          : "border-slate-300 bg-white text-slate-700 hover:border-primary-200 hover:bg-primary-50 hover:text-primary",
                      )}
                    >
                      {item}
                    </button>
                  ),
                )}

                <button
                  type="button"
                  aria-label="หน้าถัดไป"
                  disabled={range.page >= range.totalPages}
                  onClick={() => setPage((p) => Math.min(range.totalPages, p + 1))}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-600 hover:border-primary-200 hover:bg-primary-50 hover:text-primary transition-colors disabled:opacity-40 disabled:pointer-events-none"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </nav>
        );
      })()}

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
