"use client";

import dynamic from "next/dynamic";
import {
  InfoRequestPanel,
  type InfoRequestRecord,
} from "@/components/InfoRequestPanel";
import {
  EMPTY_ORDER_ITEM_ROW,
  type OrderItemRow,
  OrderItemsPanel,
} from "@/components/OrderItemsPanel";
import { OrderNotesChat } from "@/components/OrderNotesChat";
import type { FileVersion } from "@/lib/utils/order-timeline";
import OrderProgress from "@/components/OrderProgress";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { FileUpload } from "@/components/ui/file-upload";
import { ThaiDatePicker } from "@/components/ui/thai-date-picker";
import { useToast } from "@/hooks/use-toast";
import { getDocumentCategoryTerm } from "@/lib/constants/document-categories";
import {
  PILOT_REQUEST_TYPES,
  applyRequestTypeToSubject,
} from "@/lib/constants/request-types";
import {
  type WitthayatanaConfigData,
  getWitthayatanaCriteriaCircular,
  isWitthayatanaOrder,
} from "@/lib/constants/witthayatana";
import { hasAnyRole, hasClerkPrivilege, hasRole } from "@/lib/constants/roles";
import { STATUS_LABELS } from "@/lib/constants/statuses";
import { cn } from "@/lib/utils";
import {
  getOtherAttachmentTokens,
  parseOrderData,
  parseWitthayatanaItems,
} from "@/lib/utils/order-detail-parser";
import {
  validateAgencyOrderEdit,
  validateReceiveOrder,
} from "@/lib/validation/order";
import { formatThaiDate } from "@/lib/utils/thai-date";
import { useAuthStore } from "@/stores/auth-store";
import type { DocumentCategory, OrderStatus, Role } from "@/types/enums";
import type { OrderListItem } from "@/types/order";
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Download,
  Eye,
  FileText,
  FolderOpen,
  Loader2,
  MapPin,
  Paperclip,
  Pencil,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const OrderDocumentViewer = dynamic(
  () =>
    import("@/components/OrderDocumentViewer").then(
      (mod) => mod.OrderDocumentViewer,
    ),
  { ssr: false },
);

const MAIN_FILE_EXTS = [".pdf"];
const ATTACHMENT_EXTS = [
  ".pdf",
  ".jpg",
  ".jpeg",
  ".png",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
];

type ExtendedOrderStatus = OrderStatus | "ASSIGNED";

interface HistoryItem {
  toStatus: OrderStatus | "ASSIGNED";
  createdAt: string;
  note?: string | null;
  changedByUser?: { fullname: string; role: string };
}

interface OrderNoteItem {
  id: string;
  content: string;
  isPrivate?: boolean;
  createdAt: string;
  author?: { id?: string; fullname?: string; role?: string };
}

interface OrderTypeOption {
  id: string;
  typeName: string;
  description?: string;
}

interface OrderDetail extends OrderListItem {
  batchId?: string | null;
  orderType?: string;
  orderTypeId?: string | null;
  bookNoMoe?: string | null;
  dateMoe?: string | null;
  bookNoOtepc?: string | null;
  dateOtepc?: string | null;
  bookNoMission?: string | null;
  dateMission?: string | null;
  statusHistory: HistoryItem[];
  mainFileToken?: string;
  attachmentTokens?: string[];
  data: string;
  witthayatanaDetails?: string;
  criteriaCircular?: string;
  personCount?: number;
  assignedToId?: string | null;
}

function toIsoDateOnly(val?: string | null): string {
  if (!val) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

export default function OrderDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { success, error } = useToast();
  const user = useAuthStore((s) => s.user);
  const canReceiveOrder =
    hasAnyRole(user, ["ADMIN", "HEAD", "STAFF"]) ||
    hasClerkPrivilege(user);
  const isAgency = user?.role === "AGENCY";

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [files, setFiles] = useState<FileVersion[]>([]);
  const [notes, setNotes] = useState<OrderNoteItem[]>([]);
  const [infoRequests, setInfoRequests] = useState<InfoRequestRecord[]>([]);
  const [accepting, setAccepting] = useState(false);
  const [orderTypes, setOrderTypes] = useState<OrderTypeOption[]>([]);
  const [witthayatanaConfig, setWitthayatanaConfig] = useState<WitthayatanaConfigData | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedCards, setExpandedCards] = useState({
    summary: true,
    registration: true,
    documents: true,
  });
  const [viewerOverride, setViewerOverride] = useState<boolean | null>(null);
  const [viewerLoadKey, setViewerLoadKey] = useState(0);
  const [showStatusConfirm, setShowStatusConfirm] = useState<OrderStatus | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [submittingInfo, setSubmittingInfo] = useState(false);
  const [bookNoOtepc, setBookNoOtepc] = useState("");
  const [bookNoMission, setBookNoMission] = useState("");
  const [dateMission, setDateMission] = useState(() => new Date().toISOString().slice(0, 10));
  const [receiveBatch, setReceiveBatch] = useState(true);
  const [receiveNote, setReceiveNote] = useState("");
  const [receiving, setReceiving] = useState(false);

  const [editForm, setEditForm] = useState({
    documentCategory: "ORDER" as DocumentCategory,
    orderNo: "",
    orderDate: "",
    subject: "",
    orderType: "",
    orderTypeId: "",
    witthayatanaItems: [{ ...EMPTY_ORDER_ITEM_ROW }] as OrderItemRow[],
    bookNoMoe: "",
    dateMoe: "",
    bookNoOtepc: "",
    bookNoMission: "",
    dateMission: "",
    mainFileToken: "",
    attachmentTokens: [] as string[],
    agencyNote: "",
  });

  const fetchHistory = useCallback(async <T,>(path: string, label: string, update: (items: T[]) => void) => {
    try {
      const res = await fetch(path, { credentials: "include" });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "กรุณาลองอีกครั้ง");
      update(Array.isArray(data.data) ? data.data : []);
    } catch (err) {
      update([]);
      error("โหลด" + label + "ไม่สำเร็จ", err instanceof Error ? err.message : "กรุณาลองอีกครั้ง");
    }
  }, [error]);

  const fetchNotes = useCallback(() => fetchHistory<OrderNoteItem>(`/api/orders/${id}/notes`, "ข้อความ", setNotes), [fetchHistory, id]);
  const fetchInfoRequests = useCallback(() => fetchHistory<InfoRequestRecord>(`/api/orders/${id}/info-requests`, "คำขอข้อมูล", setInfoRequests), [fetchHistory, id]);
  useEffect(() => {
    if (order?.id !== id) return;
    void fetchHistory<FileVersion>(`/api/files/history/${id}`, "ประวัติไฟล์", setFiles);
  }, [fetchHistory, id, order?.id, order?.mainFileToken]);

  useEffect(() => {
    if (loading || !order) return;
    const target = window.location.hash.slice(1);
    if (target === "receive-order" || target === "info-requests") {
      document.getElementById(target)?.scrollIntoView({ block: "start" });
    }
  }, [loading, order, infoRequests]);

  const fetchOrder = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/orders/${id}`, { credentials: "include" });
      const data = await res.json();
      if (data.success) {
        setOrder(data.data);
        if (typeof window !== "undefined" && window.location.hash === "#document-viewer") {
          setViewerOverride(true);
        }
      } else error("ไม่พบข้อมูล", "คำสั่งอาจถูกลบหรือไม่มีอยู่ในระบบ");
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setLoading(false);
    }
  }, [id, error]);

  useEffect(() => {
    fetchOrder();
    fetchNotes();
    fetchInfoRequests();
  }, [id, fetchOrder, fetchNotes, fetchInfoRequests]);

  const canAgencyEdit =
    isAgency && (order?.status === "DRAFT" || order?.status === "REQUESTING_INFO");
  const canAgencyDelete = isAgency && order?.status === "DRAFT";
  const isAgencyViewOnly = isAgency && Boolean(order) && !canAgencyEdit;
  const isAssignedStaff =
    hasRole(user, "STAFF") && Boolean(order?.assignedToId && order.assignedToId === user?.id);
  const isUnassignedStaffView =
    hasRole(user, "STAFF") &&
    !hasAnyRole(user, ["ADMIN", "HEAD", "CLERK"]) &&
    Boolean(order) &&
    !isAssignedStaff;

  const handleAcceptWork = async () => {
    if (!order) return;
    setAccepting(true);
    try {
      const res = await fetch(`/api/tasks/${order.id}/accept`, {
        method: "POST",
        credentials: "include",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        success("รับงานสำเร็จ", "เริ่มขั้นตอนการตรวจสอบข้อมูลเรียบร้อยแล้ว");
        await Promise.all([fetchOrder(), fetchInfoRequests()]);
      } else {
        error("ไม่สามารถรับงานได้", data.message || "เกิดข้อผิดพลาด");
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setAccepting(false);
    }
  };

  useEffect(() => {
    if (!canAgencyEdit) return;
    let active = true;
    const loadOrderTypes = async () => {
      try {
        const [res, wRes] = await Promise.all([
          fetch("/api/config/order-types", { credentials: "include" }),
          fetch("/api/config/witthayatana", { credentials: "include" }),
        ]);
        const [data, wData] = await Promise.all([res.json(), wRes.json()]);
        if (active && data.success) {
          setOrderTypes(Array.isArray(data.data) ? (data.data as OrderTypeOption[]) : []);
        }
        if (active && wData.success && wData.data) {
          setWitthayatanaConfig(wData.data as WitthayatanaConfigData);
        }
      } catch {
        if (active) error("โหลดประเภทคำสั่งไม่สำเร็จ", "ไม่สามารถดึงรายการประเภทคำสั่งได้");
      }
    };
    loadOrderTypes();
    return () => {
      active = false;
    };
  }, [canAgencyEdit, error]);

  const handleUpdateStatus = async (status: OrderStatus) => {
    try {
      const res = await fetch(`/api/orders/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (data.success) {
        success("อัปเดตสถานะสำเร็จ", `สถานะปัจจุบันคือ: ${STATUS_LABELS[status]}`);
        fetchOrder();
      } else {
        error("อัปเดตไม่สำเร็จ", data.message);
        // 409: someone else changed the order; reload so the page shows its current status.
        if (res.status === 409) fetchOrder();
      }
    } catch {
      error("เกิดข้อผิดพลาด");
    }
  };

  const handleReceiveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const validated = validateReceiveOrder({
      bookNoOtepc,
      bookNoMission,
      dateMission,
      note: receiveNote,
      receiveBatch: order?.batchId ? receiveBatch : false,
    });
    if (!validated.success) {
      error("ข้อมูลไม่ครบถ้วน", validated.firstError);
      return;
    }
    setReceiving(true);
    try {
      const res = await fetch(`/api/orders/${id}/receive`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
        body: JSON.stringify(validated.data),
      });
      const data = await res.json();
      if (data.success) {
        const count = Number(data.receivedCount || 1);
        success(
          "ลงทะเบียนรับหนังสือสำเร็จ",
          count > 1
            ? `ลงรับ ${count} คำสั่งในชุดหนังสือส่งนี้เป็นสถานะ: ${STATUS_LABELS.RECEIVED}`
            : `เปลี่ยนสถานะเป็น: ${STATUS_LABELS.RECEIVED}`
        );
        setBookNoOtepc("");
        setBookNoMission("");
        setReceiveNote("");
        fetchOrder();
      } else {
        error("ลงทะเบียนรับไม่สำเร็จ", data.message || "เกิดข้อผิดพลาด");
        if (res.status === 409) fetchOrder();
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setReceiving(false);
    }
  };

  const isLocked = order?.status === "WAITING_APPROVAL" || order?.status === "PROPOSED";

  const isViewerOpen = viewerOverride !== null ? viewerOverride : user?.role !== "STAFF";

  const handleOpenDocumentViewer = useCallback(() => {
    setViewerOverride(true);
    setViewerLoadKey((prev) => prev + 1);
    if (typeof window !== "undefined" && window.innerWidth < 1280) {
      document.getElementById("document-viewer")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const parsedData = useMemo(() => parseOrderData(order?.data), [order?.data]);

  const otherAttachmentTokens = useMemo(
    () => getOtherAttachmentTokens(order?.mainFileToken, order?.attachmentTokens, parsedData),
    [order?.mainFileToken, order?.attachmentTokens, parsedData],
  );

  const parsedWitthayatanaRows = useMemo((): OrderItemRow[] => {
    return parseWitthayatanaItems(order?.witthayatanaDetails, parsedData).map((it) => ({
      positionTitle: it.positionTitle || "",
      academicStanding: it.academicStanding || "",
      personCount: String(it.personCount ?? 1),
    }));
  }, [order?.witthayatanaDetails, parsedData]);

  const populateEditForm = useCallback(
    (targetOrder: OrderDetail, parsed: typeof parsedData) => {
      const rawOrderType = (targetOrder.orderType || parsed.orderType || "").trim();
      const matchedType = orderTypes.find((t) => t.typeName === rawOrderType);
      const parsedRows = parseWitthayatanaItems(targetOrder.witthayatanaDetails, parsed).map((it) => ({
        positionTitle: it.positionTitle || "",
        academicStanding: it.academicStanding || "",
        personCount: String(it.personCount ?? 1),
      }));
      const rows: OrderItemRow[] =
        parsedRows.length > 0 ? parsedRows : [{ ...EMPTY_ORDER_ITEM_ROW }];
      setEditForm({
        documentCategory: (targetOrder.documentCategory || "ORDER") as DocumentCategory,
        orderNo: targetOrder.orderNo || parsed.orderNo || "",
        orderDate: toIsoDateOnly(targetOrder.orderDate || parsed.orderDate),
        subject: targetOrder.subject || "",
        orderType: rawOrderType,
        orderTypeId:
          targetOrder.orderTypeId || parsed.orderTypeId || matchedType?.id || "",
        witthayatanaItems: rows,
        bookNoMoe: parsed.bookNoMoe || targetOrder.bookNoMoe || "",
        dateMoe: toIsoDateOnly(parsed.dateMoe || targetOrder.dateMoe),
        bookNoOtepc: parsed.bookNoOtepc || targetOrder.bookNoOtepc || "",
        bookNoMission: parsed.bookNoMission || targetOrder.bookNoMission || "",
        dateMission: toIsoDateOnly(parsed.dateMission || targetOrder.dateMission),
        mainFileToken: targetOrder.mainFileToken || "",
        attachmentTokens: Array.isArray(parsed.attachmentTokens)
          ? parsed.attachmentTokens
          : [],
        agencyNote: "",
      });
    },
    [orderTypes],
  );

  const initializedEditOrderKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!order || !canAgencyEdit) {
      setIsEditing(false);
      initializedEditOrderKeyRef.current = null;
      return;
    }
    const orderKey = `${order.id}:${order.updatedAt}`;
    if (initializedEditOrderKeyRef.current !== orderKey) {
      initializedEditOrderKeyRef.current = orderKey;
      populateEditForm(order, parsedData);
      if (order.status === "REQUESTING_INFO") {
        setIsEditing(true);
      }
      return;
    }
    // Backfill orderTypeId once orderTypes finishes loading without overwriting user edits
    if (orderTypes.length > 0) {
      setEditForm((prev) => {
        if (prev.orderTypeId || !prev.orderType) return prev;
        const matched = orderTypes.find((t) => t.typeName === prev.orderType.trim());
        return matched ? { ...prev, orderTypeId: matched.id } : prev;
      });
    }
  }, [order, parsedData, canAgencyEdit, orderTypes, populateEditForm]);

  const handleAgencySave = async (submitAdditionalInfo: boolean) => {
    if (!order || !canAgencyEdit) return;
    const validated = validateAgencyOrderEdit(editForm);
    if (!validated.success) {
      error("ข้อมูลไม่ครบถ้วน", validated.firstError);
      return;
    }

    const {
      orderNo,
      orderDate,
      subject,
      orderType,
      mainFileToken,
      isWitthayatana: isWOrder,
      witthayatanaPayload,
    } = validated.data;

    if (submitAdditionalInfo) setSubmittingInfo(true);
    else setSavingEdit(true);

    try {
      const payload = {
        unitId: user?.agencyId || order.unitId,
        documentCategory: editForm.documentCategory,
        orderNo,
        orderDate,
        subject,
        orderType,
        orderTypeId: editForm.orderTypeId,
        witthayatanaItems: witthayatanaPayload,
        positionTitle: witthayatanaPayload[0]?.positionTitle ?? "",
        academicStanding: witthayatanaPayload[0]?.academicStanding ?? "",
        criteriaCircular: isWOrder
          ? getWitthayatanaCriteriaCircular(witthayatanaPayload[0]?.positionTitle ?? "")
          : "",
        bookNoMoe: editForm.bookNoMoe.trim(),
        dateMoe: editForm.dateMoe,
        bookNoOtepc: editForm.bookNoOtepc.trim(),
        bookNoMission: editForm.bookNoMission.trim(),
        dateMission: editForm.dateMission,
        mainFileToken,
        attachmentTokens: editForm.attachmentTokens,
        agencyNote: editForm.agencyNote.trim() || undefined,
        submitAdditionalInfo,
      };
      const res = await fetch(`/api/orders/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        if (submitAdditionalInfo) {
          success("ส่งข้อมูลเพิ่มเติมสำเร็จ", "อัปเดตสถานะเป็น \"ได้รับข้อมูลเพิ่มเติมแล้ว\" เรียบร้อย");
          setIsEditing(false);
        } else {
          success("บันทึกการแก้ไขสำเร็จ", "อัปเดตข้อมูลคำสั่งเรียบร้อยแล้ว");
          if (order.status === "DRAFT") setIsEditing(false);
        }
        setEditForm((prev) => ({ ...prev, agencyNote: "" }));
        await Promise.all([fetchOrder(), fetchNotes()]);
      } else {
        error("บันทึกไม่สำเร็จ", data.message || "ไม่สามารถอัปเดตข้อมูลได้");
        // 409: the status changed underneath this edit. Reload the order; the edit form keeps what was typed.
        if (res.status === 409) fetchOrder();
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setSavingEdit(false);
      setSubmittingInfo(false);
    }
  };

  const handleAgencyDelete = async () => {
    if (!canAgencyDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/orders/${id}`, {
        method: "DELETE",
        headers: { "X-Requested-With": "XMLHttpRequest" },
        credentials: "include",
      });
      const data = await res.json();
      if (data.success) {
        success("ลบรายการสำเร็จ", "ลบคำสั่งฉบับร่างเรียบร้อยแล้ว");
        setShowDeleteConfirm(false);
        router.push("/orders");
      } else {
        error("ลบรายการไม่สำเร็จ", data.message || "ไม่สามารถลบรายการนี้ได้");
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center py-40 gap-4">
      <Loader2 className="w-12 h-12 animate-spin text-primary" aria-hidden="true" />
      <p className="text-xs font-bold tracking-wider text-slate-500 text-center">กำลังโหลดข้อมูลคำสั่ง...</p>
    </div>
  );

  const handleSendNote = async (content: string): Promise<boolean> => {
    try {
      const res = await fetch(`/api/orders/${id}/notes`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
        body: JSON.stringify({ content }),
      });
      const data = await res.json();
      if (!data.success) {
        error("ส่งข้อความไม่สำเร็จ", data.message);
        return false;
      }
      await fetchNotes();
      return true;
    } catch {
      error("ส่งข้อความไม่สำเร็จ", "กรุณาลองใหม่อีกครั้ง");
      return false;
    }
  };

  if (!order) return null;

  // Registration data exists only after a CLERK/STAFF has registered the incoming document.
  const isOrderRegistered =
    order.status !== "DRAFT" || Boolean(parsedData.bookNoOtepc || order.bookNoOtepc);
  const receivedHistory = order.statusHistory?.find((h) => h.toStatus === "RECEIVED");
  const receivedAt = receivedHistory?.createdAt || null;
  const docTerm = getDocumentCategoryTerm(
    order.documentCategory,
    parsedData.documentCategoryLabel
      ? [{ code: order.documentCategory ?? "ORDER", name: parsedData.documentCategoryLabel }]
      : undefined,
  );
  const editDocTerm = getDocumentCategoryTerm(editForm.documentCategory);

  return (
    <div className="animate-in space-y-8 pb-20">
      {/* Top Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => router.back()}
          className="group flex items-center gap-3 text-slate-600 hover:text-primary transition-colors font-bold text-xs tracking-wider"
        >
          <div className="w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center group-hover:border-primary-200 group-hover:bg-primary-50 transition-colors shadow-sm">
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </div>
          ย้อนกลับรายการ
        </button>

        <div className="flex flex-wrap items-center gap-3">
          {isUnassignedStaffView && (
            <div className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold border border-slate-200">
              <Eye className="w-4 h-4 text-slate-500" aria-hidden="true" />
              โหมดดูข้อมูลเท่านั้น (รอหัวหน้ากลุ่มมอบหมายงาน)
            </div>
          )}

          {isAgencyViewOnly && (
            <div className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold border border-slate-200">
              <Eye className="w-4 h-4 text-slate-500" aria-hidden="true" />
              โหมดดูข้อมูลเท่านั้น (ViewMode)
            </div>
          )}

          {canAgencyEdit && (
            <button
              type="button"
              aria-pressed={isEditing}
              onClick={() => {
                if (!isEditing && order) populateEditForm(order, parsedData);
                setIsEditing((prev) => !prev);
              }}
              className={cn(
                "inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors border",
                isEditing
                  ? "bg-primary text-white border-primary hover:bg-primary-700"
                  : "bg-white text-primary border-primary-200 hover:bg-primary-50",
              )}
            >
              <Pencil className="w-4 h-4" aria-hidden="true" />
              {isEditing ? "ปิดโหมดแก้ไข" : "แก้ไขข้อมูล / อัปโหลดเอกสาร"}
            </button>
          )}

          {canAgencyDelete && (
            <button
              type="button"
              disabled={deleting}
              onClick={() => setShowDeleteConfirm(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-white text-rose-600 border border-rose-200 hover:bg-rose-50 transition-colors disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              ลบรายการ
            </button>
          )}

          {isLocked && (
            <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold shadow-sm">
              <ShieldCheck className="w-4 h-4 text-amber-600" aria-hidden="true" />
              ล็อคข้อมูลแล้ว
            </div>
          )}

        </div>
      </div>

      {/* STAFF: Accept assigned task CTA before auditing */}
      {isAssignedStaff && (order.status as ExtendedOrderStatus) === "ASSIGNED" && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-primary-200 bg-primary-50 px-6 py-4 text-slate-900 shadow-sm">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-primary">
                คำสั่งนี้ได้รับมอบหมายจากหัวหน้ากลุ่มถึงคุณแล้ว
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                กดปุ่ม &ldquo;กดเพื่อรับงาน&rdquo; เพื่อเริ่มขั้นตอนการตรวจสอบข้อมูลและเปิดใช้งานฟังก์ชันขอข้อมูลเพิ่มเติม
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={accepting}
            onClick={() => void handleAcceptWork()}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white hover:bg-primary-700 transition-colors disabled:opacity-50"
          >
            {accepting ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            )}
            กดเพื่อรับงานและเริ่มตรวจสอบ
          </button>
        </div>
      )}

      {/* REQUESTING_INFO Prominent Amber Banner for AGENCY */}
      {isAgency && order.status === "REQUESTING_INFO" && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50 px-6 py-4 text-amber-900 shadow-sm"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-amber-900">
                เจ้าหน้าที่ ก.ค.ศ. ขอข้อมูลเพิ่มเติม — สามารถอัปโหลดเอกสาร แก้ไขข้อมูล และแจ้งหมายเหตุกลับได้
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                เมื่อดำเนินการเรียบร้อยแล้ว กดปุ่ม &ldquo;ส่งข้อมูลเพิ่มเติมให้เจ้าหน้าที่ ก.ค.ศ.&rdquo; เพื่อส่งกลับเข้าสู่การตรวจสอบ
              </p>
            </div>
          </div>
          {!isEditing && (
            <button
              type="button"
              onClick={() => {
                populateEditForm(order, parsedData);
                setIsEditing(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-700 px-4 py-2 text-xs font-bold text-white hover:bg-amber-800 transition-colors"
            >
              <Pencil className="w-4 h-4" aria-hidden="true" />
              เปิดฟอร์มส่งข้อมูลเพิ่มเติม
            </button>
          )}
        </div>
      )}

      <OrderProgress status={order.status as OrderStatus | "ASSIGNED"} history={order.statusHistory ?? []} sources={{ requests: infoRequests, notes, agency: isAgency, files }} />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Left Content */}
        <div className="xl:col-span-5 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-slate-600 tracking-wider">
              รายละเอียด{docTerm}และเอกสาร
            </span>
            <button
              type="button"
              onClick={() => {
                const allExpanded =
                  expandedCards.summary &&
                  expandedCards.registration &&
                  expandedCards.documents;
                const next = !allExpanded;
                setExpandedCards({
                  summary: next,
                  registration: next,
                  documents: next,
                });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors"
            >
              {expandedCards.summary && expandedCards.registration && expandedCards.documents ? (
                <>
                  <ChevronUp className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  <span>ย่อการ์ดทั้งหมด</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  <span>ขยายการ์ดทั้งหมด</span>
                </>
              )}
            </button>
          </div>

          {/* Collapsible Card 1: ข้อมูลคำสั่งและหน่วยงาน */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <button
              type="button"
              aria-expanded={expandedCards.summary}
              aria-controls="order-summary-card"
              onClick={() =>
                setExpandedCards((prev) => ({ ...prev, summary: !prev.summary }))
              }
              className="w-full p-6 text-left space-y-3 hover:bg-slate-50/70 transition-colors"
            >
              <div className="flex items-center justify-between gap-4">
                <span className="inline-block text-xs font-bold bg-primary text-white px-3 py-1 rounded-full font-mono tracking-tight">
                  {order.orderCode}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 shrink-0">
                  {expandedCards.summary ? (
                    <>
                      <span>ย่อ</span>
                      <ChevronUp className="w-4 h-4" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      <span>ขยาย</span>
                      <ChevronDown className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-4">
                <h1 className="text-xl font-bold text-primary leading-snug tracking-tight min-w-0">
                  {order.subject}
                </h1>
                {Boolean(order.personCount || parsedData.personCount) && (
                  <span
                    className="text-2xl font-extrabold text-primary tabular-nums shrink-0 leading-none"
                    title="จำนวน (ราย)"
                    aria-label={`จำนวน ${(order.personCount || Number(parsedData.personCount) || 1).toLocaleString("th-TH")} ราย`}
                  >
                    {(order.personCount || Number(parsedData.personCount) || 1).toLocaleString("th-TH")}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-700 leading-tight">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                  <span>{order.unit?.shortName || order.unit?.unitName || "—"}</span>
                </div>
                {(parsedData.bookNoMoe || order.bookNoMoe || parsedData.dateMoe || order.dateMoe) && (
                  <>
                    <span className="inline-flex items-center px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200/80 text-xs font-bold">
                      {parsedData.bookNoMoe || order.bookNoMoe || "—"}
                    </span>
                    {(parsedData.dateMoe || order.dateMoe) && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 text-purple-700 border border-purple-200/80 text-xs font-bold">
                        <Calendar className="w-3.5 h-3.5 text-purple-600 shrink-0" aria-hidden="true" />
                        <span>
                          {formatThaiDate((parsedData.dateMoe || order.dateMoe) ?? "", { long: true })}
                        </span>
                      </span>
                    )}
                  </>
                )}
              </div>
            </button>

            {expandedCards.summary && (
              <div id="order-summary-card" className="px-6 pb-6 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-5 border-t border-slate-100">
                  {/* <div className="space-y-1.5">
                    <p className="text-xs font-bold text-slate-500">ลงวันที่ (หนังสือ ศธ)</p>
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-700 leading-tight">
                      <Calendar className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                      <span>
                        {(parsedData.dateMoe || order.dateMoe)
                          ? formatThaiDate((parsedData.dateMoe || order.dateMoe) ?? "")
                          : "—"}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold text-slate-500">วันที่รับเข้าสู่ระบบ</p>
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-700 leading-tight">
                      <Calendar className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                      <span>{receivedAt ? formatThaiDate(receivedAt) : "รอลงทะเบียนรับ"}</span>
                    </div>
                  </div> */}
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold text-slate-500">รูปแบบเอกสาร / ประเภท</p>
                    <div className="text-sm font-bold text-slate-700 leading-tight">
                      {[parsedData.documentCategoryLabel, order.orderType || parsedData.orderType].filter(Boolean).join(" · ") || "—"}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold text-slate-500">เลขที่{docTerm} / วันที่ลง{docTerm}</p>
                    <div className="text-sm font-bold text-slate-700 leading-tight">
                      {(order.orderNo || parsedData.orderNo || "—")}
                      {(order.orderDate || parsedData.orderDate) ? ` (${formatThaiDate((order.orderDate || parsedData.orderDate) ?? "")})` : ""}
                    </div>
                  </div>
                  {parsedWitthayatanaRows.length > 0 && (
                    <div className="sm:col-span-2 space-y-3">
                      {(() => {
                        const circular =
                          order.criteriaCircular ||
                          parsedData.criteriaCircular ||
                          (order.orderType === "วิทยฐานะ"
                            ? getWitthayatanaCriteriaCircular(parsedWitthayatanaRows[0]?.positionTitle || "")
                            : "");
                        if (!circular) return null;
                        return (
                          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-primary-50 border border-primary-200">
                            <span className="text-xs font-bold text-slate-700">
                              คำสั่งตามหลักเกณฑ์ (เฉพาะวิทยฐานะ)
                            </span>
                            <span className="px-2.5 py-0.5 rounded-lg bg-white border border-primary-200 text-xs font-bold text-primary font-mono">
                              {circular}
                            </span>
                          </div>
                        );
                      })()}
                      <OrderItemsPanel mode="view" rows={parsedWitthayatanaRows} />
                    </div>
                  )}
                </div>

                {!isAgency && (
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex items-center gap-4">
                    <div className="w-11 h-11 bg-primary-50 rounded-xl flex items-center justify-center text-primary border border-primary-200 shrink-0">
                      <User className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-500 mb-0.5">ผู้รับผิดชอบดำเนินการ</p>
                      <p className="text-sm font-bold text-slate-900 truncate">{order.assignedTo?.fullname || "รอการมอบหมายงาน"}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Collapsible Card 3: ไฟล์เอกสารประกอบคำสั่ง */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <button
              type="button"
              aria-expanded={expandedCards.documents}
              aria-controls="order-documents-card"
              onClick={() =>
                setExpandedCards((prev) => ({ ...prev, documents: !prev.documents }))
              }
              className="w-full px-6 py-4 text-left flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FolderOpen className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span className="text-sm font-bold text-slate-800">ไฟล์เอกสารประกอบ{docTerm}</span>
                <span className="px-2 py-0.5 rounded-lg bg-primary-50 text-primary border border-primary-200 text-xs font-bold">
                  {(order.mainFileToken ? 1 : 0) + otherAttachmentTokens.length} ไฟล์
                </span>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 shrink-0">
                {expandedCards.documents ? (
                  <>
                    <span>ย่อ</span>
                    <ChevronUp className="w-4 h-4" aria-hidden="true" />
                  </>
                ) : (
                  <>
                    <span>ขยาย</span>
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </span>
            </button>

            {expandedCards.documents && (
              <div id="order-documents-card" className="px-6 pb-6 pt-4 border-t border-slate-100 space-y-5">
                {/* ไฟล์คำสั่งหลัก */}
                <div className="space-y-2.5">
                  <p className="text-xs font-bold text-slate-600">ไฟล์{docTerm}หลัก</p>
                  {order.mainFileToken ? (
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleOpenDocumentViewer}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-700 transition-colors"
                      >
                        <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>ดูเอกสาร</span>
                      </button>
                      <a
                        href={`/api/files/download/${encodeURIComponent(order.mainFileToken)}`}
                        download
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 hover:border-primary-200 hover:text-primary transition-colors"
                      >
                        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>ดาวน์โหลดไฟล์{docTerm}หลัก</span>
                      </a>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">ไม่พบไฟล์{docTerm}หลักในระบบ</p>
                  )}
                </div>

                {/* เอกสารแนบอื่น ๆ (ดาวน์โหลดเท่านั้น) */}
                <div className="space-y-2.5 pt-4 border-t border-slate-100">
                  <p className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    <span>เอกสารแนบอื่น ๆ (กดเพื่อดาวน์โหลดเท่านั้น)</span>
                  </p>
                  {otherAttachmentTokens.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {otherAttachmentTokens.map((token, idx) => (
                        <a
                          key={token}
                          href={`/api/files/download/${encodeURIComponent(token)}`}
                          download
                          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-xs font-bold hover:bg-slate-100 hover:border-slate-300 transition-colors"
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
            )}
          </div>

          {/* Collapsible Card 2: ข้อมูลทะเบียนหนังสือรับ (only after CLERK/STAFF registration) */}
          {isOrderRegistered && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <button
                type="button"
                aria-expanded={expandedCards.registration}
                aria-controls="order-registration-card"
                onClick={() =>
                  setExpandedCards((prev) => ({
                    ...prev,
                    registration: !prev.registration,
                  }))
                }
                className="w-full px-6 py-4 text-left flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                  <span className="text-sm font-bold text-slate-800">ข้อมูลทะเบียนหนังสือรับ</span>
                  {(parsedData.bookNoOtepc || order.bookNoOtepc) && (
                    <span className="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold font-mono truncate">
                      รับ ก.ค.ศ. {parsedData.bookNoOtepc || order.bookNoOtepc}
                    </span>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 shrink-0">
                  {expandedCards.registration ? (
                    <>
                      <span>ย่อ</span>
                      <ChevronUp className="w-4 h-4" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      <span>ขยาย</span>
                      <ChevronDown className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </span>
              </button>

              {expandedCards.registration && (
                <div id="order-registration-card" className="px-6 pb-6 pt-4 border-t border-slate-100">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-slate-500">
                        {isAgency ? "เลขที่ / วันที่ (หนังสือนำส่ง)" : "ที่ ศธ"}
                      </p>
                      <p className="text-sm font-bold text-slate-800">
                        {parsedData.bookNoMoe || order.bookNoMoe || "—"}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-slate-500">ลงวันที่ (หนังสือ ศธ)</p>
                      <p className="text-sm font-bold text-slate-800">
                        {(parsedData.dateMoe || order.dateMoe)
                          ? formatThaiDate((parsedData.dateMoe || order.dateMoe) ?? "")
                          : "—"}
                      </p>
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <p className="text-xs font-medium text-slate-500">เลขรับ ก.ค.ศ.</p>
                      <p className="text-sm font-bold text-slate-800">
                        {parsedData.bookNoOtepc || order.bookNoOtepc || "—"}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-slate-500">เลขรับ ภต.</p>
                      <p className="text-sm font-bold text-slate-800">
                        {parsedData.bookNoMission || order.bookNoMission || "—"}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-slate-500">ลงวันที่ (รับ ภต.)</p>
                      <p className="text-sm font-bold text-slate-800">
                        {(parsedData.dateMission || order.dateMission)
                          ? formatThaiDate((parsedData.dateMission || order.dateMission) ?? "")
                          : "—"}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* AGENCY Inline EditMode Card (DRAFT & REQUESTING_INFO only) */}
          {canAgencyEdit && isEditing && (
            <div className="bg-white rounded-2xl p-6 border border-primary-200 shadow-sm space-y-6">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base font-bold text-primary flex items-center gap-2">
                    <Pencil className="w-4 h-4 text-primary" aria-hidden="true" />
                    แก้ไขข้อมูล / อัปโหลดเอกสาร
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    {order.status === "REQUESTING_INFO"
                      ? "แก้ไขข้อมูล อัปโหลดเอกสารเพิ่มเติม และกรอกหมายเหตุเพื่อส่งกลับให้เจ้าหน้าที่ ก.ค.ศ."
                      : `แก้ไขข้อมูลและเอกสาร${editDocTerm}ก่อนเจ้าหน้าที่ธุรการลงทะเบียนรับ`}
                  </p>
                </div>
              </div>

              {/* Order No + Order Date */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="edit-order-no" className="text-xs font-bold text-slate-600 block">
                    เลขที่{editDocTerm} {editForm.documentCategory === "ORDER" && <span className="text-rose-500" aria-hidden="true">*</span>}
                  </label>
                  <input
                    id="edit-order-no"
                    type="text"
                    value={editForm.orderNo}
                    onChange={(e) => setEditForm({ ...editForm, orderNo: e.target.value })}
                    placeholder="เช่น 99/2569"
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="edit-order-date" className="text-xs font-bold text-slate-600 block">
                    วันที่ออก{editDocTerm} <span className="text-rose-500" aria-hidden="true">*</span>
                  </label>
                  <ThaiDatePicker
                    id="edit-order-date"
                    value={editForm.orderDate}
                    placeholder={`เลือกวันที่ออก${editDocTerm}...`}
                    onChange={(v) => setEditForm({ ...editForm, orderDate: v })}
                  />
                </div>
              </div>

              {/* 5 Receive-Register Fields */}
              <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs font-bold text-slate-600">
                  {isAgency ? "ข้อมูลหนังสือส่ง" : "ข้อมูลทะเบียนหนังสือรับ (ถ้ามี)"}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="edit-book-no-moe" className="text-xs font-semibold text-slate-600 block">
                      {isAgency ? "เลขที่ / วันที่ (หนังสือนำส่ง)" : "ที่ ศธ"}
                    </label>
                    <input
                      id="edit-book-no-moe"
                      type="text"
                      value={editForm.bookNoMoe}
                      onChange={(e) => setEditForm({ ...editForm, bookNoMoe: e.target.value })}
                      placeholder={isAgency ? "เช่น ศธ 04009/..." : "04009/..."}
                      className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="edit-date-moe" className="text-xs font-semibold text-slate-600 block">
                      ลงวันที่ (หนังสือ ศธ)
                    </label>
                    <ThaiDatePicker
                      id="edit-date-moe"
                      value={editForm.dateMoe}
                      placeholder="เลือกวันที่หนังสือ ศธ..."
                      onChange={(v) => setEditForm({ ...editForm, dateMoe: v })}
                    />
                  </div>
                  {!isAgency && (
                    <>
                      <div className="space-y-1.5 md:col-span-2">
                        <label htmlFor="edit-book-no-otepc" className="text-xs font-semibold text-slate-600 block">เลขรับ ก.ค.ศ.</label>
                        <input
                          id="edit-book-no-otepc"
                          type="text"
                          value={editForm.bookNoOtepc}
                          onChange={(e) => setEditForm({ ...editForm, bookNoOtepc: e.target.value })}
                          placeholder="เช่น 1234"
                          className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor="edit-book-no-mission" className="text-xs font-semibold text-slate-600 block">เลขรับ ภต.</label>
                        <input
                          id="edit-book-no-mission"
                          type="text"
                          value={editForm.bookNoMission}
                          onChange={(e) => setEditForm({ ...editForm, bookNoMission: e.target.value })}
                          placeholder="เช่น 5678"
                          className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor="edit-date-mission" className="text-xs font-semibold text-slate-600 block">ลงวันที่ (รับ ภต.)</label>
                        <ThaiDatePicker
                          id="edit-date-mission"
                          value={editForm.dateMission}
                          placeholder="เลือกวันที่รับ ภต...."
                          onChange={(v) => setEditForm({ ...editForm, dateMission: v })}
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* 13 Order Types */}
              {editForm.documentCategory === "ORDER" && orderTypes.length > 0 && (
                <fieldset className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <legend className="text-xs font-bold text-slate-600 px-1">
                    ประเภทของคำสั่ง <span className="text-rose-500" aria-hidden="true">*</span>
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {orderTypes.map((opt) => {
                      const selected =
                        editForm.orderTypeId === opt.id ||
                        (!editForm.orderTypeId && editForm.orderType === opt.typeName);
                      return (
                        <label
                          key={opt.id}
                          className={cn(
                            "min-h-10 px-3.5 py-2 rounded-xl border-2 cursor-pointer transition-colors flex items-center gap-1.5 font-bold text-xs select-none has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary",
                            selected
                              ? "bg-primary-50 text-primary border-primary ring-2 ring-primary-200 hover:bg-primary-100"
                              : "bg-white border-slate-200 text-slate-700 hover:border-primary-200 hover:text-primary",
                          )}
                        >
                          <input
                            type="radio"
                            name="editOrderTypeId"
                            value={opt.id}
                            checked={selected}
                            onChange={() => {
                              const keepW = opt.typeName.trim() === "วิทยฐานะ";
                              setEditForm({
                                ...editForm,
                                orderTypeId: opt.id,
                                orderType: opt.typeName,
                                witthayatanaItems: keepW ? editForm.witthayatanaItems : [{ ...EMPTY_ORDER_ITEM_ROW }],
                              });
                            }}
                            className="sr-only"
                          />
                          {selected && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                          <span>{opt.typeName}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              )}

              {/* Order Items in edit mode */}
              {isWitthayatanaOrder(editForm.documentCategory, editForm.orderType) && (
                <OrderItemsPanel
                  mode="edit"
                  idPrefix="edit"
                  rows={editForm.witthayatanaItems}
                  config={witthayatanaConfig}
                  onChange={(nextRows) =>
                    setEditForm((prev) => ({ ...prev, witthayatanaItems: nextRows }))
                  }
                />
              )}

              {/* 4 Pilot Request Types (when documentCategory === "REQUEST") */}
              {editForm.documentCategory === "REQUEST" && (
                <fieldset className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <legend className="text-xs font-bold text-slate-600 px-1">
                    ประเภทคำขอ <span className="text-rose-500" aria-hidden="true">*</span>
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {PILOT_REQUEST_TYPES.map((reqType) => {
                      const selected = editForm.orderType === reqType;
                      return (
                        <button
                          key={reqType}
                          type="button"
                          aria-pressed={selected}
                          onClick={() =>
                            setEditForm((prev) => ({
                              ...prev,
                              orderTypeId: "",
                              orderType: reqType,
                              subject: applyRequestTypeToSubject(prev.subject, reqType),
                            }))
                          }
                          className={cn(
                            "min-h-10 px-3.5 py-2 rounded-xl border-2 cursor-pointer transition-colors flex items-center gap-1.5 font-bold text-xs select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                            selected
                              ? "bg-primary-50 text-primary border-primary ring-2 ring-primary-200 hover:bg-primary-100"
                              : "bg-white border-slate-200 text-slate-700 hover:border-primary-200 hover:text-primary",
                          )}
                        >
                          {selected && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                          <span>{reqType}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              )}

              {/* Subject */}
              <div className="space-y-1.5">
                <label htmlFor="edit-subject" className="text-xs font-bold text-slate-600 block">
                  ชื่อเรื่อง{editDocTerm} <span className="text-rose-500" aria-hidden="true">*</span>
                </label>
                <textarea
                  id="edit-subject"
                  rows={3}
                  value={editForm.subject}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, subject: e.target.value }))
                  }
                  placeholder={`ระบุชื่อเรื่อง${editDocTerm}ตามหนังสือ...`}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>

              {/* File Uploads */}
              <div className="space-y-4">
                <FileUpload
                  label={`ไฟล์${editDocTerm}หลัก (PDF) *`}
                  accept=".pdf,application/pdf"
                  allowedExts={MAIN_FILE_EXTS}
                  helperText="เฉพาะไฟล์ PDF สูงสุด 10MB"
                  existingToken={editForm.mainFileToken}
                  onUploadSuccess={(t) =>
                    setEditForm((prev) => ({ ...prev, mainFileToken: t }))
                  }
                  onClear={() =>
                    setEditForm((prev) => ({ ...prev, mainFileToken: "" }))
                  }
                />
                <FileUpload
                  label="เอกสารแนบประกอบอื่น ๆ (อัปโหลดเพิ่มได้)"
                  accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx"
                  allowedExts={ATTACHMENT_EXTS}
                  helperText="PDF, รูปภาพ, Word, Excel สูงสุด 10MB"
                  onUploadSuccess={(t) =>
                    setEditForm((prev) => ({
                      ...prev,
                      attachmentTokens: [...prev.attachmentTokens, t],
                    }))
                  }
                  onClear={() =>
                    setEditForm((prev) => ({ ...prev, attachmentTokens: [] }))
                  }
                />
                {editForm.attachmentTokens.length > 0 && (
                  <p className="text-xs font-medium text-emerald-700">
                    มีไฟล์แนบประกอบทั้งหมด {editForm.attachmentTokens.length} ไฟล์
                  </p>
                )}
              </div>

              {/* Agency Note (for REQUESTING_INFO) */}
              {order.status === "REQUESTING_INFO" && (
                <div className="space-y-1.5 rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
                  <label htmlFor="agency-note" className="text-xs font-bold text-amber-900 block">
                    หมายเหตุเพื่อแจ้งเจ้าหน้าที่ ก.ค.ศ.
                  </label>
                  <textarea
                    id="agency-note"
                    rows={3}
                    value={editForm.agencyNote}
                    onChange={(e) => setEditForm({ ...editForm, agencyNote: e.target.value })}
                    placeholder="ระบุรายละเอียดข้อมูลที่เพิ่มเติม หรือคำชี้แจงถึงเจ้าหน้าที่ ก.ค.ศ...."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
              )}

              {/* Submit Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={savingEdit || submittingInfo}
                  onClick={() => handleAgencySave(false)}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-primary hover:border-primary-200 transition-colors disabled:opacity-50"
                >
                  {savingEdit ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="w-4 h-4" aria-hidden="true" />
                  )}
                  บันทึกการแก้ไข
                </button>

                {order.status === "REQUESTING_INFO" && (
                  <button
                    type="button"
                    disabled={savingEdit || submittingInfo}
                    onClick={() => handleAgencySave(true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-xs font-bold text-white hover:bg-primary-700 transition-colors disabled:opacity-50"
                  >
                    {submittingInfo ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="w-4 h-4" aria-hidden="true" />
                    )}
                    ส่งข้อมูลเพิ่มเติมให้เจ้าหน้าที่ ก.ค.ศ.
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Info Request Workflow Panel (STAFF -> HEAD -> AGENCY) */}
          <div id="info-requests" className="scroll-mt-24">
          <InfoRequestPanel
            orderId={order.id}
            orderStatus={order.status as OrderStatus}
            userRole={(hasRole(user, "ADMIN") ? "ADMIN" : hasRole(user, "HEAD") ? "HEAD" : user?.role ?? "STAFF") as Role}
            isAssignedStaff={isAssignedStaff}
            requests={infoRequests}
            onUpdated={async () => {
              await Promise.all([fetchOrder(), fetchNotes(), fetchInfoRequests()]);
            }}
          />

          </div>

          {/* Notes / Communication with OTEPC Staff */}
          {(order.status === "REQUESTING_INFO" || notes.length > 0) && (
            <OrderNotesChat
              notes={notes}
              currentUserId={user?.id}
              canSend={order.status === "REQUESTING_INFO"}
              onSend={handleSendNote}
            />
          )}

          {order.status === "DRAFT" && canReceiveOrder && (
            <form id="receive-order" onSubmit={handleReceiveOrder} className="scroll-mt-24 bg-white rounded-2xl p-6 border border-primary-200 shadow-sm space-y-4">
              <div>
                <h3 className="text-sm font-bold text-primary">ลงทะเบียนรับหนังสือ (ก.ค.ศ. / ภต.)</h3>
                <p className="text-xs text-slate-500 mt-1">
                  บันทึกเลขรับ ภต. และวันที่ลงรับเพื่อเปลี่ยนสถานะเป็น &ldquo;{STATUS_LABELS.RECEIVED}&rdquo;
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                <div>
                  <span className="block text-xs font-medium text-slate-500">ที่ ศธ</span>
                  <span className="mt-0.5 block text-sm font-semibold text-slate-900">
                    {parsedData.bookNoMoe || order.bookNoMoe || "—"}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-medium text-slate-500">ลงวันที่ (หนังสือ ศธ)</span>
                  <span className="mt-0.5 block text-sm font-semibold text-slate-900">
                    {(parsedData.dateMoe || order.dateMoe)
                      ? formatThaiDate((parsedData.dateMoe || order.dateMoe) ?? "")
                      : "—"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="bookNoOtepc" className="text-xs font-semibold text-slate-700">
                    เลขรับ ก.ค.ศ. (ถ้ามี)
                  </label>
                  <input
                    id="bookNoOtepc"
                    type="text"
                    value={bookNoOtepc}
                    onChange={(e) => setBookNoOtepc(e.target.value)}
                    placeholder="เช่น 1234"
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="bookNoMission" className="text-xs font-semibold text-slate-700">
                    เลขรับ ภต. <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="bookNoMission"
                    type="text"
                    required
                    value={bookNoMission}
                    onChange={(e) => setBookNoMission(e.target.value)}
                    placeholder="เช่น 5678"
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="dateMission" className="text-xs font-semibold text-slate-700">
                    ลงวันที่ (รับ ภต.) <span className="text-rose-500">*</span>
                  </label>
                  <ThaiDatePicker
                    id="dateMission"
                    value={dateMission}
                    placeholder="เลือกวันที่รับ ภต...."
                    onChange={(v) => setDateMission(v)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="receiveNote" className="text-xs font-semibold text-slate-700">หมายเหตุ (ถ้ามี)</label>
                  <input
                    id="receiveNote"
                    type="text"
                    value={receiveNote}
                    onChange={(e) => setReceiveNote(e.target.value)}
                    placeholder="ระบุรายละเอียดเพิ่มเติม..."
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
              </div>

              {order.batchId && (
                <label
                  htmlFor="receiveBatch"
                  className="flex items-center gap-2.5 rounded-xl border border-primary-100 bg-primary-50/60 px-3.5 py-2.5 text-xs font-semibold text-primary-900 cursor-pointer"
                >
                  <input
                    id="receiveBatch"
                    type="checkbox"
                    checked={receiveBatch}
                    onChange={(e) => setReceiveBatch(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                  <span>ลงรับพร้อมกันทั้งชุดหนังสือส่งนี้</span>
                </label>
              )}

              <button
                type="submit"
                disabled={receiving}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary-700 disabled:opacity-50"
              >
                {receiving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
                {receiving ? "กำลังลงทะเบียนรับ..." : "ยืนยันลงทะเบียนรับหนังสือ"}
              </button>
            </form>
          )}
        </div>

        {/* Preview */}
        <div id="document-viewer" className="xl:col-span-7 h-[900px] sticky top-8">
          {order.mainFileToken ? (
            isViewerOpen ? (
              <OrderDocumentViewer
                mode="panel"
                fileToken={order.mainFileToken}
                subtitle={`ไฟล์${docTerm}หลัก • ${order.orderCode}`}
                reloadKey={viewerLoadKey}
                onClose={user?.role === "STAFF" ? () => setViewerOverride(false) : undefined}
              />
            ) : (
              <div className="h-full bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col items-center justify-center p-10 text-center gap-6">
                <div className="w-20 h-20 rounded-2xl bg-primary-50 border border-primary-200 flex items-center justify-center text-primary">
                  <Eye className="w-10 h-10" aria-hidden="true" />
                </div>
                <div className="space-y-2 max-w-md">
                  <h2 className="text-lg font-bold text-slate-900">
                    พร้อมแสดงไฟล์{docTerm}หลักใน PDF Viewer
                  </h2>
                  <p className="text-xs font-medium text-slate-600 leading-relaxed">
                    คลิกปุ่ม &ldquo;ดูเอกสาร&rdquo; เพื่อโหลดเอกสาร{docTerm}หลักขึ้นมาตรวจสอบทันที หรือเลือกดาวน์โหลดไฟล์{docTerm}หลักลงในเครื่อง
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleOpenDocumentViewer}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-700 transition-colors"
                  >
                    <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>ดูเอกสาร</span>
                  </button>
                  <a
                    href={`/api/files/download/${encodeURIComponent(order.mainFileToken)}`}
                    download
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors"
                  >
                    <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>ดาวน์โหลดไฟล์{docTerm}หลัก</span>
                  </a>
                </div>
              </div>
            )
          ) : (
            <div className="h-full bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 gap-4">
              <AlertCircle className="w-12 h-12 text-slate-300" aria-hidden="true" />
              <p className="text-sm font-bold text-slate-500">ไม่พบไฟล์เอกสารหลัก</p>
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Dialogs */}
      <ConfirmationDialog isOpen={!!showStatusConfirm} onClose={() => setShowStatusConfirm(null)} onConfirm={() => showStatusConfirm && handleUpdateStatus(showStatusConfirm)} title="ยืนยันการเปลี่ยนสถานะ?" message={`ต้องการเปลี่ยนสถานะคำสั่งเป็น: ${STATUS_LABELS[showStatusConfirm as OrderStatus]}`} confirmLabel="ยืนยันการดำเนินการ" variant="info" />
      <ConfirmationDialog
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleAgencyDelete}
        title="ยืนยันการลบรายการคำสั่ง?"
        message="รายการคำสั่งฉบับร่างนี้จะถูกลบออกจากระบบ คุณต้องการดำเนินการต่อหรือไม่?"
        confirmLabel="ยืนยันลบรายการ"
        variant="danger"
      />
    </div>
  );
}
