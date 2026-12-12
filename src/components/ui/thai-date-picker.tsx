"use client";

import { ChevronLeft, ChevronRight, X, Calendar as CalendarIcon } from "lucide-react";
import { useEffect, useRef, useState, useMemo } from "react";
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

// ── Component ────────────────────────────────────────────────────────────────

interface ThaiDatePickerProps {
  value: string;
  onChange: (iso: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  id?: string;
}

type ViewMode = "years" | "months" | "days";

export function ThaiDatePicker({
  value,
  onChange,
  placeholder = "เลือกวันที่...",
  className,
  disabled,
  id,
}: ThaiDatePickerProps) {
  const today = new Date();
  const parsedValue = useMemo(() => parseISO(value), [value]);

  const [open, setOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("days");
  const [viewYear, setViewYear] = useState(parsedValue?.year ?? today.getFullYear());
  const [viewMonth, setViewMonth] = useState(parsedValue?.month ?? today.getMonth());

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setViewMode("days");
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const handleToggleOpen = () => {
    if (!open) {
      setViewMode("days");
      setViewYear(parsedValue?.year ?? today.getFullYear());
      setViewMonth(parsedValue?.month ?? today.getMonth());
    }
    setOpen((current) => !current);
  };

  const handleYearSelect = (year: number) => {
    setViewYear(year);
    setViewMode("months");
  };

  const handleMonthSelect = (month: number) => {
    setViewMonth(month);
    setViewMode("days");
  };

  const handleDaySelect = (day: number) => {
    onChange(toISO(viewYear, viewMonth, day));
    setViewMode("days");
    setOpen(false);
  };

  const handleGoToday = () => {
    const y = today.getFullYear();
    const m = today.getMonth();
    const d = today.getDate();
    setViewYear(y);
    setViewMonth(m);
    setViewMode("days");
    onChange(toISO(y, m, d));
    setOpen(false);
  };

  const years = Array.from({ length: 101 }, (_, i) => today.getFullYear() + 5 - i);

  const renderYearView = () => (
    <div className="grid grid-cols-4 gap-2 p-3 max-h-64 overflow-y-auto no-scrollbar">
      {years.map((y) => (
        <button
          key={y}
          type="button"
          onClick={() => handleYearSelect(y)}
          className={cn(
            "py-2 text-sm rounded-lg transition-colors font-medium",
            y === viewYear 
              ? "bg-primary-600 text-white" 
              : "hover:bg-slate-100 text-slate-700"
          )}
        >
          {toBE(y)}
        </button>
      ))}
    </div>
  );

  const renderMonthView = () => (
    <div className="grid grid-cols-3 gap-2 p-3">
      {THAI_MONTHS.map((m, idx) => (
        <button
          key={m}
          type="button"
          onClick={() => handleMonthSelect(idx)}
          className={cn(
            "py-3 text-sm rounded-lg transition-colors font-medium",
            idx === viewMonth && viewYear === parsedValue?.year
              ? "bg-primary-600 text-white"
              : "hover:bg-slate-100 text-slate-700"
          )}
        >
          {THAI_MONTHS_SHORT[idx]}
        </button>
      ))}
    </div>
  );

  const renderDayView = () => {
    const totalDays = daysInMonth(viewYear, viewMonth);
    const startOffset = firstWeekday(viewYear, viewMonth);
    const cells: (number | null)[] = [
      ...Array(startOffset).fill(null),
      ...Array.from({ length: totalDays }, (_, i) => i + 1),
    ];
    while (cells.length % 7 !== 0) cells.push(null);

    return (
      <>
        <div className="grid grid-cols-7 px-2 py-1 bg-slate-50/50 border-b border-slate-100">
          {THAI_DAYS_SHORT.map((d) => (
            <div key={d} className="text-center text-xs font-medium text-slate-400 py-1">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-px p-2 bg-slate-100/30">
          {cells.map((day, idx) => {
            if (day === null) return <div key={`e-${idx}`} />;
            const isSelected = parsedValue?.year === viewYear && parsedValue?.month === viewMonth && parsedValue?.day === day;
            const isToday = today.getFullYear() === viewYear && today.getMonth() === viewMonth && today.getDate() === day;

            return (
              <button
                key={day}
                type="button"
                onClick={() => handleDaySelect(day)}
                className={cn(
                  "h-9 w-9 flex items-center justify-center rounded-full text-sm transition-all relative group",
                  isSelected
                    ? "bg-primary-600 text-white font-bold shadow-md shadow-primary-200"
                    : isToday
                    ? "text-primary-600 font-bold border-2 border-primary-100 bg-white"
                    : "text-slate-700 hover:bg-white hover:shadow-sm"
                )}
              >
                {day}
                {isToday && !isSelected && <span className="absolute bottom-1 w-1 h-1 bg-primary-600 rounded-full" />}
              </button>
            );
          })}
        </div>
      </>
    );
  };

  const displayDate = parsedValue 
    ? `${parsedValue.day} ${THAI_MONTHS_SHORT[parsedValue.month]} ${toBE(parsedValue.year)}`
    : "";

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={handleToggleOpen}
        className={cn(
          "flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-left text-sm font-medium text-slate-900 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500 group",
        )}
      >
        <span
          className={cn(
            "flex-1 truncate",
            displayDate ? "font-medium text-slate-900" : "font-normal text-slate-400",
          )}
        >
          {displayDate || placeholder}
        </span>
        <CalendarIcon className="h-4 w-4 shrink-0 text-slate-400 transition-colors group-hover:text-slate-600" aria-hidden="true" />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-[100] mt-2 w-[320px] rounded-2xl border border-slate-200 bg-white shadow-2xl animate-in fade-in slide-in-from-top-2 overflow-hidden">
          {/* Header Controls */}
          <div className="flex items-center justify-between p-3 border-b border-slate-100 bg-white">
            <button
              type="button"
              onClick={() => {
                if (viewMode === "days") {
                    if (viewMonth === 0) { setViewMonth(11); setViewYear(viewYear - 1); }
                    else setViewMonth(viewMonth - 1);
                }
              }}
              className={cn("p-1.5 rounded-lg hover:bg-slate-100 text-slate-500", viewMode !== "days" && "invisible")}
              aria-label="เดือนก่อนหน้า"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setViewMode(viewMode === "years" ? "days" : "years")}
                className="px-2 py-1 rounded-md hover:bg-slate-100 text-sm font-bold text-slate-800 transition-colors"
              >
                พ.ศ. {toBE(viewYear)}
              </button>
              <button
                type="button"
                onClick={() => setViewMode(viewMode === "months" ? "days" : "months")}
                className="px-2 py-1 rounded-md hover:bg-slate-100 text-sm font-bold text-slate-800 transition-colors"
              >
                {THAI_MONTHS[viewMonth]}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (viewMode === "days") {
                    if (viewMonth === 11) { setViewMonth(0); setViewYear(viewYear + 1); }
                    else setViewMonth(viewMonth + 1);
                }
              }}
              className={cn("p-1.5 rounded-lg hover:bg-slate-100 text-slate-500", viewMode !== "days" && "invisible")}
              aria-label="เดือนถัดไป"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Content */}
          <div className="bg-white">
            {viewMode === "years" && renderYearView()}
            {viewMode === "months" && renderMonthView()}
            {viewMode === "days" && renderDayView()}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between p-3 border-t border-slate-100 bg-slate-50/50">
            <button
              type="button"
              onClick={() => { onChange(""); setViewMode("days"); setOpen(false); }}
              className="text-xs font-semibold text-slate-400 hover:text-rose-500 transition-colors flex items-center gap-1"
            >
              <X className="w-3 h-3" aria-hidden="true" /> ล้างค่า
            </button>
            <button
              type="button"
              onClick={handleGoToday}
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
