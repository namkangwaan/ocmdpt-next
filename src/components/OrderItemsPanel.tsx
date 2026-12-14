"use client";

import { NativeSelect } from "@/components/NativeSelect";
import {
  type OrderSubjectOption,
  SearchableSubjectSelect,
} from "@/components/SearchableSubjectSelect";
import { FileUpload } from "@/components/ui/file-upload";
import { ThaiDatePicker } from "@/components/ui/thai-date-picker";
import {
  type WitthayatanaConfigData,
  getAllowedStandingsForPosition,
  getPositionOptions,
  getWitthayatanaCriteriaCircular,
} from "@/lib/constants/witthayatana";
import { Minus, Plus } from "lucide-react";

export interface OrderItemRow {
  positionTitle: string;
  academicStanding: string;
  personCount: string;
}

export const EMPTY_ORDER_ITEM_ROW: OrderItemRow = {
  positionTitle: "",
  academicStanding: "",
  personCount: "1",
};

interface OrderItemsPanelProps {
  mode?: "edit" | "view";
  idPrefix?: string;
  rows: OrderItemRow[];
  config?: WitthayatanaConfigData | null;
  errorText?: string;
  onChange?: (nextRows: OrderItemRow[]) => void;
}

/** Displays or edits Order Position / Academic Standing / Person Count rows. */
export function OrderItemsPanel({
  mode = "edit",
  idPrefix = "order",
  rows,
  config = null,
  errorText,
  onChange,
}: OrderItemsPanelProps) {
  const safeRows = rows.length > 0 ? rows : [EMPTY_ORDER_ITEM_ROW];
  const totalPersons = safeRows.reduce((sum, r) => {
    const n = Number(r.personCount);
    return sum + (Number.isFinite(n) && n > 0 ? n : 0);
  }, 0);

  if (mode === "view") {
    if (rows.length === 0) return null;
    return (
      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-slate-600 tracking-wider">รายการคำสั่ง</p>
          <span className="text-xs text-slate-500">{rows.length} รายการ</span>
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-bold w-[45%]">ตำแหน่ง</th>
                <th className="px-4 py-2.5 font-bold w-[45%]">วิทยฐานะ</th>
                <th className="px-4 py-2.5 font-bold text-right w-[10%] whitespace-nowrap">จำนวนราย</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-900">
              {rows.map((row, idx) => (
                <tr key={idx}>
                  <td className="px-4 py-2.5 font-medium">{row.positionTitle || "—"}</td>
                  <td className="px-4 py-2.5 font-medium">{row.academicStanding || "—"}</td>
                  <td className="px-4 py-2.5 font-bold text-right tabular-nums">
                    {Number(row.personCount) || 1}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-end gap-3 pt-1">
          <span className="text-xs font-bold text-slate-600">จำนวนรวมทั้งหมด:</span>
          <span className="inline-flex items-center px-3 py-1 rounded-lg bg-primary-50 border border-primary-200 text-sm font-bold text-primary tabular-nums">
            {totalPersons.toLocaleString("th-TH")} ราย
          </span>
        </div>
      </div>
    );
  }

  const positionOptions = getPositionOptions(config);

  const updateRow = (idx: number, patch: Partial<OrderItemRow>) => {
    const next = safeRows.map((row, i) => (i === idx ? { ...row, ...patch } : row));
    onChange?.(next);
  };

  const addRow = () => {
    onChange?.([...safeRows, { ...EMPTY_ORDER_ITEM_ROW }]);
  };

  const removeRow = (idx: number) => {
    if (safeRows.length <= 1) return;
    onChange?.(safeRows.filter((_, i) => i !== idx));
  };

  return (
    <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-slate-600 tracking-wider">
          รายการคำสั่ง <span className="text-rose-500" aria-hidden="true">*</span>
        </p>
        <span className="text-xs text-slate-500">{safeRows.length} รายการ</span>
      </div>

      <div className="space-y-3">
        {safeRows.map((row, idx) => {
          const standingOptions = getAllowedStandingsForPosition(config, row.positionTitle);
          return (
            <div
              key={idx}
              className="flex flex-col md:flex-row md:items-end gap-3 bg-white p-3.5 rounded-xl border border-slate-200"
            >
              {/* 45%: ตำแหน่ง */}
              <div className="w-full md:w-[45%] space-y-1.5">
                <label
                  htmlFor={`${idPrefix}-pos-${idx}`}
                  className="text-xs font-bold text-slate-500 block"
                >
                  ตำแหน่ง {idx === 0 && <span className="text-rose-500" aria-hidden="true">*</span>}
                </label>
                <NativeSelect
                  id={`${idPrefix}-pos-${idx}`}
                  value={row.positionTitle}
                  onChange={(e) => {
                    const nextPos = e.target.value;
                    const allowedNext = getAllowedStandingsForPosition(config, nextPos);
                    updateRow(idx, {
                      positionTitle: nextPos,
                      academicStanding: allowedNext.includes(row.academicStanding)
                        ? row.academicStanding
                        : "",
                    });
                  }}
                  className="h-11 rounded-xl border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 hover:border-slate-400 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary-100"
                >
                  <option value="">-- เลือกตำแหน่ง --</option>
                  {positionOptions.map((pos) => (
                    <option key={pos} value={pos}>
                      {pos}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              {/* 45%: วิทยฐานะ */}
              <div className="w-full md:w-[45%] space-y-1.5">
                <label
                  htmlFor={`${idPrefix}-st-${idx}`}
                  className="text-xs font-bold text-slate-500 block"
                >
                  วิทยฐานะ {idx === 0 && <span className="text-rose-500" aria-hidden="true">*</span>}
                </label>
                <NativeSelect
                  id={`${idPrefix}-st-${idx}`}
                  value={row.academicStanding}
                  onChange={(e) => updateRow(idx, { academicStanding: e.target.value })}
                  className="h-11 rounded-xl border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 hover:border-slate-400 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary-100"
                >
                  <option value="">-- เลือกวิทยฐานะ --</option>
                  {standingOptions.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              {/* 10%: จำนวนราย */}
              <div className="w-full md:w-[10%] md:min-w-[82px] space-y-1.5">
                <label
                  htmlFor={`${idPrefix}-cnt-${idx}`}
                  className="text-xs font-bold text-slate-500 block whitespace-nowrap"
                >
                  จำนวนราย <span className="text-rose-500" aria-hidden="true">*</span>
                </label>
                <input
                  id={`${idPrefix}-cnt-${idx}`}
                  type="text"
                  inputMode="numeric"
                  maxLength={3}
                  value={row.personCount}
                  onChange={(e) => {
                    const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 3);
                    updateRow(idx, { personCount: digitsOnly });
                  }}
                  placeholder="1"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-center text-sm font-semibold text-slate-900 tabular-nums transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100"
                />
              </div>

              {/* + / - buttons */}
              <div className="flex items-center gap-1.5 shrink-0 md:pb-0.5">
                <button
                  type="button"
                  onClick={addRow}
                  aria-label="เพิ่มแถวตำแหน่งและวิทยฐานะ"
                  title="เพิ่มแถว"
                  className="h-11 w-10 rounded-xl bg-primary-50 text-primary border border-primary-200 hover:bg-primary hover:text-white flex items-center justify-center transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => removeRow(idx)}
                  disabled={safeRows.length <= 1}
                  aria-label={`ลบแถวที่ ${idx + 1}`}
                  title="ลบแถว"
                  className="h-11 w-10 rounded-xl bg-white text-slate-500 border border-slate-200 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center transition-colors"
                >
                  <Minus className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Total summary footer */}
      <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200/80">
        <span className="text-xs font-bold text-slate-600">จำนวนรวมทั้งหมด:</span>
        <span className="inline-flex items-center px-3 py-1 rounded-lg bg-primary-50 border border-primary-200 text-sm font-bold text-primary tabular-nums">
          {totalPersons.toLocaleString("th-TH")} ราย
        </span>
      </div>

      {errorText && <p className="text-xs font-medium text-rose-600">{errorText}</p>}
    </div>
  );
}

export interface ClerkOrderItemSet {
  localId: string;
  orderNo: string;
  orderDate: string;
  positionTitle: string;
  academicStanding: string;
  personCount: string;
  subject: string;
  mainFileToken: string;
  attachmentTokens: string[];
}

export function createEmptyClerkOrderItemSet(localId?: string): ClerkOrderItemSet {
  return {
    localId: localId ?? `set-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    orderNo: "",
    orderDate: "",
    positionTitle: "",
    academicStanding: "",
    personCount: "1",
    subject: "",
    mainFileToken: "",
    attachmentTokens: [],
  };
}

interface ClerkOrderItemsPanelProps {
  mode?: "edit" | "view";
  documentTerm?: string;
  requireOrderNo?: boolean;
  requireWitthayatana?: boolean;
  sets: ClerkOrderItemSet[];
  config: WitthayatanaConfigData | null;
  subjectOptions: OrderSubjectOption[];
  errors?: Record<string, string>;
  onChange?: (nextSets: ClerkOrderItemSet[]) => void;
  onClearError?: (key: string) => void;
  onPreviewFile?: (token: string, setIndex?: number) => void;
  activePreviewToken?: string;
}

/** Per-subject position & standing rules for CLERK order items. */
function getSubjectFieldRules(subject: string): {
  forcedPositions: string[] | null;
  hideStanding: boolean;
  forcedStandings: string[] | null;
} {
  const s = subject.trim();
  if (s === "บรรจุและแต่งตั้งครูผู้ช่วย" || s === "บรรจุและแต่งตั้ง") {
    return { forcedPositions: ["ครูผู้ช่วย"], hideStanding: true, forcedStandings: null };
  }
  if (s === "แต่งตั้งครูผู้ช่วยให้ดำรงตำแหน่งครู") {
    return { forcedPositions: ["ครู"], hideStanding: false, forcedStandings: ["ไม่มีวิทยฐานะ"] };
  }
  return { forcedPositions: null, hideStanding: false, forcedStandings: null };
}

/** CLERK bundled order items panel (เลขที่/วันที่ + รายการเรื่อง + ตำแหน่ง/วิทยฐานะ/จำนวนราย + ไฟล์แนบ). */
export function ClerkOrderItemsPanel({
  mode = "edit",
  documentTerm = "คำสั่ง",
  requireOrderNo = true,
  requireWitthayatana = true,
  sets,
  config,
  subjectOptions,
  errors = {},
  onChange,
  onClearError,
  onPreviewFile,
  activePreviewToken,
}: ClerkOrderItemsPanelProps) {
  const safeSets = sets.length > 0 ? sets : [createEmptyClerkOrderItemSet("set-initial")];
  const totalPersons = safeSets.reduce((sum, item) => {
    const n = Number(item.personCount);
    return sum + (Number.isFinite(n) && n > 0 ? n : 0);
  }, 0);

  if (mode === "view") {
    return (
      <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-slate-600 tracking-wider">รายการ{documentTerm}</p>
          <span className="text-xs text-slate-500">{safeSets.length} ชุด{documentTerm}</span>
        </div>
        <div className="space-y-3">
          {safeSets.map((item, idx) => (
            <div key={item.localId} className="bg-white p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-primary">
                <span>ชุด{documentTerm}ที่ {idx + 1}: {item.orderNo || "—"}</span>
                <span className="text-slate-500 font-medium">{item.orderDate || "—"}</span>
              </div>
              <p className="text-slate-700">
                <span className="font-bold">ตำแหน่ง/วิทยฐานะ:</span> {item.positionTitle || "—"} ({item.academicStanding || "—"}) • {item.personCount || "1"} ราย
              </p>
              <p className="text-slate-700">
                <span className="font-bold">รายการเรื่อง:</span> {item.subject || "—"}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const positionOptions = getPositionOptions(config);

  const updateSet = (idx: number, patch: Partial<ClerkOrderItemSet>) => {
    const next = safeSets.map((item, i) => (i === idx ? { ...item, ...patch } : item));
    onChange?.(next);
  };

  const addSet = () => {
    onChange?.([...safeSets, createEmptyClerkOrderItemSet()]);
  };

  const removeSet = (idx: number) => {
    if (safeSets.length <= 1) return;
    onChange?.(safeSets.filter((_, i) => i !== idx));
  };

  return (
    <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-slate-600 tracking-wider">
          รายการ{documentTerm} <span className="text-rose-500" aria-hidden="true">*</span>
        </p>
        <span className="text-xs text-slate-500">{safeSets.length} ชุด{documentTerm}</span>
      </div>

      <div className="space-y-4">
        {safeSets.map((item, idx) => {
          const subjectRules = getSubjectFieldRules(item.subject);
          const effectivePositionOptions = subjectRules.forcedPositions ?? positionOptions;
          const standingOptions =
            subjectRules.forcedStandings ??
            getAllowedStandingsForPosition(config, item.positionTitle);
          const orderNoErr = errors[`set_${idx}_orderNo`];
          const orderDateErr = errors[`set_${idx}_orderDate`];
          const witthayatanaErr = errors[`set_${idx}_witthayatana`];
          const subjectErr = errors[`set_${idx}_subject`];
          const mainFileErr = errors[`set_${idx}_mainFileToken`];

          return (
            <div
              key={item.localId}
              className="bg-white p-4 rounded-xl border border-slate-200 space-y-4"
            >
              {/* Card Header + Add / Remove buttons */}
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <span className="text-xs font-bold text-primary tracking-wider">
                  ชุด{documentTerm}ที่ {idx + 1}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={addSet}
                    aria-label={`เพิ่มชุดรายการ${documentTerm}`}
                    title={`เพิ่มชุด${documentTerm}`}
                    className="h-9 w-9 rounded-xl bg-primary-50 text-primary border border-primary-200 hover:bg-primary hover:text-white flex items-center justify-center transition-colors"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeSet(idx)}
                    disabled={safeSets.length <= 1}
                    aria-label={`ลบชุด${documentTerm}ที่ ${idx + 1}`}
                    title={`ลบชุด${documentTerm}`}
                    className="h-9 w-9 rounded-xl bg-white text-slate-500 border border-slate-200 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center transition-colors"
                  >
                    <Minus className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Row 1: เลขที่คำสั่ง + วันที่ออกคำสั่ง */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                <div className="space-y-1.5">
                  <label
                    htmlFor={`clerk-set-${idx}-order-no`}
                    className="text-xs font-bold text-slate-500 block"
                  >
                    เลขที่{documentTerm} {requireOrderNo && <span className="text-rose-500" aria-hidden="true">*</span>}
                  </label>
                  <input
                    id={`clerk-set-${idx}-order-no`}
                    value={item.orderNo}
                    onChange={(e) => {
                      updateSet(idx, { orderNo: e.target.value });
                      if (orderNoErr) onClearError?.(`set_${idx}_orderNo`);
                    }}
                    placeholder="เช่น 99/2569"
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100"
                  />
                  {orderNoErr && <p className="text-xs font-medium text-rose-600">{orderNoErr}</p>}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor={`clerk-set-${idx}-order-date`}
                    className="text-xs font-bold text-slate-500 block"
                  >
                    วันที่ออก{documentTerm} <span className="text-rose-500" aria-hidden="true">*</span>
                  </label>
                  <ThaiDatePicker
                    id={`clerk-set-${idx}-order-date`}
                    value={item.orderDate}
                    placeholder={`เลือกวันที่ออก${documentTerm}...`}
                    onChange={(v) => {
                      updateSet(idx, { orderDate: v });
                      if (orderDateErr) onClearError?.(`set_${idx}_orderDate`);
                    }}
                  />
                  {orderDateErr && <p className="text-xs font-medium text-rose-600">{orderDateErr}</p>}
                </div>
              </div>

              {/* Row 2: รายการเรื่อง (Searchable Selection Item List) */}
              <div className="space-y-1.5">
                <label
                  htmlFor={`clerk-set-${idx}-subject`}
                  className="text-xs font-bold text-slate-500 block"
                >
                  รายการเรื่อง <span className="text-rose-500" aria-hidden="true">*</span>
                </label>
                <SearchableSubjectSelect
                  id={`clerk-set-${idx}-subject`}
                  value={item.subject}
                  options={subjectOptions}
                  onChange={(val, selectedOpt) => {
                    const nextRules = getSubjectFieldRules(val);
                    const patch: Partial<ClerkOrderItemSet> = { subject: val };

                    if (nextRules.forcedPositions) {
                      patch.positionTitle = nextRules.forcedPositions[0];
                      patch.academicStanding = nextRules.hideStanding
                        ? ""
                        : nextRules.forcedStandings?.[0] ?? "";
                      if (witthayatanaErr) onClearError?.(`set_${idx}_witthayatana`);
                    } else if (selectedOpt?.defaultPosition) {
                      patch.positionTitle = selectedOpt.defaultPosition;
                      const allowedNext = getAllowedStandingsForPosition(
                        config,
                        selectedOpt.defaultPosition,
                      );
                      if (
                        selectedOpt.defaultStanding &&
                        allowedNext.includes(selectedOpt.defaultStanding)
                      ) {
                        patch.academicStanding = selectedOpt.defaultStanding;
                      } else if (!allowedNext.includes(item.academicStanding)) {
                        patch.academicStanding = "";
                      }
                      if (witthayatanaErr) onClearError?.(`set_${idx}_witthayatana`);
                    } else if (!positionOptions.includes(item.positionTitle)) {
                      patch.positionTitle = "";
                      patch.academicStanding = "";
                    }

                    updateSet(idx, patch);
                    if (subjectErr) onClearError?.(`set_${idx}_subject`);
                  }}
                />
                {subjectErr && (
                  <p className="text-xs font-medium text-rose-600">{subjectErr}</p>
                )}
              </div>

              {/* Row 3: ตำแหน่ง (45%) + จำนวนราย (10%) + วิทยฐานะ (45%) */}
              <div className="space-y-1.5">
                <div className="flex flex-col md:flex-row md:items-end gap-3">
                  <div className="w-full md:w-[45%] space-y-1.5">
                    <label
                      htmlFor={`clerk-set-${idx}-pos`}
                      className="text-xs font-bold text-slate-500 block"
                    >
                      ตำแหน่ง {requireWitthayatana && <span className="text-rose-500" aria-hidden="true">*</span>}
                    </label>
                    <NativeSelect
                      id={`clerk-set-${idx}-pos`}
                      value={item.positionTitle}
                      onChange={(e) => {
                        const nextPos = e.target.value;
                        const allowedNext = getAllowedStandingsForPosition(config, nextPos);
                        updateSet(idx, {
                          positionTitle: nextPos,
                          academicStanding: allowedNext.includes(item.academicStanding)
                            ? item.academicStanding
                            : "",
                        });
                        if (witthayatanaErr) onClearError?.(`set_${idx}_witthayatana`);
                      }}
                      className="h-11 rounded-xl border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 hover:border-slate-400 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary-100"
                    >
                      <option value="">-- เลือกตำแหน่ง --</option>
                      {effectivePositionOptions.map((pos) => (
                        <option key={pos} value={pos}>
                          {pos}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>

                  {!subjectRules.hideStanding && (
                    <div className="w-full md:w-[45%] space-y-1.5">
                      <label
                        htmlFor={`clerk-set-${idx}-st`}
                        className="text-xs font-bold text-slate-500 block"
                      >
                        วิทยฐานะ {requireWitthayatana && <span className="text-rose-500" aria-hidden="true">*</span>}
                      </label>
                      <NativeSelect
                        id={`clerk-set-${idx}-st`}
                        value={item.academicStanding}
                        onChange={(e) => {
                          updateSet(idx, { academicStanding: e.target.value });
                          if (witthayatanaErr) onClearError?.(`set_${idx}_witthayatana`);
                        }}
                        className="h-11 rounded-xl border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 hover:border-slate-400 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary-100"
                      >
                        <option value="">-- เลือกวิทยฐานะ --</option>
                        {standingOptions.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </NativeSelect>
                    </div>
                  )}

                  <div className="w-full md:w-[10%] md:min-w-[82px] space-y-1.5">
                    <label
                      htmlFor={`clerk-set-${idx}-cnt`}
                      className="text-xs font-bold text-slate-500 block whitespace-nowrap"
                    >
                      จำนวนราย <span className="text-rose-500" aria-hidden="true">*</span>
                    </label>
                    <input
                      id={`clerk-set-${idx}-cnt`}
                      type="text"
                      inputMode="numeric"
                      maxLength={3}
                      value={item.personCount}
                      onChange={(e) => {
                        const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 3);
                        updateSet(idx, { personCount: digitsOnly });
                        if (witthayatanaErr) onClearError?.(`set_${idx}_witthayatana`);
                      }}
                      placeholder="1"
                      className="h-11 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-center text-sm font-semibold text-slate-900 tabular-nums transition-colors hover:border-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-100"
                    />
                  </div>

                </div>
                {witthayatanaErr && (
                  <p className="text-xs font-medium text-rose-600">{witthayatanaErr}</p>
                )}
                {requireWitthayatana && (() => {
                  const circular = getWitthayatanaCriteriaCircular(item.positionTitle);
                  if (!circular) return null;
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-primary-50 border border-primary-200">
                      <span className="text-xs font-bold text-slate-700">
                        คำสั่งตามหลักเกณฑ์ (เฉพาะวิทยฐานะ)
                      </span>
                      <span className="px-2.5 py-0.5 rounded-lg bg-white border border-primary-200 text-xs font-bold text-primary font-mono">
                        {circular}
                      </span>
                    </div>
                  );
                })()}
              </div>

              {/* Row 4: ไฟล์คำสั่งหลัก + เอกสารแนบประกอบอื่น ๆ */}
              <div className="pt-2 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div id={`clerk-set-${idx}-file`} tabIndex={-1} className="space-y-1.5 focus:outline-primary">
                  <FileUpload
                    label={`ไฟล์${documentTerm}หลัก (PDF) *`}
                    accept=".pdf,application/pdf"
                    allowedExts={[".pdf"]}
                    helperText="เฉพาะไฟล์ PDF สูงสุด 10MB"
                    onUploadSuccess={(t) => {
                      updateSet(idx, { mainFileToken: t });
                      if (mainFileErr) onClearError?.(`set_${idx}_mainFileToken`);
                      onPreviewFile?.(t, idx);
                    }}
                    onPreview={(t) => onPreviewFile?.(t, idx)}
                    isPreviewActive={Boolean(item.mainFileToken && activePreviewToken === item.mainFileToken)}
                    onClear={() => updateSet(idx, { mainFileToken: "" })}
                    existingToken={item.mainFileToken}
                  />
                  {mainFileErr && (
                    <p className="text-xs font-medium text-rose-600">{mainFileErr}</p>
                  )}
                </div>

                <FileUpload
                  label="เอกสารแนบประกอบอื่น ๆ"
                  accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx"
                  allowedExts={[".pdf", ".jpg", ".jpeg", ".png", ".doc", ".docx", ".xls", ".xlsx"]}
                  helperText="PDF, รูปภาพ, Word, Excel สูงสุด 10MB"
                  onUploadSuccess={(t) =>
                    updateSet(idx, { attachmentTokens: [...item.attachmentTokens, t] })
                  }
                  onPreview={(t) => onPreviewFile?.(t, idx)}
                  isPreviewActive={Boolean(activePreviewToken && item.attachmentTokens.includes(activePreviewToken))}
                  onClear={() => updateSet(idx, { attachmentTokens: [] })}
                  existingToken={item.attachmentTokens[item.attachmentTokens.length - 1] || ""}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Total summary footer */}
      <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200/80">
        <span className="text-xs font-bold text-slate-600">รวมทั้งหมด:</span>
        <span className="inline-flex items-center px-3 py-1 rounded-lg bg-primary-50 border border-primary-200 text-sm font-bold text-primary tabular-nums">
          {safeSets.length} {documentTerm} • {totalPersons.toLocaleString("th-TH")} ราย
        </span>
      </div>
    </div>
  );
}
