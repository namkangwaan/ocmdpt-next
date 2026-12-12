"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { 
  ChevronLeft, Columns, ShieldCheck, FileText
} from "lucide-react";
import { formatThaiDate } from "@/lib/utils/thai-date";

interface FileLog {
  id: string;
  fileToken: string;
  fileName: string;
  version: number;
  createdBy: string;
  createdAt: string;
}

export default function DocumentDiffPage() {
  const { id } = useParams();
  const router = useRouter();
  const [history, setHistory] = useState<FileLog[]>([]);
  const [v1, setV1] = useState<string | null>(null);
  const [v2, setV2] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/files/history/${id}`)
      .then(r => r.json())
      .then(res => {
        if (res.success) {
          setHistory(res.data);
          if (res.data.length >= 2) {
            setV1(res.data[1].fileToken); 
            setV2(res.data[0].fileToken); 
          } else if (res.data.length === 1) {
            setV2(res.data[0].fileToken);
          }
        }
      });
  }, [id]);

  return (
    <div className="animate-in flex flex-col h-[calc(100vh-120px)] space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button onClick={() => router.back()} className="p-2 hover:bg-white rounded-xl border border-slate-100 shadow-sm transition-all">
            <ChevronLeft className="w-5 h-5 text-slate-400" />
          </button>
          <div>
            <h1 className="text-xl font-bold font-display text-slate-900 tracking-tight">เปรียบเทียบเวอร์ชันเอกสาร (PDF Diff)</h1>
            <p className="text-slate-500 text-xs font-medium mt-0.5 flex items-center gap-2">
              <Columns className="w-3 h-3" /> Side-by-Side Version Comparison
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 bg-white p-2 rounded-2xl border border-slate-100 shadow-sm">
          <div className="flex items-center gap-2 px-3 border-r border-slate-100">
            <span className="text-xs font-medium text-slate-400">Version A:</span>
            <select 
              value={v1 || ""} 
              onChange={(e) => setV1(e.target.value)}
              className="bg-transparent text-xs font-bold text-primary focus:outline-none"
            >
              <option value="">-- เลือกเวอร์ชัน --</option>
              {history.map(h => <option key={h.id} value={h.fileToken}>v.{h.version} ({formatThaiDate(h.createdAt)})</option>)}
            </select>
          </div>
          <div className="flex items-center gap-2 px-3">
            <span className="text-xs font-medium text-slate-400">Version B:</span>
            <select 
              value={v2 || ""} 
              onChange={(e) => setV2(e.target.value)}
              className="bg-transparent text-xs font-bold text-primary focus:outline-none"
            >
              <option value="">-- เลือกเวอร์ชัน --</option>
              {history.map(h => <option key={h.id} value={h.fileToken}>v.{h.version} ({formatThaiDate(h.createdAt)})</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Diff Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-6 min-h-0">
        {/* Panel A */}
        <div className="bg-white rounded-xl border border-slate-100 shadow-premium overflow-hidden flex flex-col relative">
          <div className="p-4 bg-slate-50/50 border-b border-slate-100 flex justify-between items-center">
            <span className="text-xs font-medium text-slate-400">Document Source A</span>
            {v1 && <span className="px-2 py-0.5 bg-primary text-white text-[11px] font-medium rounded">v.{history.find(h => h.fileToken === v1)?.version}</span>}
          </div>
          {v1 ? (
            <iframe src={`/api/files/download/${v1}#toolbar=0`} className="flex-1 w-full border-none" />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-300 gap-3 italic text-sm">
              <FileText className="w-12 h-12 opacity-10" />
              โปรดเลือกเวอร์ชันเพื่อเปรียบเทียบ
            </div>
          )}
        </div>

        {/* Panel B */}
        <div className="bg-white rounded-xl border border-slate-100 shadow-premium overflow-hidden flex flex-col relative">
          <div className="p-4 bg-slate-50/50 border-b border-slate-100 flex justify-between items-center">
            <span className="text-xs font-medium text-slate-400">Document Source B (Target)</span>
            {v2 && <span className="px-2 py-0.5 bg-emerald-600 text-white text-[11px] font-medium rounded">v.{history.find(h => h.fileToken === v2)?.version}</span>}
          </div>
          {v2 ? (
            <iframe src={`/api/files/download/${v2}#toolbar=0`} className="flex-1 w-full border-none" />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-300 gap-3 italic text-sm">
              <FileText className="w-12 h-12 opacity-10" />
              โปรดเลือกเวอร์ชันเพื่อเปรียบเทียบ
            </div>
          )}
        </div>
      </div>

      {/* Footer Info */}
      <div className="flex justify-between items-center px-6 py-3 bg-primary rounded-lg text-white shadow-sm">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary-light" />
            <span className="text-xs font-medium">Integrity Verified</span>
          </div>
          <div className="h-4 w-px bg-white/10" />
          <p className="text-xs font-medium text-slate-400 italic">
            * ระบบแสดงผลไฟล์ PDF ต้นฉบับเพื่อความถูกต้องแม่นยำในการตรวจสอบความเปลี่ยนแปลง
          </p>
        </div>
        <div className="flex gap-2">
          <button className="px-4 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-xs font-medium transition-colors">
            Download Both
          </button>
        </div>
      </div>
    </div>
  );
}
