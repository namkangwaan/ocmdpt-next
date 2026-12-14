import { AlertTriangle, ArrowUpRight, CheckCircle, CircleAlert } from "lucide-react";
import type { ClerkOrderItemSet } from "./OrderItemsPanel";

export type ItemCheck = {
  numberRepeated: boolean;
  fileRepeated: boolean;
  fileUnavailable: boolean;
};

const fieldSelectors: Record<string, string> = {
  affiliation: "#affiliation-options button",
  unitId: "#agency-search, #account-agency",
  bookNoMoe: "#agency-book-no-moe",
  dateMoe: "#agency-date-moe",
  bookNoMission: "#book-no-mission",
  dateMission: "#date-mission",
  documentCategory: '[name="documentCategory"]',
  orderTypeId: '[name="orderTypeId"]',
  orderType: "#request-types button",
};

function jump(key: string, sets: ClerkOrderItemSet[], requirePosition: boolean) {
  let selector = fieldSelectors[key];
  const match = /^set_(\d+)_(\w+)$/.exec(key);
  if (match) {
    const [, index, field] = match;
    const item = sets[Number(index)];
    const suffix: Record<string, string> = {
      orderNo: "order-no", orderDate: "order-date", subject: "subject", mainFileToken: "file",
      witthayatana: requirePosition && !item.positionTitle ? "pos" :
        requirePosition && !item.academicStanding ? "st" : "cnt",
    };
    selector = "#clerk-set-" + index + "-" + suffix[field];
  }
  if (!selector) return;
  const control = document.querySelector<HTMLElement>(selector);
  if (!control) return;
  const target = control.closest("label") ?? control;
  target.scrollIntoView({ block: "center" });
  control.focus({ preventScroll: true });
}

type Props = {
  sets: ClerkOrderItemSet[];
  errors: Record<string, string>;
  checks?: ItemCheck[];
  requirePosition: boolean;
  unitName?: string;
};

export default function OrderPrecheck({ sets, errors, checks, requirePosition, unitName }: Props) {
  const issues = Object.entries(errors).filter(([, message]) => message);
  function issue(key: string, message: string, warning = false) {
    return (
      <button key={key} type="button" onClick={() => jump(key, sets, requirePosition)}
        className={`flex min-h-10 items-center gap-2 text-left text-sm underline underline-offset-4 ${warning ? "text-amber-900" : "text-rose-700"}`}>
        {warning ? <AlertTriangle size={16} /> : <CircleAlert size={16} />}
        <span>{message}</span><ArrowUpRight size={14} />
      </button>
    );
  }
  return (
    <section id="precheck" tabIndex={-1} aria-labelledby="precheck-heading"
      className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm focus:outline-primary">
      <h2 id="precheck-heading" className="text-lg font-bold text-slate-900">
        {issues.length ? `ต้องแก้ไข ${issues.length} จุด` : `ตรวจครบแล้ว ${sets.length} ชุด`}
      </h2>
      <p className="mt-1 text-sm text-slate-600">{unitName}</p>
      <p className="my-2 text-sm text-slate-600">
        {issues.length ? "เลือกข้อความเพื่อไปยังช่องที่ต้องแก้ไข แล้วตรวจอีกครั้ง" :
          "ตรวจเลขที่และวันที่ของเอกสารประเภทเดียวกัน และไฟล์หลักในหน่วยงานนี้ รวมถึงรายการที่ส่งพร้อมกัน"}
      </p>
      {issues.filter(([key]) => !key.startsWith("set_")).map(([key, message]) => issue(key, message))}
      <ol className="divide-y divide-slate-200">
        {sets.map((set, index) => {
          const prefix = `set_${index}_`;
          const local = issues.filter(([key]) => key.startsWith(prefix));
          const check = checks?.[index];
          const warning = check?.fileRepeated || check?.numberRepeated;
          return (
            <li key={set.localId} className="py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="break-all text-sm font-semibold text-slate-900">ชุดที่ {index + 1} {set.orderNo || set.subject}</span>
                {local.length ? <strong className="text-sm text-rose-700">แก้ไข {local.length} จุด</strong> :
                  warning ? <strong className="text-sm text-amber-800">พบรายการที่อาจซ้ำ</strong> :
                  check ? <span className="flex items-center gap-1 text-sm text-emerald-800"><CheckCircle size={16} />ผ่าน</span> :
                  <span className="text-sm text-slate-600">รอตรวจรายการซ้ำ</span>}
              </div>
              {local.map(([key, message]) => issue(key, message))}
              {check?.numberRepeated && issue(prefix + "orderNo", "พบเลขที่และวันที่เอกสารตรงกัน", true)}
              {check?.fileRepeated && issue(prefix + "mainFileToken", "พบไฟล์หลักเดียวกัน", true)}
            </li>
          );
        })}
      </ol>
      {checks?.some((c) => c.numberRepeated || c.fileRepeated) &&
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">หากตรวจสอบแล้วว่าจำเป็นต้องใช้ข้อมูลซ้ำ ให้ยืนยันส่งด้านล่าง</p>}
    </section>
  );
}
