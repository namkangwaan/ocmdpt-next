"use client";

import {
  ClerkOrderItemsPanel,
  type ClerkOrderItemSet,
  EMPTY_ORDER_ITEM_ROW,
  type OrderItemRow,
  OrderItemsPanel,
  createEmptyClerkOrderItemSet,
} from "@/components/OrderItemsPanel";
import type { OrderSubjectOption } from "@/components/SearchableSubjectSelect";
import OrderPrecheck, { type ItemCheck } from "@/components/OrderPrecheck";
import type { Receipt } from "@/lib/utils/submission-receipt";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { fileBlobErrorMessage, useFileBlob } from "@/hooks/use-file-blob";
import { FileUpload } from "@/components/ui/file-upload";
import { ThaiDatePicker } from "@/components/ui/thai-date-picker";
import { useToast } from "@/hooks/use-toast";
import {
  DEFAULT_DOCUMENT_CATEGORIES,
  type DocumentCategoryOption,
  getDocumentCategoryTerm,
} from "@/lib/constants/document-categories";
import {
  PILOT_REQUEST_TYPES,
  applyRequestTypeToSubject,
  isPilotRequestType,
} from "@/lib/constants/request-types";
import {
  type WitthayatanaConfigData,
  getWitthayatanaCriteriaCircular,
  isWitthayatanaOrder,
} from "@/lib/constants/witthayatana";
import { cn } from "@/lib/utils";
import { hasClerkPrivilege } from "@/lib/constants/roles";
import { validateNewOrder } from "@/lib/validation/order";
import { useAuthStore } from "@/stores/auth-store";
import type { DocumentCategory } from "@/types/enums";
import {
  CheckCircle,
  FileText,
  Trash2,
  Check,
  Upload,
  Plus,
  Save,
  Loader2,
  ShieldCheck,
  Eye,
  Building2,
  Search,
  Lock,
  Send,
  Maximize2,
  ExternalLink,
  X,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, useMemo, useRef } from "react";

interface Agency {
  id: string;
  unitName: string;
  affiliationCode: string;
  parentAffiliation: string;
  shortName: string;
  groupId: string | null;
  group?: { id: string; groupName: string } | null;
}

interface OrderType {
  id: string;
  typeName: string;
  description: string;
  sortOrder?: number;
}

const AFFILIATIONS = [
  { id: "OBEC", label: "สพฐ.", desc: "สำนักงานคณะกรรมการการศึกษาขั้นพื้นฐาน" },
  { id: "OVEC", label: "สอศ.", desc: "สำนักงานคณะกรรมการการอาชีวศึกษา" },
  { id: "DOLE", label: "สกร.", desc: "กรมส่งเสริมการเรียนรู้" },
  { id: "OPS", label: "สป.ศธ.", desc: "สำนักงานปลัดกระทรวงศึกษาธิการ" },
];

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

function createInitialForm() {
  return {
    unitId: "",
    affiliation: "" as "OBEC" | "OVEC" | "DOLE" | "OPS" | "",
    documentCategory: "" as DocumentCategory | "",
    orderNo: "",
    orderYear: String(new Date().getFullYear() + 543),
    orderDate: "",
    bookNoMoe: "",
    dateMoe: "",
    bookNoOtepc: "",
    bookNoMission: "",
    dateMission: "",
    subject: "",
    orderType: "",
    orderTypeId: "",
    witthayatanaItems: [{ ...EMPTY_ORDER_ITEM_ROW }] as OrderItemRow[],
    clerkOrderSets: [
      createEmptyClerkOrderItemSet("set-initial"),
    ] as ClerkOrderItemSet[],
    personCount: "1",
    status: "DRAFT",
    mainFileToken: "",
    attachmentTokens: [] as string[],
    attachedItems: [] as {
      idCard: string;
      fullname: string;
      position: string;
      level: string;
    }[],
  };
}

function LiveFilePreview({
  token,
  showToolbar = false,
}: {
  token: string;
  showToolbar?: boolean;
}) {
  const { url, kind, error } = useFileBlob(token);
  if (error) {
    return (
      <div role="alert" className="h-full flex items-center justify-center p-8 text-center text-sm font-bold text-rose-700">
        {fileBlobErrorMessage(error)}
      </div>
    );
  }
  if (kind === null) {
    return (
      <div className="h-full flex items-center justify-center text-xs font-bold text-slate-500">
        กำลังโหลดเอกสาร...
      </div>
    );
  }
  if (kind === "image" && url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="ตัวอย่างเอกสาร" className="w-full h-full object-contain bg-white" />;
  }
  if (kind === "pdf" && url) {
    const src = showToolbar ? url : `${url}#toolbar=0`;
    return <iframe src={src} className="w-full h-full border-none bg-white" title="Live Document Stream" />;
  }
  return (
    <div className="h-full flex items-center justify-center p-8 text-center text-sm font-medium text-slate-500">
      ไฟล์นี้ไม่รองรับการแสดงตัวอย่าง กรุณาดาวน์โหลดเพื่อตรวจสอบ
    </div>
  );
}

function hasDraftContent(
  f: ReturnType<typeof createInitialForm>,
  isAgency: boolean,
): boolean {
  if (
    (!isAgency && (f.affiliation || f.unitId || f.bookNoOtepc.trim() || f.bookNoMission.trim() || f.dateMission)) ||
    f.bookNoMoe.trim() ||
    f.dateMoe ||
    f.orderTypeId ||
    f.orderType.trim() ||
    f.subject.trim()
  ) {
    return true;
  }
  return f.clerkOrderSets.some(
    (s) =>
      s.orderNo.trim() ||
      s.orderDate ||
      s.subject.trim() ||
      s.mainFileToken ||
      s.attachmentTokens.length > 0 ||
      s.positionTitle ||
      s.academicStanding,
  );
}

function NewOrderPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const draftIdParam = searchParams.get("draftId");
  const { success, error } = useToast();
  const user = useAuthStore((s) => s.user);
  const isAgency = user?.role === "AGENCY";
  const canUseDrafts = Boolean(
    user && (isAgency || user.role === "ADMIN" || user.role === "HEAD" || hasClerkPrivilege(user)),
  );
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [orderTypes, setOrderTypes] = useState<OrderType[]>([]);
  const [documentCategories, setDocumentCategories] = useState<DocumentCategoryOption[]>(
    DEFAULT_DOCUMENT_CATEGORIES,
  );
  const [witthayatanaConfig, setWitthayatanaConfig] = useState<WitthayatanaConfigData | null>(null);
  const [subjectOptions, setSubjectOptions] = useState<OrderSubjectOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [saveDraftLoading, setSaveDraftLoading] = useState(false);
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [autoSavingDraft, setAutoSavingDraft] = useState(false);
  const [lastDraftSavedAt, setLastDraftSavedAt] = useState<string | null>(null);
  const [createdCodes, setCreatedCodes] = useState<string[]>([]);
  const activeDraftIdRef = useRef<string | null>(null);
  const draftSyncInFlightRef = useRef<Promise<unknown> | null>(null);
  const lastSavedFingerprintRef = useRef<string>("");
  const [previewFileToken, setPreviewFileToken] = useState<string>("");
  const [previewSetIndex, setPreviewSetIndex] = useState<number | null>(null);
  const [isFullscreenPreview, setIsFullscreenPreview] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const [searchAgency, setSearchAgency] = useState("");
  const [showAgencyList, setShowAgencyList] = useState(false);
  const agencyListRef = useRef<HTMLDivElement>(null);

  const [form, setForm] = useState(createInitialForm);
  const [review, setReview] = useState<{
    snapshot: typeof form;
    issues: Record<string, string>;
    checks?: ItemCheck[];
    unitName?: string;
  }>();
  const currentReview = review?.snapshot === form ? review : undefined;
  const ready = currentReview?.checks && !Object.keys(currentReview.issues).length;
  const duplicate = currentReview?.checks?.some((item) => item.fileRepeated || item.numberRepeated);
  const [receipt, setReceipt] = useState<Receipt>();
  const [downloading, setDownloading] = useState(false);

  const downloadReceipt = async () => {
    if (!receipt) return;
    setDownloading(true);
    try {
      const { downloadSubmissionReceipt } = await import("@/lib/utils/submission-receipt");
      await downloadSubmissionReceipt(receipt);
    } catch {
      error("สร้างใบยืนยันไม่สำเร็จ", "กรุณาลองดาวน์โหลดอีกครั้ง");
    } finally {
      setDownloading(false);
    }
  };
  const [errors, setErrors] = useState<Record<string, string>>({});
  const docTerm = getDocumentCategoryTerm(form.documentCategory, documentCategories);

  useEffect(() => {
    if (isAgency && user?.agencyId) {
      setForm((prev) => (prev.unitId === user.agencyId ? prev : { ...prev, unitId: user.agencyId || "" }));
    }
  }, [isAgency, user?.agencyId]);

  const agencyDisplay = useMemo(() => {
    if (!isAgency) return null;
    if (user?.agency) return user.agency;
    if (user?.agencyId) {
      const found = agencies.find((a) => a.id === user.agencyId);
      if (found) return { id: found.id, shortName: found.shortName, unitName: found.unitName };
    }
    return null;
  }, [isAgency, user?.agency, user?.agencyId, agencies]);

  const filteredAgencies = useMemo(() => {
    if (!form.affiliation) return [];
    const baseList = agencies.filter((a) => a.parentAffiliation === form.affiliation);
    if (!searchAgency) return baseList;
    return baseList.filter(a => a.unitName.toLowerCase().includes(searchAgency.toLowerCase()) || a.shortName.toLowerCase().includes(searchAgency.toLowerCase()));
  }, [agencies, form.affiliation, searchAgency]);

  useEffect(() => {
    let active = true;
    const loadConfig = async () => {
      try {
        const [agRes, otRes, wRes, subRes, dcRes] = await Promise.all([
          fetch("/api/config/agencies"),
          fetch("/api/config/order-types"),
          fetch("/api/config/witthayatana"),
          fetch("/api/config/order-subjects"),
          fetch("/api/config/document-categories"),
        ]);
        const [agData, otData, wData, subData, dcData] = await Promise.all([
          agRes.json(),
          otRes.json(),
          wRes.json(),
          subRes.json(),
          dcRes.json(),
        ]);
        if (!active) return;
        if (agData.success) setAgencies(agData.data || []);
        else error("โหลดรายชื่อหน่วยงานไม่สำเร็จ", agData.message);
        if (otData.success) setOrderTypes(otData.data || []);
        else error("โหลดประเภทคำสั่งไม่สำเร็จ", otData.message);
        if (wData.success && wData.data) setWitthayatanaConfig(wData.data);
        if (subData.success && Array.isArray(subData.data)) setSubjectOptions(subData.data);
        if (dcData.success && Array.isArray(dcData.data) && dcData.data.length > 0) {
          setDocumentCategories(dcData.data);
        }
      } catch {
        if (active) error("เกิดข้อผิดพลาด", "ไม่สามารถโหลดข้อมูลพื้นฐานได้");
      }
    };
    loadConfig();
    return () => { active = false; };
  }, [error]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (agencyListRef.current && !agencyListRef.current.contains(event.target as Node)) setShowAgencyList(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const showWitthayatanaFields = isWitthayatanaOrder(form.documentCategory, form.orderType);
  const isBundledSets = true;
  const activePreviewToken = useMemo(() => {
    const allTokens = form.clerkOrderSets.flatMap((s) =>
      [s.mainFileToken, ...s.attachmentTokens].filter(Boolean),
    );
    if (previewFileToken && allTokens.includes(previewFileToken)) {
      return previewFileToken;
    }
    return form.clerkOrderSets.find((s) => s.mainFileToken)?.mainFileToken || allTokens[0] || "";
  }, [previewFileToken, form.clerkOrderSets]);
  const activePreviewSetIdx = useMemo(() => {
    if (!activePreviewToken) return null;
    if (previewSetIndex !== null && form.clerkOrderSets[previewSetIndex]) {
      return previewSetIndex;
    }
    const foundIdx = form.clerkOrderSets.findIndex(
      (s) => s.mainFileToken === activePreviewToken || s.attachmentTokens.includes(activePreviewToken),
    );
    return foundIdx >= 0 ? foundIdx : null;
  }, [activePreviewToken, previewSetIndex, form.clerkOrderSets]);
  const { url: activePreviewBlobUrl } = useFileBlob(activePreviewToken);

  useEffect(() => {
    if (!isFullscreenPreview) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setIsFullscreenPreview(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreenPreview]);

  const filteredClerkSubjectOptions = useMemo(() => {
    if (showWitthayatanaFields) {
      return subjectOptions.filter((opt) => opt.orderTypeName === "วิทยฐานะ");
    }
    const targetType =
      form.documentCategory === "REQUEST"
        ? "คำขอ"
        : form.documentCategory === "OTHER"
          ? "อื่นๆ"
          : form.orderType;
    if (!targetType) return subjectOptions;
    const normTarget = targetType.replace(/\s+/g, "");
    const matched = subjectOptions.filter(
      (opt) => (opt.orderTypeName || "").replace(/\s+/g, "") === normTarget,
    );
    return matched.length > 0 ? matched : subjectOptions;
  }, [subjectOptions, showWitthayatanaFields, form.documentCategory, form.orderType]);

  const checkSubmission = async () => {
    const result = validateNewOrder(form, { isAgency, userAgencyId: user?.agencyId });
    const issues: Record<string, string> = result.success ? {} : result.fieldErrors;
    let checks: ItemCheck[] | undefined;
    let unitName: string | undefined;
    if (result.success) {
      try {
        const res = await fetch("/api/order-drafts/precheck", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
          body: JSON.stringify({
            unitId: result.data.unitId,
            documentCategory: form.documentCategory,
            items: form.clerkOrderSets.map(({ orderNo, orderDate, mainFileToken }) => ({ orderNo, orderDate, mainFileToken })),
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success || !Array.isArray(data.checks) || data.checks.length !== form.clerkOrderSets.length) {
          error("ตรวจสอบไม่สำเร็จ", data.message || "กรุณาตรวจสอบใหม่อีกครั้ง");
          return;
        }
        unitName = data.unitName;
        checks = data.checks as ItemCheck[];
        checks.forEach((item, index) => {
          if (item.fileUnavailable) issues[`set_${index}_mainFileToken`] = "ไฟล์หลักไม่พร้อมใช้งาน กรุณาอัปโหลดใหม่";
        });
      } catch {
        error("ตรวจสอบไม่สำเร็จ", "กรุณาตรวจสอบเครือข่ายแล้วลองอีกครั้ง");
        return;
      }
    }
    setErrors(issues);
    setReview({ snapshot: form, issues, checks, unitName });
    requestAnimationFrame(() => document.getElementById("precheck")?.focus());
  };

  const saveOrderDraft = useCallback(
    async (silent: boolean) => {
      if (draftSyncInFlightRef.current) {
        await draftSyncInFlightRef.current.catch(() => { });
      }
      const run = (async () => {
        if (!canUseDrafts) return null;
        const unitId = isAgency ? user?.agencyId || form.unitId : form.unitId;

        const totalPersons = form.clerkOrderSets.reduce((sum, item) => {
          const n = Number(item.personCount);
          return sum + (Number.isFinite(n) && n > 0 ? n : 0);
        }, 0);
        const firstSubject =
          form.clerkOrderSets.find((s) => s.subject.trim())?.subject.trim() ||
          form.subject.trim();
        const payloadObj = {
          affiliation: form.affiliation,
          unitId,
          documentCategory: form.documentCategory,
          orderTypeId: form.orderTypeId,
          orderType: form.orderType,
          bookNoMoe: form.bookNoMoe,
          dateMoe: form.dateMoe,
          bookNoOtepc: form.bookNoOtepc,
          bookNoMission: form.bookNoMission,
          dateMission: form.dateMission,
          subject: form.subject,
          clerkOrderSets: form.clerkOrderSets,
        };
        const body = {
          unitId,
          documentCategory: form.documentCategory,
          orderType: form.orderType,
          bookNoMoe: form.bookNoMoe,
          dateMoe: form.dateMoe,
          bookNoMission: form.bookNoMission,
          dateMission: form.dateMission,
          summarySubject: firstSubject,
          setCount: form.clerkOrderSets.length,
          totalPersons,
          payload: JSON.stringify(payloadObj),
        };

        const existingId = activeDraftIdRef.current;
        const res = await fetch(
          existingId ? `/api/order-drafts/${existingId}` : "/api/order-drafts",
          {
            method: existingId ? "PUT" : "POST",
            headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
            body: JSON.stringify(body),
          },
        );
        const data = await res.json();
        if (!data.success) {
          if (!silent) {
            error("บันทึกร่างไม่สำเร็จ", data.message || "เกิดข้อผิดพลาด");
          }
          return null;
        }
        if (data.data?.id && !existingId) {
          activeDraftIdRef.current = data.data.id;
          if (typeof window !== "undefined") {
            window.history.replaceState(null, "", `/orders/new?draftId=${data.data.id}`);
          }
        }
        return data.data?.id || existingId;
      })();

      draftSyncInFlightRef.current = run;
      try {
        return await run;
      } finally {
        if (draftSyncInFlightRef.current === run) {
          draftSyncInFlightRef.current = null;
        }
      }
    },
    [canUseDrafts, isAgency, form, user?.agencyId, error],
  );

  useEffect(() => {
    if (!canUseDrafts || !draftIdParam) return;
    if (activeDraftIdRef.current === draftIdParam) return;

    let active = true;
    const loadDraft = async () => {
      setLoadingDraft(true);
      try {
        const res = await fetch(`/api/order-drafts/${draftIdParam}`);
        const data = await res.json();
        if (!active) return;
        if (!res.ok || !data.success || !data.data) {
          error(
            "ไม่สามารถเปิดรายการร่างได้",
            data.message || "รายการร่างนี้ถูกส่งคำสั่งเข้าระบบแล้ว หรือไม่พบในระบบ",
          );
          router.replace("/orders/new");
          return;
        }
        const parsed = JSON.parse(data.data.payload || "{}") as Partial<
          ReturnType<typeof createInitialForm>
        >;
        const hydratedSets =
          Array.isArray(parsed.clerkOrderSets) && parsed.clerkOrderSets.length > 0
            ? parsed.clerkOrderSets
            : [createEmptyClerkOrderItemSet("set-initial")];
        const hydratedUnitId = isAgency ? user?.agencyId || "" : parsed.unitId || data.data.unitId || "";
        const nextForm = {
          ...createInitialForm(),
          affiliation: (parsed.affiliation || "") as "" | "OBEC" | "OVEC" | "DOLE" | "OPS",
          unitId: hydratedUnitId,
          documentCategory: (parsed.documentCategory || "ORDER") as DocumentCategory,
          orderTypeId: parsed.orderTypeId || "",
          orderType: parsed.orderType || "",
          bookNoMoe: parsed.bookNoMoe || "",
          dateMoe: parsed.dateMoe || "",
          bookNoOtepc: parsed.bookNoOtepc || "",
          bookNoMission: parsed.bookNoMission || "",
          dateMission: parsed.dateMission || "",
          subject: parsed.subject || "",
          clerkOrderSets: hydratedSets,
        };
        activeDraftIdRef.current = data.data.id;
        lastSavedFingerprintRef.current = JSON.stringify({
          affiliation: nextForm.affiliation,
          unitId: nextForm.unitId,
          documentCategory: nextForm.documentCategory,
          orderTypeId: nextForm.orderTypeId,
          orderType: nextForm.orderType,
          bookNoMoe: nextForm.bookNoMoe,
          dateMoe: nextForm.dateMoe,
          bookNoOtepc: nextForm.bookNoOtepc,
          bookNoMission: nextForm.bookNoMission,
          dateMission: nextForm.dateMission,
          subject: nextForm.subject,
          clerkOrderSets: nextForm.clerkOrderSets,
        });
        setForm(nextForm);
        if (data.data.updatedAt) {
          const d = new Date(data.data.updatedAt);
          if (!Number.isNaN(d.getTime())) {
            setLastDraftSavedAt(
              d.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", hour12: false }),
            );
          }
        }
      } catch {
        if (active) {
          error("เกิดข้อผิดพลาด", "ไม่สามารถโหลดข้อมูลร่างได้");
          router.replace("/orders/new");
        }
      } finally {
        if (active) setLoadingDraft(false);
      }
    };
    void loadDraft();
    return () => {
      active = false;
    };
  }, [canUseDrafts, isAgency, draftIdParam, user?.agencyId, error, router]);

  useEffect(() => {
    if (isAgency || !form.unitId || searchAgency || agencies.length === 0) return;
    const matched = agencies.find((a) => a.id === form.unitId);
    if (matched) {
      setSearchAgency(matched.shortName ? `${matched.shortName} — ${matched.unitName}` : matched.unitName);
    }
  }, [isAgency, form.unitId, searchAgency, agencies]);

  useEffect(() => {
    if (!canUseDrafts || loading || saveDraftLoading || loadingDraft || createdCodes.length > 0) return;
    if (!hasDraftContent(form, isAgency)) return;
    const unitId = isAgency ? user?.agencyId || form.unitId : form.unitId;
    if (isAgency && !unitId) return;

    const fingerprint = JSON.stringify({
      affiliation: form.affiliation,
      unitId,
      documentCategory: form.documentCategory,
      orderTypeId: form.orderTypeId,
      orderType: form.orderType,
      bookNoMoe: form.bookNoMoe,
      dateMoe: form.dateMoe,
      bookNoOtepc: form.bookNoOtepc,
      bookNoMission: form.bookNoMission,
      dateMission: form.dateMission,
      subject: form.subject,
      clerkOrderSets: form.clerkOrderSets,
    });
    if (fingerprint === lastSavedFingerprintRef.current) return;

    const timer = window.setTimeout(async () => {
      setAutoSavingDraft(true);
      try {
        const draftId = await saveOrderDraft(true);
        if (draftId) {
          lastSavedFingerprintRef.current = fingerprint;
          const now = new Date();
          setLastDraftSavedAt(
            now.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", hour12: false }),
          );
        }
      } finally {
        setAutoSavingDraft(false);
      }
    }, 2500);

    return () => window.clearTimeout(timer);
  }, [canUseDrafts, isAgency, form, loading, saveDraftLoading, loadingDraft, createdCodes.length, user?.agencyId, saveOrderDraft]);

  const handleSubmit = async (e: React.FormEvent, isDraft: boolean = false) => {
    if (e) e.preventDefault();
    if (isDraft && !hasDraftContent(form, isAgency)) {
      error("ยังไม่มีข้อมูลสำหรับบันทึกร่าง", "กรุณากรอกข้อมูลอย่างน้อย 1 ช่องก่อนบันทึกร่าง");
      return;
    }

    if (isDraft) setSaveDraftLoading(true);
    else setLoading(true);

    try {
      if (isDraft) {
        const draftId = await saveOrderDraft(false);
        if (!draftId) return;
        const now = new Date();
        setLastDraftSavedAt(
          now.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", hour12: false }),
        );
        success(
          "บันทึกร่างเรียบร้อยแล้ว",
          "บันทึกร่างในระบบแล้ว ท่านสามารถกลับมาแก้ไขและยืนยันข้อมูลได้ทุกเมื่อ",
        );
        router.push("/orders");
        return;
      }

      if (!ready || !currentReview) {
        await checkSubmission();
        return;
      }
      if (draftSyncInFlightRef.current) {
        await draftSyncInFlightRef.current.catch(() => { });
      }

      const draftId = activeDraftIdRef.current ?? await saveOrderDraft(false);
      if (!draftId) return;
      const items = [];
      for (let i = 0; i < form.clerkOrderSets.length; i++) {
        const item = form.clerkOrderSets[i];
        const hasWitthayatana = Boolean(
          showWitthayatanaFields || item.positionTitle || item.academicStanding,
        );
        const witthayatanaPayload = hasWitthayatana
          ? [
            {
              positionTitle: item.positionTitle,
              academicStanding: item.academicStanding,
              personCount: Number(item.personCount) || 1,
              criteriaCircular: showWitthayatanaFields
                ? getWitthayatanaCriteriaCircular(item.positionTitle)
                : "",
            },
          ]
          : [];
        const payload = {
          ...form,
          clerkOrderSets: undefined,
          orderNo: item.orderNo,
          orderDate: item.orderDate,
          subject: item.subject.trim() || form.subject.trim(),
          mainFileToken: item.mainFileToken,
          attachmentTokens: item.attachmentTokens,
          witthayatanaItems: witthayatanaPayload,
          positionTitle: hasWitthayatana ? item.positionTitle : "",
          academicStanding: hasWitthayatana ? item.academicStanding : "",
          personCount: Number(item.personCount) || 1,
          criteriaCircular: showWitthayatanaFields
            ? getWitthayatanaCriteriaCircular(item.positionTitle)
            : "",
          unitId: isAgency ? user?.agencyId || form.unitId : form.unitId,
          status: isAgency ? "DRAFT" : "RECEIVED",
        };
        items.push(payload);
      }
      const res = await fetch(`/api/order-drafts/${draftId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
        body: JSON.stringify({ items }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        error("ส่งไม่สำเร็จ", data.message || "กรุณาลองอีกครั้ง");
        return;
      }
      const codes: string[] = data.codes;
      activeDraftIdRef.current = null;
      lastSavedFingerprintRef.current = "";
      setLastDraftSavedAt(null);
      window.history.replaceState(null, "", "/orders/new");

      setReceipt({
        batchId: draftId,
        submittedAt: data.submittedAt,
        unitName: currentReview.unitName ?? "",
        isAgency,
        reference: isAgency ? form.bookNoMoe : form.bookNoMission,
        items: form.clerkOrderSets.map((item, i) => ({
          code: codes[i], number: item.orderNo, date: item.orderDate, subject: item.subject,
        })),
      });
      setCreatedCodes(codes);
      if (isAgency) {
        success(
          `ส่ง${docTerm}เข้าระบบสำเร็จ`,
          `บันทึกหนังสือส่งจำนวน ${codes.length} ชุด${docTerm}เรียบร้อยแล้ว รอเจ้าหน้าที่ ก.ค.ศ. ลงทะเบียนรับ`,
        );
      } else {
        success("บันทึกสำเร็จ", `บันทึก${docTerm}จำนวน ${codes.length} ชุด และส่งข้อมูลให้หัวหน้ากลุ่มมอบหมายงานแล้ว`);
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setLoading(false);
      setSaveDraftLoading(false);
    }
  };

  const getClearedClerkSectionFields = () =>
    isAgency
      ? {}
      : {
        bookNoMoe: "",
        dateMoe: "",
        bookNoOtepc: "",
        bookNoMission: "",
        dateMission: "",
        clerkOrderSets: [createEmptyClerkOrderItemSet()],
      };

  const clearClerkSectionErrors = (prev: Record<string, string>) => {
    const next: Record<string, string> = {};
    for (const [k, v] of Object.entries(prev)) {
      if (!k.startsWith("set_") && k !== "bookNoMission" && k !== "dateMission") {
        next[k] = v;
      }
    }
    return next;
  };

  const handleReset = async () => {
    const tokensToClear = new Set<string>();
    if (form.mainFileToken) tokensToClear.add(form.mainFileToken);
    for (const t of form.attachmentTokens) {
      if (t) tokensToClear.add(t);
    }
    for (const s of form.clerkOrderSets) {
      if (s.mainFileToken) tokensToClear.add(s.mainFileToken);
      for (const t of s.attachmentTokens) {
        if (t) tokensToClear.add(t);
      }
    }
    const draftIdToDelete = activeDraftIdRef.current;
    await Promise.allSettled([
      ...Array.from(tokensToClear).map((token) =>
        fetch(`/api/files/${token}/clear`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
          body: JSON.stringify({ reason: "FORM_RESET" }),
        }),
      ),
      ...(draftIdToDelete
        ? [
          fetch(`/api/order-drafts/${draftIdToDelete}`, {
            method: "DELETE",
            headers: { "X-Requested-With": "XMLHttpRequest" },
          }),
        ]
        : []),
    ]);
    activeDraftIdRef.current = null;
    lastSavedFingerprintRef.current = "";
    setLastDraftSavedAt(null);
    if (canUseDrafts && typeof window !== "undefined") {
      window.history.replaceState(null, "", "/orders/new");
    }

    setForm({
      ...createInitialForm(),
      unitId: isAgency && user?.agencyId ? user.agencyId : "",
    });
    setPreviewFileToken("");
    setPreviewSetIndex(null);
    setIsFullscreenPreview(false);
    setErrors({});
    setSearchAgency("");
    setShowResetConfirm(false);
  };

  if (createdCodes.length > 0) {
    return (
      <div className="animate-in max-w-2xl mx-auto text-center py-16">
        <div className="mb-8">
          <div className="w-24 h-24 bg-emerald-50 rounded-2xl flex items-center justify-center mx-auto mb-8 shadow-inner border border-emerald-100">
            <CheckCircle className="w-12 h-12 text-emerald-600" />
          </div>
          <h2 className="text-3xl font-bold text-primary mb-3 tracking-tight">{isAgency ? "ส่ง" : "ลงทะเบียน"}{docTerm}สำเร็จ</h2>
          <p className="text-slate-500 text-sm font-medium">
            บันทึกแล้ว {createdCodes.length} รายการ · {isAgency ? "รอเจ้าหน้าที่ลงทะเบียนรับ" : "รอหัวหน้ากลุ่มมอบหมายงาน"}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-10 mb-8 shadow-sm">
          <p className="text-xs font-bold tracking-wider text-emerald-700 mb-3">รหัสติดตามรายการ</p>
          {createdCodes.length === 1 ? (
            <p className="text-4xl font-bold text-primary font-mono tracking-tight mb-4">{createdCodes[0]}</p>
          ) : (
            <div className="flex flex-wrap justify-center gap-2 mb-4">
              {createdCodes.map((code) => (
                <span
                  key={code}
                  className="px-3.5 py-2 rounded-xl bg-primary-50 border border-primary-200 text-lg font-bold text-primary font-mono"
                >
                  {code}
                </span>
              ))}
            </div>
          )}
          <div className="h-px w-12 bg-slate-200 mx-auto mb-4" />
          <p className="text-xs text-slate-500 font-medium">ใช้รหัสนี้สำหรับการติดตามสถานะผ่านระบบ</p>
        </div>
        <button type="button" disabled={downloading} onClick={downloadReceipt}
          className="mb-4 w-full rounded-xl bg-primary px-5 py-4 text-sm font-bold text-white disabled:opacity-60">
          {downloading ? "กำลังสร้างใบยืนยัน…" : "ดาวน์โหลดใบยืนยัน (PDF)"}
        </button>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button type="button" onClick={() => { setReceipt(undefined); setReview(undefined); setCreatedCodes([]); handleReset(); }} className="px-8 py-4 bg-primary text-white rounded-xl font-bold text-xs tracking-wider hover:bg-primary-700 transition-colors shadow-sm">บันทึกรายการใหม่</button>
          <button type="button" onClick={() => router.push("/orders")} className="px-8 py-4 bg-white text-slate-700 border border-slate-300 rounded-xl font-bold text-xs tracking-wider hover:bg-slate-50 hover:text-primary hover:border-primary-200 transition-colors">กลับหน้ารายการ</button>
        </div>
      </div>
    );
  }

  const orderNoAndDateFields = (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
      <div className="space-y-2">
        <label htmlFor="order-no" className="text-xs font-bold text-slate-500 tracking-wider block">
          เลขที่{docTerm} {form.documentCategory === "ORDER" && <span className="text-rose-500" aria-hidden="true">*</span>}
        </label>
        <input
          id="order-no"
          value={form.orderNo}
          onChange={(e) => {
            setForm({ ...form, orderNo: e.target.value });
            if (errors.orderNo) setErrors({ ...errors, orderNo: "" });
          }}
          placeholder="เช่น 99/2569"
          className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500"
        />
        {errors.orderNo && <p className="text-xs font-medium text-rose-600">{errors.orderNo}</p>}
      </div>

      <div className="space-y-2">
        <label htmlFor="order-date" className="text-xs font-bold text-slate-500 tracking-wider block">
          วันที่ออก{docTerm} <span className="text-rose-500" aria-hidden="true">*</span>
        </label>
        <ThaiDatePicker
          id="order-date"
          value={form.orderDate}
          placeholder={`เลือกวันที่ออก${docTerm}...`}
          onChange={(v) => {
            setForm({ ...form, orderDate: v });
            if (errors.orderDate) setErrors({ ...errors, orderDate: "" });
          }}
        />
        {errors.orderDate && <p className="text-xs font-medium text-rose-600">{errors.orderDate}</p>}
      </div>
    </div>
  );

  return (
    <div className="animate-in max-w-[1600px] mx-auto pb-20">
      {/* Header */}
      <div className="flex items-center justify-between mb-12">
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 bg-primary-50 text-primary border border-primary-200 rounded-2xl flex items-center justify-center shadow-sm">
            <Plus className="w-8 h-8 text-primary" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-primary tracking-tight leading-tight mb-1.5">
              {isAgency ? `ส่ง${docTerm}` : "บันทึกรายการคำสั่ง / รายงานการประชุม"}
            </h1>
            <p className="text-slate-500 text-sm font-medium flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
              {isAgency
                ? `ส่ง${docTerm}และเอกสารหลักฐานเข้าสู่ระบบเพื่อรอเจ้าหน้าที่ธุรการลงทะเบียนรับ`
                : `ระบบบริหารจัดการและลงทะเบียนรับ${docTerm}อย่างปลอดภัย`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowResetConfirm(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-rose-50 text-rose-700 hover:bg-rose-100 hover:border-rose-300 font-bold text-xs tracking-wider transition-colors rounded-xl border border-rose-200 shadow-sm active:scale-95"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" /> ล้างค่าข้อมูล
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-12 items-start">
        {/* Main Form (7/12) */}
        <div className="xl:col-span-7 space-y-10">

          {/* Draft Mode Banner (Top of Form — AGENCY & OTEPC Clerks) */}
          {canUseDrafts && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-3.5 shadow-sm">
              <div className="flex flex-wrap items-center gap-3 min-w-0">
                <span className="inline-flex items-center rounded-lg border border-slate-300 bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 shrink-0">
                  บันทึกร่าง
                </span>
                <p className="text-xs font-medium text-slate-600 leading-relaxed">
                  {loadingDraft
                    ? "กำลังโหลดข้อมูลร่าง..."
                    : autoSavingDraft
                      ? "กำลังบันทึกร่างอัตโนมัติ..."
                      : lastDraftSavedAt
                        ? `บันทึกร่างในระบบแล้ว (${lastDraftSavedAt} น.) — ยังสามารถแก้ไขได้ทุกเมื่อจนกว่าจะกด${isAgency ? `"ส่ง${docTerm}เข้าระบบ"` : '"ยืนยันบันทึกข้อมูล"'}`
                        : `รายการยังคงเป็นร่างแบบฟอร์มในระบบ ยังสามารถแก้ไขได้ทุกเมื่อจนกว่าจะกด${isAgency ? `"ส่ง${docTerm}เข้าระบบ"` : '"ยืนยันบันทึกข้อมูล"'}`}
                </p>
              </div>
              {(autoSavingDraft || loadingDraft) && (
                <Loader2 className="w-4 h-4 animate-spin text-slate-500 shrink-0" aria-hidden="true" />
              )}
            </div>
          )}

          {/* Section 1: Agency + Order No + Order Date */}
          <div className="bg-white rounded-2xl border border-slate-100 p-10 shadow-xl shadow-slate-900/5 space-y-8">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-primary-50 rounded-xl flex items-center justify-center text-primary border border-primary-200">
                <Building2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-primary tracking-tight">
                  {isAgency ? `หน่วยงานที่ออก${docTerm}และหนังสือส่ง` : `หน่วยงานที่ออก${docTerm}`}
                </h3>
                {isAgency && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    บันทึกข้อมูลหนังสือส่งจากหน่วยงานก่อน แล้วเพิ่มชุด{docTerm}ย่อยภายใต้หนังสือส่งนี้
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-8">
              {isAgency ? (
                <div id="account-agency" tabIndex={-1} className="space-y-2">
                  <span className="text-xs font-bold text-slate-500 tracking-wider block">
                    หน่วยงานต้นสังกัด (กำหนดตามบัญชีผู้ใช้)
                  </span>
                  <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-600 shrink-0">
                      <Building2 className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {agencyDisplay?.shortName && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-primary-50 text-primary border border-primary-200 text-xs font-bold">
                            {agencyDisplay.shortName}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" /> ล็อกตามสิทธิ์หน่วยงาน (อ่านอย่างเดียว)
                        </span>
                      </div>
                      <p className="text-sm font-bold text-slate-800 mt-1 leading-snug">
                        {agencyDisplay?.unitName || "ไม่พบข้อมูลหน่วยงาน"}
                      </p>
                    </div>
                  </div>
                  {errors.unitId && <p className="text-xs font-medium text-rose-600">{errors.unitId}</p>}
                </div>
              ) : (
                <>
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-slate-500 tracking-wider flex items-center gap-1.5">
                      เลือกสังกัด <span className="text-rose-500" aria-hidden="true">*</span>
                    </span>
                    <div id="affiliation-options" className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {AFFILIATIONS.map((aff) => {
                        const isSelected = form.affiliation === aff.id;
                        return (
                          <button
                            key={aff.id}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => {
                              setForm({ ...form, affiliation: aff.id as "OBEC" | "OVEC" | "DOLE" | "OPS", unitId: "" });
                              setSearchAgency("");
                              setShowAgencyList(true);
                              if (errors.affiliation) setErrors({ ...errors, affiliation: "" });
                            }}
                            className={cn(
                              "flex flex-col items-center justify-center p-5 rounded-2xl border-2 transition-all group active:scale-95",
                              isSelected
                                ? "bg-primary-50 text-primary border-primary ring-2 ring-primary-200 hover:bg-primary-100"
                                : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-primary-200 hover:text-primary"
                            )}
                          >
                            <span className="text-lg font-bold mb-1 leading-none">{aff.label}</span>
                            <span className={cn("text-xs font-semibold uppercase tracking-wider", isSelected ? "text-primary" : "text-slate-400")}>
                              {aff.id}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {errors.affiliation && <p className="text-xs font-medium text-rose-600">{errors.affiliation}</p>}
                  </div>

                  <div className="space-y-2 relative" ref={agencyListRef}>
                    <label htmlFor="agency-search" className="text-xs font-bold text-slate-500 tracking-wider">
                      พิมพ์ชื่อหน่วยงานเพื่อค้นหา <span className="text-rose-500" aria-hidden="true">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="agency-search"
                        type="text"
                        disabled={!form.affiliation}
                        value={searchAgency}
                        onChange={(e) => {
                          setSearchAgency(e.target.value);
                          setShowAgencyList(true);
                        }}
                        onFocus={() => setShowAgencyList(true)}
                        placeholder={form.affiliation ? "พิมพ์ชื่อย่อหรือชื่อหน่วยงาน..." : "กรุณาเลือกสังกัดด้านบน..."}
                        className="h-11 w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500"
                      />
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
                    </div>
                    {errors.unitId && <p className="text-xs font-medium text-rose-600">{errors.unitId}</p>}
                    {showAgencyList && form.affiliation && (
                      <div className="absolute z-50 w-full mt-2 bg-white border border-slate-100 rounded-2xl shadow-2xl overflow-hidden p-2 max-h-[300px] overflow-y-auto no-scrollbar animate-in slide-in-from-top-2 duration-200">
                        {filteredAgencies.map((a) => (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => {
                              setForm({ ...form, unitId: a.id });
                              setSearchAgency(a.shortName ? `${a.shortName} — ${a.unitName}` : a.unitName);
                              setShowAgencyList(false);
                              if (errors.unitId) setErrors({ ...errors, unitId: "" });
                            }}
                            className="w-full text-left p-4 rounded-xl text-sm font-bold hover:bg-primary-50 group flex items-center justify-between gap-3 transition-colors"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                {a.shortName && (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-primary-50 text-primary border border-primary-200 text-xs font-bold shrink-0">
                                    {a.shortName}
                                  </span>
                                )}
                                <p className="text-slate-900 truncate group-hover:text-primary">{a.unitName}</p>
                              </div>
                            </div>
                            {form.unitId === a.id && (
                              <div className="w-6 h-6 bg-primary rounded-lg flex items-center justify-center shadow-sm shrink-0">
                                <Check className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                              </div>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* Primary Dispatch Letter fields for AGENCY (ที่ ศธ. + ลงวันที่หนังสือส่ง) */}
              {isAgency && (
                <div className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                  <div className="space-y-2">
                    <label htmlFor="agency-book-no-moe" className="text-xs font-bold text-slate-500 tracking-wider block">
                      เลขที่ / วันที่ (หนังสือนำส่ง) <span className="text-rose-500" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="agency-book-no-moe"
                      value={form.bookNoMoe}
                      onChange={(e) => {
                        setForm({ ...form, bookNoMoe: e.target.value });
                        if (errors.bookNoMoe) setErrors({ ...errors, bookNoMoe: "" });
                      }}
                      placeholder="เช่น ศธ 04009/..."
                      className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100"
                    />
                    {errors.bookNoMoe && <p className="text-xs font-medium text-rose-600">{errors.bookNoMoe}</p>}
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="agency-date-moe" className="text-xs font-bold text-slate-500 tracking-wider block">
                      ลงวันที่ (หนังสือ ศธ) <span className="text-rose-500" aria-hidden="true">*</span>
                    </label>
                    <ThaiDatePicker
                      id="agency-date-moe"
                      value={form.dateMoe}
                      placeholder="เลือกวันที่หนังสือ ศธ..."
                      onChange={(v) => {
                        setForm({ ...form, dateMoe: v });
                        if (errors.dateMoe) setErrors({ ...errors, dateMoe: "" });
                      }}
                    />
                    {errors.dateMoe && <p className="text-xs font-medium text-rose-600">{errors.dateMoe}</p>}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Section 2: Subject & Types (Wrapped in Extend container for AGENCY) */}
          <div className={cn(isAgency && "relative pl-5 md:pl-7 border-l-2 border-primary-200 ml-3 md:ml-5 space-y-6")}>
            {isAgency && (
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-primary-50 border border-primary-200 text-xs font-bold text-primary">
                <span>รายการ{docTerm}ภายใต้หนังสือส่งฉบับนี้</span>
              </div>
            )}
            <div className="bg-white rounded-2xl border border-slate-100 p-10 shadow-xl shadow-slate-900/5 space-y-8">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-rose-50 rounded-xl flex items-center justify-center text-rose-600 border border-rose-100"><Plus className="w-5 h-5" aria-hidden="true" /></div>
                <h3 className="text-xl font-bold text-primary tracking-tight">รายละเอียดเนื้อหา{docTerm}</h3>
              </div>

              <div className="space-y-8">
                {/* 1. Document Category Radio Buttons (First item in card) */}
                <fieldset className="p-6 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-4">
                  <legend className="text-xs font-bold text-slate-600 tracking-wider px-1">
                    รูปแบบเอกสาร / หนังสือราชการ <span className="text-rose-500" aria-hidden="true">*</span>
                  </legend>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {documentCategories.map((cat) => {
                      const selected = form.documentCategory === cat.code;
                      return (
                        <label
                          key={cat.code}
                          title={cat.description || cat.name}
                          className={cn(
                            "min-h-12 px-4 py-3 rounded-xl border-2 cursor-pointer transition-all flex flex-col items-center justify-center gap-1 text-center select-none has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary has-[:focus-visible]:ring-offset-2",
                            selected
                              ? "bg-primary-50 text-primary border-primary ring-2 ring-primary-200 hover:bg-primary-100"
                              : "bg-white border-slate-200 text-slate-700 hover:border-primary-200 hover:text-primary"
                          )}
                        >
                          <input
                            type="radio"
                            name="documentCategory"
                            value={cat.code}
                            checked={selected}
                            onChange={() => {
                              if (form.documentCategory === cat.code) return;
                              setForm((prev) => {
                                const nextOrderType =
                                  cat.code === "ORDER"
                                    ? isPilotRequestType(prev.orderType)
                                      ? ""
                                      : prev.orderType
                                    : cat.code === "REQUEST"
                                      ? isPilotRequestType(prev.orderType)
                                        ? prev.orderType
                                        : ""
                                      : cat.name;
                                const nextSubject =
                                  prev.documentCategory === "REQUEST" &&
                                    cat.code !== "REQUEST" &&
                                    isPilotRequestType(prev.subject.trim())
                                    ? ""
                                    : prev.subject;
                                return {
                                  ...prev,
                                  ...getClearedClerkSectionFields(),
                                  documentCategory: cat.code,
                                  orderTypeId: cat.code === "ORDER" ? prev.orderTypeId : "",
                                  orderType: nextOrderType,
                                  witthayatanaItems:
                                    cat.code === "ORDER" && nextOrderType === "วิทยฐานะ"
                                      ? prev.witthayatanaItems
                                      : [{ ...EMPTY_ORDER_ITEM_ROW }],
                                  subject: nextSubject,
                                };
                              });
                              if (!isAgency) setPreviewFileToken("");
                              setErrors((prev) => ({
                                ...clearClerkSectionErrors(prev),
                                documentCategory: "",
                                orderTypeId: "",
                                orderType: "",
                                orderNo: "",
                                witthayatanaItems: "",
                              }));
                            }}
                            className="sr-only"
                          />
                          <div className="flex items-center justify-center gap-1.5 font-bold text-sm">
                            {selected && <Check className="w-4 h-4 shrink-0" aria-hidden="true" />}
                            <span>{cat.name}</span>
                          </div>
                          {cat.description && (
                            <span className="text-xs font-normal text-slate-500 line-clamp-2 leading-snug">
                              {cat.description}
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                  {errors.documentCategory && <p className="text-xs font-medium text-rose-600">{errors.documentCategory}</p>}
                </fieldset>

                {/* 2. 13 Order Types (Shown only when "คำสั่ง" is selected) */}
                {form.documentCategory === "ORDER" && (
                  <fieldset className="p-6 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-4">
                    <legend className="text-xs font-bold text-slate-600 tracking-wider px-1">
                      ประเภทของคำสั่ง <span className="text-rose-500" aria-hidden="true">*</span>
                    </legend>
                    <div className="flex flex-wrap gap-3">
                      {orderTypes.map((opt) => {
                        const selected = form.orderTypeId === opt.id;
                        return (
                          <label
                            key={opt.id}
                            className={cn(
                              "min-h-12 px-5 py-3 rounded-xl border-2 cursor-pointer transition-all flex items-center gap-2 font-bold text-xs shadow-sm select-none has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary has-[:focus-visible]:ring-offset-2",
                              selected
                                ? "bg-primary-50 text-primary border-primary ring-2 ring-primary-200 hover:bg-primary-100"
                                : "bg-white border-slate-200 text-slate-700 hover:border-primary-200 hover:text-primary"
                            )}
                          >
                            <input
                              type="radio"
                              name="orderTypeId"
                              value={opt.id}
                              checked={selected}
                              onChange={() => {
                                if (form.orderTypeId === opt.id) return;
                                const keepW = opt.typeName.trim() === "วิทยฐานะ";
                                setForm((prev) => ({
                                  ...prev,
                                  ...getClearedClerkSectionFields(),
                                  orderTypeId: opt.id,
                                  orderType: opt.typeName,
                                  witthayatanaItems: keepW ? prev.witthayatanaItems : [{ ...EMPTY_ORDER_ITEM_ROW }],
                                }));
                                if (!isAgency) setPreviewFileToken("");
                                setErrors((prev) => ({
                                  ...clearClerkSectionErrors(prev),
                                  orderTypeId: "",
                                  witthayatanaItems: "",
                                }));
                              }}
                              className="sr-only"
                            />
                            {selected && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                            <span>{opt.typeName}</span>
                          </label>
                        );
                      })}
                    </div>
                    {errors.orderTypeId && <p className="text-xs font-medium text-rose-600">{errors.orderTypeId}</p>}
                  </fieldset>
                )}

                {/* 2b. 4 Pilot Request Types (Shown only when "คำขอ" is selected) */}
                {form.documentCategory === "REQUEST" && (
                  <fieldset className="p-6 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-4">
                    <legend className="text-xs font-bold text-slate-600 tracking-wider px-1">
                      ประเภทคำขอ <span className="text-rose-500" aria-hidden="true">*</span>
                    </legend>
                    <div id="request-types" className="flex flex-wrap gap-3">
                      {PILOT_REQUEST_TYPES.map((reqType) => {
                        const selected = form.orderType === reqType;
                        return (
                          <button
                            key={reqType}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => {
                              if (form.orderType === reqType) return;
                              setForm((prev) => ({
                                ...prev,
                                ...getClearedClerkSectionFields(),
                                orderTypeId: "",
                                orderType: reqType,
                                subject: applyRequestTypeToSubject(prev.subject, reqType),
                              }));
                              if (!isAgency) setPreviewFileToken("");
                              setErrors((prev) => ({
                                ...clearClerkSectionErrors(prev),
                                orderType: "",
                                subject: "",
                              }));
                            }}
                            className={cn(
                              "min-h-12 px-5 py-3 rounded-xl border-2 cursor-pointer transition-all flex items-center gap-2 font-bold text-xs shadow-sm select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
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
                    {errors.orderType && <p className="text-xs font-medium text-rose-600">{errors.orderType}</p>}
                  </fieldset>
                )}

                {/* 3. Order Subject (optional when bundled sets use per-set รายการเรื่อง) */}
                {!isBundledSets && (
                  <div className="space-y-2">
                    <label htmlFor="order-subject" className="text-xs font-bold text-slate-500 tracking-wider block">
                      ชื่อเรื่อง{docTerm} <span className="text-rose-500" aria-hidden="true">*</span>
                    </label>
                    <textarea
                      id="order-subject"
                      value={form.subject}
                      onChange={(e) => {
                        setForm({ ...form, subject: e.target.value });
                        if (errors.subject) setErrors({ ...errors, subject: "" });
                      }}
                      className="min-h-[120px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium leading-relaxed text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500"
                      placeholder={`ระบุชื่อเรื่อง${docTerm}ตามหนังสือ...`}
                    />
                    {errors.subject && <p className="text-xs font-medium text-rose-600">{errors.subject}</p>}
                  </div>
                )}

              </div>
            </div>

            {isAgency && (
              <div className="bg-white rounded-2xl border border-slate-100 p-10 shadow-xl shadow-slate-900/5 space-y-8">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center text-amber-600 border border-amber-100">
                    <FileText className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-primary tracking-tight">รายการ{docTerm}และเอกสารแนบ</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      บันทึกชุด{docTerm}ย่อยภายใต้หนังสือส่งฉบับนี้พร้อมอัปโหลดไฟล์{docTerm}หลัก (PDF)
                    </p>
                  </div>
                </div>
                <ClerkOrderItemsPanel
                  mode="edit"
                  documentTerm={docTerm}
                  requireOrderNo={form.documentCategory === "ORDER"}
                  requireWitthayatana={showWitthayatanaFields}
                  sets={form.clerkOrderSets}
                  config={witthayatanaConfig}
                  subjectOptions={filteredClerkSubjectOptions}
                  errors={errors}
                  onChange={(nextSets) => setForm({ ...form, clerkOrderSets: nextSets })}
                  onClearError={(key) => {
                    if (errors[key]) setErrors({ ...errors, [key]: "" });
                  }}
                  onPreviewFile={(token, setIdx) => {
                    setPreviewFileToken(token);
                    setPreviewSetIndex(setIdx ?? null);
                  }}
                  activePreviewToken={activePreviewToken}
                />
              </div>
            )}
          </div>

          {/* Section 3: Receive Registration & Attachments (OTEPC Staff only — hidden for AGENCY) */}
          {!isAgency && (
            <div className="bg-white rounded-2xl border border-slate-100 p-10 shadow-xl shadow-slate-900/5 space-y-8">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center text-amber-600 border border-amber-100">
                  <FileText className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-primary tracking-tight">ลงทะเบียนหนังสือรับ และไฟล์แนบประกอบ</h3>
                </div>
              </div>

              <div className="space-y-6">
                {/* Row 1: ที่ ศธ + ลงวันที่ */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label htmlFor="book-no-moe" className="text-xs font-bold text-slate-500 tracking-wider block">
                      ที่ ศธ
                    </label>
                    <input
                      id="book-no-moe"
                      value={form.bookNoMoe}
                      onChange={(e) => setForm({ ...form, bookNoMoe: e.target.value })}
                      placeholder=" 04009/..."
                      className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="date-moe" className="text-xs font-bold text-slate-500 tracking-wider block">
                      ลงวันที่ (หนังสือ ศธ)
                    </label>
                    <ThaiDatePicker
                      id="date-moe"
                      value={form.dateMoe}
                      placeholder="เลือกวันที่หนังสือ ศธ..."
                      onChange={(v) => setForm({ ...form, dateMoe: v })}
                    />
                  </div>
                </div>

                {/* Row 2: เลขรับ ก.ค.ศ. */}
                {!isAgency && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label htmlFor="book-no-otepc" className="text-xs font-bold text-slate-500 tracking-wider block">
                        เลขรับ ก.ค.ศ.
                      </label>
                      <input
                        id="book-no-otepc"
                        value={form.bookNoOtepc}
                        onChange={(e) => setForm({ ...form, bookNoOtepc: e.target.value })}
                        placeholder="เช่น 1234"
                        className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500"
                      />
                    </div>
                  </div>
                )}

                {/* Row 3: เลขรับ ภต. + ลงวันที่ */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label htmlFor="book-no-mission" className="text-xs font-bold text-slate-500 tracking-wider block">
                      เลขรับ ภต. <span className="text-rose-500" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="book-no-mission"
                      value={form.bookNoMission}
                      onChange={(e) => {
                        setForm({ ...form, bookNoMission: e.target.value });
                        if (errors.bookNoMission) setErrors({ ...errors, bookNoMission: "" });
                      }}
                      placeholder="เช่น 5678"
                      className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500"
                    />
                    {errors.bookNoMission && <p className="text-xs font-medium text-rose-600">{errors.bookNoMission}</p>}
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="date-mission" className="text-xs font-bold text-slate-500 tracking-wider block">
                      ลงวันที่ (รับ ภต.) <span className="text-rose-500" aria-hidden="true">*</span>
                    </label>
                    <ThaiDatePicker
                      id="date-mission"
                      value={form.dateMission}
                      placeholder="เลือกวันที่รับ ภต...."
                      onChange={(v) => {
                        setForm({ ...form, dateMission: v });
                        if (errors.dateMission) setErrors({ ...errors, dateMission: "" });
                      }}
                    />
                    {errors.dateMission && <p className="text-xs font-medium text-rose-600">{errors.dateMission}</p>}
                  </div>
                </div>

                {/* Row 4 (OTEPC/CLERK): Bundled sets */}
                {isBundledSets ? (
                  <ClerkOrderItemsPanel
                    mode="edit"
                    documentTerm={docTerm}
                    requireOrderNo={form.documentCategory === "ORDER"}
                    requireWitthayatana={showWitthayatanaFields}
                    sets={form.clerkOrderSets}
                    config={witthayatanaConfig}
                    subjectOptions={filteredClerkSubjectOptions}
                    errors={errors}
                    onChange={(nextSets) => setForm({ ...form, clerkOrderSets: nextSets })}
                    onClearError={(key) => {
                      if (errors[key]) setErrors({ ...errors, [key]: "" });
                    }}
                    onPreviewFile={(token, setIdx) => {
                      setPreviewFileToken(token);
                      setPreviewSetIndex(setIdx ?? null);
                    }}
                    activePreviewToken={activePreviewToken}
                  />
                ) : (
                  <>
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-5 space-y-5">
                      <p className="text-xs font-bold text-slate-600 tracking-wider">ข้อมูลรายการ{docTerm}</p>
                      {orderNoAndDateFields}
                    </div>

                    <div className="h-px w-full bg-slate-100" />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-2">
                        <FileUpload
                          label={`ไฟล์${docTerm}หลัก (PDF) *`}
                          accept=".pdf,application/pdf"
                          allowedExts={MAIN_FILE_EXTS}
                          helperText="เฉพาะไฟล์ PDF สูงสุด 10MB"
                          onUploadSuccess={(t) => {
                            setForm((prev) => ({ ...prev, mainFileToken: t }));
                            setErrors((prev) =>
                              prev.mainFileToken ? { ...prev, mainFileToken: "" } : prev,
                            );
                          }}
                          onClear={() =>
                            setForm((prev) => ({ ...prev, mainFileToken: "" }))
                          }
                          existingToken={form.mainFileToken}
                        />
                        {errors.mainFileToken && <p className="text-xs font-medium text-rose-600">{errors.mainFileToken}</p>}
                      </div>
                      <FileUpload
                        label="เอกสารแนบประกอบอื่น ๆ"
                        accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx"
                        allowedExts={ATTACHMENT_EXTS}
                        helperText="PDF, รูปภาพ, Word, Excel สูงสุด 10MB"
                        onUploadSuccess={(t) =>
                          setForm((prev) => ({
                            ...prev,
                            attachmentTokens: [...prev.attachmentTokens, t],
                          }))
                        }
                        onClear={() =>
                          setForm((prev) => ({ ...prev, attachmentTokens: [] }))
                        }
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {currentReview && (
            <OrderPrecheck sets={form.clerkOrderSets} errors={currentReview.issues}
              requirePosition={showWitthayatanaFields} checks={currentReview.checks} unitName={currentReview.unitName} />
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <button type="button" onClick={(e) => handleSubmit(e, true)}
              disabled={saveDraftLoading || loading || loadingDraft}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white p-4 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
              {saveDraftLoading ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}บันทึกร่าง
            </button>
            <button type="button" onClick={(e) => handleSubmit(e, false)}
              disabled={loading || saveDraftLoading || loadingDraft}
              className="flex items-center justify-center gap-2 rounded-xl bg-primary p-4 text-sm font-bold text-white hover:bg-primary-700 disabled:opacity-50">
              {loading ? <Loader2 size={18} className="animate-spin" /> : ready ? <Send size={18} /> : <ShieldCheck size={18} />}
              {ready ? duplicate ? "ยืนยันส่งแม้พบรายการที่อาจซ้ำ" : "ยืนยันส่ง " + form.clerkOrderSets.length + " รายการ"
                : currentReview ? "ตรวจสอบอีกครั้ง" : "ตรวจสอบก่อนส่ง"}
            </button>
          </div>
        </div>

        {/* Live Document Preview Sidebar (5/12) */}
        <div className="xl:col-span-5 h-[calc(100vh-160px)] sticky top-12">
          {activePreviewToken ? (
            <div className="flex flex-col h-full bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 bg-primary-50 text-primary border border-primary-200 rounded-xl flex items-center justify-center shrink-0">
                    <Eye className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-primary leading-none mb-1">
                      การตรวจสอบไฟล์{activePreviewSetIdx !== null ? ` · ชุด${docTerm}ที่ ${activePreviewSetIdx + 1}` : ""}
                    </p>
                    <p className="text-sm font-bold text-slate-900 leading-none tracking-tight truncate">ตัวอย่างเอกสารบันทึก</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsFullscreenPreview(true)}
                    title="เปิดดูเต็มหน้าจอ"
                    aria-label="เปิดดูเต็มหน้าจอ"
                    className="h-9 w-9 rounded-xl bg-white text-slate-600 border border-slate-200 hover:bg-primary-50 hover:text-primary hover:border-primary-200 flex items-center justify-center transition-colors"
                  >
                    <Maximize2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                  {activePreviewBlobUrl && (
                    <button
                      type="button"
                      onClick={() => window.open(activePreviewBlobUrl, "_blank", "noopener,noreferrer")}
                      title="เปิดในหน้าต่างใหม่"
                      aria-label="เปิดในหน้าต่างใหม่"
                      className="h-9 w-9 rounded-xl bg-white text-slate-600 border border-slate-200 hover:bg-primary-50 hover:text-primary hover:border-primary-200 flex items-center justify-center transition-colors"
                    >
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                  <span className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-lg text-xs font-bold border border-emerald-200">
                    พร้อมตรวจสอบ
                  </span>
                </div>
              </div>

              <div className="flex-1 min-h-0 bg-slate-50">
                <LiveFilePreview token={activePreviewToken} />
              </div>

              <div className="p-4 bg-white border-t border-slate-200 space-y-3">
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-start gap-3 text-emerald-900">
                  <div className="w-7 h-7 rounded-lg bg-white flex items-center justify-center shrink-0 border border-emerald-200">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-emerald-900">AI ตรวจสอบความปลอดภัยแล้ว</p>
                    <p className="text-xs font-medium text-emerald-800 leading-relaxed">
                      ผ่านการตรวจสอบไฟล์จาก Google Services <span className="font-bold">&ldquo;Magika&rdquo;</span> เพื่อความปลอดภัยของระบบ
                    </p>
                  </div>
                </div>

                <a
                  href={`/api/files/download/${activePreviewToken}`}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full px-5 py-3 bg-primary text-white rounded-xl font-bold text-xs tracking-wider hover:bg-primary-700 transition-colors flex items-center justify-center gap-2.5"
                >
                  <Upload className="w-4 h-4 rotate-180" aria-hidden="true" /> ดาวน์โหลดไฟล์ต้นฉบับ
                </a>
              </div>
            </div>
          ) : (
            <div className="h-full bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 gap-6 p-12 text-center hover:bg-white hover:border-primary-200 transition-colors">
              <div className="relative">
                <div className="w-28 h-28 bg-white rounded-2xl border border-slate-200 shadow-sm flex items-center justify-center">
                  <FileText className="w-14 h-14 text-slate-300" aria-hidden="true" />
                </div>
                <div className="absolute -bottom-3 -right-3 w-11 h-11 bg-primary-50 rounded-xl border border-primary-200 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5 text-primary" aria-hidden="true" />
                </div>
              </div>
              <div className="space-y-2">
                <p className="text-sm font-bold text-slate-700">รอพรีวิวเอกสาร</p>
                <p className="text-xs font-medium text-slate-500 leading-relaxed max-w-[280px] mx-auto">
                  อัปโหลดไฟล์{docTerm} (PDF หรือรูปภาพ) เพื่อตรวจสอบความถูกต้องผ่านระบบ Google AI แบบอัตโนมัติ
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmationDialog isOpen={showResetConfirm} onClose={() => setShowResetConfirm(false)} onConfirm={handleReset} title="ล้างค่าข้อมูลทั้งหมด?" message="ข้อมูลและไฟล์ที่อัปโหลดไว้ในฟอร์มนี้จะถูกล้างทั้งหมด คุณแน่ใจหรือไม่?" confirmLabel="ยืนยันล้างค่าข้อมูล" variant="danger" />

      {isFullscreenPreview && activePreviewToken && (
        <div
          className="fixed inset-0 z-[500] bg-slate-200/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="ดูตัวอย่างเอกสารแบบเต็มหน้าจอ"
          onClick={() => setIsFullscreenPreview(false)}
        >
          <div
            className="w-[95vw] h-[92vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-primary-50 text-primary border border-primary-200 rounded-xl flex items-center justify-center shrink-0">
                  <Eye className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-bold text-primary">
                    ตัวอย่างเอกสารบันทึก{activePreviewSetIdx !== null ? ` · ชุด${docTerm}ที่ ${activePreviewSetIdx + 1}` : ""}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {activePreviewBlobUrl && (
                  <button
                    type="button"
                    onClick={() => window.open(activePreviewBlobUrl, "_blank", "noopener,noreferrer")}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white text-slate-700 border border-slate-300 hover:bg-primary-50 hover:text-primary hover:border-primary-200 text-xs font-semibold transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    เปิดในหน้าต่างใหม่
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsFullscreenPreview(false)}
                  aria-label="ปิดหน้าต่างพรีวิว"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 text-xs font-semibold transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                  ปิด (Esc)
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0 bg-slate-50">
              <LiveFilePreview token={activePreviewToken} showToolbar />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function NewOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-[1600px] mx-auto py-16 flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-primary" aria-hidden="true" />
        </div>
      }
    >
      <NewOrderPageContent />
    </Suspense>
  );
}
