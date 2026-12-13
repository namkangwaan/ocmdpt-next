"use client";

import { useState, useRef, useEffect } from "react";
import { FileUp, X, CheckCircle2, Loader2, Eye } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  normalizeExtensions,
  validateUploadFile,
} from "@/lib/validation/upload";

interface FileUploadProps {
  label: string;
  onUploadSuccess: (token: string) => void;
  onClear: () => void;
  existingToken?: string;
  existingName?: string;
  error?: string;
  accept?: string;
  helperText?: string;
  allowedExts?: string[];
  onPreview?: (token: string) => void;
  isPreviewActive?: boolean;
  clearReason?: string;
}

function getVerifiedTypeLabel(fileName: string | undefined, isPdfOnly: boolean): string {
  const lower = (fileName || "").toLowerCase();
  if (lower.endsWith(".pdf") || (!lower && isPdfOnly)) return "Verified PDF";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg") || lower.endsWith(".png")) {
    return "Verified Image";
  }
  return "Verified File";
}

export function FileUpload({
  label,
  onUploadSuccess,
  onClear,
  existingToken,
  existingName,
  error,
  accept,
  helperText,
  allowedExts,
  onPreview,
  isPreviewActive = false,
  clearReason = "USER_CLEARED",
}: FileUploadProps) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [uploadedToken, setUploadedToken] = useState<string | null>(existingToken || null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const normalizedExts = normalizeExtensions(allowedExts, accept);

  const acceptAttr = accept ?? normalizedExts.join(",");
  const isPdfOnly = normalizedExts.length === 1 && normalizedExts[0] === ".pdf";
  const verifiedLabel = getVerifiedTypeLabel(file?.name || existingName, isPdfOnly);

  useEffect(() => {
    if (existingToken !== undefined) {
      setUploadedToken(existingToken || null);
      if (!existingToken) setFile(null);
    }
  }, [existingToken]);

  const validateAndUpload = async (selectedFile: File) => {
    const validated = validateUploadFile(
      { name: selectedFile.name, type: selectedFile.type, size: selectedFile.size },
      { allowedExts: normalizedExts },
    );
    if (!validated.success) {
      setLocalError(validated.firstError);
      return;
    }

    setFile(selectedFile);
    setLocalError(null);
    await uploadFile(selectedFile);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) validateAndUpload(selectedFile);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!uploading && !uploadedToken) setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (uploading || uploadedToken) return;

    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) validateAndUpload(droppedFile);
  };

  const uploadFile = async (selectedFile: File) => {
    setUploading(true);
    setLocalError(null);

    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
      const res = await fetch("/api/files/upload", {
        method: "POST",
        body: formData,
        headers: { "X-Requested-With": "XMLHttpRequest" }
      });

      const data = await res.json();

      if (data.success) {
        setUploadedToken(data.token);
        onUploadSuccess(data.token);
      } else {
        setLocalError(data.message || "อัปโหลดไม่สำเร็จ");
        setFile(null);
      }
    } catch {
      setLocalError("เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์");
      setFile(null);
    } finally {
      setUploading(false);
    }
  };

  const clearFile = async () => {
    const tokenToClear = uploadedToken;
    setFile(null);
    setUploadedToken(null);
    setLocalError(null);
    onClear();
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (tokenToClear) {
      try {
        await fetch(`/api/files/${tokenToClear}/clear`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Requested-With": "XMLHttpRequest",
          },
          body: JSON.stringify({ reason: clearReason }),
        });
      } catch {
        // Non-blocking: orphan file sweep will still detect STAGED files
      }
    }
  };

  return (
    <div className="space-y-2">
      <label className="field-label block">
        {label}
      </label>

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "relative group border-2 border-dashed rounded-xl transition-all duration-200 min-h-[100px] flex flex-col justify-center",
          uploadedToken ? "border-emerald-200 bg-emerald-50/20 p-4" : "border-slate-200 bg-white p-5",
          isDragging && "border-indigo-400 bg-indigo-50/50 scale-[1.01] shadow-lg",
          (localError || error) && "border-rose-200 bg-rose-50/30"
        )}
      >
        {!uploadedToken && (
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept={acceptAttr}
            aria-label={label}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
            disabled={uploading}
          />
        )}

        {uploadedToken && (
          <button
            type="button"
            onClick={clearFile}
            title="ลบไฟล์เพื่ออัปโหลดใหม่"
            aria-label="ลบไฟล์เพื่ออัปโหลดใหม่"
            className="absolute -top-2.5 -right-2.5 z-10 h-6 w-6 rounded-full bg-rose-100 text-rose-500 border border-rose-200 opacity-50 hover:opacity-100 hover:bg-rose-600 hover:text-white hover:border-rose-600 hover:shadow-sm focus-visible:opacity-100 focus-visible:bg-rose-600 focus-visible:text-white focus-visible:border-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 flex items-center justify-center transition-all"
          >
            <X className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
          </button>
        )}

        {uploadedToken ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <div
                className="relative group/verify shrink-0"
                tabIndex={0}
                role="img"
                aria-label={`ผ่านการตรวจสอบแล้ว (${verifiedLabel})`}
                title={`ผ่านการตรวจสอบแล้ว (${verifiedLabel})`}
              >
                <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center ring-1 ring-emerald-200/70 cursor-help">
                  <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="pointer-events-none opacity-0 invisible group-hover/verify:opacity-100 group-hover/verify:visible group-focus-within/verify:opacity-100 group-focus-within/verify:visible transition-all duration-150 absolute left-0 bottom-full mb-2 z-30 w-64 rounded-xl border border-emerald-200 bg-white p-2.5 shadow-lg">
                  <p className="text-xs font-bold text-emerald-800">
                    ผ่านการตรวจสอบแล้ว ({verifiedLabel})
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    ตรวจสอบชนิดไฟล์และความปลอดภัยด้วย Google Magika เรียบร้อย
                  </p>
                </div>
              </div>

              <div className="flex-1 min-w-0 pr-2">
                <p className="text-sm font-bold text-slate-900 leading-snug break-words [overflow-wrap:anywhere]">
                  {file?.name || existingName || "เอกสารแนบเรียบร้อย"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-100/80">
              <p className="text-xs font-medium text-slate-500">
                {file ? `ขนาด ${(file.size / 1024 / 1024).toFixed(2)} MB` : "อัปโหลดไฟล์แล้ว"}
              </p>

              <div className="ml-auto flex items-center gap-1.5 shrink-0">
                {onPreview && (
                  <button
                    type="button"
                    onClick={() => onPreview(uploadedToken)}
                    aria-pressed={isPreviewActive}
                    title={isPreviewActive ? "กำลังแสดงในหน้าต่างตัวอย่างเอกสาร" : "ดูตัวอย่างเอกสาร"}
                    aria-label={isPreviewActive ? "กำลังแสดงในหน้าต่างตัวอย่างเอกสาร" : "ดูตัวอย่างเอกสาร"}
                    className={cn(
                      "h-7 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                      isPreviewActive
                        ? "bg-primary text-white border-primary hover:bg-primary-700 hover:text-white shadow-sm"
                        : "bg-primary-50 text-primary border-primary-200 hover:bg-primary hover:text-white"
                    )}
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>ดูไฟล์</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-4">
            <div className={cn(
              "w-14 h-14 rounded-xl flex items-center justify-center transition-all duration-300 shrink-0",
              uploading ? "bg-indigo-100 text-indigo-600" :
                isDragging ? "bg-indigo-600 text-white animate-pulse" :
                  "bg-slate-50 text-slate-400 group-hover:bg-indigo-50 group-hover:text-indigo-500"
            )} role="img" aria-label={uploading ? "กำลังอัปโหลด" : "อัปโหลดไฟล์"}>
              {uploading ? (
                <Loader2 className="w-7 h-7 animate-spin" aria-hidden="true" />
              ) : (
                <FileUp className="w-7 h-7" aria-hidden="true" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-slate-700 group-hover:text-indigo-600 transition-colors">
                {uploading
                  ? "กำลังตรวจสอบและอัปโหลด..."
                  : isDragging
                    ? "วางไฟล์ลงที่นี่"
                    : isPdfOnly
                      ? "คลิกหรือลากไฟล์ PDF มาวาง"
                      : "คลิกหรือลากไฟล์มาวาง"}
              </p>
              <p className="text-xs text-slate-400 mt-1 font-medium">
                {helperText ||
                  (isPdfOnly
                    ? "PDF เท่านั้น สูงสุด 10MB"
                    : `${normalizedExts.map((ext) => ext.replace(".", "").toUpperCase()).join(", ")} สูงสุด 10MB`)}
              </p>
            </div>
          </div>
        )}
      </div>

      {(localError || error) && (
        <div className="flex items-start gap-2 text-rose-600 p-2 rounded-lg bg-rose-50 border border-rose-100 animate-in fade-in slide-in-from-top-1">
          <X className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
          <p className="text-xs font-semibold leading-relaxed">{localError || error}</p>
        </div>
      )}
    </div>
  );
}
