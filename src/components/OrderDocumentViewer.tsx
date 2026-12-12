"use client";

import {
  Download,
  Eye,
  FileText,
  Loader2,
  ShieldCheck,
  X,
} from "lucide-react";
import { useEffect } from "react";
import { fileBlobErrorMessage, useFileBlob } from "@/hooks/use-file-blob";

interface OrderDocumentViewerProps {
  fileToken: string;
  title?: string;
  subtitle?: string;
  reloadKey?: number;
  onClose?: () => void;
  mode?: "panel" | "modal";
}

export function OrderDocumentViewer({
  fileToken,
  title = "ตรวจสอบเอกสาร",
  subtitle = "โหมดตรวจสอบความถูกต้อง",
  reloadKey = 0,
  onClose,
  mode = "panel",
}: OrderDocumentViewerProps) {
  const { url: blobUrl, kind: previewType, error: previewError } = useFileBlob(fileToken, reloadKey);

  useEffect(() => {
    if (mode !== "modal" || !onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode, onClose]);

  const downloadUrl = `/api/files/download/${encodeURIComponent(fileToken)}`;

  const content = (
    <div className="flex flex-col h-full bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 bg-primary-50 text-primary border border-primary-200 rounded-xl flex items-center justify-center shrink-0">
            <Eye className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-primary leading-none mb-1">{title}</p>
            <p className="text-sm font-bold text-slate-900 leading-tight truncate">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-xl text-xs font-bold border border-emerald-200">
            ตรวจสอบแล้ว
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่างดูเอกสาร"
              className="w-9 h-9 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors flex items-center justify-center"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 bg-slate-50">
        {previewType === "pdf" ? (
          <iframe
            key={`${fileToken}-${reloadKey}`}
            src={blobUrl ? `${blobUrl}#toolbar=0` : undefined}
            className="w-full h-full border-none bg-white"
            title="PDF Viewer"
          />
        ) : previewType === "image" ? (
          <div className="w-full h-full flex items-center justify-center bg-slate-50 p-6 overflow-auto">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={`${fileToken}-${reloadKey}`}
              src={blobUrl ?? undefined}
              alt="ตัวอย่างเอกสารคำสั่ง"
              className="max-w-full max-h-full object-contain rounded-xl border border-slate-200 bg-white shadow-sm"
            />
          </div>
        ) : previewError ? (
          <div
            role="alert"
            className="h-full bg-white flex flex-col items-center justify-center p-10 text-center gap-3"
          >
            <FileText className="w-12 h-12 text-rose-400" aria-hidden="true" />
            <p className="text-sm font-bold text-rose-700">{fileBlobErrorMessage(previewError)}</p>
          </div>
        ) : previewType === "other" ? (
          <div className="h-full bg-white flex flex-col items-center justify-center p-10 text-center gap-6">
            <div className="w-24 h-24 bg-amber-50 rounded-2xl border border-amber-200 flex items-center justify-center">
              <FileText className="w-12 h-12 text-amber-500" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-bold text-primary">ไฟล์เอกสารนี้ไม่รองรับการแสดงตัวอย่างในเบราว์เซอร์</h3>
              <p className="text-sm font-medium text-slate-500 max-w-sm mx-auto leading-relaxed">
                กรุณากดดาวน์โหลดเพื่อเปิดตรวจสอบเอกสารด้วยโปรแกรมในเครื่องของท่าน
              </p>
            </div>
          </div>
        ) : (
          <div className="h-full bg-slate-50 flex flex-col items-center justify-center gap-4">
            <Loader2 className="w-10 h-10 animate-spin text-primary" aria-hidden="true" />
            <p className="text-xs font-bold text-slate-500 text-center px-8">กำลังโหลดเอกสารเข้าสู่ตัวแสดงผล...</p>
          </div>
        )}
      </div>

      <div className="p-4 bg-white border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-start gap-3 flex-1">
          <div className="w-7 h-7 rounded-lg bg-white flex items-center justify-center shrink-0 border border-emerald-200">
            <ShieldCheck className="w-4 h-4 text-emerald-600" aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-emerald-900">AI ตรวจสอบความปลอดภัยแล้ว</p>
            <p className="text-xs font-medium text-emerald-800 leading-relaxed">
              ผ่านการตรวจสอบไฟล์จาก Google Services <span className="font-bold">&ldquo;Magika&rdquo;</span>
            </p>
          </div>
        </div>

        <a
          href={downloadUrl}
          download
          className="px-5 py-3 bg-primary text-white rounded-xl font-bold text-xs tracking-wider hover:bg-primary-700 transition-colors flex items-center justify-center gap-2.5 shrink-0"
        >
          <Download className="w-4 h-4" aria-hidden="true" /> ดาวน์โหลดไฟล์คำสั่งหลัก
        </a>
      </div>
    </div>
  );

  if (mode === "modal") {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs p-4 md:p-8 flex items-center justify-center"
        onClick={(e) => {
          if (e.target === e.currentTarget && onClose) onClose();
        }}
      >
        <div className="w-full max-w-5xl h-[88vh]">{content}</div>
      </div>
    );
  }

  return content;
}
