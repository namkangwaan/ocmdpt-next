"use client";

import { cn } from "@/lib/utils";
import { AlertTriangle, X } from "lucide-react";
import { useFocusTrap } from "@/hooks/use-focus-trap";

interface ConfirmationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "warning" | "info";
}

export function ConfirmationDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "ยืนยัน",
  cancelLabel = "ยกเลิก",
  variant = "warning",
}: ConfirmationDialogProps) {
  const containerRef = useFocusTrap(isOpen, onClose);

  if (!isOpen) return null;

  const colors = {
    danger: "bg-rose-600 hover:bg-rose-700 text-white shadow-rose-200",
    warning: "bg-amber-500 hover:bg-amber-600 text-white shadow-amber-200",
    info: "bg-primary-600 hover:bg-primary-700 text-white shadow-primary-200",
  };

  const icons = {
    danger: <AlertTriangle className="w-12 h-12 text-rose-500" />,
    warning: <AlertTriangle className="w-12 h-12 text-amber-500" />,
    info: <AlertTriangle className="w-12 h-12 text-primary-500" />,
  };

  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-200/60 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal */}
      <div ref={containerRef} className="relative w-full max-w-sm bg-white rounded-2xl shadow-2xl p-8 animate-in zoom-in-95 fade-in duration-200 text-center">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 transition-colors"
          aria-label="ปิด"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="flex flex-col items-center gap-4">
          <div className="p-4 bg-slate-50 rounded-xl" role="img" aria-label={variant === "danger" ? "อันตราย" : variant === "warning" ? "คำเตือน" : "ข้อมูล"}>
            {icons[variant]}
          </div>

          <div className="space-y-2">
            <h3 id="dialog-title" className="text-xl font-semibold font-display text-slate-900 ">
              {title}
            </h3>
            <p className="text-sm text-slate-500 leading-relaxed">{message}</p>
          </div>

          <div className="flex gap-3 w-full mt-4">
            <button
              onClick={onClose}
              className="flex-1 px-6 py-3 rounded-xl font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              {cancelLabel}
            </button>
            <button
              onClick={() => {
                onConfirm();
                onClose();
              }}
              className={cn(
                "flex-1 px-6 py-3 rounded-xl font-semibold transition-colors shadow-lg active:scale-95",
                colors[variant],
              )}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
