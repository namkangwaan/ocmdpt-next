"use client";

import { useState, useEffect } from "react";
import { DayPicker } from "react-day-picker";
import { format, isSameDay, startOfToday } from "date-fns";
import { th } from "date-fns/locale";
import {
  Calendar as CalendarIcon, Clock,
  ChevronRight, ShieldCheck, MapPin
} from "lucide-react";
import { cn } from "@/lib/utils";
import Link from "next/link";

interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  status: string;
  slaStatus: string;
  unitName: string;
}

export default function SLACalendarPage() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [selectedDay, setSelectedDay] = useState<Date | undefined>(startOfToday());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/calendar/events")
      .then(r => r.json())
      .then(res => {
        if (res.success) setEvents(res.data);
      })
      .finally(() => setLoading(false));
  }, []);

  const dayEvents = events.filter(e => selectedDay && isSameDay(new Date(e.start), selectedDay));

  const modifiers = {
    hasEvent: (date: Date) => events.some(e => isSameDay(new Date(e.start), date)),
    overdue: (date: Date) => events.some(e => isSameDay(new Date(e.start), date) && e.slaStatus === "OVERDUE"),
    nearDue: (date: Date) => events.some(e => isSameDay(new Date(e.start), date) && e.slaStatus === "NEAR_DUE"),
  };

  const modifiersStyles = {
    overdue: { color: "white", backgroundColor: "#ef4444" },
    nearDue: { color: "white", backgroundColor: "#f59e0b" },
    hasEvent: { fontWeight: "bold", textDecoration: "underline" },
  };

  return (
    <div className="animate-in space-y-8 pb-20">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center text-white shadow-sm">
          <CalendarIcon className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold font-display text-slate-900 tracking-tight">ปฏิทินกำหนดเวลา (SLA)</h1>
          <p className="text-slate-500 text-xs font-medium mt-0.5">ติดตามกำหนดส่งงานของคุณ</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Calendar Picker (5/12) */}
        <div className="lg:col-span-5 bg-white rounded-xl p-8 border border-slate-100 shadow-sm">
          <div className="flex justify-center">
            <DayPicker
              mode="single"
              selected={selectedDay}
              onSelect={setSelectedDay}
              locale={th}
              modifiers={modifiers}
              modifiersStyles={modifiersStyles}
              className="border-none"
              classNames={{
                selected: "bg-primary text-white rounded-lg shadow-sm",
                today: "text-primary font-bold border-b-2 border-primary rounded-none",
                chevron: "fill-primary",
              }}
            />
          </div>

          <div className="mt-8 pt-8 border-t border-slate-50 space-y-4">
            <h4 className="text-xs font-medium text-slate-500 px-2">คำอธิบายสัญลักษณ์</h4>
            <div className="flex flex-wrap gap-4 px-2">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-rose-500 ring-2 ring-rose-200" />
                <span className="text-xs font-medium text-slate-600">เลยกำหนด</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-amber-500 ring-2 ring-amber-200" />
                <span className="text-xs font-medium text-slate-600">ใกล้ครบกำหนด (3 วัน)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-primary/20 ring-2 ring-primary/10" />
                <span className="text-xs font-medium text-slate-600">ปกติ</span>
              </div>
            </div>
          </div>
        </div>

        {/* Task Details (7/12) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-center justify-between px-2">
            <h3 className="text-sm font-semibold text-slate-700">
              งานที่ครบกำหนดวันที่ {selectedDay ? format(selectedDay, "d MMMM yyyy", { locale: th }) : "..."}
            </h3>
            <span className="px-3 py-1 bg-slate-100 rounded-md text-xs font-medium text-slate-500">
              {dayEvents.length} รายการ
            </span>
          </div>

          {loading ? (
            <div className="py-20 text-center text-slate-300">
              <Clock className="w-8 h-8 animate-spin mx-auto mb-2 opacity-20" />
              <p className="text-xs font-medium">กำลังดึงตารางงาน...</p>
            </div>
          ) : dayEvents.length === 0 ? (
            <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl py-32 text-center">
              <ShieldCheck className="w-12 h-12 text-slate-200 mx-auto mb-4" />
              <p className="text-slate-500 font-medium text-sm">ไม่มีงานครบกำหนดในวันนี้</p>
            </div>
          ) : (
            <div className="space-y-4">
              {dayEvents.map((event) => (
                <Link
                  key={event.id}
                  href={`/orders/${event.id}`}
                  className={cn(
                    "doc-card block group no-underline transition-colors active:scale-[0.99]",
                    event.slaStatus === "OVERDUE" ? "bg-rose-50/40" :
                    event.slaStatus === "NEAR_DUE" ? "bg-amber-50/40" :
                    "bg-primary-50/30"
                  )}
                >
                  <div className="flex justify-between items-start gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-500 font-mono group-hover:bg-primary/5 group-hover:text-primary transition-colors">
                          {event.title.split(":")[0]}
                        </span>
                        {event.slaStatus === "OVERDUE" && (
                          <span className="text-xs font-medium bg-rose-500 text-white px-2 py-0.5 rounded-md">เลยกำหนด</span>
                        )}
                      </div>
                      <h4 className="text-base font-semibold text-slate-900 group-hover:text-primary transition-colors line-clamp-2">
                        {event.title.split(":")[1]}
                      </h4>
                      <div className="flex items-center gap-4 text-xs font-medium text-slate-400">
                        <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {event.unitName}</span>
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> ครบกำหนด {format(new Date(event.start), "HH:mm น.")}</span>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-200 group-hover:text-primary group-hover:translate-x-1 transition-colors" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
