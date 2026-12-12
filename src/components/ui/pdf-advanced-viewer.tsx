"use client";

import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  parsePdfAnnotationBox,
  type PdfAnnotationBox,
} from "@/lib/validation/runtime";
import {
    ChevronLeft,
    ChevronRight,
    Highlighter,
    Loader2,
    MessageSquare,
    Search,
    X,
    ZoomIn,
    ZoomOut,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

// Set worker source for pdf.js
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

interface PDFAdvancedViewerProps {
  fileToken: string;
  orderId?: string;
  onClose?: () => void;
}

interface Annotation {
  id: string;
  page: number;
  type: "HIGHLIGHT" | "NOTE";
  content: string;
  data: string; // JSON string
}

const PDF_LOADING_FALLBACK = (
  <div className="flex flex-col items-center gap-4 text-slate-400 mt-40">
    <Loader2 className="w-10 h-10 animate-spin text-primary" aria-hidden="true" />
    <p className="text-sm font-semibold">กำลังจัดเตรียมเอกสาร...</p>
  </div>
);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function PDFAdvancedViewer({
  fileToken,
  onClose,
}: PDFAdvancedViewerProps) {
  const { error } = useToast();
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1.0);
  const [searchText, setSearchText] = useState("");
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [isAnnotating, setIsAnnotating] = useState<"HIGHLIGHT" | "NOTE" | null>(
    null,
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const fileUrl = `/api/files/download/${fileToken}`;

  const searchRegex = useMemo(() => {
    const trimmed = searchText.trim();
    if (!trimmed) return null;
    return new RegExp(escapeRegExp(trimmed), "gi");
  }, [searchText]);

  const annotationsByPage = useMemo(() => {
    const grouped = new Map<
      number,
      Array<{ annotation: Annotation; box: PdfAnnotationBox }>
    >();
    for (const annotation of annotations) {
      const box = parsePdfAnnotationBox(annotation.data);
      if (!box) continue;
      const list = grouped.get(annotation.page);
      if (list) list.push({ annotation, box });
      else grouped.set(annotation.page, [{ annotation, box }]);
    }
    return grouped;
  }, [annotations]);

  // 1. Fetch Annotations
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/annotations/${fileToken}`, { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.data)) {
          setAnnotations(data.data);
        }
      })
      .catch((err) => {
        if (err instanceof Error && err.name === "AbortError") return;
        error("โหลดคำอธิบายเอกสารไม่สำเร็จ", "ไม่สามารถดึงข้อมูลหมายเหตุเอกสารได้");
      });
    return () => controller.abort();
  }, [fileToken, error]);

  // 2. Zoom Handlers (Scroll + Keyboard)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.1 : 0.1;
        setScale((prev) => Math.min(Math.max(prev + delta, 0.5), 3.0));
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey) {
        if (e.key === "=" || e.key === "+") {
          e.preventDefault();
          setScale((prev) => Math.min(prev + 0.2, 3.0));
        } else if (e.key === "-") {
          e.preventDefault();
          setScale((prev) => Math.max(prev - 0.2, 0.5));
        }
      }
    };

    container.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      container.removeEventListener("wheel", handleWheel);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
  };

  return (
    <div className="fixed inset-0 z-[200] bg-slate-50/95 flex flex-col animate-in fade-in">
      {/* Toolbar */}
      <div className="h-16 bg-white/80 backdrop-blur-md border-b border-slate-200 flex items-center justify-between px-6">
        <div className="flex items-center gap-4 text-slate-900">
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 rounded-lg transition-colors text-slate-400 hover:text-slate-600"
            aria-label="ปิด"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
          <div className="h-6 w-px bg-slate-200 mx-2" />
          <h2 className="font-semibold font-display text-sm truncate max-w-[200px] text-primary">
            {fileToken}.pdf
          </h2>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2 bg-slate-100/50 p-1.5 rounded-lg border border-slate-200">
          <div className="flex items-center gap-1 border-r border-slate-200 pr-2 mr-1">
            <button
              onClick={() => setScale((prev) => Math.max(prev - 0.1, 0.5))}
              className="p-2 hover:bg-white hover:shadow-sm rounded-lg text-slate-500 transition-colors"
              aria-label="ลดขนาด"
            >
              <ZoomOut className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="text-xs font-mono w-12 text-center text-slate-700 font-bold">
              {Math.round(scale * 100)}%
            </span>
            <button
              onClick={() => setScale((prev) => Math.min(prev + 0.1, 3.0))}
              className="p-2 hover:bg-white hover:shadow-sm rounded-lg text-slate-500 transition-colors"
              aria-label="ขยายขนาด"
            >
              <ZoomIn className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setPageNumber((p) => Math.max(p - 1, 1))}
              disabled={pageNumber <= 1}
              className="p-2 hover:bg-white hover:shadow-sm rounded-lg text-slate-500 disabled:opacity-30"
              aria-label="หน้าก่อนหน้า"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="text-xs text-slate-700 font-bold">
              หน้า {pageNumber} / {numPages}
            </span>
            <button
              type="button"
              onClick={() => setPageNumber((p) => Math.min(p + 1, numPages))}
              disabled={pageNumber >= numPages}
              className="p-2 hover:bg-white hover:shadow-sm rounded-lg text-slate-500 disabled:opacity-30"
              aria-label="หน้าถัดไป"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Tools */}
        <div className="flex items-center gap-3">
          <div className="relative group">
            <input
              type="text"
              placeholder="ค้นหา..."
              aria-label="ค้นหาข้อความในเอกสาร"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-lg py-1.5 pl-9 pr-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary w-40 transition-colors focus:w-64"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          </div>

          <div className="h-6 w-px bg-slate-200" />

          <button
            type="button"
            onClick={() =>
              setIsAnnotating(isAnnotating === "HIGHLIGHT" ? null : "HIGHLIGHT")
            }
            className={cn(
              "p-2.5 rounded-lg transition-colors",
              isAnnotating === "HIGHLIGHT"
                ? "bg-amber-500 text-white shadow-lg shadow-amber-500/30"
                : "hover:bg-slate-100 text-slate-400",
            )}
            title="เน้นข้อความ (Highlight)"
            aria-label="เน้นข้อความ (Highlight)"
            aria-pressed={isAnnotating === "HIGHLIGHT"}
          >
            <Highlighter className="w-5 h-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() =>
              setIsAnnotating(isAnnotating === "NOTE" ? null : "NOTE")
            }
            className={cn(
              "p-2.5 rounded-lg transition-colors",
              isAnnotating === "NOTE"
                ? "bg-primary text-white shadow-lg shadow-primary/30"
                : "hover:bg-slate-100 text-slate-400",
            )}
            title="เพิ่มบันทึก (Note)"
            aria-label="เพิ่มบันทึก (Note)"
            aria-pressed={isAnnotating === "NOTE"}
          >
            <MessageSquare className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Viewer Area */}
      <div
        ref={containerRef}
        className="flex-1 overflow-auto bg-slate-200/50 flex justify-center p-8 scroll-smooth"
      >
        <Document
          file={fileUrl}
          onLoadSuccess={onDocumentLoadSuccess}
          loading={PDF_LOADING_FALLBACK}
          className="shadow-2xl shadow-slate-400/20"
        >
          <Page
            pageNumber={pageNumber}
            scale={scale}
            renderAnnotationLayer={true}
            renderTextLayer={true}
            customTextRenderer={({ str }) => {
              const safeStr = escapeHtml(str);
              if (!searchRegex) return safeStr;
              return safeStr.replace(
                searchRegex,
                (match) =>
                  `<mark class="bg-indigo-500 text-white rounded-sm">${match}</mark>`,
              );
            }}
          />

          {/* Annotation Overlay Layer */}
          <div className="absolute inset-0 pointer-events-none">
            {(annotationsByPage.get(pageNumber) ?? []).map(({ annotation: a, box: data }) => (
              <div
                key={a.id}
                className={cn(
                  "absolute pointer-events-auto cursor-help transition-transform hover:scale-105",
                  a.type === "HIGHLIGHT"
                    ? "bg-amber-400/40 border border-amber-500/20"
                    : "bg-primary rounded-full shadow-lg",
                )}
                style={{
                  left: `${data.x}%`,
                  top: `${data.y}%`,
                  width: a.type === "HIGHLIGHT" ? `${data.w ?? 0}%` : "24px",
                  height: a.type === "HIGHLIGHT" ? `${data.h ?? 0}%` : "24px",
                }}
                title={a.content}
              />
            ))}
          </div>
        </Document>
      </div>

      {/* Footer Info */}
      <div className="h-10 bg-white border-t border-slate-200 flex items-center justify-between px-6 text-xs font-medium text-slate-400">
        <span>oCMD Advanced PDF Processor v1.0</span>
        <div className="flex gap-4 text-slate-400">
          <span>ความปลอดภัย: ตรวจสอบแล้ว</span>
          <span>
            โหมด: {isAnnotating ? `กำลัง ${isAnnotating}` : "อ่านอย่างเดียว"}
          </span>
        </div>
      </div>
    </div>
  );
}
