"use client";

import { cn } from "@/lib/utils";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

export interface OrderSubjectOption {
  id: string;
  name: string;
  orderTypeName?: string;
  defaultPosition?: string;
  defaultStanding?: string;
}

interface SearchableSubjectSelectProps {
  id: string;
  value: string;
  options: OrderSubjectOption[];
  placeholder?: string;
  onChange: (value: string, option?: OrderSubjectOption) => void;
}

/** Searchable selection-item dropdown for CLERK "รายการเรื่อง". */
export function SearchableSubjectSelect({
  id,
  value,
  options,
  placeholder = "ค้นหาหรือเลือกรายการเรื่อง...",
  onChange,
}: SearchableSubjectSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.name.toLowerCase().includes(q));
  }, [options, query]);

  const handleSelect = (name: string, option?: OrderSubjectOption) => {
    onChange(name, option);
    setQuery("");
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <Search
          className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none"
          aria-hidden="true"
        />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-listbox`}
          aria-autocomplete="list"
          value={open ? query : value}
          placeholder={value || placeholder}
          onFocus={() => {
            setOpen(true);
            setQuery("");
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          className={cn(
            "h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-16 py-2.5 text-sm font-medium text-slate-900 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100",
            open && value ? "placeholder:text-slate-600" : "placeholder:font-normal placeholder:text-slate-400",
          )}
        />
        <div className="absolute right-2 flex items-center gap-1">
          {value && (
            <button
              type="button"
              aria-label="ล้างรายการเรื่องที่เลือก"
              onClick={() => {
                onChange("");
                setQuery("");
              }}
              className="p-1 text-slate-400 hover:text-rose-600 rounded-md transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            aria-label={open ? "ปิดรายการเรื่อง" : "เปิดรายการเรื่อง"}
            onClick={() => setOpen((prev) => !prev)}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-md transition-colors"
          >
            <ChevronDown
              className={cn("w-4 h-4 transition-transform", open && "rotate-180")}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {open && (
        <div
          id={`${id}-listbox`}
          role="listbox"
          className="absolute z-30 mt-1.5 w-full bg-white rounded-xl border border-slate-200 shadow-lg max-h-64 overflow-y-auto py-1"
        >
          {filteredOptions.length > 0 ? (
            filteredOptions.map((opt) => {
              const selected = value === opt.name;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelect(opt.name, opt)}
                  className={cn(
                    "w-full text-left px-3.5 py-2.5 text-sm flex items-center justify-between gap-2 transition-colors",
                    selected
                      ? "bg-primary-50 text-primary font-bold"
                      : "text-slate-700 hover:bg-slate-50 hover:text-primary font-medium",
                  )}
                >
                  <span className="leading-snug">{opt.name}</span>
                  {selected && <Check className="w-4 h-4 shrink-0 text-primary" aria-hidden="true" />}
                </button>
              );
            })
          ) : (
            <div className="px-4 py-3 text-xs text-slate-500 text-center space-y-2">
              <p>ไม่พบรายการเรื่องที่ตรงกับ &ldquo;{query}&rdquo;</p>
              {query.trim() && (
                <button
                  type="button"
                  onClick={() => handleSelect(query.trim())}
                  className="px-3 py-1.5 rounded-lg bg-primary-50 text-primary border border-primary-200 font-bold hover:bg-primary hover:text-white transition-colors"
                >
                  ใช้ข้อความ &ldquo;{query.trim()}&rdquo;
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
