"use client";

import { useEffect, useRef, useState } from "react";
import { Download, MonitorSmartphone, X } from "lucide-react";
import { usePWAStore } from "@/stores/pwa-store";

/** Browser PWA install button for ก.ค.ศ. staff in the Topbar. */
export function PWAInstallButton() {
  const { deferredPrompt, isInstalled, setDeferredPrompt, setIsInstalled } = usePWAStore();
  const [showGuide, setShowGuide] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showGuide) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowGuide(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [showGuide]);

  if (isInstalled) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
          setIsInstalled(true);
        }
        setDeferredPrompt(null);
        return;
      } catch {
        setDeferredPrompt(null);
      }
    }
    setShowGuide((prev) => !prev);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        aria-expanded={showGuide}
        title="ติดตั้ง oCMD Platform เป็นแอปพลิเคชันบนเบราว์เซอร์"
        className="flex items-center gap-1.5 rounded-lg border border-primary-200 bg-primary-50 px-2.5 py-1.5 text-xs font-bold text-primary transition-colors hover:bg-primary hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Download size={14} aria-hidden="true" />
        <span className="hidden sm:inline">ติดตั้งแอป</span>
      </button>

      {showGuide && (
        <div className="absolute right-0 z-50 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-700 shadow-lg space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-bold text-slate-900">
              <MonitorSmartphone size={14} className="text-primary" aria-hidden="true" />
              วิธีติดตั้งแอปผ่านเบราว์เซอร์
            </span>
            <button
              type="button"
              aria-label="ปิดคำแนะนำ"
              onClick={() => setShowGuide(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
          <p className="leading-relaxed text-slate-600">
            คลิกไอคอน <span className="font-bold text-slate-900">Install / ติดตั้ง</span> ที่มุมขวาของแถบ URL ใน Chrome หรือ Edge (หรือเลือกเมนูเบราว์เซอร์ → Save and share / Apps → Install oCMDPT) เพื่อเปิดใช้งานแบบหน้าต่างแอป
          </p>
        </div>
      )}
    </div>
  );
}
