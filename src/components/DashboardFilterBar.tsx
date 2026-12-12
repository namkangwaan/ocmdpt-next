"use client";

import { NativeSelect } from "@/components/NativeSelect";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export type FilterOption = { value: string; label: string };

type DashboardFilterBarProps = {
  search?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  fiscalYear?: string;
  onFiscalYearChange?: (val: string) => void;
  fiscalYears?: FilterOption[];
  status?: string;
  onStatusChange?: (val: string) => void;
  statuses?: FilterOption[];
  onReset?: () => void;
};

export function DashboardFilterBar({
  search,
  onSearchChange,
  searchPlaceholder = "ค้นหาเลขที่คำสั่ง, เรื่อง, หน่วยงาน…",
  fiscalYear,
  onFiscalYearChange,
  fiscalYears,
  status,
  onStatusChange,
  statuses,
  onReset,
}: DashboardFilterBarProps) {
  return (
    <div className="flex flex-wrap items-end gap-3 rounded-md border border-border bg-card p-4">
      {onSearchChange && (
        <div className="flex min-w-[220px] flex-1 flex-col gap-1.5">
          <Label htmlFor="filter-search">ค้นหา</Label>
          <Input
            id="filter-search"
            value={search ?? ""}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
          />
        </div>
      )}

      {onFiscalYearChange && fiscalYears && (
        <div className="flex w-44 flex-col gap-1.5">
          <Label htmlFor="filter-fy">ปีงบประมาณ</Label>
          <NativeSelect
            id="filter-fy"
            value={fiscalYear ?? ""}
            onChange={(e) => onFiscalYearChange(e.target.value)}
          >
            <option value="">ทั้งหมด</option>
            {fiscalYears.map((fy) => (
              <option key={fy.value} value={fy.value}>
                {fy.label}
              </option>
            ))}
          </NativeSelect>
        </div>
      )}

      {onStatusChange && statuses && (
        <div className="flex w-48 flex-col gap-1.5">
          <Label htmlFor="filter-status">สถานะ</Label>
          <NativeSelect
            id="filter-status"
            value={status ?? ""}
            onChange={(e) => onStatusChange(e.target.value)}
          >
            <option value="">ทุกสถานะ</option>
            {statuses.map((st) => (
              <option key={st.value} value={st.value}>
                {st.label}
              </option>
            ))}
          </NativeSelect>
        </div>
      )}

      {onReset && (
        <Button type="button" variant="secondary" onClick={onReset}>
          ล้างตัวกรอง
        </Button>
      )}
    </div>
  );
}
