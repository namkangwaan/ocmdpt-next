"use client";

import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import {
  THAI_DAYS_SHORT,
  THAI_MONTHS,
  THAI_MONTHS_SHORT,
  daysInMonth,
  firstWeekday,
  parseISO,
  toBE,
  toISO,
} from "@/lib/utils/thai-date";

interface ThaiDateRangePickerProps {
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  id?: string;
}

type ViewMode = "years" | "months" | "days";

function addMonths(year: number, month: number, delta: number) {
  const d = new Date(year, month + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

function isoToTime(iso: string) {
  const p = parseISO(iso);
  if (!p) return null;
  return Date.UTC(p.year, p.month, p.day);
}

function formatRangeLabel(from: string, to: string) {
  const a = parseISO(from);
  const b = parseISO(to);
  if (!a && !b) return "";
  const fmt = (p: NonNullable<ReturnType<typeof parseISO>>) =>
    `${p.day} ${THAI_MONTHS_SHORT[p.month]} ${toBE(p.year)}`;
  if (a && b) return `${fmt(a)} – ${fmt(b)}`;
  if (a) return `${fmt(a)} – …`;
  return `… – ${fmt(b!)}`;
}

function inclusiveDayCount(from: string, to: string) {
  const a = isoToTime(from);
  const b = isoToTime(to);
  if (a == null || b == null) return 0;
  return Math.floor(Math.abs(b - a) / 86_400_000) + 1;
}

export function ThaiDateRangePicker({
  from,
  to,
  onChange,
  placeholder = "เลือกช่วงวันที่...",
  className,
  disabled,
  id,
}: ThaiDateRangePickerProps) {
  const today = new Date();
  const parsedFrom = useMemo(() => parseISO(from), [from]);

  const [open, setOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("days");
  const [viewYear, setViewYear] = useState(parsedFrom?.year ?? today.getFullYear());
  const [viewMonth, setViewMonth] = useState(parsedFrom?.month ?? today.getMonth());
  const [hoverIso, setHoverIso] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const pickingEnd = Boolean(from && !to);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setViewMode("days");
        setOpen(false);
        setHoverIso(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const right = addMonths(viewYear, viewMonth, 1);

  const handleToggleOpen = () => {
    if (!open) {
      setViewMode("days");
      setViewYear(parsedFrom?.year ?? today.getFullYear());
      setViewMonth(parsedFrom?.month ?? today.getMonth());
      setHoverIso(null);
    }
    setOpen((v) => !v);
  };

  const shiftMonths = (delta: number) => {
    const next = addMonths(viewYear, viewMonth, delta);
    setViewYear(next.year);
    setViewMonth(next.month);
  };

  const handleDaySelect = (year: number, month: number, day: number) => {
    const iso = toISO(year, month, day);
    if (!from || (from && to)) {
      onChange({ from: iso, to: "" });
      setHoverIso(null);
      return;
    }
    const start = isoToTime(from)!;
    const end = isoToTime(iso)!;
    if (end < start) {
      onChange({ from: iso, to: from });
    } else {
      onChange({ from, to: iso });
    }
    setHoverIso(null);
    setViewMode("days");
    setOpen(false);
  };

  const previewTo = pickingEnd && hoverIso ? hoverIso : to;
  const rangeStart = from && previewTo
    ? (isoToTime(from)! <= isoToTime(previewTo)! ? from : previewTo)
    : from;
  const rangeEnd = from && previewTo
    ? (isoToTime(from)! <= isoToTime(previewTo)! ? previewTo : from)
    : "";

  const isInRange = (iso: string) => {
    if (!rangeStart || !rangeEnd) return false;
    const t = isoToTime(iso)!;
    return t >= isoToTime(rangeStart)! && t <= isoToTime(rangeEnd)!;
  };

  const isEdge = (iso: string) => iso === rangeStart || iso === rangeEnd;

  const years = Array.from({ length: 101 }, (_, i) => today.getFullYear() + 5 - i);

  const renderMonthGrid = (year: number, month: number) => {
    const totalDays = daysInMonth(year, month);
    const startOffset = firstWeekday(year, month);
    const cells: (number | null)[] = [
      ...Array(startOffset).fill(null),
      ...Array.from({ length: totalDays }, (_, i) => i + 1),
    ];
    while (cells.length % 7 !== 0) cells.push(null);

    return (
      <div className="min-w-[280px]">
        <div className="flex items-center justify-center gap-1 px-2 pb-2">
          <button
            type="button"
            onClick={() => {
              setViewYear(year);
              setViewMonth(month);
              setViewMode(viewMode === "years" ? "days" : "years");
            }}
            className="px-2 py-1 rounded-md hover:bg-slate-100 text-sm font-bold text-slate-800"
          >
            พ.ศ. {toBE(year)}
          </button>
          <button
            type="button"
            onClick={() => {
              setViewYear(year);
              setViewMonth(month);
              setViewMode(viewMode === "months" ? "days" : "months");
            }}
            className="px-2 py-1 rounded-md hover:bg-slate-100 text-sm font-bold text-slate-800"
          >
            {THAI_MONTHS[month]}
          </button>
        </div>
        <div className="grid grid-cols-7 px-2 py-1 bg-slate-50/50 border-y border-slate-100">
          {THAI_DAYS_SHORT.map((d) => (
            <div key={`${year}-${month}-${d}`} className="text-center text-xs font-medium text-slate-400 py-1">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-px p-2">
          {cells.map((day, idx) => {
            if (day === null) return <div key={`e-${year}-${month}-${idx}`} />;
            const iso = toISO(year, month, day);
            const selected = isEdge(iso);
            const inRange = isInRange(iso);
            const isToday =
              today.getFullYear() === year && today.getMonth() === month && today.getDate() === day;
            const weekday = new Date(year, month, day).getDay();
            const isWeekend = weekday === 0 || weekday === 6;

            return (
              <button
                key={iso}
                type="button"
                onClick={() => handleDaySelect(year, month, day)}
                onMouseEnter={() => {
                  if (pickingEnd) setHoverIso(iso);
                }}
                className={cn(
                  "h-9 w-9 flex items-center justify-center text-sm transition-all relative",
                  selected
                    ? "bg-primary-600 text-white font-bold rounded-full shadow-md shadow-primary-200 z-[1]"
                    : inRange
                      ? "bg-primary-100 text-primary-800 rounded-none"
                      : isToday
                        ? "text-primary-600 font-bold border-2 border-primary-100 bg-white rounded-full"
                        : isWeekend
                          ? "text-primary-600 hover:bg-slate-100 rounded-full"
                          : "text-slate-700 hover:bg-slate-100 rounded-full",
                )}
              >
                {day}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const display = formatRangeLabel(from, to);
  const nightsBadge = from && to ? inclusiveDayCount(from, to) : 0;

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={handleToggleOpen}
        className={cn(
          "flex h-11 w-full items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-left text-sm font-medium text-slate-900 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500 group",
        )}
      >
        <CalendarIcon className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-slate-600" aria-hidden="true" />
        <span
          className={cn(
            "flex-1 truncate",
            display ? "font-medium text-slate-900" : "font-normal text-slate-400",
          )}
        >
          {display || placeholder}
        </span>
        {nightsBadge > 0 && (
          <span className="shrink-0 rounded-lg bg-primary-50 border border-primary-100 px-2 py-0.5 text-[11px] font-bold text-primary">
            {nightsBadge} วัน
          </span>
        )}
      </button>

      {open && (
        <div className="absolute left-0 top-full z-[100] mt-2 w-[min(100vw-2rem,640px)] rounded-2xl border border-slate-200 bg-white shadow-2xl animate-in fade-in slide-in-from-top-2 overflow-hidden">
          <div className="flex items-center justify-between p-3 border-b border-slate-100">
            <button
              type="button"
              onClick={() => shiftMonths(-1)}
              className={cn("p-1.5 rounded-lg hover:bg-slate-100 text-slate-500", viewMode !== "days" && "invisible")}
              aria-label="เดือนก่อนหน้า"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <p className="text-xs font-bold text-slate-500">
              {pickingEnd ? "เลือกวันสิ้นสุด" : from && to ? "ช่วงวันที่ที่เลือก" : "เลือกวันเริ่มต้น"}
            </p>
            <button
              type="button"
              onClick={() => shiftMonths(1)}
              className={cn("p-1.5 rounded-lg hover:bg-slate-100 text-slate-500", viewMode !== "days" && "invisible")}
              aria-label="เดือนถัดไป"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {viewMode === "years" && (
            <div className="grid grid-cols-4 gap-2 p-3 max-h-72 overflow-y-auto">
              {years.map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => {
                    setViewYear(y);
                    setViewMode("months");
                  }}
                  className={cn(
                    "py-2 text-sm rounded-lg font-medium transition-colors",
                    y === viewYear ? "bg-primary-600 text-white" : "hover:bg-slate-100 text-slate-700",
                  )}
                >
                  {toBE(y)}
                </button>
              ))}
            </div>
          )}

          {viewMode === "months" && (
            <div className="grid grid-cols-3 gap-2 p-3">
              {THAI_MONTHS.map((m, idx) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setViewMonth(idx);
                    setViewMode("days");
                  }}
                  className={cn(
                    "py-3 text-sm rounded-lg font-medium transition-colors",
                    idx === viewMonth ? "bg-primary-600 text-white" : "hover:bg-slate-100 text-slate-700",
                  )}
                >
                  {THAI_MONTHS_SHORT[idx]}
                </button>
              ))}
            </div>
          )}

          {viewMode === "days" && (
            <div className="flex flex-col md:flex-row md:divide-x divide-slate-100 p-2">
              {renderMonthGrid(viewYear, viewMonth)}
              {renderMonthGrid(right.year, right.month)}
            </div>
          )}

          <div className="flex items-center justify-between p-3 border-t border-slate-100 bg-slate-50/50">
            <button
              type="button"
              onClick={() => {
                onChange({ from: "", to: "" });
                setHoverIso(null);
                setViewMode("days");
                setOpen(false);
              }}
              className="text-xs font-semibold text-slate-400 hover:text-rose-500 transition-colors flex items-center gap-1"
            >
              <X className="w-3 h-3" aria-hidden="true" /> ล้างค่า
            </button>
            <button
              type="button"
              onClick={() => {
                const y = today.getFullYear();
                const m = today.getMonth();
                const d = today.getDate();
                const iso = toISO(y, m, d);
                onChange({ from: iso, to: iso });
                setViewYear(y);
                setViewMonth(m);
                setViewMode("days");
                setOpen(false);
              }}
              className="px-4 py-1.5 bg-primary-50 text-primary-700 rounded-lg text-xs font-bold hover:bg-primary-100 transition-colors border border-primary-100"
            >
              เลือกวันนี้
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
