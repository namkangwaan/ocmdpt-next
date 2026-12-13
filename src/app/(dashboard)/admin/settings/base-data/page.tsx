"use client";

import { useFocusTrap } from "@/hooks/use-focus-trap";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  validateMasterItemForm,
  validateOrderTypeForm,
} from "@/lib/validation/admin";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Briefcase,
  Check,
  CheckCircle,
  Edit2,
  FileText,
  Link2,
  Loader2,
  Plus,
  Save,
  Search,
  TableProperties,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

interface OrderType {
  id: string;
  typeName: string;
  description: string;
  isActive: boolean;
}

interface MasterItem {
  id: string;
  name: string;
  orderTypeName?: string;
  defaultPosition?: string;
  defaultStanding?: string;
  sortOrder: number;
  isActive: boolean;
}

interface PositionStandingLink {
  id: string;
  positionId: string;
  standingId: string;
}

interface DocumentCategoryItem {
  id: string;
  code: string;
  name: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
}

type ActiveTab =
  | "document-categories"
  | "order-types"
  | "order-subjects"
  | "positions-standings"
  | "links";
type ModalKind =
  | "document-category"
  | "order-type"
  | "position"
  | "standing"
  | "order-subject";

export default function BaseDataSettingsPage() {
  const { success, error } = useToast();
  const [activeTab, setActiveTab] = useState<ActiveTab>("document-categories");

  const [documentCategories, setDocumentCategories] = useState<DocumentCategoryItem[]>([]);
  const [types, setTypes] = useState<OrderType[]>([]);
  const [subjects, setSubjects] = useState<MasterItem[]>([]);
  const [positions, setPositions] = useState<MasterItem[]>([]);
  const [standings, setStandings] = useState<MasterItem[]>([]);
  const [links, setLinks] = useState<PositionStandingLink[]>([]);

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Modal state for OrderType / Position / Standing
  const [showModal, setShowModal] = useState(false);
  const modalTrapRef = useFocusTrap(showModal, () => setShowModal(false));
  const [modalKind, setModalKind] = useState<ModalKind>("order-type");
  const [editingOrderType, setEditingOrderType] = useState<OrderType | null>(null);
  const [editingDocCategory, setEditingDocCategory] = useState<DocumentCategoryItem | null>(null);
  const [editingMaster, setEditingMaster] = useState<MasterItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [orderTypeForm, setOrderTypeForm] = useState({ typeName: "", description: "" });
  const [docCategoryForm, setDocCategoryForm] = useState({
    code: "",
    name: "",
    description: "",
    sortOrder: 0,
    isActive: true,
  });
  const [masterForm, setMasterForm] = useState({
    name: "",
    orderTypeName: "",
    defaultPosition: "",
    defaultStanding: "",
    sortOrder: 0,
    isActive: true,
  });

  // Position <-> Standing link editor state
  const [selectedPositionId, setSelectedPositionId] = useState<string>("");
  const [draftStandingIds, setDraftStandingIds] = useState<string[]>([]);
  const [savingLinks, setSavingLinks] = useState(false);

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [dcRes, otRes, wRes, subRes] = await Promise.all([
        fetch("/api/admin/document-categories", { credentials: "include" }),
        fetch("/api/config/order-types", { credentials: "include" }),
        fetch("/api/admin/witthayatana", { credentials: "include" }),
        fetch("/api/admin/order-subjects", { credentials: "include" }),
      ]);
      const [dcData, otData, wData, subData] = await Promise.all([
        dcRes.json(),
        otRes.json(),
        wRes.json(),
        subRes.json(),
      ]);
      if (dcData.success) {
        setDocumentCategories(Array.isArray(dcData.data) ? dcData.data : []);
      } else {
        error("โหลดรูปแบบเอกสารไม่สำเร็จ", dcData.message);
      }
      if (otData.success) {
        setTypes(Array.isArray(otData.data) ? otData.data : []);
      } else {
        error("โหลดประเภทคำสั่งไม่สำเร็จ", otData.message);
      }
      if (subData.success) {
        setSubjects(Array.isArray(subData.data) ? subData.data : []);
      } else {
        error("โหลดรายการเรื่องไม่สำเร็จ", subData.message);
      }
      if (wData.success && wData.data) {
        const nextPositions: MasterItem[] = Array.isArray(wData.data.positions) ? wData.data.positions : [];
        const nextStandings: MasterItem[] = Array.isArray(wData.data.standings) ? wData.data.standings : [];
        const nextLinks: PositionStandingLink[] = Array.isArray(wData.data.links) ? wData.data.links : [];
        setPositions(nextPositions);
        setStandings(nextStandings);
        setLinks(nextLinks);
        setSelectedPositionId((prev) =>
          prev && nextPositions.some((p) => p.id === prev) ? prev : nextPositions[0]?.id ?? "",
        );
      } else {
        error("โหลดข้อมูลตำแหน่งและวิทยฐานะไม่สำเร็จ", wData.message);
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  useEffect(() => {
    if (!selectedPositionId) {
      setDraftStandingIds([]);
      return;
    }
    const ids = links
      .filter((l) => l.positionId === selectedPositionId)
      .map((l) => l.standingId);
    setDraftStandingIds(ids);
  }, [selectedPositionId, links]);

  const filteredTypes = useMemo(
    () =>
      types.filter(
        (t) =>
          t.typeName.toLowerCase().includes(search.toLowerCase()) ||
          t.description.toLowerCase().includes(search.toLowerCase()),
      ),
    [types, search],
  );

  const filteredDocumentCategories = useMemo(
    () =>
      documentCategories.filter(
        (c) =>
          c.name.toLowerCase().includes(search.toLowerCase()) ||
          c.code.toLowerCase().includes(search.toLowerCase()) ||
          c.description.toLowerCase().includes(search.toLowerCase()),
      ),
    [documentCategories, search],
  );

  const filteredSubjects = useMemo(
    () =>
      subjects.filter((s) =>
        s.name.toLowerCase().includes(search.toLowerCase()),
      ),
    [subjects, search],
  );

  const openDocCategoryModal = (item: DocumentCategoryItem | null) => {
    setModalKind("document-category");
    setEditingDocCategory(item);
    setEditingOrderType(null);
    setEditingMaster(null);
    setDocCategoryForm(
      item
        ? {
            code: item.code,
            name: item.name,
            description: item.description,
            sortOrder: item.sortOrder,
            isActive: item.isActive,
          }
        : {
            code: "",
            name: "",
            description: "",
            sortOrder: documentCategories.length + 1,
            isActive: true,
          },
    );
    setShowModal(true);
  };

  const openOrderTypeModal = (item: OrderType | null) => {
    setModalKind("order-type");
    setEditingDocCategory(null);
    setEditingOrderType(item);
    setEditingMaster(null);
    setOrderTypeForm(
      item ? { typeName: item.typeName, description: item.description } : { typeName: "", description: "" },
    );
    setShowModal(true);
  };

  const openMasterModal = (kind: "position" | "standing" | "order-subject", item: MasterItem | null) => {
    setModalKind(kind);
    setEditingOrderType(null);
    setEditingMaster(item);
    setMasterForm(
      item
        ? {
            name: item.name,
            orderTypeName: item.orderTypeName || "",
            defaultPosition: item.defaultPosition || "",
            defaultStanding: item.defaultStanding || "",
            sortOrder: item.sortOrder,
            isActive: item.isActive,
          }
        : {
            name: "",
            orderTypeName: "",
            defaultPosition: "",
            defaultStanding: "",
            sortOrder: 0,
            isActive: true,
          },
    );
    setShowModal(true);
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    let url = "";
    let method: "POST" | "PUT" = "POST";
    let bodyJson = "";

    if (modalKind === "document-category") {
      if (!docCategoryForm.name.trim()) {
        error("ข้อมูลไม่ถูกต้อง", "กรุณาระบุชื่อรูปแบบเอกสาร / หนังสือราชการ");
        return;
      }
      url = editingDocCategory
        ? `/api/admin/document-categories/${editingDocCategory.id}`
        : "/api/admin/document-categories";
      method = editingDocCategory ? "PUT" : "POST";
      bodyJson = JSON.stringify({
        code: docCategoryForm.code.trim(),
        name: docCategoryForm.name.trim(),
        description: docCategoryForm.description.trim(),
        sortOrder: Number(docCategoryForm.sortOrder) || 0,
        isActive: docCategoryForm.isActive,
      });
    } else if (modalKind === "order-type") {
      const validated = validateOrderTypeForm(orderTypeForm);
      if (!validated.success) {
        error("ข้อมูลไม่ถูกต้อง", validated.firstError);
        return;
      }
      url = editingOrderType ? `/api/order-types/${editingOrderType.id}` : "/api/order-types";
      method = editingOrderType ? "PUT" : "POST";
      bodyJson = JSON.stringify(validated.data);
    } else {
      const validated = validateMasterItemForm(masterForm);
      if (!validated.success) {
        error("ข้อมูลไม่ถูกต้อง", validated.firstError);
        return;
      }
      if (modalKind === "position") {
        url = editingMaster
          ? `/api/admin/witthayatana/positions/${editingMaster.id}`
          : "/api/admin/witthayatana/positions";
      } else if (modalKind === "order-subject") {
        url = editingMaster
          ? `/api/admin/order-subjects/${editingMaster.id}`
          : "/api/admin/order-subjects";
      } else {
        url = editingMaster
          ? `/api/admin/witthayatana/standings/${editingMaster.id}`
          : "/api/admin/witthayatana/standings";
      }
      method = editingMaster ? "PUT" : "POST";
      bodyJson = JSON.stringify(validated.data);
    }

    setSaving(true);
    try {
      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: bodyJson,
      });
      const data = await res.json();
      if (data.success) {
        success("บันทึกข้อมูลเรียบร้อยแล้ว");
        setShowModal(false);
        fetchAllData();
      } else {
        error("บันทึกไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถบันทึกข้อมูลได้");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDocCategory = async (item: DocumentCategoryItem) => {
    if (!confirm(`ยืนยันการลบรูปแบบเอกสาร "${item.name}"?`)) return;
    try {
      const res = await fetch(`/api/admin/document-categories/${item.id}`, {
        method: "DELETE",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      const data = await res.json();
      if (data.success) {
        success("ลบรูปแบบเอกสารเรียบร้อยแล้ว");
        fetchAllData();
      } else {
        error("ลบไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาดในการลบ");
    }
  };

  const handleDeleteOrderType = async (id: string) => {
    if (!confirm("คุณแน่ใจหรือไม่ว่าต้องการลบประเภทคำสั่งนี้?")) return;
    try {
      const res = await fetch(`/api/order-types/${id}`, {
        method: "DELETE",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      const data = await res.json();
      if (data.success) {
        success("ลบประเภทคำสั่งเรียบร้อย");
        fetchAllData();
      } else {
        error("ลบไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาดในการลบ");
    }
  };

  const handleDeleteMaster = async (kind: "position" | "standing" | "order-subject", id: string, name: string) => {
    const label = kind === "position" ? "ตำแหน่ง" : kind === "order-subject" ? "รายการเรื่อง" : "วิทยฐานะ";
    if (!confirm(`ยืนยันการลบ${label} "${name}"?`)) return;
    const base =
      kind === "position"
        ? "/api/admin/witthayatana/positions"
        : kind === "order-subject"
          ? "/api/admin/order-subjects"
          : "/api/admin/witthayatana/standings";
    try {
      const res = await fetch(`${base}/${id}`, {
        method: "DELETE",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      const data = await res.json();
      if (data.success) {
        success(`ลบ${label}เรียบร้อยแล้ว`);
        fetchAllData();
      } else {
        error("ลบไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาดในการลบ");
    }
  };

  const toggleStandingInDraft = (standingId: string) => {
    setDraftStandingIds((prev) =>
      prev.includes(standingId) ? prev.filter((id) => id !== standingId) : [...prev, standingId],
    );
  };

  const handleSaveLinks = async () => {
    if (!selectedPositionId) return;
    setSavingLinks(true);
    try {
      const res = await fetch("/api/admin/witthayatana/links", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({
          positionId: selectedPositionId,
          standingIds: draftStandingIds,
        }),
      });
      const data = await res.json();
      if (data.success) {
        success("บันทึกความเชื่อมโยงเรียบร้อยแล้ว");
        fetchAllData();
      } else {
        error("บันทึกไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถบันทึกความเชื่อมโยงได้");
    } finally {
      setSavingLinks(false);
    }
  };

  const selectedPosition = positions.find((p) => p.id === selectedPositionId) ?? null;

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-16">
      {/* Breadcrumb & Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            href="/admin/settings"
            aria-label="กลับหน้าตั้งค่าระบบ"
            className="p-2 hover:bg-slate-100 rounded-full transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-slate-500" aria-hidden="true" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold font-display text-slate-900 tracking-tight">ตั้งค่าข้อมูลพื้นฐาน</h1>
            <p className="text-slate-500 text-sm font-medium">
              จัดการประเภทคำสั่ง ตำแหน่ง วิทยฐานะ และความเชื่อมโยงระหว่างตำแหน่งกับวิทยฐานะ
            </p>
          </div>
        </div>

        {activeTab === "document-categories" && (
          <button
            type="button"
            onClick={() => openDocCategoryModal(null)}
            className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl font-bold text-sm hover:bg-primary-700 shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> เพิ่มรูปแบบเอกสาร
          </button>
        )}
        {activeTab === "order-types" && (
          <button
            type="button"
            onClick={() => openOrderTypeModal(null)}
            className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl font-bold text-sm hover:bg-primary-700 shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> เพิ่มประเภทคำสั่ง
          </button>
        )}
        {activeTab === "order-subjects" && (
          <button
            type="button"
            onClick={() => openMasterModal("order-subject", null)}
            className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl font-bold text-sm hover:bg-primary-700 shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> เพิ่มรายการเรื่อง
          </button>
        )}
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 tracking-wider">ประเภทคำสั่งทั้งหมด</span>
            <TableProperties className="w-5 h-5 text-primary" aria-hidden="true" />
          </div>
          <p className="text-3xl font-bold text-slate-900">{types.length}</p>
          <p className="text-xs text-slate-500 mt-1">พร้อมใช้งานในระบบ</p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 tracking-wider">ตำแหน่ง / วิทยฐานะ</span>
            <Briefcase className="w-5 h-5 text-primary" aria-hidden="true" />
          </div>
          <p className="text-3xl font-bold text-slate-900">
            {positions.filter((p) => p.isActive).length} / {standings.filter((s) => s.isActive).length}
          </p>
          <p className="text-xs text-slate-500 mt-1">รายการตำแหน่ง และวิทยฐานะที่เปิดใช้งาน</p>
        </div>

        <div className="bg-primary-50 p-6 rounded-2xl border border-primary-200 flex items-start gap-4">
          <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center shrink-0">
            <Link2 className="w-5 h-5 text-white" aria-hidden="true" />
          </div>
          <div>
            <h4 className="font-bold text-primary text-sm">การเชื่อมโยงข้อมูลวิทยฐานะ</h4>
            <p className="text-slate-600 text-xs mt-1 leading-relaxed">
              เมื่อเลือกคำสั่งประเภท &ldquo;วิทยฐานะ&rdquo; ในหน้าบันทึกคำสั่ง ระบบจะแสดงตัวเลือกตำแหน่งและกรองวิทยฐานะตามความเชื่อมโยงที่กำหนดไว้ที่นี่
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          aria-pressed={activeTab === "document-categories"}
          onClick={() => setActiveTab("document-categories")}
          className={cn(
            "px-4 py-2 rounded-xl text-sm font-bold transition-colors border flex items-center gap-2",
            activeTab === "document-categories"
              ? "bg-primary-50 text-primary border-primary hover:bg-primary-100"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-primary",
          )}
        >
          <FileText className="w-4 h-4" aria-hidden="true" />
          รูปแบบเอกสาร / หนังสือราชการ ({documentCategories.length})
        </button>
        <button
          type="button"
          aria-pressed={activeTab === "order-types"}
          onClick={() => setActiveTab("order-types")}
          className={cn(
            "px-4 py-2 rounded-xl text-sm font-bold transition-colors border flex items-center gap-2",
            activeTab === "order-types"
              ? "bg-primary-50 text-primary border-primary hover:bg-primary-100"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-primary",
          )}
        >
          <TableProperties className="w-4 h-4" aria-hidden="true" />
          ประเภทคำสั่ง
        </button>
        <button
          type="button"
          aria-pressed={activeTab === "order-subjects"}
          onClick={() => setActiveTab("order-subjects")}
          className={cn(
            "px-4 py-2 rounded-xl text-sm font-bold transition-colors border flex items-center gap-2",
            activeTab === "order-subjects"
              ? "bg-primary-50 text-primary border-primary hover:bg-primary-100"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-primary",
          )}
        >
          <FileText className="w-4 h-4" aria-hidden="true" />
          รายการเรื่อง ({subjects.length})
        </button>
        <button
          type="button"
          aria-pressed={activeTab === "positions-standings"}
          onClick={() => setActiveTab("positions-standings")}
          className={cn(
            "px-4 py-2 rounded-xl text-sm font-bold transition-colors border flex items-center gap-2",
            activeTab === "positions-standings"
              ? "bg-primary-50 text-primary border-primary hover:bg-primary-100"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-primary",
          )}
        >
          <Briefcase className="w-4 h-4" aria-hidden="true" />
          ตำแหน่งและวิทยฐานะ
        </button>
        <button
          type="button"
          aria-pressed={activeTab === "links"}
          onClick={() => setActiveTab("links")}
          className={cn(
            "px-4 py-2 rounded-xl text-sm font-bold transition-colors border flex items-center gap-2",
            activeTab === "links"
              ? "bg-primary-50 text-primary border-primary hover:bg-primary-100"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-primary",
          )}
        >
          <Link2 className="w-4 h-4" aria-hidden="true" />
          ความเชื่อมโยงตำแหน่ง ↔ วิทยฐานะ
        </button>
      </div>

      {/* Tab 0: Document Categories */}
      {activeTab === "document-categories" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
              <input
                type="text"
                placeholder="ค้นหารูปแบบเอกสาร / หนังสือราชการ..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-100"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-20 text-center">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-slate-300" aria-hidden="true" />
            </div>
          ) : filteredDocumentCategories.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50">
                    <th className="px-6 py-4 text-xs font-bold tracking-wider text-slate-500 w-20">ลำดับ</th>
                    <th className="px-6 py-4 text-xs font-bold tracking-wider text-slate-500">รูปแบบเอกสาร / หนังสือราชการ</th>
                    <th className="px-6 py-4 text-xs font-bold tracking-wider text-slate-500 w-44">รหัสอ้างอิง</th>
                    <th className="px-6 py-4 text-xs font-bold tracking-wider text-slate-500 w-32">สถานะ</th>
                    <th className="px-6 py-4 text-right text-xs font-bold tracking-wider text-slate-500 w-32">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDocumentCategories.map((c) => (
                    <tr key={c.id} className="group hover:bg-slate-50/70 transition-colors">
                      <td className="px-6 py-4 text-xs font-mono text-slate-500">{c.sortOrder}</td>
                      <td className="px-6 py-4">
                        <span className="text-sm font-semibold text-slate-900">{c.name}</span>
                        {c.description && (
                          <p className="text-xs text-slate-500 mt-0.5">{c.description}</p>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-mono font-semibold">
                          {c.code}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={cn(
                            "inline-flex px-2.5 py-1 rounded-full text-xs font-bold border",
                            c.isActive
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-slate-100 text-slate-600 border-slate-200",
                          )}
                        >
                          {c.isActive ? "เปิดใช้งาน" : "ปิดใช้งาน"}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            aria-label={`แก้ไข ${c.name}`}
                            onClick={() => openDocCategoryModal(c)}
                            className="p-2 hover:bg-primary-50 rounded-lg text-slate-500 hover:text-primary transition-colors"
                          >
                            <Edit2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`ลบ ${c.name}`}
                            onClick={() => handleDeleteDocCategory(c)}
                            className="p-2 hover:bg-rose-50 rounded-lg text-slate-500 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-20 text-center space-y-3">
              <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto text-slate-300">
                <AlertCircle className="w-8 h-8" aria-hidden="true" />
              </div>
              <p className="text-sm font-medium text-slate-500">ไม่พบข้อมูลที่ค้นหา</p>
            </div>
          )}
        </div>
      )}

      {/* Tab 1: Order Types */}
      {activeTab === "order-types" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
              <input
                type="text"
                placeholder="ค้นหาประเภทคำสั่ง..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-100"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-20 text-center">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-slate-300" aria-hidden="true" />
            </div>
          ) : filteredTypes.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50">
                    <th className="px-8 py-4 text-xs font-bold tracking-wider text-slate-500">ประเภทคำสั่ง</th>
                    <th className="px-8 py-4 text-xs font-bold tracking-wider text-slate-500">รายละเอียด</th>
                    <th className="px-8 py-4 text-right text-xs font-bold tracking-wider text-slate-500">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTypes.map((t) => (
                    <tr key={t.id} className="group hover:bg-slate-50/70 transition-colors">
                      <td className="px-8 py-5">
                        <span className="text-sm font-bold text-slate-900">{t.typeName}</span>
                      </td>
                      <td className="px-8 py-5">
                        <p className="text-xs text-slate-600 font-medium">{t.description || "—"}</p>
                      </td>
                      <td className="px-8 py-5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            aria-label={`แก้ไข ${t.typeName}`}
                            onClick={() => openOrderTypeModal(t)}
                            className="p-2 hover:bg-primary-50 rounded-lg text-slate-500 hover:text-primary transition-colors"
                          >
                            <Edit2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`ลบ ${t.typeName}`}
                            onClick={() => handleDeleteOrderType(t.id)}
                            className="p-2 hover:bg-rose-50 rounded-lg text-slate-500 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-20 text-center space-y-3">
              <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto text-slate-300">
                <AlertCircle className="w-8 h-8" aria-hidden="true" />
              </div>
              <p className="text-sm font-medium text-slate-500">ไม่พบข้อมูลที่ค้นหา</p>
            </div>
          )}
        </div>
      )}

      {/* Tab 1b: Order Subjects */}
      {activeTab === "order-subjects" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
              <input
                type="text"
                placeholder="ค้นหารายการเรื่อง..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-100"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-20 text-center">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-slate-300" aria-hidden="true" />
            </div>
          ) : filteredSubjects.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50">
                    <th className="px-6 py-4 text-xs font-bold tracking-wider text-slate-500 w-20">ลำดับ</th>
                    <th className="px-6 py-4 text-xs font-bold tracking-wider text-slate-500">รายการเรื่อง</th>
                    <th className="px-6 py-4 text-xs font-bold tracking-wider text-slate-500 w-48">ประเภทคำสั่ง</th>
                    <th className="px-6 py-4 text-xs font-bold tracking-wider text-slate-500 w-32">สถานะ</th>
                    <th className="px-6 py-4 text-right text-xs font-bold tracking-wider text-slate-500 w-32">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSubjects.map((s) => (
                    <tr key={s.id} className="group hover:bg-slate-50/70 transition-colors">
                      <td className="px-6 py-4 text-xs font-mono text-slate-500">{s.sortOrder}</td>
                      <td className="px-6 py-4">
                        <span className="text-sm font-semibold text-slate-900">{s.name}</span>
                        {(s.defaultPosition || s.defaultStanding) && (
                          <p className="text-xs text-slate-500 mt-0.5">
                            อัตโนมัติ: {s.defaultPosition || "—"} • {s.defaultStanding || "—"}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">
                          {s.orderTypeName || "—"}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={cn(
                            "inline-flex px-2.5 py-1 rounded-full text-xs font-bold border",
                            s.isActive
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-slate-100 text-slate-600 border-slate-200",
                          )}
                        >
                          {s.isActive ? "เปิดใช้งาน" : "ปิดใช้งาน"}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            aria-label={`แก้ไข ${s.name}`}
                            onClick={() => openMasterModal("order-subject", s)}
                            className="p-2 hover:bg-primary-50 rounded-lg text-slate-500 hover:text-primary transition-colors"
                          >
                            <Edit2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`ลบ ${s.name}`}
                            onClick={() => handleDeleteMaster("order-subject", s.id, s.name)}
                            className="p-2 hover:bg-rose-50 rounded-lg text-slate-500 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-20 text-center space-y-3">
              <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto text-slate-300">
                <AlertCircle className="w-8 h-8" aria-hidden="true" />
              </div>
              <p className="text-sm font-medium text-slate-500">ไม่พบข้อมูลที่ค้นหา</p>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Positions & Standings */}
      {activeTab === "positions-standings" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Positions Panel */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-primary-50 text-primary border border-primary-200 flex items-center justify-center">
                  <Briefcase className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">รายการตำแหน่ง ({positions.length})</h2>
                  <p className="text-xs text-slate-500">สำหรับคำสั่งประเภทวิทยฐานะ</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openMasterModal("position", null)}
                className="flex items-center gap-1.5 px-4 py-2 bg-primary text-white rounded-xl text-xs font-bold hover:bg-primary-700 transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" /> เพิ่มตำแหน่ง
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {positions.map((pos) => (
                <div key={pos.id} className="px-6 py-4 flex items-center justify-between gap-3 hover:bg-slate-50/70">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-slate-400">#{pos.sortOrder}</span>
                      <span className="text-sm font-bold text-slate-900 truncate">{pos.name}</span>
                      {!pos.isActive && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-xs font-semibold">
                          ปิดใช้งาน
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={`แก้ไขตำแหน่ง ${pos.name}`}
                      onClick={() => openMasterModal("position", pos)}
                      className="p-2 hover:bg-primary-50 rounded-lg text-slate-500 hover:text-primary transition-colors"
                    >
                      <Edit2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`ลบตำแหน่ง ${pos.name}`}
                      onClick={() => handleDeleteMaster("position", pos.id, pos.name)}
                      className="p-2 hover:bg-rose-50 rounded-lg text-slate-500 hover:text-rose-600 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
              {positions.length === 0 && (
                <p className="py-12 text-center text-sm text-slate-500">ยังไม่มีรายการตำแหน่ง</p>
              )}
            </div>
          </div>

          {/* Standings Panel */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center">
                  <Award className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">รายการวิทยฐานะ ({standings.length})</h2>
                  <p className="text-xs text-slate-500">ระดับวิทยฐานะที่ใช้งานในระบบ</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openMasterModal("standing", null)}
                className="flex items-center gap-1.5 px-4 py-2 bg-primary text-white rounded-xl text-xs font-bold hover:bg-primary-700 transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" /> เพิ่มวิทยฐานะ
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {standings.map((st) => (
                <div key={st.id} className="px-6 py-4 flex items-center justify-between gap-3 hover:bg-slate-50/70">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-slate-400">#{st.sortOrder}</span>
                      <span className="text-sm font-bold text-slate-900 truncate">{st.name}</span>
                      {!st.isActive && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-xs font-semibold">
                          ปิดใช้งาน
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={`แก้ไขวิทยฐานะ ${st.name}`}
                      onClick={() => openMasterModal("standing", st)}
                      className="p-2 hover:bg-primary-50 rounded-lg text-slate-500 hover:text-primary transition-colors"
                    >
                      <Edit2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`ลบวิทยฐานะ ${st.name}`}
                      onClick={() => handleDeleteMaster("standing", st.id, st.name)}
                      className="p-2 hover:bg-rose-50 rounded-lg text-slate-500 hover:text-rose-600 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
              {standings.length === 0 && (
                <p className="py-12 text-center text-sm text-slate-500">ยังไม่มีรายการวิทยฐานะ</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Position <-> Standing Links */}
      {activeTab === "links" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Select Position */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100">
              <h2 className="text-sm font-bold text-slate-900">1. เลือกตำแหน่ง</h2>
              <p className="text-xs text-slate-500 mt-0.5">คลิกตำแหน่งเพื่อกำหนดวิทยฐานะที่เชื่อมโยง</p>
            </div>
            <div className="p-3 space-y-2">
              {positions.map((pos) => {
                const count = links.filter((l) => l.positionId === pos.id).length;
                const isSelected = selectedPositionId === pos.id;
                return (
                  <button
                    key={pos.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedPositionId(pos.id)}
                    className={cn(
                      "w-full text-left px-4 py-3 rounded-xl border transition-colors flex items-center justify-between gap-2",
                      isSelected
                        ? "bg-primary-50 border-primary text-primary font-bold hover:bg-primary-100"
                        : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-primary-200",
                    )}
                  >
                    <span className="text-sm truncate">{pos.name}</span>
                    <span className="text-xs px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 shrink-0">
                      {count} วิทยฐานะ
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Linked Standings */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  2. วิทยฐานะที่เชื่อมโยงกับ: {selectedPosition?.name || "—"}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  เลือกวิทยฐานะที่อนุญาตให้เลือกได้เมื่อผู้ใช้เลือกตำแหน่งนี้
                </p>
              </div>
              <button
                type="button"
                disabled={!selectedPositionId || savingLinks}
                onClick={handleSaveLinks}
                className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl text-xs font-bold hover:bg-primary-700 transition-colors disabled:opacity-50"
              >
                {savingLinks ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="w-4 h-4" aria-hidden="true" />
                )}
                บันทึกความเชื่อมโยง
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {standings.map((st) => {
                const checked = draftStandingIds.includes(st.id);
                return (
                  <button
                    key={st.id}
                    type="button"
                    aria-pressed={checked}
                    onClick={() => toggleStandingInDraft(st.id)}
                    className={cn(
                      "p-4 rounded-xl border-2 text-left transition-colors flex items-center justify-between gap-3",
                      checked
                        ? "bg-primary-50 border-primary text-primary hover:bg-primary-100"
                        : "bg-white border-slate-200 text-slate-700 hover:border-primary-200",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">{st.name}</p>
                      {!st.isActive && (
                        <p className="text-xs text-slate-400">ปิดใช้งานอยู่</p>
                      )}
                    </div>
                    <div
                      className={cn(
                        "w-6 h-6 rounded-lg border flex items-center justify-center shrink-0",
                        checked ? "bg-primary border-primary text-white" : "bg-white border-slate-300",
                      )}
                    >
                      {checked && <Check className="w-4 h-4" aria-hidden="true" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="absolute inset-0 bg-slate-200/60 backdrop-blur-sm animate-in fade-in"
            onClick={() => setShowModal(false)}
          />
          <div ref={modalTrapRef} className="relative bg-white rounded-2xl p-8 w-full max-w-md shadow-2xl border border-slate-200 animate-in zoom-in-95">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-slate-900">
                {modalKind === "document-category"
                  ? editingDocCategory
                    ? "แก้ไขรูปแบบเอกสาร / หนังสือราชการ"
                    : "เพิ่มรูปแบบเอกสาร / หนังสือราชการ"
                  : modalKind === "order-type"
                  ? editingOrderType
                    ? "แก้ไขประเภทคำสั่ง"
                    : "เพิ่มประเภทคำสั่งใหม่"
                  : modalKind === "position"
                    ? editingMaster
                      ? "แก้ไขตำแหน่ง"
                      : "เพิ่มตำแหน่งใหม่"
                    : modalKind === "order-subject"
                      ? editingMaster
                        ? "แก้ไขรายการเรื่อง"
                        : "เพิ่มรายการเรื่องใหม่"
                      : editingMaster
                        ? "แก้ไขวิทยฐานะ"
                        : "เพิ่มวิทยฐานะใหม่"}
              </h3>
              <button
                type="button"
                aria-label="ปิดหน้าต่าง"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="space-y-5">
              {modalKind === "document-category" ? (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-600">
                      ชื่อรูปแบบเอกสาร / หนังสือราชการ *
                    </label>
                    <input
                      required
                      value={docCategoryForm.name}
                      onChange={(e) => setDocCategoryForm({ ...docCategoryForm, name: e.target.value })}
                      className="shadcn-input"
                      placeholder="เช่น คำสั่ง, คำขอฯ, รายงานการประชุม..."
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-600">
                      รหัสอ้างอิง (ไม่บังคับ — ระบบสร้างอัตโนมัติหากเว้นว่าง)
                    </label>
                    <input
                      value={docCategoryForm.code}
                      onChange={(e) => setDocCategoryForm({ ...docCategoryForm, code: e.target.value })}
                      className="shadcn-input font-mono"
                      placeholder="เช่น MEETING_MINUTES"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-600">คำอธิบาย</label>
                    <textarea
                      value={docCategoryForm.description}
                      onChange={(e) =>
                        setDocCategoryForm({ ...docCategoryForm, description: e.target.value })
                      }
                      className="shadcn-input min-h-[88px] resize-none"
                      placeholder="รายละเอียดเพิ่มเติมที่แสดงใต้ตัวเลือก..."
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-600">ลำดับการแสดงผล</label>
                      <input
                        type="number"
                        min={0}
                        value={docCategoryForm.sortOrder}
                        onChange={(e) =>
                          setDocCategoryForm({
                            ...docCategoryForm,
                            sortOrder: Number(e.target.value) || 0,
                          })
                        }
                        className="shadcn-input"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-600">สถานะ</label>
                      <button
                        type="button"
                        aria-pressed={docCategoryForm.isActive}
                        onClick={() =>
                          setDocCategoryForm((p) => ({ ...p, isActive: !p.isActive }))
                        }
                        className={cn(
                          "h-10 w-full rounded-md border px-3 text-xs font-bold transition-colors",
                          docCategoryForm.isActive
                            ? "bg-primary-50 border-primary text-primary hover:bg-primary-100"
                            : "bg-slate-100 border-slate-300 text-slate-600",
                        )}
                      >
                        {docCategoryForm.isActive ? "เปิดใช้งาน" : "ปิดใช้งาน"}
                      </button>
                    </div>
                  </div>
                </>
              ) : modalKind === "order-type" ? (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-600">ชื่อประเภทคำสั่ง *</label>
                    <input
                      required
                      value={orderTypeForm.typeName}
                      onChange={(e) => setOrderTypeForm({ ...orderTypeForm, typeName: e.target.value })}
                      className="shadcn-input"
                      placeholder="เช่น วิทยฐานะ, บรรจุแต่งตั้ง..."
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-600">รายละเอียด</label>
                    <textarea
                      value={orderTypeForm.description}
                      onChange={(e) => setOrderTypeForm({ ...orderTypeForm, description: e.target.value })}
                      className="shadcn-input min-h-[100px] resize-none"
                      placeholder="คำอธิบายเพิ่มเติม..."
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-600">
                      {modalKind === "position"
                        ? "ชื่อตำแหน่ง *"
                        : modalKind === "order-subject"
                          ? "ข้อความรายการเรื่อง *"
                          : "ชื่อวิทยฐานะ *"}
                    </label>
                    <input
                      required
                      value={masterForm.name}
                      onChange={(e) => setMasterForm({ ...masterForm, name: e.target.value })}
                      className="shadcn-input"
                      placeholder={
                        modalKind === "position"
                          ? "เช่น ครู, ศึกษานิเทศก์..."
                          : modalKind === "order-subject"
                            ? "เช่น ให้ข้าราชการครูฯ มีวิทยฐานะ..."
                            : "เช่น ชำนาญการ..."
                      }
                    />
                  </div>
                  {modalKind === "order-subject" && (
                    <>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-600">ประเภทคำสั่งที่เกี่ยวข้อง</label>
                        <input
                          value={masterForm.orderTypeName}
                          onChange={(e) => setMasterForm({ ...masterForm, orderTypeName: e.target.value })}
                          className="shadcn-input"
                          placeholder="เช่น วิทยฐานะ, ย้ายและแต่งตั้ง, คำขอ..."
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-slate-600">ตำแหน่งอัตโนมัติ</label>
                          <select
                            value={masterForm.defaultPosition}
                            onChange={(e) => setMasterForm({ ...masterForm, defaultPosition: e.target.value })}
                            className="shadcn-input"
                          >
                            <option value="">— ไม่ระบุ —</option>
                            {positions.map((p) => (
                              <option key={p.id} value={p.name}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-slate-600">วิทยฐานะอัตโนมัติ</label>
                          <select
                            value={masterForm.defaultStanding}
                            onChange={(e) => setMasterForm({ ...masterForm, defaultStanding: e.target.value })}
                            className="shadcn-input"
                          >
                            <option value="">— ไม่ระบุ —</option>
                            {standings.map((st) => (
                              <option key={st.id} value={st.name}>
                                {st.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </>
                  )}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-600">ลำดับการแสดงผล</label>
                      <input
                        type="number"
                        min={0}
                        value={masterForm.sortOrder}
                        onChange={(e) =>
                          setMasterForm({ ...masterForm, sortOrder: Number(e.target.value) || 0 })
                        }
                        className="shadcn-input"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-600">สถานะ</label>
                      <button
                        type="button"
                        aria-pressed={masterForm.isActive}
                        onClick={() => setMasterForm((p) => ({ ...p, isActive: !p.isActive }))}
                        className={cn(
                          "h-10 w-full rounded-md border px-3 text-xs font-bold transition-colors",
                          masterForm.isActive
                            ? "bg-primary-50 border-primary text-primary hover:bg-primary-100"
                            : "bg-slate-100 border-slate-300 text-slate-600",
                        )}
                      >
                        {masterForm.isActive ? "เปิดใช้งาน" : "ปิดใช้งาน"}
                      </button>
                    </div>
                  </div>
                </>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-2.5 text-sm font-bold text-slate-500 hover:text-slate-700 transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-[2] py-2.5 bg-primary text-white rounded-xl font-bold text-sm hover:bg-primary-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <CheckCircle className="w-4 h-4" aria-hidden="true" />
                  )}
                  {saving ? "กำลังบันทึก..." : "ยืนยันการบันทึก"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
