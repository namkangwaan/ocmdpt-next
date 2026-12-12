"use client";

import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
    Building2,
    Loader2,
    RefreshCw,
    Save,
    Clock,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

interface SettingsMap {
  [key: string]: string;
}

export default function GeneralSettingsPage() {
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
        success("บันทึกการตั้งค่าทั่วไปสำเร็จ");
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
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* System & Org Info */}
      <div className="bg-white rounded-xl p-8 border border-slate-200 shadow-sm space-y-8 bg-indigo-50/30">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center shadow-sm">
              <Building2 className="w-5 h-5 text-indigo-600" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">ข้อมูลระบบและหน่วยงาน</h2>
          </div>
          <div className="flex gap-2">
            <button onClick={fetchSettings} className="p-2 text-slate-400 hover:text-slate-600"><RefreshCw className="w-4 h-4" /></button>
            <button 
              disabled={!hasDirty || saving}
              onClick={handleSave}
              className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-bold flex items-center gap-2 disabled:opacity-50 hover:bg-primary-dark transition-all"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              บันทึก
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">ชื่อระบบ</label>
            <input 
              className="shadcn-input" 
              value={getValue("site.name")} 
              onChange={e => handleChange("site.name", e.target.value)}
              placeholder="oCMD Platform"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">ปีงบประมาณ (พ.ศ.)</label>
            <input 
              className="shadcn-input" 
              type="number"
              value={getValue("site.year")} 
              onChange={e => handleChange("site.year", e.target.value)}
              placeholder="2568"
            />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">ชื่อหน่วยงาน</label>
            <input 
              className="shadcn-input" 
              value={getValue("site.organization")} 
              onChange={e => handleChange("site.organization", e.target.value)}
              placeholder="สำนักงาน ก.ค.ศ."
            />
          </div>
        </div>
      </div>

      {/* SLA Settings */}
      <div className="bg-white rounded-xl p-8 border border-slate-200 shadow-sm space-y-8 bg-amber-50/30">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
          <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center shadow-sm">
            <Clock className="w-5 h-5 text-amber-600" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">SLA & กำหนดเวลา</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">แจ้งเตือนก่อนครบกำหนด (วัน)</label>
            <input 
              className="shadcn-input" 
              type="number"
              value={getValue("sla.near_due_days")} 
              onChange={e => handleChange("sla.near_due_days", e.target.value)}
              placeholder="7"
            />
            <p className="text-xs text-slate-400">จำนวนวันที่จะเริ่มแสดงสถานะ &quot;ใกล้ครบกำหนด&quot; ในระบบ</p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">การติดตาม SLA</label>
            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() =>
                  handleChange(
                    "sla.overdue_enabled",
                    getValue("sla.overdue_enabled") === "true" ? "false" : "true",
                  )
                }
                className={cn(
                  "relative inline-flex h-7 w-12 items-center rounded-full transition-colors ring-2",
                  getValue("sla.overdue_enabled") === "true"
                    ? "bg-amber-500 ring-amber-200"
                    : "bg-slate-200 ring-slate-300",
                )}
              >
                <span
                  className={cn(
                    "inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform",
                    getValue("sla.overdue_enabled") === "true"
                      ? "translate-x-6"
                      : "translate-x-1",
                  )}
                />
              </button>
              <span className="text-sm font-medium text-slate-600">
                {getValue("sla.overdue_enabled") === "true" ? "เปิดใช้งาน" : "ปิดใช้งาน"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
