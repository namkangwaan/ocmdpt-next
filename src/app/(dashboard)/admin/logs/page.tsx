"use client";

import { useState, useEffect, useCallback } from "react";
import { 
  ShieldCheck, Search, Clock, Globe, 
  Terminal, AlertCircle, Eye, Code
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatThaiDate } from "@/lib/utils/thai-date";

interface AuditLog {
  id: string;
  traceId: string;
  userId: string | null;
  user?: { fullname: string };
  action: string;
  method: string;
  path: string;
  status: number;
  ip: string;
  userAgent: string;
  request: string;
  response: string;
  error: string;
  durationMs: number;
  createdAt: string;
}

export default function AuditLogPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/logs?search=${search}`);
      const data = await res.json();
      if (data.success) setLogs(data.data);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  return (
    <div className="animate-in space-y-8 pb-20">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 bg-primary-50 border border-primary-200 rounded-lg flex items-center justify-center text-primary shadow-sm" aria-hidden="true">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold font-display text-slate-900">บันทึกตรวจสอบ</h1>
          <p className="text-slate-500 text-xs font-medium mt-0.5">ประวัติการใช้งานและตรวจสอบระบบ</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-xl p-6 border border-slate-100 shadow-sm flex gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
          <input
            type="text"
            placeholder="ค้นหาด้วย Trace ID, Path หรือ IP Address..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && fetchLogs()}
            className="shadcn-input pl-12"
            aria-label="ค้นหาบันทึกตรวจสอบ"
          />
        </div>
        <button
          onClick={fetchLogs}
          className="px-6 bg-primary text-white rounded-xl font-semibold text-sm hover:bg-primary-700 transition-colors active:scale-95"
        >
          สืบค้นข้อมูล
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Log List (7/12) */}
        <div className="xl:col-span-7 space-y-3">
          {loading ? (
            <div className="py-20 text-center text-slate-300">
              <Clock className="w-8 h-8 animate-spin mx-auto mb-2 opacity-20" aria-hidden="true" />
              <p className="text-xs font-medium">กำลังดึงฐานข้อมูล Log...</p>
            </div>
          ) : logs.length === 0 ? (
            <div className="bg-white rounded-xl py-20 text-center border-2 border-dashed border-slate-100 text-slate-400">
              <Terminal className="w-12 h-12 mx-auto mb-4 opacity-20" aria-hidden="true" />
              <p className="font-medium text-xs">No matching transactions found</p>
            </div>
          ) : (
            logs.map((log) => (
              <button
                key={log.id}
                onClick={() => setSelectedLog(log)}
                className={cn(
                  "w-full text-left bg-white border border-slate-100 rounded-lg p-4 cursor-pointer transition-colors hover:shadow-lg active:scale-[0.99]",
                  selectedLog?.id === log.id ? "ring-2 ring-primary border-transparent shadow-xl" : "",
                  log.status >= 400 ? "border-l-4 border-l-rose-500" : "border-l-4 border-l-emerald-500"
                )}
                aria-pressed={selectedLog?.id === log.id}
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={cn(
                        "text-xs font-semibold px-1.5 py-0.5 rounded tracking-tight",
                        log.method === "GET" ? "bg-emerald-50 text-emerald-700" :
                        log.method === "POST" ? "bg-blue-50 text-primary" : "bg-amber-50 text-amber-700"
                      )}>
                        {log.method}
                      </span>
                      <span className="text-xs font-mono text-slate-400 truncate">{log.path}</span>
                    </div>
                    <p className="text-xs font-semibold text-slate-900 truncate">Trace: {log.traceId}</p>
                  </div>
                  <div className="text-right">
                    <p className={cn(
                      "text-sm font-semibold",
                      log.status >= 400 ? "text-rose-600" : "text-emerald-600"
                    )}>{log.status}</p>
                    <p className="text-xs font-medium text-slate-400">{log.durationMs}ms</p>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Trace Inspector (5/12) */}
        <div className="xl:col-span-5 sticky top-8">
          {selectedLog ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-slate-900 shadow-sm space-y-8 animate-in slide-in-from-right-4" role="region" aria-label="Transaction Details">
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-primary">Trace Inspector</h3>
                <p className="text-xs font-medium text-slate-500">Deep Transaction Analysis</p>
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-slate-500">Client IP</p>
                  <p className="text-xs font-semibold text-slate-800 flex items-center gap-2"><Globe className="w-3 h-3 text-slate-400" aria-hidden="true" /> {selectedLog.ip}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-slate-500">Timestamp</p>
                  <p className="text-xs font-semibold text-slate-800">{formatThaiDate(selectedLog.createdAt)}</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-500">Request Payload</p>
                    <Code className="w-3 h-3 text-slate-400" aria-hidden="true" />
                  </div>
                  <div className="bg-slate-50 rounded-xl p-4 font-mono text-xs overflow-auto max-h-32 text-slate-800 border border-slate-200">
                    {selectedLog.request || "{ \"empty\": true }"}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-500">Error Stack Trace</p>
                    <AlertCircle className={cn("w-3 h-3", selectedLog.error ? "text-rose-500" : "text-slate-400")} aria-hidden="true" />
                  </div>
                  <div className={cn(
                    "bg-slate-50 rounded-xl p-4 font-mono text-xs overflow-auto max-h-60 border border-slate-200",
                    selectedLog.error ? "text-rose-700 bg-rose-50 border-rose-200" : "text-slate-500 italic"
                  )}>
                    {selectedLog.error || "No system exceptions detected during this transaction."}
                  </div>
                </div>
              </div>

              <button
                onClick={() => setSelectedLog(null)}
                className="w-full py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                aria-label="ปิดตัวตรวจสอบ"
              >
                Close Inspector
              </button>
            </div>
          ) : (
            <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl py-40 text-center text-slate-300">
              <Eye className="w-12 h-12 mx-auto mb-4 opacity-10" aria-hidden="true" />
              <p className="text-xs font-medium">Select a log to inspect</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
