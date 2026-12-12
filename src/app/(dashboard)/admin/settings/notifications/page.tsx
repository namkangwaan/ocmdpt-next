"use client";

import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
    Bell,
    Loader2,
    RefreshCw,
    Save,
    Mail,
    Server,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

interface SettingsMap {
  [key: string]: string;
}

export default function NotificationsSettingsPage() {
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
      // Strip masked password placeholder — don't overwrite stored value with "••••••••"
      const payload = Object.fromEntries(
        Object.entries(dirty).filter(([k, v]) => !(k === "notify.email_password" && v === "••••••••"))
      );
      if (Object.keys(payload).length === 0) { setSaving(false); return; }

      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        success("บันทึกการตั้งค่าการแจ้งเตือนสำเร็จ");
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
      <div className="bg-white rounded-xl p-8 border border-slate-200 shadow-sm space-y-8 bg-sky-50/30">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center shadow-sm">
              <Bell className="w-5 h-5 text-sky-600" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">การแจ้งเตือนและระบบ Email</h2>
          </div>
          <div className="flex gap-2">
            <button onClick={fetchSettings} className="p-2 text-slate-400 hover:text-slate-600"><RefreshCw className="w-4 h-4" /></button>
            <button 
              disabled={!hasDirty || saving}
              onClick={handleSave}
              className="px-4 py-2 bg-sky-600 text-white rounded-lg text-sm font-bold flex items-center gap-2 disabled:opacity-50 hover:bg-sky-700 transition-colors"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              บันทึก
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Email Enable Toggle */}
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
              <Mail className="w-4 h-4 text-sky-500" />
              สถานะการส่งการแจ้งเตือน
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() =>
                  handleChange(
                    "notify.email_enabled",
                    getValue("notify.email_enabled") === "true" ? "false" : "true",
                  )
                }
                className={cn(
                  "relative inline-flex h-7 w-12 items-center rounded-full transition-colors ring-2",
                  getValue("notify.email_enabled") === "true"
                    ? "bg-sky-500 ring-sky-200"
                    : "bg-slate-200 ring-slate-300",
                )}
              >
                <span
                  className={cn(
                    "inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform",
                    getValue("notify.email_enabled") === "true"
                      ? "translate-x-6"
                      : "translate-x-1",
                  )}
                />
              </button>
              <span className="text-sm font-medium text-slate-600">
                {getValue("notify.email_enabled") === "true" ? "เปิดใช้งานการส่งเมล" : "ปิดการใช้งาน"}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
              <Server className="w-4 h-4 text-sky-500" />
              การตั้งค่า SMTP
            </div>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">SMTP Host</label>
                <input 
                  className="shadcn-input" 
                  value={getValue("notify.email_host")} 
                  onChange={e => handleChange("notify.email_host", e.target.value)}
                  placeholder="smtp.gmail.com"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">SMTP Port</label>
                <input 
                  className="shadcn-input" 
                  type="number"
                  value={getValue("notify.email_port")} 
                  onChange={e => handleChange("notify.email_port", e.target.value)}
                  placeholder="587"
                />
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm invisible">
              <Server className="w-4 h-4" />
              Dummy
            </div>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Email ผู้ส่ง (From)</label>
                <input 
                  className="shadcn-input" 
                  type="email"
                  value={getValue("notify.email_from")} 
                  onChange={e => handleChange("notify.email_from", e.target.value)}
                  placeholder="noreply@otepc.go.th"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">SMTP Password</label>
                <input 
                  className="shadcn-input" 
                  type="password"
                  value={getValue("notify.email_password") || "••••••••"} 
                  onChange={e => handleChange("notify.email_password", e.target.value)}
                  placeholder="••••••••"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
