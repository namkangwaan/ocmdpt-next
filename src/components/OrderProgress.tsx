"use client";

import { elapsedLabel, orderTimeline, type TimelineSources } from "@/lib/utils/order-timeline";
import { Check, ChevronDown } from "lucide-react";
import { STATUS_LABELS } from "@/lib/constants/statuses";
import type { OrderStatus } from "@/types/enums";
import { cn } from "@/lib/utils";

export interface ProgressHistoryItem {
  toStatus: OrderStatus | "ASSIGNED";
  createdAt: string;
  note?: string | null;
  changedByUser?: { fullname: string; role: string };
}

const STEPS = Object.keys(STATUS_LABELS) as OrderStatus[];

/** One plain sentence telling the reader what is happening now. */
const STATUS_HINT: Record<OrderStatus, string> = {
  DRAFT: "รอเจ้าหน้าที่ ก.ค.ศ. ลงทะเบียนรับหนังสือ",
  RECEIVED: "ก.ค.ศ. รับเรื่องแล้ว รอเริ่มตรวจสอบข้อมูล",
  AUDITING: "เจ้าหน้าที่กำลังตรวจสอบข้อมูลในคำสั่ง",
  AUDIT_FINISHED: "ตรวจสอบข้อมูลเสร็จแล้ว รอขั้นตอนถัดไป",
  REQUESTING_INFO: "เจ้าหน้าที่ขอข้อมูลเพิ่มเติม กรุณาส่งข้อมูลกลับ",
  INFO_RECEIVED: "ได้รับข้อมูลเพิ่มเติมครบแล้ว",
  WAITING_APPROVAL: "รอเสนอที่ประชุม อ.ก.ค.ศ.",
  PROPOSED: "เสนอ อ.ก.ค.ศ. เรียบร้อยแล้ว",
};

/** ASSIGNED sits between RECEIVED and AUDITING but is not one of the eight listed stages. */
const EXTRA_LABELS: Record<string, string> = { ASSIGNED: "มอบหมายงานแล้ว" };
const EXTRA_HINTS: Record<string, string> = { ASSIGNED: "หัวหน้ากลุ่มมอบหมายงานให้เจ้าหน้าที่แล้ว รอเริ่มตรวจสอบ" };

function statusLabel(status: string): string {
  return STATUS_LABELS[status as OrderStatus] ?? EXTRA_LABELS[status] ?? status;
}

function statusHint(status: string): string {
  return STATUS_HINT[status as OrderStatus] ?? EXTRA_HINTS[status] ?? "";
}

const ROLE_LABELS: Record<string, string> = {
  AGENCY: "หน่วยงาน",
  CLERK: "ธุรการ",
  STAFF: "เจ้าหน้าที่",
  HEAD: "หัวหน้ากลุ่ม",
  DIRECTOR: "ผู้อำนวยการ",
  ADMIN: "ผู้ดูแลระบบ",
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" });
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", hour12: false })} น.`;
}

function accent(status: string) {
  if (status === "PROPOSED") return { text: "text-emerald-700", bg: "bg-emerald-600", ring: "ring-emerald-100" };
  if (status === "REQUESTING_INFO") return { text: "text-amber-800", bg: "bg-amber-600", ring: "ring-amber-100" };
  return { text: "text-primary", bg: "bg-primary", ring: "ring-primary-50" };
}

interface Props {
  status: OrderStatus | "ASSIGNED";
  /** Newest first. */
  history: ProgressHistoryItem[];
  sources: TimelineSources;
}

export default function OrderProgress({ status, history, sources }: Props) {
  const current = Math.max(STEPS.indexOf(status === "ASSIGNED" ? "RECEIVED" : status), 0);
  const events = orderTimeline(history, sources);
  const latest = events[0];
  const tone = accent(status);

  // Latest time each status was reached, for the date under each completed step.
  const reachedAt = new Map<string, string>();
  for (const h of history) if (!reachedAt.has(h.toStatus)) reachedAt.set(h.toStatus, h.createdAt);

  return (
    <section aria-labelledby="order-progress-title" className="bg-white rounded-xl border border-slate-200 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3 px-6 pt-5 pb-4">
        <div className="min-w-0">
          <h2 id="order-progress-title" className="text-sm font-semibold text-slate-600">
            ติดตามความคืบหน้า
          </h2>
          <p className={cn("mt-1 text-2xl font-semibold leading-snug", tone.text)}>{statusLabel(status)}</p>
          <p className="mt-1 text-sm text-slate-600">{statusHint(status)}</p>
        </div>

        {latest && (
          <div className="text-left sm:text-right">
            <p className="text-xs font-semibold text-slate-500">อัปเดตล่าสุด</p>
            <time dateTime={latest.at} className="mt-1 block text-lg font-semibold text-slate-900">
              {formatDate(latest.at)}
              <span className="ml-2 text-slate-600">{formatTime(latest.at)}</span>
            </time>
            <p className="mt-0.5 text-sm text-slate-600">
              {latest.actor?.fullname || latest.title || "ระบบอัตโนมัติ"}
              {latest.actor?.role ? ` (${ROLE_LABELS[latest.actor.role] ?? latest.actor.role})` : ""}
            </p>
          </div>
        )}
      </div>

      {/* Wide screens: the eight stages in order */}
      <ol className="hidden md:grid grid-cols-8 gap-0 px-6 pb-5" aria-label="ลำดับขั้นตอนการดำเนินการ">
        {STEPS.map((step, i) => {
          const done = i < current;
          const isCurrent = i === current;
          const at = reachedAt.get(step);
          return (
            <li key={step} className="relative flex flex-col items-center text-center px-1" aria-current={isCurrent ? "step" : undefined}>
              {i > 0 && (
                <span
                  aria-hidden="true"
                  className={cn("absolute top-3.5 right-1/2 h-0.5 w-full", i <= current ? tone.bg : "bg-slate-200")}
                />
              )}
              <span
                className={cn(
                  "relative z-10 flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold",
                  done && cn(tone.bg, "text-white"),
                  isCurrent && cn(tone.bg, "text-white ring-4", tone.ring),
                  !done && !isCurrent && "bg-slate-100 text-slate-500 border border-slate-300",
                )}
              >
                {done ? <Check className="h-4 w-4" aria-hidden="true" /> : i + 1}
              </span>
              <span className={cn("mt-2 text-xs leading-snug", isCurrent ? "font-semibold text-slate-900" : done ? "text-slate-700" : "text-slate-500")}>
                {STATUS_LABELS[step]}
              </span>
              {at && (done || isCurrent) && (
                <span className="mt-0.5 text-xs text-slate-500">{formatDate(at)}</span>
              )}
            </li>
          );
        })}
      </ol>

      {/* Narrow screens: a single bar instead of eight labels */}
      <div className="md:hidden px-6 pb-5">
        <div
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={STEPS.length}
          aria-valuenow={current + 1}
          aria-valuetext={`ขั้นที่ ${current + 1} จาก ${STEPS.length}: ${statusLabel(status)}`}
          className="h-2 rounded-full bg-slate-200 overflow-hidden"
        >
          <div className={cn("h-full", tone.bg)} style={{ width: `${((current + 1) / STEPS.length) * 100}%` }} />
        </div>
        <p className="mt-2 text-xs text-slate-600">
          ขั้นที่ {current + 1} จาก {STEPS.length}
        </p>
      </div>

      {events.length > 0 && (
        <details className="group border-t border-slate-200">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-6 py-3 text-sm font-semibold text-primary hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-primary min-h-11">
            <span>ประวัติการดำเนินการทั้งหมด ({events.length} รายการ)</span>
            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <ol className="px-6 pt-3 pb-5 space-y-3">
            {events.map((event, index) => {
              const prior = events[index + 1];
              const gap = prior && elapsedLabel(prior.at, event.at);
              return (
                <li key={event.at + index} className="relative ml-1 border-l border-slate-200 pb-3 pl-5 text-sm">
                  <span aria-hidden className="absolute -left-1.5 top-1 h-3 w-3 rounded-full bg-primary ring-4 ring-white" />
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="font-semibold text-slate-900">{event.title || statusLabel(event.status ?? "")}</span>
                    <time dateTime={event.at} className="text-xs text-slate-600">{formatDate(event.at)} {formatTime(event.at)}</time>
                  </div>
                  {event.actor && <p className="text-slate-600">{event.actor.fullname} {event.actor.role && (ROLE_LABELS[event.actor.role] ?? event.actor.role)}</p>}
                  {event.detail && <p className="mt-1 whitespace-pre-wrap break-words rounded-lg bg-slate-50 px-3 py-2 text-slate-700">{event.detail}</p>}
                  {gap && <p className="mt-1 text-xs text-slate-500">ห่างจากเหตุการณ์ก่อนหน้า {gap}</p>}
                </li>
              );
            })}
          </ol>
        </details>
      )}
    </section>
  );
}
