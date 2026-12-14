"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  FileWarning,
  HardDrive,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { formatThaiDateTime } from "@/lib/utils/thai-date";
import { useAuthStore } from "@/stores/auth-store";

type OrphanFileStatus = "STAGED" | "CLEARED" | "PURGING" | "PURGED";

interface UserBrief {
  id: string;
  username: string;
  fullname: string;
}

interface OrphanFileRecord {
  id: string;
  createdAt: string;
  token: string;
  uploadedBy: string;
  uploader?: UserBrief;
  originalName: string;
  storagePath: string;
  ext: string;
  sizeBytes: number;
  status: OrphanFileStatus;
  clearedAt?: string | null;
  clearedById?: string | null;
  clearedBy?: UserBrief | null;
  clearReason?: string | null;
  purgedAt?: string | null;
  purgedById?: string | null;
  purgedBy?: UserBrief | null;
}

interface OrphanSummary {
  stagedCount: number;
  clearedCount: number;
  purgedCount: number;
  totalReclaimableBytes: number;
}

const STATUS_BADGE: Record<OrphanFileStatus, { label: string; className: string }> = {
  STAGED: {
    label: "รอเชื่อมโยง (STAGED)",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  CLEARED: {
    label: "ถูกล้างออก (CLEARED)",
    className: "bg-rose-50 text-rose-800 border-rose-200",
  },
  PURGING: { label: "ลบค้างอยู่ ลองอีกครั้ง", className: "text-rose-700" },
  PURGED: {
    label: "ลบไฟล์จริงแล้ว (PURGED)",
    className: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

const CLEAR_REASON_LABELS: Record<string, string> = {
  USER_CLEARED: "ผู้ใช้กดลบ/เปลี่ยนไฟล์",
  FORM_RESET: "กดล้างค่าข้อมูลแบบฟอร์ม",
};

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function OrphanFilesAdminPage() {
  const user = useAuthStore((s) => s.user);
  const { success, error } = useToast();

  const currentBeYear = new Date().getFullYear() + 543;
  const yearOptions = useMemo(
    () => [currentBeYear, currentBeYear - 1, currentBeYear - 2],
    [currentBeYear]
  );

  const [statusFilter, setStatusFilter] = useState<string>("ALL_UNLINKED");
  const [yearFilter, setYearFilter] = useState<string>(String(currentBeYear));
  const [quarterFilter, setQuarterFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [files, setFiles] = useState<OrphanFileRecord[]>([]);
  const [summary, setSummary] = useState<OrphanSummary>({
    stagedCount: 0,
    clearedCount: 0,
    purgedCount: 0,
    totalReclaimableBytes: 0,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showPurgeConfirm, setShowPurgeConfirm] = useState<boolean>(false);
  const [purging, setPurging] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);

  const isAdmin = user?.role === "ADMIN";

  const fetchOrphanFiles = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set("status", statusFilter);
      if (yearFilter) params.set("year", yearFilter);
      if (quarterFilter) params.set("quarter", quarterFilter);
      if (searchQuery.trim()) params.set("search", searchQuery.trim());

      const res = await fetch(`/api/admin/orphan-files?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        const rows: OrphanFileRecord[] = Array.isArray(data.data) ? data.data : [];
        setFiles(rows);
        setSummary(
          data.summary || {
            stagedCount: 0,
            clearedCount: 0,
            purgedCount: 0,
            totalReclaimableBytes: 0,
          }
        );
        setSelectedIds((prev) =>
          prev.filter((id) => rows.some((r) => r.id === id && r.status !== "PURGED"))
        );
      } else {
        error("โหลดข้อมูลไฟล์ค้างไม่สำเร็จ", data.message || "เกิดข้อผิดพลาด");
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setLoading(false);
    }
  }, [isAdmin, statusFilter, yearFilter, quarterFilter, searchQuery, error]);

  useEffect(() => {
    fetchOrphanFiles();
  }, [fetchOrphanFiles]);

  const selectableFiles = useMemo(
    () => files.filter((f) => f.status === "STAGED" || f.status === "CLEARED" || f.status === "PURGING"),
    [files]
  );

  const allSelectableChecked =
    selectableFiles.length > 0 &&
    selectableFiles.every((f) => selectedIds.includes(f.id));

  const toggleSelectAll = () => {
    if (allSelectableChecked) {
      setSelectedIds([]);
    } else {
      setSelectedIds(selectableFiles.map((f) => f.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handlePurgeSelected = async () => {
    if (selectedIds.length === 0) return;
    setPurging(true);
    try {
      const res = await fetch("/api/admin/orphan-files/purge", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({ ids: selectedIds }),
      });
      const data = await res.json();
      if (data.success) {
        success(
          "ลบไฟล์จริงสำเร็จ",
          `ลบแล้ว ${data.purgedCount ?? selectedIds.length} ไฟล์ (คืนพื้นที่ ${formatBytes(
            Number(data.reclaimedBytes || 0)
          )})`
        );
        setSelectedIds([]);
        setShowPurgeConfirm(false);
        fetchOrphanFiles();
      } else {
        error("ลบไฟล์ไม่สำเร็จ", data.message || "เกิดข้อผิดพลาด");
        setShowPurgeConfirm(false);
        setSelectedIds(data.failedIds ?? []);
        await fetchOrphanFiles();
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setPurging(false);
    }
  };

  const handleExportExcel = async () => {
    if (files.length === 0) {
      error("ไม่มีข้อมูลสำหรับส่งออก", "ไม่พบรายการไฟล์ตามเงื่อนไขที่เลือก");
      return;
    }
    setExporting(true);
    try {
      const XLSX = await import("xlsx");
      const exportRows = files.map((item, idx) => ({
        "ลำดับ": idx + 1,
        "ชื่อไฟล์ต้นฉบับ": item.originalName || "-",
        "ตำแหน่งเก็บไฟล์": item.storagePath || "-",
        "นามสกุล": item.ext || "-",
        "ขนาด (Bytes)": item.sizeBytes || 0,
        "ขนาด": formatBytes(item.sizeBytes || 0),
        "สถานะ": STATUS_BADGE[item.status]?.label || item.status,
        "ผู้อัปโหลด": item.uploader?.fullname || item.uploader?.username || item.uploadedBy,
        "วันเวลาอัปโหลด": item.createdAt ? formatThaiDateTime(item.createdAt) : "-",
        "ผู้ล้างไฟล์": item.clearedBy?.fullname || item.clearedBy?.username || "-",
        "วันเวลาที่ล้าง": item.clearedAt ? formatThaiDateTime(item.clearedAt) : "-",
        "สาเหตุ": item.clearReason
          ? CLEAR_REASON_LABELS[item.clearReason] || item.clearReason
          : "-",
        "วันเวลาที่ลบจริง": item.purgedAt ? formatThaiDateTime(item.purgedAt) : "-",
      }));

      const ws = XLSX.utils.json_to_sheet(exportRows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "OrphanFiles");
      const filename = `orphan-files-${yearFilter || "all"}${
        quarterFilter ? `-Q${quarterFilter}` : ""
      }.xlsx`;
      XLSX.writeFile(wb, filename);
      success("ส่งออก Excel สำเร็จ", `บันทึกไฟล์ ${filename}`);
    } catch {
      error("ส่งออก Excel ไม่สำเร็จ", "เกิดข้อผิดพลาดระหว่างสร้างไฟล์");
    } finally {
      setExporting(false);
    }
  };

  if (user && !isAdmin) {
    return (
      <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto" aria-hidden="true" />
        <h2 className="text-lg font-bold text-slate-900">ไม่มีสิทธิ์เข้าถึงหน้านี้</h2>
        <p className="text-sm text-slate-600">
          เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่สามารถตรวจสอบและลบไฟล์ค้างรายไตรมาสได้
        </p>
        <Link
          href="/admin/settings"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary-700"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          กลับหน้าตั้งค่าระบบ
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="space-y-1">
          <Link
            href="/admin/settings"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            กลับศูนย์กลางการตั้งค่า
          </Link>
          <h1 className="text-xl font-bold text-slate-900">
            จัดการไฟล์ค้าง / ลบไฟล์รายไตรมาส
          </h1>
          <p className="text-sm text-slate-600">
            ตรวจสอบไฟล์ที่ถูกอัปโหลดแล้วไม่ถูกเชื่อมโยงกับคำสั่ง (STAGED / CLEARED) เพื่อยืนยันการลบไฟล์จริงออกจากเซิร์ฟเวอร์
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={exporting || files.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
          >
            {exporting ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4" aria-hidden="true" />
            )}
            ส่งออก Excel
          </button>

          <button
            type="button"
            onClick={() => setShowPurgeConfirm(true)}
            disabled={selectedIds.length === 0 || purging}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            ลบไฟล์จริงที่เลือก ({selectedIds.length})
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-amber-200 p-5 shadow-sm">
          <p className="text-xs font-semibold text-amber-700">รอเชื่อมโยง (STAGED)</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {summary.stagedCount.toLocaleString("th-TH")}
          </p>
          <p className="mt-1 text-xs text-slate-500">อัปโหลดแล้วแต่ยังไม่บันทึกคำสั่ง</p>
        </div>

        <div className="bg-white rounded-2xl border border-rose-200 p-5 shadow-sm">
          <p className="text-xs font-semibold text-rose-700">ถูกล้างออก (CLEARED)</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {summary.clearedCount.toLocaleString("th-TH")}
          </p>
          <p className="mt-1 text-xs text-slate-500">ผู้ใช้กดลบ/เปลี่ยนหรือล้างค่าฟอร์ม</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-600">ลบไฟล์จริงแล้ว (PURGED)</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {summary.purgedCount.toLocaleString("th-TH")}
          </p>
          <p className="mt-1 text-xs text-slate-500">เก็บประวัติเพื่อการตรวจสอบย้อนหลัง</p>
        </div>

        <div className="bg-white rounded-2xl border border-primary-200 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-primary">พื้นที่ที่เรียกคืนได้</p>
            <HardDrive className="w-4 h-4 text-primary" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {formatBytes(summary.totalReclaimableBytes)}
          </p>
          <p className="mt-1 text-xs text-slate-500">รวมไฟล์ STAGED และ CLEARED</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-3 space-y-1">
            <label htmlFor="statusFilter" className="text-xs font-semibold text-slate-700">
              สถานะไฟล์
            </label>
            <select
              id="statusFilter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100"
            >
              <option value="ALL_UNLINKED">ทั้งหมดที่ยังไม่เชื่อมโยง (STAGED + CLEARED)</option>
              <option value="STAGED">รอเชื่อมโยง (STAGED)</option>
              <option value="CLEARED">ถูกล้างออก (CLEARED)</option>
              <option value="PURGED">ลบไฟล์จริงแล้ว (PURGED)</option>
            </select>
          </div>

          <div className="md:col-span-2 space-y-1">
            <label htmlFor="yearFilter" className="text-xs font-semibold text-slate-700">
              ปี พ.ศ.
            </label>
            <select
              id="yearFilter"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100"
            >
              <option value="">ทุกปี</option>
              {yearOptions.map((y) => (
                <option key={y} value={String(y)}>
                  พ.ศ. {y}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 space-y-1">
            <label htmlFor="quarterFilter" className="text-xs font-semibold text-slate-700">
              ไตรมาส
            </label>
            <select
              id="quarterFilter"
              value={quarterFilter}
              onChange={(e) => setQuarterFilter(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100"
            >
              <option value="">ทุกไตรมาส</option>
              <option value="1">ไตรมาส 1 (ม.ค.–มี.ค.)</option>
              <option value="2">ไตรมาส 2 (เม.ย.–มิ.ย.)</option>
              <option value="3">ไตรมาส 3 (ก.ค.–ก.ย.)</option>
              <option value="4">ไตรมาส 4 (ต.ค.–ธ.ค.)</option>
            </select>
          </div>

          <div className="md:col-span-4 space-y-1">
            <label htmlFor="searchQuery" className="text-xs font-semibold text-slate-700">
              ค้นหาชื่อไฟล์ หรือ Storage Path
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="searchQuery"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="พิมพ์ชื่อไฟล์หรือพาธ..."
                className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100"
              />
            </div>
          </div>

          <div className="md:col-span-1">
            <button
              type="button"
              onClick={fetchOrphanFiles}
              disabled={loading}
              className="h-10 w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              title="รีเฟรชข้อมูล"
            >
              <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} aria-hidden="true" />
              รีเฟรช
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-primary" aria-hidden="true" />
            <span className="text-sm font-medium">กำลังโหลดรายการไฟล์ค้าง...</span>
          </div>
        ) : files.length === 0 ? (
          <div className="p-12 flex flex-col items-center justify-center gap-2 text-slate-500">
            <FileWarning className="w-8 h-8 text-slate-400" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-700">ไม่พบรายการไฟล์ตามเงื่อนไขที่เลือก</p>
            <p className="text-xs text-slate-500">ลองเปลี่ยนสถานะ ปี พ.ศ. หรือไตรมาสเพื่อตรวจสอบเพิ่มเติม</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                  <th className="py-3 px-4 w-10">
                    <input
                      type="checkbox"
                      checked={allSelectableChecked}
                      onChange={toggleSelectAll}
                      disabled={selectableFiles.length === 0}
                      aria-label="เลือกไฟล์ที่ลบได้ทั้งหมด"
                      className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                    />
                  </th>
                  <th className="py-3 px-4">ชื่อไฟล์ / ตำแหน่งเก็บไฟล์</th>
                  <th className="py-3 px-4">ขนาด</th>
                  <th className="py-3 px-4">สถานะ</th>
                  <th className="py-3 px-4">ผู้อัปโหลด / เวลา</th>
                  <th className="py-3 px-4">ผู้ล้าง / เวลา / สาเหตุ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {files.map((item) => {
                  const canSelect = item.status === "STAGED" || item.status === "CLEARED" || item.status === "PURGING";
                  const badge = STATUS_BADGE[item.status];
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors align-top">
                      <td className="py-3.5 px-4">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(item.id)}
                          onChange={() => toggleSelectOne(item.id)}
                          disabled={!canSelect}
                          aria-label={`เลือกไฟล์ ${item.originalName || item.token}`}
                          className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary disabled:opacity-40"
                        />
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="font-semibold text-slate-900 break-words">
                          {item.originalName || "(ไม่มีชื่อไฟล์)"}
                        </p>
                        <p className="mt-0.5 text-xs font-mono text-slate-500 break-all">
                          {item.storagePath || item.token}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs font-medium text-slate-700">
                        {formatBytes(item.sizeBytes || 0)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={cn(
                            "inline-flex items-center px-2.5 py-1 rounded-lg border text-xs font-semibold",
                            badge?.className
                          )}
                        >
                          {badge?.label || item.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <p className="font-semibold text-slate-800">
                          {item.uploader?.fullname || item.uploader?.username || item.uploadedBy}
                        </p>
                        <p className="mt-0.5 text-slate-500">
                          {item.createdAt ? formatThaiDateTime(item.createdAt) : "—"}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        {item.status === "PURGED" ? (
                          <>
                            <p className="font-semibold text-slate-800">
                              ลบจริงโดย:{" "}
                              {item.purgedBy?.fullname || item.purgedBy?.username || "ADMIN"}
                            </p>
                            <p className="mt-0.5 text-slate-500">
                              {item.purgedAt ? formatThaiDateTime(item.purgedAt) : "—"}
                            </p>
                          </>
                        ) : item.clearedAt ? (
                          <>
                            <p className="font-semibold text-slate-800">
                              {item.clearedBy?.fullname || item.clearedBy?.username || "—"}
                            </p>
                            <p className="mt-0.5 text-slate-500">
                              {formatThaiDateTime(item.clearedAt)}
                            </p>
                            {item.clearReason && (
                              <p className="mt-0.5 text-rose-700 font-medium">
                                {CLEAR_REASON_LABELS[item.clearReason] || item.clearReason}
                              </p>
                            )}
                          </>
                        ) : (
                          <span className="text-slate-400">ยังไม่มีการล้างไฟล์</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmationDialog
        isOpen={showPurgeConfirm}
        onClose={() => !purging && setShowPurgeConfirm(false)}
        onConfirm={handlePurgeSelected}
        title="ยืนยันการลบไฟล์จริงออกจากเซิร์ฟเวอร์"
        message={`คุณกำลังจะลบไฟล์ที่เลือกจำนวน ${selectedIds.length} ไฟล์ออกจากพื้นที่จัดเก็บอย่างถาวร (ไม่สามารถกู้คืนไฟล์ได้ แต่ระบบจะเก็บประวัติการลบไว้ตรวจสอบ) ต้องการดำเนินการต่อหรือไม่?`}
        confirmLabel={purging ? "กำลังลบไฟล์..." : "ยืนยันลบไฟล์ถาวร"}
        cancelLabel="ยกเลิก"
        variant="danger"
      />
    </div>
  );
}
