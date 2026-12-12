"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, GripVertical, Users } from "lucide-react";
import { NativeSelect } from "@/components/NativeSelect";
import { cn } from "@/lib/utils";

export type KanbanItem = {
  id: string;
  title: string;
  subtitle?: string;
  badge?: string;
  isActive?: boolean;
};

export type KanbanColumn = {
  columnId: string;
  name: string;
  items: KanbanItem[];
};

const COLUMN_TONES = [
  "bg-secondary text-foreground",
  "bg-primary text-primary-foreground",
  "bg-accent-yellow text-accent-yellow-foreground",
  "bg-accent-teal text-accent-teal-foreground",
  "bg-primary-700 text-white",
] as const;

export function GroupKanban({
  columns,
  onMove,
}: {
  columns: KanbanColumn[];
  onMove: (itemId: string, targetColumnId: string, index: number) => Promise<void> | void;
}) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleMove = async (itemId: string, targetColumnId: string, index: number) => {
    setBusyId(itemId);
    try {
      await onMove(itemId, targetColumnId, index);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {columns.map((col, colIndex) => (
        <section
          key={col.columnId}
          aria-label={col.name}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (draggingId) {
              void handleMove(draggingId, col.columnId, col.items.length);
              setDraggingId(null);
            }
          }}
          className="flex flex-col rounded-md border border-border bg-card"
        >
          <header
            className={cn(
              "flex items-center justify-between rounded-t-md px-3.5 py-2.5 text-sm font-semibold",
              COLUMN_TONES[colIndex % COLUMN_TONES.length],
            )}
          >
            <span className="flex items-center gap-2">
              <Users size={15} aria-hidden />
              {col.name}
            </span>
            <span className="tabular-nums text-xs font-bold">{col.items.length}</span>
          </header>

          <div className="flex flex-1 flex-col gap-2.5 p-3">
            {col.items.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">ไม่มีรายการ</p>
            ) : (
              col.items.map((item, idx) => (
                <div
                  key={item.id}
                  draggable
                  onDragStart={() => setDraggingId(item.id)}
                  onDragEnd={() => setDraggingId(null)}
                  className={cn(
                    "flex flex-col gap-2 rounded-md border border-border bg-paper p-3 text-sm",
                    busyId === item.id && "opacity-60",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2">
                      <GripVertical size={15} className="mt-0.5 shrink-0 text-muted-foreground" aria-hidden />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">{item.title}</p>
                        {item.subtitle && (
                          <p className="text-xs text-muted-foreground">{item.subtitle}</p>
                        )}
                      </div>
                    </div>
                    {item.badge && (
                      <span className="shrink-0 rounded border border-border bg-card px-1.5 py-0.5 text-[11px] font-medium text-foreground">
                        {item.badge}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0 || busyId === item.id}
                        aria-label="เลื่อนขึ้น"
                        onClick={() => void handleMove(item.id, col.columnId, idx - 1)}
                        className="rounded border border-border bg-card p-1 text-muted-foreground hover:text-ink disabled:opacity-40"
                      >
                        <ChevronUp size={13} aria-hidden />
                      </button>
                      <button
                        type="button"
                        disabled={idx === col.items.length - 1 || busyId === item.id}
                        aria-label="เลื่อนลง"
                        onClick={() => void handleMove(item.id, col.columnId, idx + 1)}
                        className="rounded border border-border bg-card p-1 text-muted-foreground hover:text-ink disabled:opacity-40"
                      >
                        <ChevronDown size={13} aria-hidden />
                      </button>
                    </div>

                    <NativeSelect
                      aria-label={`ย้าย ${item.title} ไปกลุ่ม`}
                      value={col.columnId}
                      disabled={busyId === item.id}
                      onChange={(e) => void handleMove(item.id, e.target.value, 0)}
                      className="h-8 max-w-[140px] text-xs"
                    >
                      {columns.map((target) => (
                        <option key={target.columnId} value={target.columnId}>
                          {target.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
