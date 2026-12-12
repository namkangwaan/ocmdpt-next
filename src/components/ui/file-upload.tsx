"use client";

import { useState, useRef, useEffect } from "react";
import { FileUp, X, CheckCircle2, Loader2 } from "lucide-react";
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
}

function getVerifiedBadge(fileName: string | undefined, isPdfOnly: boolean): string {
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

  const clearFile = () => {
    setFile(null);
    setUploadedToken(null);
    setLocalError(null);
    onClear();
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="space-y-2">
      <label className="field-label flex justify-between items-center">
        {label}
        {uploadedToken && (
          <button 
            type="button" 
            onClick={clearFile}
            className="text-xs font-medium text-rose-500 hover:text-rose-600 flex items-center gap-1 bg-rose-50 px-2 py-0.5 rounded"
          >
            <X className="w-3 h-3" aria-hidden="true" /> ลบเพื่ออัปโหลดใหม่
          </button>
        )}
      </label>
      
      <div 
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "relative group border-2 border-dashed rounded-xl p-5 transition-all duration-200 min-h-[100px] flex flex-col justify-center",
          uploadedToken ? "border-emerald-200 bg-emerald-50/20" : "border-slate-200 bg-white",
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

        <div className="flex items-center gap-4">
          <div className={cn(
            "w-14 h-14 rounded-xl flex items-center justify-center transition-all duration-300",
            uploading ? "bg-indigo-100 text-indigo-600" :
            uploadedToken ? "bg-emerald-100 text-emerald-600" : 
            isDragging ? "bg-indigo-600 text-white animate-pulse" :
            "bg-slate-50 text-slate-400 group-hover:bg-indigo-50 group-hover:text-indigo-500"
          )} role="img" aria-label={uploading ? "กำลังอัปโหลด" : uploadedToken ? "อัปโหลดสำเร็จ" : "อัปโหลดไฟล์"}>
            {uploading ? (
              <Loader2 className="w-7 h-7 animate-spin" aria-hidden="true" />
            ) : uploadedToken ? (
              <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
            ) : (
              <FileUp className="w-7 h-7" aria-hidden="true" />
            )}
          </div>

          <div className="flex-1 min-w-0">
            {uploadedToken ? (
              <div>
                <p className="text-sm font-bold text-slate-900 truncate">
                  {file?.name || existingName || "เอกสารแนบเรียบร้อย"}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="flex items-center gap-1 text-xs font-medium bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded">
                    {getVerifiedBadge(file?.name || existingName, isPdfOnly)}
                  </span>
                  <p className="text-xs text-slate-400">ขนาด {file ? (file.size / 1024 / 1024).toFixed(2) : "?"} MB</p>
                </div>
              </div>
            ) : (
              <div>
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
            )}
          </div>
        </div>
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
