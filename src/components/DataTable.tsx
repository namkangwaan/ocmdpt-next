"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type DataTableColumn<T> = {
  key: string;
  header: string;
  sortable?: boolean;
  className?: string;
  render: (row: T) => ReactNode;
};

export type DataTableProps<T> = {
  columns: DataTableColumn<T>[];
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
  sortBy?: string;
  sortDir?: "asc" | "desc";
  onPageChange?: (nextPage: number) => void;
  onSortChange?: (columnKey: string, nextDir: "asc" | "desc") => void;
  getRowId: (row: T) => string | number;
  emptyMessage?: string;
};

export function DataTable<T>({
  columns,
  rows,
  total,
  page,
  pageSize,
  sortBy,
  sortDir,
  onPageChange,
  onSortChange,
  getRowId,
  emptyMessage = "ไม่พบข้อมูล",
}: DataTableProps<T>) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  const toggleSort = (columnKey: string) => {
    if (!onSortChange) return;
    const nextDir: "asc" | "desc" = sortBy === columnKey && sortDir === "asc" ? "desc" : "asc";
    onSortChange(columnKey, nextDir);
  };

  return (
    <div className="flex flex-col gap-4">
      <div
        className="w-full overflow-x-auto rounded-md border border-border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        role="region"
        aria-label="ตารางข้อมูล เลื่อนแนวนอนเพื่อดูคอลัมน์เพิ่มเติม"
        tabIndex={0}
      >
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-secondary">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={cn(
                    "whitespace-nowrap px-4 py-3 text-xs font-semibold text-muted-foreground",
                    col.className,
                  )}
                  aria-sort={
                    col.sortable
                      ? sortBy === col.key
                        ? sortDir === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                      : undefined
                  }
                >
                  {col.sortable && onSortChange ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {col.header}
                      {sortBy === col.key && (
                        <span aria-hidden className="text-ink">
                          {sortDir === "asc" ? "↑" : "↓"}
                        </span>
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length}
                  className="bg-paper/50 px-4 py-12 text-center text-muted-foreground"
                >
                  {emptyMessage}
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr
                key={getRowId(row)}
                className="transition-colors hover:bg-accent/40 focus-within:bg-accent/40"
              >
                {columns.map((col) => (
                  <td key={col.key} className={cn("px-4 py-3.5 align-middle", col.className)}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {onPageChange && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="tabular-nums text-sm font-medium text-muted-foreground">
            แสดงผล <strong className="text-ink">{page}</strong> จาก {pageCount} หน้า — รวมทั้งหมด{" "}
            <strong className="text-ink">{total}</strong> รายการ
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className={cn(
                "inline-flex items-center justify-center rounded-md px-3.5 py-2 text-xs font-semibold transition-colors",
                page <= 1
                  ? "cursor-not-allowed text-muted-foreground"
                  : "text-ink hover:bg-secondary",
              )}
            >
              ก่อนหน้า
            </button>
            <div className="mx-1 h-4 w-[1px] bg-border" />
            <button
              type="button"
              disabled={page >= pageCount}
              onClick={() => onPageChange(page + 1)}
              className={cn(
                "inline-flex items-center justify-center rounded-md px-3.5 py-2 text-xs font-semibold transition-colors",
                page >= pageCount
                  ? "cursor-not-allowed text-muted-foreground"
                  : "text-ink hover:bg-secondary",
              )}
            >
              ถัดไป
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
