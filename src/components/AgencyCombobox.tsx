"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type AgencyOption = {
  id: string;
  name: string;
};

type AgencyComboboxProps = {
  id?: string;
  options: AgencyOption[];
  value: string;
  onChange: (id: string, name: string) => void;
  placeholder?: string;
  disabled?: boolean;
};

export function AgencyCombobox({
  id,
  options,
  value,
  onChange,
  placeholder = "พิมพ์ชื่อหน่วยงานเพื่อค้นหา…",
  disabled,
}: AgencyComboboxProps) {
  const selected = options.find((o) => o.id === value);
  const [query, setQuery] = useState(selected?.name ?? "");
  const [open, setOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options.slice(0, 30);
    return options.filter((o) => o.name.toLowerCase().includes(q)).slice(0, 30);
  }, [options, query]);

  return (
    <div className="relative">
      <Input
        id={id}
        value={query}
        disabled={disabled}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        autoComplete="off"
      />
      {open && filtered.length > 0 && (
        <ul
          role="listbox"
          className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-md border border-border bg-card py-1 text-sm shadow-md"
        >
          {filtered.map((opt) => (
            <li key={opt.id}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setQuery(opt.name);
                  onChange(opt.id, opt.name);
                  setOpen(false);
                }}
                className={cn(
                  "w-full px-3 py-2 text-left hover:bg-secondary",
                  opt.id === value && "bg-accent font-medium text-primary",
                )}
              >
                {opt.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
