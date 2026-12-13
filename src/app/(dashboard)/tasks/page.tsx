"use client";

import dynamic from "next/dynamic";
import { useToast } from "@/hooks/use-toast";
import { SOCKET_EVENTS, useSocket } from "@/hooks/use-socket";
import { STATUS_LABELS } from "@/lib/constants/statuses";
import { cn, disabledCls, focusRing } from "@/lib/utils";
import {
  getOtherAttachmentTokens,
  parseOrderData,
  parseWitthayatanaItems,
} from "@/lib/utils/order-detail-parser";
import {
  buildOrderTypeOptions,
  countByDocumentCategory,
  matchesTaskFilters,
  normalizeDocumentCategory,
  type CategoryFilter,
} from "@/lib/utils/task-filters";
import { formatThaiDate, formatThaiDateTime } from "@/lib/utils/thai-date";
import type { DocumentCategory, OrderStatus } from "@/types/enums";
import {
  AlertCircle,
  ArrowRight,
  Award,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Eye,
  FileText,
  Filter,
  History,
  Inbox,
  Loader2,
  MessageSquarePlus,
  Paperclip,
  Play,
  Tag,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

const OrderDocumentViewer = dynamic(
  () =>
    import("@/components/OrderDocumentViewer").then(
      (mod) => mod.OrderDocumentViewer,
    ),
  { ssr: false },
);

type TaskOrderStatus = OrderStatus | "ASSIGNED";

interface TaskOrder {
  id: string;
  orderCode: string;
  unitId: string;
  unit?: { id: string; unitName: string; shortName?: string };
  documentCategory: DocumentCategory;
  orderType: string;
  orderNo?: string;
  orderDate?: string;
  subject: string;
  status: TaskOrderStatus;
  data?: string;
  witthayatanaDetails?: string;
  criteriaCircular?: string;
  personCount?: number;
  mainFileToken?: string | null;
  attachmentTokens?: string[];
  assignedToId?: string | null;
  updatedAt: string;
  createdAt: string;
}

const ACTIVE_STATUS_SET: ReadonlySet<TaskOrderStatus> = new Set([
  "AUDITING",
  "AUDIT_FINISHED",
  "REQUESTING_INFO",
  "INFO_RECEIVED",
  "WAITING_APPROVAL",
]);

const CATEGORY_TABS: ReadonlyArray<{ key: CategoryFilter; label: string }> = [
  { key: "ALL", label: "ทั้งหมด" },
  { key: "ORDER", label: "คำสั่ง" },
  { key: "REQUEST", label: "คำขอ" },
  { key: "MEETING_MINUTES", label: "รายงานการประชุม" },
  { key: "OTHER", label: "อื่น ๆ" },
];

const CATEGORY_BADGES: Record<
  string,
  { label: string; className: string }
> = {
  ORDER: {
    label: "คำสั่ง",
    className: "bg-primary-50 text-primary border-primary-200",
  },
  REQUEST: {
    label: "คำขอ",
    className: "bg-sky-50 text-sky-800 border-sky-200",
  },
  MEETING_MINUTES: {
    label: "รายงานการประชุม",
    className: "bg-indigo-50 text-indigo-800 border-indigo-200",
  },
  OTHER: {
    label: "อื่น ๆ",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

const STATUS_BADGE_CLASS: Record<TaskOrderStatus, string> = {
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  RECEIVED: "bg-slate-100 text-slate-700 border-slate-200",
  ASSIGNED: "bg-rose-50 text-rose-700 border-rose-200",
  AUDITING: "bg-blue-50 text-blue-700 border-blue-200",
  AUDIT_FINISHED: "bg-cyan-50 text-cyan-800 border-cyan-200",
  REQUESTING_INFO: "bg-amber-50 text-amber-800 border-amber-200",
  INFO_RECEIVED: "bg-indigo-50 text-indigo-700 border-indigo-200",
  WAITING_APPROVAL: "bg-violet-50 text-violet-700 border-violet-200",
  PROPOSED: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

const NEXT_STATUS: Partial<
  Record<
    TaskOrderStatus,
    { key: OrderStatus; label: string; className: string }
  >
> = {
  AUDITING: {
    key: "AUDIT_FINISHED",
    label: "เสร็จสิ้นการตรวจสอบข้อมูล",
    className: "bg-primary text-white hover:bg-primary-700",
  },
  AUDIT_FINISHED: {
    key: "WAITING_APPROVAL",
    label: "เสนอความเห็นชอบ",
    className: "bg-violet-600 text-white hover:bg-violet-700",
  },
  INFO_RECEIVED: {
    key: "WAITING_APPROVAL",
    label: "เสนอความเห็นชอบ",
    className: "bg-violet-600 text-white hover:bg-violet-700",
  },
  WAITING_APPROVAL: {
    key: "PROPOSED",
    label: "เสนอ อ.ก.ค.ศ.",
    className: "bg-emerald-600 text-white hover:bg-emerald-700",
  },
};

function getStatusLabel(status: TaskOrderStatus): string {
  if (status === "ASSIGNED") return "มอบหมายงานแล้ว";
  return STATUS_LABELS[status] ?? status;
}

export default function TasksPage() {
  const { success, error } = useToast();
  const [tasks, setTasks] = useState<TaskOrder[]>([]);
  const [unassigned, setUnassigned] = useState<TaskOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("ALL");
  const [orderTypeFilter, setOrderTypeFilter] = useState<string>("ALL");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [viewerDoc, setViewerDoc] = useState<{
    token: string;
    title: string;
    subtitle: string;
    reloadKey: number;
  } | null>(null);

  const fetchTasks = useCallback(async () => {
    try {
      const res = await fetch("/api/tasks", { credentials: "include" });
      const data = await res.json();
      if (res.ok && data.success) {
        setTasks(Array.isArray(data.data) ? (data.data as TaskOrder[]) : []);
        setUnassigned(
          Array.isArray(data.unassigned)
            ? (data.unassigned as TaskOrder[])
            : [],
        );
      } else {
        error(
          "โหลดข้อมูลไม่สำเร็จ",
          data.message || "ไม่สามารถดึงรายการคำสั่งได้",
        );
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    void fetchTasks();
  }, [fetchTasks]);

  useSocket({
    [SOCKET_EVENTS.ORDER_CREATED]: () => {
      void fetchTasks();
    },
    [SOCKET_EVENTS.STATUS_CHANGED]: () => {
      void fetchTasks();
    },
    [SOCKET_EVENTS.TASK_ASSIGNED]: () => {
      void fetchTasks();
    },
  });

  const handleAcceptWork = async (orderId: string) => {
    setUpdatingId(orderId);
    try {
      const res = await fetch(`/api/tasks/${orderId}/accept`, {
        method: "POST",
        credentials: "include",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        success(
          "รับงานสำเร็จ",
          "เริ่มขั้นตอนการตรวจสอบข้อมูล พร้อมบันทึกเวลาปฏิบัติงาน",
        );
        await fetchTasks();
      } else {
        error("ไม่สามารถรับงานได้", data.message || "เกิดข้อผิดพลาด");
        if (res.status === 409) {
          await fetchTasks();
        }
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleUpdateStatus = async (
    orderId: string,
    newStatus: OrderStatus,
  ) => {
    setUpdatingId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}/status`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        success(
          "อัปเดตสถานะสำเร็จ",
          "บันทึกความคืบหน้าของคำสั่งเรียบร้อยแล้ว",
        );
        await fetchTasks();
      } else {
        error("อัปเดตไม่สำเร็จ", data.message || "เกิดข้อผิดพลาด");
        if (res.status === 409) {
          await fetchTasks();
        }
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setUpdatingId(null);
    }
  };

  const rawPendingTasks = useMemo(
    () => tasks.filter((t) => t.status === "ASSIGNED"),
    [tasks],
  );

  const rawActiveTasks = useMemo(
    () => tasks.filter((t) => ACTIVE_STATUS_SET.has(t.status)),
    [tasks],
  );

  const allScopedOrders = useMemo(
    () => [...rawPendingTasks, ...rawActiveTasks, ...unassigned],
    [rawPendingTasks, rawActiveTasks, unassigned],
  );

  const categoryCounts = useMemo(
    () => countByDocumentCategory(allScopedOrders),
    [allScopedOrders],
  );

  const showOrderTypeBar =
    categoryFilter === "ALL" || categoryFilter === "ORDER";

  const categoryMatchedOrders = useMemo(() => {
    if (categoryFilter === "ALL") return allScopedOrders;
    return allScopedOrders.filter(
      (o) => normalizeDocumentCategory(o.documentCategory) === categoryFilter,
    );
  }, [allScopedOrders, categoryFilter]);

  const orderTypeOptions = useMemo(
    () => buildOrderTypeOptions(categoryMatchedOrders),
    [categoryMatchedOrders],
  );

  const matchesFilters = useCallback(
    (order: TaskOrder) => matchesTaskFilters(order, categoryFilter, orderTypeFilter),
    [categoryFilter, orderTypeFilter],
  );

  const pendingTasks = useMemo(
    () => rawPendingTasks.filter(matchesFilters),
    [rawPendingTasks, matchesFilters],
  );

  const activeTasks = useMemo(
    () => rawActiveTasks.filter(matchesFilters),
    [rawActiveTasks, matchesFilters],
  );

  const unassignedTasks = useMemo(
    () => unassigned.filter(matchesFilters),
    [unassigned, matchesFilters],
  );

  const handleCategoryChange = (nextCategory: CategoryFilter) => {
    setCategoryFilter(nextCategory);
    if (nextCategory !== "ALL" && nextCategory !== "ORDER") {
      setOrderTypeFilter("ALL");
    }
  };

  const toggleCardExpanded = useCallback((orderId: string) => {
    setExpandedIds((prev) => ({ ...prev, [orderId]: !prev[orderId] }));
  }, []);

  const visibleOrders = useMemo(
    () => [...pendingTasks, ...activeTasks, ...unassignedTasks],
    [pendingTasks, activeTasks, unassignedTasks],
  );

  const allVisibleExpanded =
    visibleOrders.length > 0 && visibleOrders.every((o) => Boolean(expandedIds[o.id]));

  const handleToggleAllCards = () => {
    if (visibleOrders.length === 0) return;
    const nextValue = !allVisibleExpanded;
    setExpandedIds((prev) => {
      const next = { ...prev };
      for (const order of visibleOrders) {
        next[order.id] = nextValue;
      }
      return next;
    });
  };

  const openDocumentViewer = (order: TaskOrder) => {
    if (!order.mainFileToken) return;
    setViewerDoc({
      token: order.mainFileToken,
      title: `ดูเอกสารคำสั่ง • ${order.orderCode}`,
      subtitle: order.subject,
      reloadKey: Date.now(),
    });
  };

  const renderCollapsibleCardDetails = (order: TaskOrder) => {
    if (!expandedIds[order.id]) return null;
    const parsed = parseOrderData(order.data);
    const otherTokens = getOtherAttachmentTokens(
      order.mainFileToken,
      order.attachmentTokens,
      parsed,
    );
    const witthayatanaItems = parseWitthayatanaItems(
      order.witthayatanaDetails,
      parsed,
    );
    const bookNoMoe = parsed.bookNoMoe || "";
    const dateMoe = parsed.dateMoe || "";
    const bookNoOtepc = parsed.bookNoOtepc || "";
    const bookNoMission = parsed.bookNoMission || "";
    const dateMission = parsed.dateMission || "";
    const personCount = order.personCount || Number(parsed.personCount) || 0;
    const orderNo = order.orderNo || parsed.orderNo || "—";
    const orderDate = order.orderDate || parsed.orderDate;

    return (
      <div
        id={`task-details-${order.id}`}
        className="mt-4 pt-4 border-t border-slate-200 space-y-4"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* ข้อมูลคำสั่ง */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <p className="text-xs font-bold text-slate-700">ข้อมูลคำสั่งและรายละเอียด</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-slate-500 font-medium">เลขที่คำสั่ง</p>
                <p className="font-bold text-slate-900 mt-0.5">{orderNo}</p>
              </div>
              <div>
                <p className="text-slate-500 font-medium">วันที่ออกคำสั่ง</p>
                <p className="font-bold text-slate-900 mt-0.5">
                  {orderDate ? formatThaiDate(orderDate) : "—"}
                </p>
              </div>
              <div>
                <p className="text-slate-500 font-medium">หน่วยงานที่ออกคำสั่ง</p>
                <p className="font-bold text-slate-900 mt-0.5">
                  {order.unit?.unitName || "ไม่ระบุหน่วยงาน"}
                </p>
              </div>
              <div>
                <p className="text-slate-500 font-medium">จำนวน (ราย)</p>
                <p className="font-bold text-primary mt-0.5">
                  {personCount > 0 ? `${personCount.toLocaleString("th-TH")} ราย` : "—"}
                </p>
              </div>
            </div>

            {witthayatanaItems.length > 0 && (
              <div className="pt-2 border-t border-slate-200/80 space-y-1.5">
                <p className="text-xs font-bold text-primary">รายการตำแหน่ง / วิทยฐานะ</p>
                <div className="flex flex-wrap gap-1.5">
                  {witthayatanaItems.map((item, idx) => (
                    <span
                      key={`${order.id}-w-${idx}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-primary-200 text-xs font-semibold text-slate-800"
                    >
                      <span>{item.positionTitle || "—"}</span>
                      {item.academicStanding && (
                        <span className="text-primary">({item.academicStanding})</span>
                      )}
                      <span>{item.personCount ?? 1} ราย</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ข้อมูลทะเบียนหนังสือรับ */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <p className="text-xs font-bold text-slate-700">ข้อมูลทะเบียนหนังสือรับ (CLERK / หน่วยงาน)</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-slate-500 font-medium">ที่ ศธ</p>
                <p className="font-bold text-slate-900 mt-0.5">{bookNoMoe || "—"}</p>
              </div>
              <div>
                <p className="text-slate-500 font-medium">ลงวันที่ (หนังสือ ศธ)</p>
                <p className="font-bold text-slate-900 mt-0.5">
                  {dateMoe ? formatThaiDate(dateMoe) : "—"}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-slate-500 font-medium">เลขรับ ก.ค.ศ.</p>
                <p className="font-bold text-slate-900 mt-0.5">{bookNoOtepc || "—"}</p>
              </div>
              <div>
                <p className="text-slate-500 font-medium">เลขรับ ภต.</p>
                <p className="font-bold text-slate-900 mt-0.5">{bookNoMission || "—"}</p>
              </div>
              <div>
                <p className="text-slate-500 font-medium">ลงวันที่ (รับ ภต.)</p>
                <p className="font-bold text-slate-900 mt-0.5">
                  {dateMission ? formatThaiDate(dateMission) : "—"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* เอกสารคำสั่งหลัก & เอกสารแนบอื่น ๆ */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold text-slate-700">
              เอกสารในระบบ (ไฟล์คำสั่งหลักและเอกสารแนบ)
            </span>
            {order.mainFileToken ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openDocumentViewer(order)}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-700 transition-colors",
                    focusRing,
                  )}
                >
                  <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>ดูเอกสาร</span>
                </button>
                <a
                  href={`/api/files/download/${encodeURIComponent(order.mainFileToken)}`}
                  download
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 hover:text-primary transition-colors",
                    focusRing,
                  )}
                >
                  <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>ดาวน์โหลดไฟล์คำสั่งหลัก</span>
                </a>
              </div>
            ) : (
              <span className="text-xs text-slate-500">ไม่พบไฟล์คำสั่งหลัก</span>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-2">
            <p className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
              <Paperclip className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span>เอกสารแนบอื่น ๆ (ดาวน์โหลดเท่านั้น)</span>
            </p>
            {otherTokens.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {otherTokens.map((token, idx) => (
                  <a
                    key={token}
                    href={`/api/files/download/${encodeURIComponent(token)}`}
                    download
                    className={cn(
                      "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-xs font-bold hover:bg-slate-100 hover:border-slate-300 transition-colors",
                      focusRing,
                    )}
                  >
                    <Download className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                    <span>ดาวน์โหลดเอกสารแนบ #{idx + 1}</span>
                  </a>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">ไม่มีเอกสารแนบเพิ่มเติม</p>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderOrderMetaBadges = (order: TaskOrder) => {
    const category = normalizeDocumentCategory(order.documentCategory);
    const catBadge = CATEGORY_BADGES[category] ?? {
      label: order.orderType?.trim() || category,
      className: "bg-slate-100 text-slate-700 border-slate-200",
    };
    const orderTypeName = order.orderType?.trim();
    const isWitthayatana = orderTypeName === "วิทยฐานะ";

    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="px-2.5 py-1 bg-slate-100 text-slate-800 border border-slate-200 rounded-lg text-xs font-bold font-mono tracking-tight">
          {order.orderCode}
        </span>
        <span
          className={cn(
            "px-2.5 py-1 rounded-lg text-xs font-bold border",
            catBadge.className,
          )}
        >
          {catBadge.label}
        </span>
        {orderTypeName && (
          <span
            className={cn(
              "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border",
              isWitthayatana
                ? "border-primary bg-primary-50 text-primary"
                : "border-slate-200 bg-slate-50 text-slate-700",
            )}
          >
            {isWitthayatana && (
              <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            {orderTypeName}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="animate-in space-y-8 pb-20">
      {/* Header Area */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-primary-50 text-primary border border-primary-200 rounded-2xl flex items-center justify-center shadow-sm">
            <FileText className="w-7 h-7" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-3xl font-bold font-display text-slate-900 tracking-tight">
              ตรวจสอบคำสั่ง
            </h1>
            <p className="text-slate-600 text-sm font-medium mt-0.5">
              รายการคำสั่งที่ได้รับมอบหมาย งานที่อยู่ระหว่างตรวจสอบ
              และรายการรอมอบหมายในกลุ่ม
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {rawPendingTasks.length > 0 && (
            <div className="flex items-center gap-2 px-4 py-2 bg-rose-50 text-rose-700 rounded-xl border border-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="text-xs font-bold">
                รอรับงาน {rawPendingTasks.length} รายการ
              </span>
            </div>
          )}
          <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-200">
            <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="text-xs font-bold">
              กำลังปฏิบัติงาน {rawActiveTasks.length} รายการ
            </span>
          </div>
        </div>
      </div>

      {/* Filter Bars */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        {/* Filter 1: รูปแบบเอกสาร / หนังสือราชการ */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 tracking-wider">
              <Filter className="w-4 h-4 text-primary" aria-hidden="true" />
              <span>รูปแบบเอกสาร / หนังสือราชการ</span>
            </div>
            {visibleOrders.length > 0 && (
              <button
                type="button"
                onClick={handleToggleAllCards}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors",
                  focusRing,
                )}
              >
                {allVisibleExpanded ? (
                  <>
                    <ChevronUp className="w-4 h-4 text-slate-500" aria-hidden="true" />
                    <span>ย่อรายละเอียดทั้งหมด</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-4 h-4 text-slate-500" aria-hidden="true" />
                    <span>ขยายรายละเอียดทั้งหมด</span>
                  </>
                )}
              </button>
            )}
          </div>
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="กรองตามรูปแบบเอกสาร"
          >
            {CATEGORY_TABS.map((tab) => {
              const isActive = categoryFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handleCategoryChange(tab.key)}
                  className={cn(
                    "inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors",
                    focusRing,
                    isActive
                      ? "bg-primary text-white border-primary hover:bg-primary-700"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300",
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded-md text-xs font-bold",
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-slate-600",
                    )}
                  >
                    {categoryCounts[tab.key]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Filter 2: ประเภทของคำสั่ง */}
        {showOrderTypeBar && (
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 tracking-wider">
              <Tag className="w-4 h-4 text-primary" aria-hidden="true" />
              <span>ประเภทของคำสั่ง</span>
            </div>
            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="กรองตามประเภทของคำสั่ง"
            >
              <button
                type="button"
                aria-pressed={orderTypeFilter === "ALL"}
                onClick={() => setOrderTypeFilter("ALL")}
                className={cn(
                  "inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors",
                  focusRing,
                  orderTypeFilter === "ALL"
                    ? "bg-primary text-white border-primary hover:bg-primary-700"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300",
                )}
              >
                <span>ทั้งหมด</span>
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded-md text-xs font-bold",
                    orderTypeFilter === "ALL"
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600",
                  )}
                >
                  {categoryMatchedOrders.length}
                </span>
              </button>

              {orderTypeOptions.map((option) => {
                const isActive = orderTypeFilter === option.name;
                return (
                  <button
                    key={option.name}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setOrderTypeFilter(option.name)}
                    className={cn(
                      "inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors",
                      focusRing,
                      isActive
                        ? "bg-primary text-white border-primary hover:bg-primary-700"
                        : option.isWitthayatana
                          ? "border-primary bg-primary-50 text-primary hover:bg-primary-100"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300",
                    )}
                  >
                    {option.isWitthayatana && (
                      <Award
                        className="w-3.5 h-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span>{option.name}</span>
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded-md text-xs font-bold",
                        isActive
                          ? "bg-white/20 text-white"
                          : option.isWitthayatana
                            ? "bg-white text-primary border border-primary-200"
                            : "bg-slate-100 text-slate-600",
                      )}
                    >
                      {option.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Section A: งานใหม่ที่ได้รับมอบหมาย (status === "ASSIGNED") */}
      {pendingTasks.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-sm font-bold text-slate-700 tracking-wider flex items-center gap-2">
            <AlertCircle
              className="w-4 h-4 text-rose-600 shrink-0"
              aria-hidden="true"
            />
            <span>งานใหม่ที่ได้รับมอบหมาย ({pendingTasks.length})</span>
          </h2>
          <div className="grid grid-cols-1 gap-4">
            {pendingTasks.map((task) => {
              const isUpdating = updatingId === task.id;
              const isExpanded = Boolean(expandedIds[task.id]);
              return (
                <div
                  key={task.id}
                  className="bg-white border-2 border-rose-200 rounded-2xl p-6 shadow-sm hover:border-rose-300 transition-colors"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="flex-1 min-w-0 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-1 bg-rose-50 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold">
                          {getStatusLabel(task.status)}
                        </span>
                        {renderOrderMetaBadges(task)}
                      </div>

                      <h3 className="text-lg font-bold text-slate-900">
                        {task.subject}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Building2
                            className="w-4 h-4 text-slate-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{task.unit?.unitName || "ไม่ระบุหน่วยงาน"}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar
                            className="w-4 h-4 text-slate-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            มอบหมายเมื่อ: {formatThaiDateTime(task.updatedAt)}
                          </span>
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-controls={`task-details-${task.id}`}
                        onClick={() => toggleCardExpanded(task.id)}
                        className={cn(
                          "inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 font-bold text-xs transition-colors",
                          focusRing,
                        )}
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>{isExpanded ? "ย่อข้อมูล" : "ดูข้อมูลการ์ด"}</span>
                      </button>

                      {task.mainFileToken && (
                        <button
                          type="button"
                          onClick={() => openDocumentViewer(task)}
                          className={cn(
                            "inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-primary-200 bg-primary-50 text-primary hover:bg-primary-100 font-bold text-xs transition-colors",
                            focusRing,
                          )}
                        >
                          <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>ดูเอกสาร</span>
                        </button>
                      )}

                      <Link
                        href={`/orders/${task.id}`}
                        className={cn(
                          "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300 font-bold text-xs transition-colors",
                          focusRing,
                        )}
                      >
                        <span>เปิดดูรายละเอียด</span>
                      </Link>
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => handleAcceptWork(task.id)}
                        className={cn(
                          "inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-rose-600 text-white rounded-xl font-bold text-xs hover:bg-rose-700 shadow-sm transition-colors",
                          focusRing,
                          disabledCls,
                        )}
                      >
                        {isUpdating ? (
                          <Loader2
                            className="w-4 h-4 animate-spin shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <Play
                            className="w-4 h-4 fill-current shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span>กดเพื่อรับงาน</span>
                      </button>
                    </div>
                  </div>
                  {renderCollapsibleCardDetails(task)}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Section B: งานที่อยู่ระหว่างตรวจสอบ */}
      <section className="space-y-4">
        <h2 className="text-sm font-bold text-slate-700 tracking-wider flex items-center gap-2">
          <History
            className="w-4 h-4 text-primary shrink-0"
            aria-hidden="true"
          />
          <span>งานที่อยู่ระหว่างตรวจสอบ ({activeTasks.length})</span>
        </h2>

        {loading ? (
          <div className="py-20 text-center">
            <Loader2
              className="w-10 h-10 animate-spin mx-auto text-primary-300"
              aria-hidden="true"
            />
          </div>
        ) : activeTasks.length === 0 ? (
          <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl py-16 text-center space-y-3">
            <div className="w-16 h-16 bg-white rounded-2xl border border-slate-200 flex items-center justify-center mx-auto shadow-sm">
              <CheckCircle2
                className="w-8 h-8 text-slate-300"
                aria-hidden="true"
              />
            </div>
            <p className="text-slate-600 font-bold text-sm">
              {rawActiveTasks.length === 0
                ? "ยังไม่มีงานที่อยู่ระหว่างตรวจสอบในมือ"
                : "ไม่พบงานที่ตรงกับตัวกรองที่เลือก"}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {activeTasks.map((task) => {
              const next = NEXT_STATUS[task.status];
              const isUpdating = updatingId === task.id;
              const isRequestingInfo = task.status === "REQUESTING_INFO";
              const isExpanded = Boolean(expandedIds[task.id]);

              return (
                <div
                  key={task.id}
                  className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:border-primary-200 transition-colors"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="flex-1 min-w-0 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {renderOrderMetaBadges(task)}
                        <span
                          className={cn(
                            "px-2.5 py-1 rounded-lg text-xs font-bold border",
                            STATUS_BADGE_CLASS[task.status],
                          )}
                        >
                          {getStatusLabel(task.status)}
                        </span>
                        {isRequestingInfo && (
                          <span className="px-2.5 py-1 rounded-lg text-xs font-bold border bg-amber-100 text-amber-900 border-amber-300">
                            รอหน่วยงานตอบกลับ
                          </span>
                        )}
                      </div>

                      <h3 className="text-base font-bold text-slate-900 line-clamp-2">
                        {task.subject}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Building2
                            className="w-4 h-4 text-slate-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{task.unit?.unitName || "ไม่ระบุหน่วยงาน"}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar
                            className="w-4 h-4 text-slate-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            อัปเดตล่าสุด: {formatThaiDateTime(task.updatedAt)}
                          </span>
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-controls={`task-details-${task.id}`}
                        onClick={() => toggleCardExpanded(task.id)}
                        className={cn(
                          "inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 font-bold text-xs transition-colors",
                          focusRing,
                        )}
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>{isExpanded ? "ย่อข้อมูล" : "ดูข้อมูลการ์ด"}</span>
                      </button>

                      {task.mainFileToken && (
                        <button
                          type="button"
                          onClick={() => openDocumentViewer(task)}
                          className={cn(
                            "inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-primary-200 bg-primary-50 text-primary hover:bg-primary-100 font-bold text-xs transition-colors",
                            focusRing,
                          )}
                        >
                          <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>ดูเอกสาร</span>
                        </button>
                      )}

                      <Link
                        href={`/orders/${task.id}`}
                        className={cn(
                          "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300 font-bold text-xs transition-colors",
                          focusRing,
                        )}
                      >
                        <span>หน้าตรวจสอบคำสั่ง</span>
                      </Link>

                      <Link
                        href={`/orders/${task.id}#info-request`}
                        className={cn(
                          "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 font-bold text-xs transition-colors",
                          focusRing,
                        )}
                      >
                        <MessageSquarePlus
                          className="w-4 h-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>ขอข้อมูลเพิ่มเติม</span>
                      </Link>

                      {next && (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleUpdateStatus(task.id, next.key)}
                          className={cn(
                            "inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs shadow-sm transition-colors",
                            focusRing,
                            disabledCls,
                            next.className,
                          )}
                        >
                          {isUpdating ? (
                            <Loader2
                              className="w-4 h-4 animate-spin shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <ArrowRight
                              className="w-4 h-4 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span>{next.label}</span>
                        </button>
                      )}
                    </div>
                  </div>
                  {renderCollapsibleCardDetails(task)}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section C: รายการคำสั่งในกลุ่มที่รอหัวหน้ากลุ่มมอบหมาย (ดูข้อมูลอย่างเดียว) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-700 tracking-wider flex items-center gap-2">
            <Inbox
              className="w-4 h-4 text-slate-500 shrink-0"
              aria-hidden="true"
            />
            <span>
              รายการคำสั่งในกลุ่มที่รอหัวหน้ากลุ่มมอบหมาย (ดูข้อมูลอย่างเดียว) (
              {unassignedTasks.length})
            </span>
          </h2>
        </div>

        {loading ? (
          <div className="py-12 text-center">
            <Loader2
              className="w-8 h-8 animate-spin mx-auto text-slate-300"
              aria-hidden="true"
            />
          </div>
        ) : unassignedTasks.length === 0 ? (
          <div className="bg-slate-50 border border-dashed border-slate-200 rounded-2xl py-12 text-center space-y-2">
            <p className="text-slate-600 font-bold text-sm">
              {unassigned.length === 0
                ? "ไม่มีรายการคำสั่งในกลุ่มที่รอหัวหน้ากลุ่มมอบหมาย"
                : "ไม่พบรายการรอมอบหมายที่ตรงกับตัวกรองที่เลือก"}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {unassignedTasks.map((order) => {
              const isExpanded = Boolean(expandedIds[order.id]);
              return (
                <div
                  key={order.id}
                  className="bg-slate-50/70 rounded-2xl border border-slate-200 p-6"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="flex-1 min-w-0 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-1 rounded-lg text-xs font-bold border bg-amber-50 text-amber-800 border-amber-200">
                          รอหัวหน้ากลุ่มมอบหมาย (ดูข้อมูลเท่านั้น)
                        </span>
                        {renderOrderMetaBadges(order)}
                      </div>

                      <h3 className="text-base font-bold text-slate-900 line-clamp-2">
                        {order.subject}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Building2
                            className="w-4 h-4 text-slate-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{order.unit?.unitName || "ไม่ระบุหน่วยงาน"}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar
                            className="w-4 h-4 text-slate-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            ลงรับเมื่อ: {formatThaiDateTime(order.createdAt)}
                          </span>
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-controls={`task-details-${order.id}`}
                        onClick={() => toggleCardExpanded(order.id)}
                        className={cn(
                          "inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 font-bold text-xs transition-colors",
                          focusRing,
                        )}
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>{isExpanded ? "ย่อข้อมูล" : "ดูข้อมูลการ์ด"}</span>
                      </button>

                      {order.mainFileToken && (
                        <button
                          type="button"
                          onClick={() => openDocumentViewer(order)}
                          className={cn(
                            "inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-primary-200 bg-primary-50 text-primary hover:bg-primary-100 font-bold text-xs transition-colors",
                            focusRing,
                          )}
                        >
                          <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>ดูเอกสาร</span>
                        </button>
                      )}

                      <Link
                        href={`/orders/${order.id}`}
                        className={cn(
                          "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:border-slate-300 font-bold text-xs transition-colors",
                          focusRing,
                        )}
                      >
                        <span>ดูรายละเอียด</span>
                      </Link>
                    </div>
                  </div>
                  {renderCollapsibleCardDetails(order)}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {viewerDoc && (
        <OrderDocumentViewer
          mode="modal"
          fileToken={viewerDoc.token}
          title={viewerDoc.title}
          subtitle={viewerDoc.subtitle}
          reloadKey={viewerDoc.reloadKey}
          onClose={() => setViewerDoc(null)}
        />
      )}
    </div>
  );
}
