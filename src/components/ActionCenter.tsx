"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, Inbox, RefreshCw } from "lucide-react";

const labels = {
  respond: "ตอบคำขอข้อมูล",
  receive: "ลงทะเบียนรับ",
  review: "พิจารณาคำขอ",
  assign: "มอบหมายงาน",
  accept: "รับงาน",
  recheck: "ตรวจข้อมูลที่ตอบกลับ",
  inspect: "ดำเนินการต่อ",
  monitor: "ติดตามงาน",
};
type Action = keyof typeof labels;
type Item = {
  id: string;
  subject: string;
  orderCode: string;
  action: Action;
  slaStatus: string;
  dueDate?: string;
};
type Queue = {
  counts: Partial<Record<Action, number>>;
  data: Item[];
  pageSize: number;
};
type Draft = { id: string; summarySubject: string; updatedAt: string; bookNoMoe: string };

function date(value?: string) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit", timeZone: "Asia/Bangkok" });
}

function destination(item: Item) {
  if (item.action === "assign") return `/assignments?orderId=${item.id}`;
  const anchor = item.action === "respond" || item.action === "review" ? "#info-requests"
    : item.action === "receive" ? "#receive-order" : "";
  return `/orders/${item.id}${anchor}`;
}

export default function ActionCenter({ drafts }: { drafts: Draft[] }) {
  const [filter, setFilter] = useState<Action | "all" | "drafts">("all");
  const [page, setPage] = useState(1);
  const [revision, refresh] = useState(0);
  const [result, setResult] = useState<{ key: string; queue?: Queue; error?: string }>();
  const isDraft = filter === "drafts";
  const url = `/api/actions?page=${isDraft ? 1 : page}${filter === "all" || isDraft ? "" : "&action=" + filter}`;
  const key = url + ":" + revision;
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.message || "โหลดคิวงานไม่สำเร็จ");
        if (!controller.signal.aborted) setResult({ key, queue: json });
      } catch (err) {
        if (!controller.signal.aborted) setResult({ key, error: err instanceof Error ? err.message : "โหลดคิวงานไม่สำเร็จ" });
      }
    }
    void load();
    return () => controller.abort();
  }, [key, url]);

  const counts = result?.queue?.counts ?? {};
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  const count = filter === "all" ? total : filter === "drafts" ? drafts.length : counts[filter] ?? 0;
  const size = isDraft ? 5 : result?.queue?.pageSize ?? 5;
  const pages = Math.max(1, Math.ceil(count / size));
  const busy = !isDraft && key !== result?.key;
  const error = !isDraft && result?.error;
  const rows = isDraft ? drafts.slice((page - 1) * size, page * size).map((draft) => ({
    id: draft.id, code: draft.bookNoMoe || "ร่าง", title: draft.summarySubject || "ยังไม่ได้ระบุชื่อเรื่อง",
    action: "แก้ไขร่าง", href: "/orders/new?draftId=" + draft.id, urgency: "", date: "แก้ไข " + date(draft.updatedAt),
  })) : (result?.queue?.data ?? []).map((item) => ({
    id: item.id, code: item.orderCode, title: item.subject, href: destination(item), action: labels[item.action],
    urgency: item.slaStatus === "OVERDUE" ? "เกินกำหนด" : item.slaStatus === "NEAR_DUE" ? "ใกล้ครบกำหนด" : "",
    date: item.dueDate ? "กำหนด " + date(item.dueDate) : "",
  }));
  function tab(value: typeof filter, label: string, n?: number) {
    return <button key={value} type="button" aria-pressed={filter === value}
      onClick={() => { setFilter(value); setPage(1); }}
      className="min-h-10 rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-100 aria-pressed:bg-primary aria-pressed:text-white">
      {label}{n !== undefined && <span className="ml-2 font-bold tabular-nums">{n}</span>}
    </button>;
  }
  return (
    <section aria-label="งานที่ต้องดำเนินการ" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-3 px-5 pt-5">
        <div>
          <h2 className="flex items-center gap-2 font-bold text-slate-900"><Inbox size={19} className="text-primary" />งานที่ต้องดำเนินการ</h2>
          <p className="mt-1 text-xs text-slate-600">ทุกปีงบประมาณ · งานเกินกำหนดขึ้นก่อน · แยกร่างออกจากยอดรวม</p>
        </div>
        {!isDraft && <button type="button" aria-label="โหลดคิวงานใหม่" className="rounded-lg p-3 text-primary hover:bg-slate-100"
          onClick={() => { setPage(1); refresh((n) => n + 1); }}><RefreshCw size={17} /></button>}
      </div>
      <div className="flex flex-wrap gap-1 border-b border-slate-200 px-3 py-3">
        {tab("all", "ทุกงาน", result?.queue ? total : undefined)}
        {(Object.keys(labels) as Action[]).map((value) => counts[value] || filter === value ? tab(value, labels[value], counts[value] ?? 0) : null)}
        {(drafts.length > 0 || isDraft) && tab("drafts", "ร่าง", drafts.length)}
      </div>
      <div aria-live="polite" aria-busy={busy} className="divide-y divide-slate-100">
        {busy ? <p className="p-5 text-sm text-slate-600">กำลังโหลดคิวงาน…</p> : error ?
          <p role="alert" className="p-5 text-sm text-rose-700">{error} <button type="button" className="underline" onClick={() => refresh((n) => n + 1)}>ลองอีกครั้ง</button></p>
          : rows.length === 0 ? <p className="p-5 text-sm text-slate-600">ไม่มีรายการในคิวนี้</p> :
          rows.map((row) => <Link href={row.href} prefetch={false} key={row.id}
            className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 hover:bg-slate-50">
            <div className="min-w-0 basis-full sm:flex-1">
              <span className="text-xs font-semibold text-slate-500">{row.code}</span>
              <p className="truncate text-sm font-medium text-slate-900">{row.title}</p>
            </div>
            <span className="text-xs text-slate-600"><strong className={row.urgency === "เกินกำหนด" ? "text-rose-700" : "text-amber-800"}>{row.urgency}</strong> {row.date}</span>
            <span className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-primary">{row.action}<ArrowUpRight size={15} /></span>
          </Link>)}
      </div>
      {(pages > 1 || page > 1) && !busy && !error && <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-4 py-1 text-sm">
        <button type="button" className="p-3 disabled:opacity-30" disabled={page <= 1} aria-label="หน้าก่อนหน้า" onClick={() => setPage(page - 1)}><ChevronLeft size={16} /></button>
        หน้า {page} จาก {pages}
        <button type="button" className="p-3 disabled:opacity-30" disabled={page >= pages} aria-label="หน้าถัดไป" onClick={() => setPage(page + 1)}><ChevronRight size={16} /></button>
      </div>}
    </section>
  );
}
