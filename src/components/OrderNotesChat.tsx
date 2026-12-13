"use client";

import { Loader2, Lock, MessageSquare, Send } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { cn } from "@/lib/utils";
import type { Role } from "@/types/enums";

export interface OrderNoteMessage {
  id: string;
  content: string;
  isPrivate?: boolean;
  createdAt: string;
  author?: { id?: string; fullname?: string; role?: string };
}

interface Props {
  notes: OrderNoteMessage[];
  /** Id of the signed-in user; their messages sit on the right like in a chat. */
  currentUserId?: string;
  /** True only while staff have an open request for more information. */
  canSend: boolean;
  /** Resolves true when the message was saved, so the box can be cleared. */
  onSend: (content: string) => Promise<boolean>;
}

function dayKey(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function dayLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("th-TH", { day: "numeric", month: "long", year: "numeric" });
}

function timeLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", hour12: false })} น.`;
}

/** Messages between the agency and OTEPC staff, oldest first, one bubble per message. */
export function OrderNotesChat({ notes, currentUserId, canSend, onSend }: Props) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const ordered = useMemo(
    () => [...notes].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    [notes],
  );

  // Show the newest message when the list loads or grows. Scroll only the list, not the page.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [ordered.length]);

  return (
    <section aria-labelledby="order-notes-title" className="bg-white rounded-xl border border-slate-200 shadow-sm">
      <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-100">
        <h3 id="order-notes-title" className="flex items-center gap-2 text-sm font-semibold text-primary">
          <MessageSquare className="w-4 h-4" aria-hidden="true" />
          หมายเหตุ / การสื่อสารกับเจ้าหน้าที่ ก.ค.ศ.
        </h3>
        {ordered.length > 0 && <span className="text-xs text-slate-500">{ordered.length} ข้อความ</span>}
      </div>

      {ordered.length === 0 ? (
        <p className="px-6 py-8 text-center text-sm text-slate-500">
          ยังไม่มีข้อความจากเจ้าหน้าที่ ก.ค.ศ. ในรายการนี้
        </p>
      ) : (
        <div
          ref={scrollRef}
          role="log"
          aria-live="polite"
          aria-label="ข้อความในรายการนี้"
          className="max-h-[32rem] overflow-y-auto bg-slate-50 px-4 py-5 sm:px-6"
        >
          <ol className="space-y-4">
            {ordered.map((n, i) => {
              const mine = Boolean(currentUserId && n.author?.id === currentUserId);
              const isAgencyAuthor = n.author?.role === "AGENCY";
              const showDay = i === 0 || dayKey(ordered[i - 1].createdAt) !== dayKey(n.createdAt);
              const roleLabel = n.author?.role ? (ROLE_LABELS[n.author.role as Role] ?? n.author.role) : "";
              return (
                <li key={n.id}>
                  {showDay && (
                    <div className="mb-3 flex justify-center">
                      <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">
                        {dayLabel(n.createdAt)}
                      </span>
                    </div>
                  )}
                  <div className={cn("flex flex-col", mine ? "items-end" : "items-start")}>
                    <p className="mb-1 px-1 text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">{n.author?.fullname || "ผู้ใช้งานระบบ"}</span>
                      {roleLabel && <span> · {roleLabel}</span>}
                    </p>
                    <div
                      className={cn(
                        "max-w-[85%] rounded-xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words",
                        mine
                          ? "bg-primary text-white rounded-br-sm"
                          : isAgencyAuthor
                            ? "bg-white text-slate-800 border border-slate-200 rounded-bl-sm"
                            : "bg-primary-50 text-slate-900 border border-primary-200 rounded-bl-sm",
                      )}
                    >
                      {n.content}
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 px-1 text-xs text-slate-500">
                      {n.isPrivate && (
                        <span className="inline-flex items-center gap-1 text-amber-700">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          เฉพาะเจ้าหน้าที่
                        </span>
                      )}
                      <time dateTime={n.createdAt}>{timeLabel(n.createdAt)}</time>
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {canSend ? (
        <form
          className="flex items-end gap-2 border-t border-slate-200 px-4 py-3 sm:px-6"
          onSubmit={async (e) => {
            e.preventDefault();
            const text = draft.trim();
            if (!text || sending) return;
            setSending(true);
            try {
              if (await onSend(text)) setDraft("");
            } finally {
              setSending(false);
            }
          }}
        >
          <label htmlFor="order-note-draft" className="sr-only">
            พิมพ์ข้อความ
          </label>
          <textarea
            id="order-note-draft"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) e.currentTarget.form?.requestSubmit();
            }}
            rows={2}
            maxLength={2000}
            placeholder="พิมพ์ข้อความถึงอีกฝ่าย (Ctrl + Enter เพื่อส่ง)"
            className="min-h-11 w-full resize-y rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100"
          />
          <button
            type="submit"
            disabled={sending || draft.trim() === ""}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-700 disabled:opacity-50"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
            ส่ง
          </button>
        </form>
      ) : (
        <p className="border-t border-slate-200 px-6 py-3 text-xs text-slate-600">
          ช่องสนทนาเปิดให้ส่งข้อความเมื่อเจ้าหน้าที่ ก.ค.ศ. ขอข้อมูลเพิ่มเติมเท่านั้น
        </p>
      )}
    </section>
  );
}
