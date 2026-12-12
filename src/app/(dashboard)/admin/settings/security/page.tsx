"use client";

import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
    Shield,
    Loader2,
    RefreshCw,
    Save,
    Lock,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

interface SettingsMap {
  [key: string]: string;
}

export default function SecuritySettingsPage() {
  const [settings, setSettings] = useState<SettingsMap>({});
  const [dirty, setDirty] = useState<SettingsMap>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { success, error } = useToast();

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/settings");
      const data = await res.json();
      if (data.success) setSettings(data.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const getValue = (key: string) =>
    dirty[key] !== undefined ? dirty[key] : (settings[key] ?? "");

  const handleChange = (key: string, value: string) =>
    setDirty((prev) => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    if (Object.keys(dirty).length === 0) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify(dirty),
      });
      const data = await res.json();
      if (data.success) {
        success("บันทึกการตั้งค่าความปลอดภัยสำเร็จ");
        setSettings((prev) => ({ ...prev, ...dirty }));
        setDirty({});
      } else {
        error("บันทึกไม่สำเร็จ", data.message);
      }
    } catch {
      error("เกิดข้อผิดพลาด");
    } finally {
      setSaving(false);
    }
  };

  const hasDirty = Object.keys(dirty).length > 0;

  if (loading) return <div className="py-20 text-center text-slate-400">กำลังโหลด...</div>;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl p-8 border border-slate-200 shadow-sm space-y-8 bg-emerald-50/30">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center shadow-sm">
              <Shield className="w-5 h-5 text-emerald-600" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">ความปลอดภัยและการพิสูจน์ตัวตน</h2>
          </div>
          <div className="flex gap-2">
            <button onClick={fetchSettings} className="p-2 text-slate-400 hover:text-slate-600"><RefreshCw className="w-4 h-4" /></button>
            <button 
              disabled={!hasDirty || saving}
              onClick={handleSave}
              className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-bold flex items-center gap-2 disabled:opacity-50 hover:bg-emerald-700 transition-colors"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              บันทึก
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
              <Lock className="w-4 h-4 text-emerald-500" />
              การจัดการเซสชัน (Session Management)
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Session Timeout (นาที)</label>
              <input 
                className="shadcn-input" 
                type="number"
                value={getValue("security.session_minutes")} 
                onChange={e => handleChange("security.session_minutes", e.target.value)}
                placeholder="60"
              />
              <p className="text-[10px] text-slate-400">ระบุเวลาที่อนุญาตให้ผู้ใช้งานอยู่ในระบบก่อนที่จะถูกบังคับให้ออกโดยอัตโนมัติ</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
              <Shield className="w-4 h-4 text-emerald-500" />
              การเข้าถึงระบบ (Access Control)
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">บังคับเปลี่ยนรหัสผ่าน (Force Change)</label>
              <div className="flex items-center gap-3">
                <button
                  onClick={() =>
                    handleChange(
                      "security.force_change_password",
                      getValue("security.force_change_password") === "true" ? "false" : "true",
                    )
                  }
                  className={cn(
                    "relative inline-flex h-7 w-12 items-center rounded-full transition-colors ring-2",
                    getValue("security.force_change_password") === "true"
                      ? "bg-emerald-500 ring-emerald-200"
                      : "bg-slate-200 ring-slate-300",
                  )}
                >
                  <span
                    className={cn(
                      "inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform",
                      getValue("security.force_change_password") === "true"
                        ? "translate-x-6"
                        : "translate-x-1",
                    )}
                  />
                </button>
                <span className="text-sm font-medium text-slate-600">
                  {getValue("security.force_change_password") === "true" ? "เปิดใช้งาน" : "ปิดใช้งาน"}
                </span>
              </div>
              <p className="text-[10px] text-slate-400">บังคับให้ผู้ใช้ที่สร้างใหม่ต้องเปลี่ยนรหัสผ่านทันทีที่เข้าสู่ระบบครั้งแรก</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
