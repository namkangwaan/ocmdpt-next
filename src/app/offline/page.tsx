"use client";

import { useEffect, useState } from "react";
import { WifiOff, RefreshCw, Home } from "lucide-react";

export default function OfflinePage() {
  const [isOnline, setIsOnline] = useState(() => 
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const handleReload = () => {
    window.location.reload();
  };

  const handleGoHome = () => {
    window.location.href = "/";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center space-y-6">
        {/* Icon */}
        <div className="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mx-auto">
          <WifiOff className="w-12 h-12 text-slate-400" />
        </div>

        {/* Title */}
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            ไม่มีสัญญาณอินเทอร์เน็ต
          </h1>
          <p className="text-slate-500 mt-2">
            คุณกำลังออฟไลน์ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตของคุณ
          </p>
        </div>

        {/* Status */}
        <div className={`p-4 rounded-lg ${isOnline ? "bg-emerald-50" : "bg-amber-50"}`}>
          <p className={`text-sm font-semibold ${isOnline ? "text-emerald-700" : "text-amber-700"}`}>
            {isOnline ? "✓ เชื่อมต่อแล้ว" : "⚠ กำลังออฟไลน์"}
          </p>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={handleGoHome}
            className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 rounded-lg font-semibold hover:bg-slate-200 transition-colors"
          >
            <Home className="w-4 h-4" />
            ไปหน้าหลัก
          </button>
          <button
            onClick={handleReload}
            className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-primary text-white rounded-lg font-semibold hover:bg-primary-dark transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            โหลดใหม่
          </button>
        </div>

        {/* Info */}
        <div className="pt-6 border-t border-slate-100">
          <p className="text-xs text-slate-400">
            บางหน้าอาจยังใช้งานได้แม้ออฟไลน์ เนื่องจาก oCMD Platform รองรับ PWA
          </p>
        </div>
      </div>
    </div>
  );
}
