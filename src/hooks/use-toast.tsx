"use client";

import { useState, useEffect, useMemo } from "react";
import { CheckCircle2, AlertCircle, Info, X, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToastType = "success" | "error" | "warning" | "info";

interface Toast {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
}

// Global state for toasts (simple singleton)
let toastListeners: ((toasts: Toast[]) => void)[] = [];
let toasts: Toast[] = [];

const notifyListeners = () => {
  toastListeners.forEach((listener) => listener([...toasts]));
};

export const toast = {
  show: (type: ToastType, title: string, message?: string) => {
    const id = Math.random().toString(36).substring(2, 9);
    toasts = [...toasts, { id, type, title, message }];
    notifyListeners();
    setTimeout(() => {
      toasts = toasts.filter((t) => t.id !== id);
      notifyListeners();
    }, 5000);
  },
  success: (title: string, message?: string) => toast.show("success", title, message),
  error: (title: string, message?: string) => toast.show("error", title, message),
  warning: (title: string, message?: string) => toast.show("warning", title, message),
  info: (title: string, message?: string) => toast.show("info", title, message),
};

export function useToast() {
  const [currentToasts, setCurrentToasts] = useState<Toast[]>(toasts);

  useEffect(() => {
    const listener = (newToasts: Toast[]) => setCurrentToasts(newToasts);
    toastListeners.push(listener);
    return () => {
      toastListeners = toastListeners.filter((l) => l !== listener);
    };
  }, []);

  return useMemo(() => ({
    toasts: currentToasts,
    ...toast
  }), [currentToasts]);
}

export function ToastContainer() {
  const { toasts: currentToasts } = useToast();

  const icons = {
    success: <CheckCircle2 className="w-5 h-5 text-emerald-500" />,
    error: <AlertCircle className="w-5 h-5 text-rose-500" />,
    warning: <AlertTriangle className="w-5 h-5 text-amber-500" />,
    info: <Info className="w-5 h-5 text-indigo-500" />,
  };

  const bgColors = {
    success: "bg-emerald-50 border-emerald-100",
    error: "bg-rose-50 border-rose-100",
    warning: "bg-amber-50 border-amber-100",
    info: "bg-indigo-50 border-indigo-100",
  };

  return (
    <div className="fixed bottom-6 right-6 z-[300] flex flex-col gap-3 pointer-events-none w-full max-w-sm">
      {currentToasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            "pointer-events-auto flex items-start gap-3 p-4 rounded-2xl border shadow-xl animate-in slide-in-from-right-10 fade-in duration-300",
            bgColors[t.type]
          )}
          role="alert"
        >
          <div className="mt-0.5">{icons[t.type]}</div>
          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-bold text-slate-900 leading-tight">
              {t.title}
            </h4>
            {t.message && (
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                {t.message}
              </p>
            )}
          </div>
          <button
            onClick={() => {
              toasts = toasts.filter((toast) => toast.id !== t.id);
              notifyListeners();
            }}
            className="text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
