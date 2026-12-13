"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  Download,
  FileCheck2,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { saveAs } from "file-saver";
import { Card } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { getFiscalYear } from "@/lib/constants/fiscal-year";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";

interface SurveyCell {
  count: number;
  personCount: number;
}

interface SurveyGroupOption {
  id: string;
  groupName: string;
}

interface MonthlySurveyRow {
  month: number;
  monthName: string;
  yearBE: number;
  orderTypes: Record<string, SurveyCell>;
  requests: SurveyCell;
  meetingMinutes: SurveyCell;
  totalOrders: number;
  totalPersons: number;
}

interface StaffMonthlySurveySummary {
  staffId: string;
  fullname: string;
  orderTypes: Record<string, SurveyCell>;
  requests: SurveyCell;
  meetingMinutes: SurveyCell;
  totalOrders: number;
  totalPersons: number;
}

interface AgencyOrderSurveyRow {
  agencyId: string;
  shortName: string;
  unitName: string;
  groupName: string;
  responsibleName: string;
  orderTypes: Record<string, SurveyCell>;
  totalOrders: number;
  totalPersons: number;
}

interface MonthlyRequestSurveyRow {
  month: number;
  monthName: string;
  yearBE: number;
  requestTypes: Record<string, SurveyCell>;
  totalRequests: number;
  totalPersons: number;
}

interface AgencyRequestSurveyRow {
  agencyId: string;
  shortName: string;
  unitName: string;
  groupName: string;
  responsibleName: string;
  requestTypes: Record<string, SurveyCell>;
  totalRequests: number;
  totalPersons: number;
}

interface MonthlySurveyData {
  fiscalYear: number;
  groupName: string;
  responsibleName: string;
  orderTypeColumns: string[];
  requestTypeColumns: string[];
  groups?: SurveyGroupOption[];
  months: MonthlySurveyRow[];
  totals: MonthlySurveyRow;
  staffSummaries?: StaffMonthlySurveySummary[];
  orderByAgency: AgencyOrderSurveyRow[];
  orderByAgencyTotals: AgencyOrderSurveyRow;
  requestMonths: MonthlyRequestSurveyRow[];
  requestTotals: MonthlyRequestSurveyRow;
  requestByAgency: AgencyRequestSurveyRow[];
  requestByAgencyTotals: AgencyRequestSurveyRow;
}

type ReportTab =
  | "order-monthly"
  | "order-agency"
  | "request-monthly"
  | "request-agency";

const REPORT_TABS: ReadonlyArray<{
  key: ReportTab;
  label: string;
  icon: typeof FileSpreadsheet;
}> = [
  { key: "order-monthly", label: "คำสั่ง · รายเดือน", icon: FileSpreadsheet },
  { key: "order-agency", label: "คำสั่ง · แยกพื้นที่รับผิดชอบ", icon: Building2 },
  { key: "request-monthly", label: "คำขอฯ · รายเดือน", icon: FileCheck2 },
  { key: "request-agency", label: "คำขอฯ · แยกพื้นที่รับผิดชอบ", icon: Building2 },
];

const COLUMN_COLOR_PALETTE: ReadonlyArray<{ header: string; cell: string }> = [
  { header: "bg-rose-100 text-rose-900", cell: "bg-rose-50/40" },
  { header: "bg-orange-100 text-orange-900", cell: "bg-orange-50/40" },
  { header: "bg-sky-100 text-sky-900", cell: "bg-sky-50/40" },
  { header: "bg-blue-100 text-blue-900", cell: "bg-blue-50/40" },
  { header: "bg-teal-100 text-teal-900", cell: "bg-teal-50/40" },
  { header: "bg-emerald-100 text-emerald-900", cell: "bg-emerald-50/40" },
  { header: "bg-amber-100 text-amber-900", cell: "bg-amber-50/40" },
  { header: "bg-violet-100 text-violet-900", cell: "bg-violet-50/40" },
  { header: "bg-pink-100 text-pink-900", cell: "bg-pink-50/40" },
  { header: "bg-red-100 text-red-900", cell: "bg-red-50/40" },
  { header: "bg-slate-200 text-slate-900", cell: "bg-slate-50/70" },
  { header: "bg-cyan-100 text-cyan-900", cell: "bg-cyan-50/40" },
  { header: "bg-lime-100 text-lime-900", cell: "bg-lime-50/40" },
];

export default function MonthlySurveyReportPage() {
  const { user } = useAuthStore();
  const { success, error } = useToast();

  const defaultFiscalYear = useMemo(() => getFiscalYear(new Date()), []);
  const fiscalYearOptions = useMemo(
    () => [
      defaultFiscalYear + 1,
      defaultFiscalYear,
      defaultFiscalYear - 1,
      defaultFiscalYear - 2,
    ],
    [defaultFiscalYear],
  );

  const [activeTab, setActiveTab] = useState<ReportTab>("order-monthly");
  const [fiscalYear, setFiscalYear] = useState<number>(defaultFiscalYear);
  const [category, setCategory] = useState<string>("ALL");
  const [selectedGroupId, setSelectedGroupId] = useState<string>("");
  const [selectedStaffId, setSelectedStaffId] = useState<string>("");
  const [agencySearch, setAgencySearch] = useState<string>("");
  const [data, setData] = useState<MonthlySurveyData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [exporting, setExporting] = useState<boolean>(false);

  const canSelectGroup = user?.role === "ADMIN" || user?.role === "DIRECTOR";
  const canSelectStaff =
    user?.role === "HEAD" || user?.role === "ADMIN" || user?.role === "DIRECTOR";

  const fetchSurvey = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        year: String(fiscalYear),
        category,
      });
      if (canSelectGroup && selectedGroupId) {
        params.set("groupId", selectedGroupId);
      }
      if (canSelectStaff && selectedStaffId) {
        params.set("staffId", selectedStaffId);
      }
      const res = await fetch(`/api/reports/monthly-survey?${params.toString()}`, {
        credentials: "include",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "ไม่สามารถโหลดรายงานรวมเดือนได้");
      }
      setData(json.data);
    } catch (err) {
      error("โหลดรายงานไม่สำเร็จ", err instanceof Error ? err.message : "กรุณาลองใหม่อีกครั้ง");
    } finally {
      setLoading(false);
    }
  }, [fiscalYear, category, canSelectGroup, selectedGroupId, canSelectStaff, selectedStaffId, error]);

  useEffect(() => {
    fetchSurvey();
  }, [fetchSurvey]);

  const filteredOrderByAgency = useMemo(() => {
    const list = data?.orderByAgency ?? [];
    const q = agencySearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (ag) =>
        ag.shortName.toLowerCase().includes(q) ||
        ag.unitName.toLowerCase().includes(q) ||
        ag.responsibleName.toLowerCase().includes(q),
    );
  }, [data?.orderByAgency, agencySearch]);

  const filteredRequestByAgency = useMemo(() => {
    const list = data?.requestByAgency ?? [];
    const q = agencySearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (ag) =>
        ag.shortName.toLowerCase().includes(q) ||
        ag.unitName.toLowerCase().includes(q) ||
        ag.responsibleName.toLowerCase().includes(q),
    );
  }, [data?.requestByAgency, agencySearch]);

  const handleExportExcel = async () => {
    if (!data) return;
    setExporting(true);
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.utils.book_new();
      const cols = data.orderTypeColumns;
      const reqCols = data.requestTypeColumns;

      // ── Sheet 1: คำสั่ง_รายเดือน ─────────────────────────────────────
      {
        const totalCols = 2 + cols.length * 2 + 6;
        const lastCol = totalCols - 1;
        const reqStart = 2 + cols.length * 2;
        const meetStart = reqStart + 2;
        const totalStart = meetStart + 2;

        const row0 = new Array<string | number>(totalCols).fill("");
        row0[0] = `สรุปการสำรวจการจัดส่งคำสั่งการบริหารงานบุคคลของข้าราชการครูและบุคลากรทางการศึกษา พ.ศ. ${data.fiscalYear}`;
        const row1 = new Array<string | number>(totalCols).fill("");
        row1[0] = `เจ้าหน้าที่ผู้รับผิดชอบ : ${data.responsibleName}`;

        const row2 = new Array<string | number>(totalCols).fill("");
        row2[0] = "เดือน";
        row2[1] = "ปี";
        row2[2] = "ประเภทคำสั่ง";
        row2[reqStart] = "คำขอฯ";
        row2[meetStart] = "รายงานการประชุม";
        row2[totalStart] = "รวม";

        const row3 = new Array<string | number>(totalCols).fill("");
        cols.forEach((col, i) => {
          row3[2 + i * 2] = col;
        });

        const row4 = new Array<string | number>(totalCols).fill("");
        for (let i = 0; i < cols.length + 3; i++) {
          row4[2 + i * 2] = "คำสั่ง";
          row4[2 + i * 2 + 1] = "ราย";
        }

        const buildOrderMonthRow = (r: MonthlySurveyRow, label: string, yr: string | number) => {
          const arr = new Array<string | number>(totalCols).fill(0);
          arr[0] = label;
          arr[1] = yr;
          cols.forEach((col, i) => {
            arr[2 + i * 2] = r.orderTypes?.[col]?.count ?? 0;
            arr[2 + i * 2 + 1] = r.orderTypes?.[col]?.personCount ?? 0;
          });
          arr[reqStart] = r.requests?.count ?? 0;
          arr[reqStart + 1] = r.requests?.personCount ?? 0;
          arr[meetStart] = r.meetingMinutes?.count ?? 0;
          arr[meetStart + 1] = r.meetingMinutes?.personCount ?? 0;
          arr[totalStart] = r.totalOrders ?? 0;
          arr[totalStart + 1] = r.totalPersons ?? 0;
          return arr;
        };

        const aoa = [
          row0,
          row1,
          row2,
          row3,
          row4,
          ...data.months.map((m) => buildOrderMonthRow(m, m.monthName, m.yearBE)),
          buildOrderMonthRow(data.totals, "รวม", ""),
        ];
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        const merges = [
          { s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } },
          { s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } },
          { s: { r: 2, c: 0 }, e: { r: 4, c: 0 } },
          { s: { r: 2, c: 1 }, e: { r: 4, c: 1 } },
          { s: { r: 2, c: 2 }, e: { r: 2, c: reqStart - 1 } },
          { s: { r: 2, c: reqStart }, e: { r: 3, c: reqStart + 1 } },
          { s: { r: 2, c: meetStart }, e: { r: 3, c: meetStart + 1 } },
          { s: { r: 2, c: totalStart }, e: { r: 3, c: totalStart + 1 } },
          { s: { r: aoa.length - 1, c: 0 }, e: { r: aoa.length - 1, c: 1 } },
        ];
        for (let i = 0; i < cols.length; i++) {
          merges.push({ s: { r: 3, c: 2 + i * 2 }, e: { r: 3, c: 2 + i * 2 + 1 } });
        }
        ws["!merges"] = merges;
        ws["!cols"] = [{ wch: 14 }, { wch: 8 }, ...new Array(totalCols - 2).fill({ wch: 9 })];
        XLSX.utils.book_append_sheet(wb, ws, "คำสั่ง_รายเดือน");
      }

      // ── Sheet 2: คำสั่ง_แยกพื้นที่ ──────────────────────────────────
      {
        const totalCols = 3 + cols.length * 2 + 2;
        const lastCol = totalCols - 1;
        const totalStart = 3 + cols.length * 2;

        const r0 = new Array<string | number>(totalCols).fill("");
        r0[0] = `รายงานรายการคำสั่ง แยกตามพื้นที่รับผิดชอบและประเภทคำสั่ง ปีงบประมาณ ${data.fiscalYear}`;
        const r1 = new Array<string | number>(totalCols).fill("");
        r1[0] = `ผู้รับผิดชอบ : ${data.responsibleName}`;

        const r2 = new Array<string | number>(totalCols).fill("");
        r2[0] = "ลำดับ";
        r2[1] = "เขตพื้นที่ / ส่วนราชการ";
        r2[2] = "ผู้รับผิดชอบ";
        cols.forEach((col, i) => {
          r2[3 + i * 2] = col;
        });
        r2[totalStart] = "รวม";

        const r3 = new Array<string | number>(totalCols).fill("");
        for (let i = 0; i < cols.length + 1; i++) {
          r3[3 + i * 2] = "คำสั่ง";
          r3[3 + i * 2 + 1] = "ราย";
        }

        const buildAgencyOrderRow = (ag: AgencyOrderSurveyRow, idxLabel: string | number) => {
          const arr = new Array<string | number>(totalCols).fill(0);
          arr[0] = idxLabel;
          arr[1] = ag.shortName || ag.unitName;
          arr[2] = ag.responsibleName || "—";
          cols.forEach((col, i) => {
            arr[3 + i * 2] = ag.orderTypes?.[col]?.count ?? 0;
            arr[3 + i * 2 + 1] = ag.orderTypes?.[col]?.personCount ?? 0;
          });
          arr[totalStart] = ag.totalOrders ?? 0;
          arr[totalStart + 1] = ag.totalPersons ?? 0;
          return arr;
        };

        const aoa = [
          r0,
          r1,
          r2,
          r3,
          ...data.orderByAgency.map((ag, idx) => buildAgencyOrderRow(ag, idx + 1)),
          buildAgencyOrderRow(data.orderByAgencyTotals, "รวมทั้งหมด"),
        ];
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        const merges = [
          { s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } },
          { s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } },
          { s: { r: 2, c: 0 }, e: { r: 3, c: 0 } },
          { s: { r: 2, c: 1 }, e: { r: 3, c: 1 } },
          { s: { r: 2, c: 2 }, e: { r: 3, c: 2 } },
          { s: { r: aoa.length - 1, c: 0 }, e: { r: aoa.length - 1, c: 2 } },
        ];
        for (let i = 0; i < cols.length + 1; i++) {
          merges.push({ s: { r: 2, c: 3 + i * 2 }, e: { r: 2, c: 3 + i * 2 + 1 } });
        }
        ws["!merges"] = merges;
        ws["!cols"] = [
          { wch: 8 },
          { wch: 28 },
          { wch: 22 },
          ...new Array(totalCols - 3).fill({ wch: 9 }),
        ];
        XLSX.utils.book_append_sheet(wb, ws, "คำสั่ง_แยกพื้นที่");
      }

      // ── Sheet 3: คำขอ_รายเดือน ──────────────────────────────────────
      {
        const totalCols = 2 + reqCols.length * 2 + 2;
        const lastCol = totalCols - 1;
        const totalStart = 2 + reqCols.length * 2;

        const r0 = new Array<string | number>(totalCols).fill("");
        r0[0] = `รายงานรายการคำขอฯ แยกรายเดือนและประเภทคำขอฯ ปีงบประมาณ ${data.fiscalYear}`;
        const r1 = new Array<string | number>(totalCols).fill("");
        r1[0] = `ผู้รับผิดชอบ : ${data.responsibleName}`;

        const r2 = new Array<string | number>(totalCols).fill("");
        r2[0] = "เดือน";
        r2[1] = "ปี";
        reqCols.forEach((col, i) => {
          r2[2 + i * 2] = col;
        });
        r2[totalStart] = "รวม";

        const r3 = new Array<string | number>(totalCols).fill("");
        for (let i = 0; i < reqCols.length + 1; i++) {
          r3[2 + i * 2] = "คำขอ";
          r3[2 + i * 2 + 1] = "ราย";
        }

        const buildReqMonthRow = (r: MonthlyRequestSurveyRow, label: string, yr: string | number) => {
          const arr = new Array<string | number>(totalCols).fill(0);
          arr[0] = label;
          arr[1] = yr;
          reqCols.forEach((col, i) => {
            arr[2 + i * 2] = r.requestTypes?.[col]?.count ?? 0;
            arr[2 + i * 2 + 1] = r.requestTypes?.[col]?.personCount ?? 0;
          });
          arr[totalStart] = r.totalRequests ?? 0;
          arr[totalStart + 1] = r.totalPersons ?? 0;
          return arr;
        };

        const aoa = [
          r0,
          r1,
          r2,
          r3,
          ...data.requestMonths.map((m) => buildReqMonthRow(m, m.monthName, m.yearBE)),
          buildReqMonthRow(data.requestTotals, "รวม", ""),
        ];
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        const merges = [
          { s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } },
          { s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } },
          { s: { r: 2, c: 0 }, e: { r: 3, c: 0 } },
          { s: { r: 2, c: 1 }, e: { r: 3, c: 1 } },
          { s: { r: aoa.length - 1, c: 0 }, e: { r: aoa.length - 1, c: 1 } },
        ];
        for (let i = 0; i < reqCols.length + 1; i++) {
          merges.push({ s: { r: 2, c: 2 + i * 2 }, e: { r: 2, c: 2 + i * 2 + 1 } });
        }
        ws["!merges"] = merges;
        ws["!cols"] = [{ wch: 14 }, { wch: 8 }, ...new Array(totalCols - 2).fill({ wch: 11 })];
        XLSX.utils.book_append_sheet(wb, ws, "คำขอ_รายเดือน");
      }

      // ── Sheet 4: คำขอ_แยกพื้นที่ ────────────────────────────────────
      {
        const totalCols = 3 + reqCols.length * 2 + 2;
        const lastCol = totalCols - 1;
        const totalStart = 3 + reqCols.length * 2;

        const r0 = new Array<string | number>(totalCols).fill("");
        r0[0] = `รายงานรายการคำขอฯ แยกตามพื้นที่รับผิดชอบและประเภทคำขอฯ ปีงบประมาณ ${data.fiscalYear}`;
        const r1 = new Array<string | number>(totalCols).fill("");
        r1[0] = `ผู้รับผิดชอบ : ${data.responsibleName}`;

        const r2 = new Array<string | number>(totalCols).fill("");
        r2[0] = "ลำดับ";
        r2[1] = "เขตพื้นที่ / ส่วนราชการ";
        r2[2] = "ผู้รับผิดชอบ";
        reqCols.forEach((col, i) => {
          r2[3 + i * 2] = col;
        });
        r2[totalStart] = "รวม";

        const r3 = new Array<string | number>(totalCols).fill("");
        for (let i = 0; i < reqCols.length + 1; i++) {
          r3[3 + i * 2] = "คำขอ";
          r3[3 + i * 2 + 1] = "ราย";
        }

        const buildAgencyReqRow = (ag: AgencyRequestSurveyRow, idxLabel: string | number) => {
          const arr = new Array<string | number>(totalCols).fill(0);
          arr[0] = idxLabel;
          arr[1] = ag.shortName || ag.unitName;
          arr[2] = ag.responsibleName || "—";
          reqCols.forEach((col, i) => {
            arr[3 + i * 2] = ag.requestTypes?.[col]?.count ?? 0;
            arr[3 + i * 2 + 1] = ag.requestTypes?.[col]?.personCount ?? 0;
          });
          arr[totalStart] = ag.totalRequests ?? 0;
          arr[totalStart + 1] = ag.totalPersons ?? 0;
          return arr;
        };

        const aoa = [
          r0,
          r1,
          r2,
          r3,
          ...data.requestByAgency.map((ag, idx) => buildAgencyReqRow(ag, idx + 1)),
          buildAgencyReqRow(data.requestByAgencyTotals, "รวมทั้งหมด"),
        ];
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        const merges = [
          { s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } },
          { s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } },
          { s: { r: 2, c: 0 }, e: { r: 3, c: 0 } },
          { s: { r: 2, c: 1 }, e: { r: 3, c: 1 } },
          { s: { r: 2, c: 2 }, e: { r: 3, c: 2 } },
          { s: { r: aoa.length - 1, c: 0 }, e: { r: aoa.length - 1, c: 2 } },
        ];
        for (let i = 0; i < reqCols.length + 1; i++) {
          merges.push({ s: { r: 2, c: 3 + i * 2 }, e: { r: 2, c: 3 + i * 2 + 1 } });
        }
        ws["!merges"] = merges;
        ws["!cols"] = [
          { wch: 8 },
          { wch: 28 },
          { wch: 22 },
          ...new Array(totalCols - 3).fill({ wch: 11 }),
        ];
        XLSX.utils.book_append_sheet(wb, ws, "คำขอ_แยกพื้นที่");
      }

      // ── Sheet 5: สรุปรายเจ้าหน้าที่ (HEAD / DIRECTOR / ADMIN) ────────
      if (data.staffSummaries && data.staffSummaries.length > 0) {
        const sCols = 1 + cols.length * 2 + 6;
        const sReqStart = 1 + cols.length * 2;
        const sMeetStart = sReqStart + 2;
        const sTotalStart = sMeetStart + 2;

        const sRow0 = new Array<string | number>(sCols).fill("");
        sRow0[0] = `สรุปรายเจ้าหน้าที่ (${data.groupName}) ปีงบประมาณ ${data.fiscalYear}`;

        const sRow1 = new Array<string | number>(sCols).fill("");
        sRow1[0] = "เจ้าหน้าที่ผู้รับผิดชอบ";
        cols.forEach((col, i) => {
          sRow1[1 + i * 2] = col;
        });
        sRow1[sReqStart] = "คำขอฯ";
        sRow1[sMeetStart] = "รายงานการประชุม";
        sRow1[sTotalStart] = "รวม";

        const sRow2 = new Array<string | number>(sCols).fill("");
        for (let i = 0; i < cols.length + 3; i++) {
          sRow2[1 + i * 2] = "คำสั่ง";
          sRow2[1 + i * 2 + 1] = "ราย";
        }

        const staffRows = data.staffSummaries.map((st) => {
          const arr = new Array<string | number>(sCols).fill(0);
          arr[0] = st.fullname;
          cols.forEach((col, i) => {
            arr[1 + i * 2] = st.orderTypes?.[col]?.count ?? 0;
            arr[1 + i * 2 + 1] = st.orderTypes?.[col]?.personCount ?? 0;
          });
          arr[sReqStart] = st.requests?.count ?? 0;
          arr[sReqStart + 1] = st.requests?.personCount ?? 0;
          arr[sMeetStart] = st.meetingMinutes?.count ?? 0;
          arr[sMeetStart + 1] = st.meetingMinutes?.personCount ?? 0;
          arr[sTotalStart] = st.totalOrders ?? 0;
          arr[sTotalStart + 1] = st.totalPersons ?? 0;
          return arr;
        });

        const wsStaff = XLSX.utils.aoa_to_sheet([sRow0, sRow1, sRow2, ...staffRows]);
        const sMerges = [
          { s: { r: 0, c: 0 }, e: { r: 0, c: sCols - 1 } },
          { s: { r: 1, c: 0 }, e: { r: 2, c: 0 } },
        ];
        for (let i = 0; i < cols.length + 3; i++) {
          sMerges.push({ s: { r: 1, c: 1 + i * 2 }, e: { r: 1, c: 1 + i * 2 + 1 } });
        }
        wsStaff["!merges"] = sMerges;
        wsStaff["!cols"] = [{ wch: 28 }, ...new Array(sCols - 1).fill({ wch: 9 })];
        XLSX.utils.book_append_sheet(wb, wsStaff, "สรุปรายเจ้าหน้าที่");
      }

      const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" });
      const filename = `รายงานคำสั่งและคำขอ_ปีงบประมาณ_${data.fiscalYear}.xlsx`;
      saveAs(new Blob([buf], { type: "application/octet-stream" }), filename);
      success("ส่งออก Excel สำเร็จ", `ดาวน์โหลดไฟล์ ${filename} (ครบทุกชีทรายงาน) เรียบร้อยแล้ว`);
    } catch {
      error("ส่งออกไม่สำเร็จ", "ไม่สามารถสร้างไฟล์ Excel ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setExporting(false);
    }
  };

  const columns = data?.orderTypeColumns ?? [];
  const reqColumns = data?.requestTypeColumns ?? [];
  const staffSummaries = data?.staffSummaries ?? [];
  const groupOptions = data?.groups ?? [];

  return (
    <div className="space-y-6 pb-16">
      <PageHeader
        title={`รายงานจำนวนคำสั่ง คำขอ และรายงาน แบบรวมเดือน ประจำปีงบประมาณ ${fiscalYear}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-primary" aria-hidden="true" />
            <span>{data?.responsibleName || user?.fullname || "—"}</span>
            {data?.groupName && (
              <>
                <span aria-hidden="true">·</span>
                <span>{data.groupName}</span>
              </>
            )}
          </span>
        }
        actions={
          <>
            <Button type="button" variant="secondary" onClick={fetchSurvey} disabled={loading}>
              <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} aria-hidden="true" />
              รีเฟรช
            </Button>
            <Button
              type="button"
              onClick={handleExportExcel}
              disabled={loading || exporting || !data}
            >
              {exporting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="w-4 h-4" aria-hidden="true" />
              )}
              ส่งออก Excel (ทุกชีท)
            </Button>
          </>
        }
      />

      {/* Filter Bar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="survey-fiscal-year" className="text-xs font-bold text-slate-600 block">
              ปีงบประมาณ (ต.ค. – ก.ย.)
            </label>
            <select
              id="survey-fiscal-year"
              value={fiscalYear}
              onChange={(e) => setFiscalYear(Number(e.target.value))}
              className="shadcn-input h-11 bg-white"
            >
              {fiscalYearOptions.map((fy) => (
                <option key={fy} value={fy}>
                  ปีงบประมาณ {fy} (ต.ค. {fy - 1} – ก.ย. {fy})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="survey-category" className="text-xs font-bold text-slate-600 block">
              รูปแบบเอกสาร / หนังสือราชการ
            </label>
            <select
              id="survey-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="shadcn-input h-11 bg-white"
            >
              <option value="ALL">ทั้งหมด (คำสั่ง · คำขอ · รายงาน)</option>
              <option value="ORDER">เฉพาะคำสั่ง</option>
              <option value="REQUEST">เฉพาะคำขอฯ</option>
              <option value="MEETING_MINUTES">เฉพาะรายงานการประชุม</option>
              <option value="OTHER">เฉพาะอื่น ๆ</option>
            </select>
          </div>

          {canSelectGroup && (
            <div className="space-y-1.5">
              <label htmlFor="survey-group" className="text-xs font-bold text-slate-600 block">
                กลุ่มงาน
              </label>
              <select
                id="survey-group"
                value={selectedGroupId}
                onChange={(e) => {
                  setSelectedGroupId(e.target.value);
                  setSelectedStaffId("");
                }}
                className="shadcn-input h-11 bg-white"
              >
                <option value="">ทุกกลุ่มงาน</option>
                {groupOptions.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.groupName}
                  </option>
                ))}
              </select>
            </div>
          )}

          {canSelectStaff && (
            <div className="space-y-1.5">
              <label htmlFor="survey-staff" className="text-xs font-bold text-slate-600 block">
                เจ้าหน้าที่ผู้รับผิดชอบ
              </label>
              <select
                id="survey-staff"
                value={selectedStaffId}
                onChange={(e) => setSelectedStaffId(e.target.value)}
                className="shadcn-input h-11 bg-white"
              >
                <option value="">
                  รวมเจ้าหน้าที่ทั้งหมด{user?.role === "HEAD" ? ` (${data?.groupName || "ในกลุ่ม"})` : ""}
                </option>
                {staffSummaries.map((st) => (
                  <option key={st.staffId} value={st.staffId}>
                    {st.fullname} ({st.totalOrders.toLocaleString("th-TH")} รายการ / {st.totalPersons.toLocaleString("th-TH")} ราย)
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </Card>

      {/* Report Tabs */}
      <div
        role="tablist"
        aria-label="ประเภทรายงานแบบรวมเดือนและแยกพื้นที่"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm"
      >
        {REPORT_TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors",
                isActive
                  ? "bg-primary text-white hover:bg-primary-700"
                  : "text-slate-600 hover:text-primary hover:bg-primary-50",
              )}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {loading && !data ? (
        <Card className="py-20 flex items-center justify-center gap-3 text-xs font-semibold text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-primary" aria-hidden="true" />
          <span>กำลังประมวลผลรายงาน...</span>
        </Card>
      ) : !data ? (
        <Card className="py-16 text-center text-sm text-slate-500">ไม่พบข้อมูลรายงาน</Card>
      ) : (
        <>
          {/* TAB 1: คำสั่ง · รายเดือน */}
          {activeTab === "order-monthly" && (
            <Card className="p-0 overflow-hidden">
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 text-center space-y-1">
                <p className="text-sm font-bold text-primary">
                  สรุปการสำรวจการจัดส่งคำสั่งการบริหารงานบุคคลของข้าราชการครูและบุคลากรทางการศึกษา พ.ศ. {fiscalYear}
                </p>
                <p className="text-xs font-semibold text-slate-600">
                  เจ้าหน้าที่ผู้รับผิดชอบ : {data.responsibleName || user?.fullname || "—"}
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs min-w-[1680px]">
                  <thead>
                    <tr>
                      <th
                        rowSpan={3}
                        className="sticky left-0 z-20 border border-slate-300 bg-rose-200/80 px-3 py-2 text-center font-bold text-slate-900 min-w-[100px]"
                      >
                        เดือน
                      </th>
                      <th
                        rowSpan={3}
                        className="sticky left-[100px] z-20 border border-slate-300 bg-rose-200/80 px-2.5 py-2 text-center font-bold text-slate-900 min-w-[64px]"
                      >
                        ปี
                      </th>
                      <th
                        colSpan={columns.length * 2}
                        className="border border-slate-300 bg-amber-200/80 px-3 py-1.5 text-center font-bold text-slate-900"
                      >
                        ประเภทคำสั่ง
                      </th>
                      <th
                        colSpan={2}
                        rowSpan={2}
                        className="border border-slate-300 bg-indigo-100 px-2 py-2 text-center font-bold text-indigo-950"
                      >
                        คำขอฯ
                      </th>
                      <th
                        colSpan={2}
                        rowSpan={2}
                        className="border border-slate-300 bg-purple-100 px-2 py-2 text-center font-bold text-purple-950"
                      >
                        รายงานการประชุม
                      </th>
                      <th
                        colSpan={2}
                        rowSpan={2}
                        className="border border-slate-300 bg-emerald-100 px-3 py-2 text-center font-bold text-emerald-950"
                      >
                        รวม
                      </th>
                    </tr>
                    <tr>
                      {columns.map((col, idx) => {
                        const palette = COLUMN_COLOR_PALETTE[idx % COLUMN_COLOR_PALETTE.length];
                        return (
                          <th
                            key={col}
                            colSpan={2}
                            className={cn(
                              "border border-slate-300 px-2 py-1.5 text-center font-bold leading-tight min-w-[110px]",
                              palette.header,
                            )}
                          >
                            {col}
                          </th>
                        );
                      })}
                    </tr>
                    <tr>
                      {columns.map((col, idx) => {
                        const palette = COLUMN_COLOR_PALETTE[idx % COLUMN_COLOR_PALETTE.length];
                        return <SubPairHeaders key={col} headerClass={palette.header} />;
                      })}
                      <SubPairHeaders headerClass="bg-indigo-100 text-indigo-950" />
                      <SubPairHeaders headerClass="bg-purple-100 text-purple-950" />
                      <SubPairHeaders headerClass="bg-emerald-100 text-emerald-950" />
                    </tr>
                  </thead>
                  <tbody className="bg-white">
                    {data.months.map((row) => (
                      <tr key={`${row.month}-${row.yearBE}`} className="hover:bg-slate-50/90 transition-colors">
                        <td className="sticky left-0 z-10 border border-slate-200 bg-rose-50/70 px-3 py-2 font-semibold text-slate-800 whitespace-nowrap">
                          {row.monthName}
                        </td>
                        <td className="sticky left-[100px] z-10 border border-slate-200 bg-rose-50/70 px-2.5 py-2 text-center font-semibold text-slate-700 tabular-nums">
                          {row.yearBE}
                        </td>
                        {columns.map((col, idx) => {
                          const palette = COLUMN_COLOR_PALETTE[idx % COLUMN_COLOR_PALETTE.length];
                          return (
                            <SubPairCells
                              key={col}
                              cell={row.orderTypes?.[col]}
                              bgClass={palette.cell}
                            />
                          );
                        })}
                        <SubPairCells cell={row.requests} bgClass="bg-indigo-50/30" />
                        <SubPairCells cell={row.meetingMinutes} bgClass="bg-purple-50/30" />
                        <td className="border border-slate-200 bg-emerald-50/50 px-2.5 py-2 text-right font-bold text-slate-900 tabular-nums">
                          {(row.totalOrders ?? 0).toLocaleString("th-TH")}
                        </td>
                        <td className="border border-slate-200 bg-emerald-50/50 px-2.5 py-2 text-right font-bold text-slate-900 tabular-nums">
                          {(row.totalPersons ?? 0).toLocaleString("th-TH")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100 font-bold text-slate-900">
                      <td
                        colSpan={2}
                        className="sticky left-0 z-10 border border-slate-300 bg-emerald-200/80 px-3 py-2.5 text-center"
                      >
                        รวม
                      </td>
                      {columns.map((col, idx) => {
                        const palette = COLUMN_COLOR_PALETTE[idx % COLUMN_COLOR_PALETTE.length];
                        return (
                          <SubPairCells
                            key={col}
                            cell={data.totals.orderTypes?.[col]}
                            bgClass={palette.header}
                            bold
                          />
                        );
                      })}
                      <SubPairCells cell={data.totals.requests} bgClass="bg-indigo-100" bold />
                      <SubPairCells cell={data.totals.meetingMinutes} bgClass="bg-purple-100" bold />
                      <td className="border border-slate-300 bg-emerald-200/80 px-2.5 py-2.5 text-right tabular-nums">
                        {(data.totals.totalOrders ?? 0).toLocaleString("th-TH")}
                      </td>
                      <td className="border border-slate-300 bg-emerald-200/80 px-2.5 py-2.5 text-right tabular-nums">
                        {(data.totals.totalPersons ?? 0).toLocaleString("th-TH")}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </Card>
          )}

          {/* TAB 2: คำสั่ง · แยกพื้นที่รับผิดชอบ */}
          {activeTab === "order-agency" && (
            <Card className="p-0 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
                <div>
                  <p className="text-sm font-bold text-primary">
                    รายงานรายการคำสั่ง แยกตามพื้นที่รับผิดชอบและประเภทคำสั่ง ปีงบประมาณ {fiscalYear}
                  </p>
                  <p className="text-xs text-slate-500">
                    แสดง {filteredOrderByAgency.length.toLocaleString("th-TH")} หน่วยงาน · {data.responsibleName}
                  </p>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="text"
                    value={agencySearch}
                    onChange={(e) => setAgencySearch(e.target.value)}
                    placeholder="ค้นหาเขตพื้นที่ / ผู้รับผิดชอบ..."
                    aria-label="ค้นหาเขตพื้นที่หรือผู้รับผิดชอบ"
                    className="shadcn-input h-10 bg-white pl-9 text-xs"
                  />
                </div>
              </div>
              <div className="overflow-x-auto max-h-[68vh]">
                <table className="w-full border-collapse text-xs min-w-[1780px]">
                  <thead className="sticky top-0 z-20">
                    <tr>
                      <th
                        rowSpan={2}
                        className="sticky left-0 z-30 border border-slate-300 bg-slate-100 px-2.5 py-2 text-center font-bold text-slate-800 w-12"
                      >
                        ที่
                      </th>
                      <th
                        rowSpan={2}
                        className="sticky left-12 z-30 border border-slate-300 bg-slate-100 px-3 py-2 text-left font-bold text-slate-800 min-w-[220px]"
                      >
                        เขตพื้นที่ / ส่วนราชการ
                      </th>
                      {columns.map((col, idx) => {
                        const palette = COLUMN_COLOR_PALETTE[idx % COLUMN_COLOR_PALETTE.length];
                        return (
                          <th
                            key={col}
                            colSpan={2}
                            className={cn(
                              "border border-slate-300 px-2 py-1.5 text-center font-bold leading-tight min-w-[104px]",
                              palette.header,
                            )}
                          >
                            {col}
                          </th>
                        );
                      })}
                      <th
                        colSpan={2}
                        className="border border-slate-300 bg-emerald-100 px-3 py-1.5 text-center font-bold text-emerald-950"
                      >
                        รวม
                      </th>
                    </tr>
                    <tr>
                      {columns.map((col, idx) => {
                        const palette = COLUMN_COLOR_PALETTE[idx % COLUMN_COLOR_PALETTE.length];
                        return <SubPairHeaders key={col} headerClass={palette.header} />;
                      })}
                      <SubPairHeaders headerClass="bg-emerald-100 text-emerald-950" />
                    </tr>
                  </thead>
                  <tbody className="bg-white">
                    {filteredOrderByAgency.length === 0 ? (
                      <tr>
                        <td colSpan={2 + columns.length * 2 + 2} className="py-12 text-center text-slate-500">
                          ไม่พบหน่วยงานในพื้นที่รับผิดชอบ
                        </td>
                      </tr>
                    ) : (
                      filteredOrderByAgency.map((ag, idx) => (
                        <tr key={ag.agencyId} className="hover:bg-slate-50/90 transition-colors">
                          <td className="sticky left-0 z-10 border border-slate-200 bg-white px-2.5 py-2 text-center text-slate-500 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="sticky left-12 z-10 border border-slate-200 bg-white px-3 py-2">
                            <p className="font-bold text-slate-800 truncate max-w-[220px]" title={ag.unitName}>
                              {ag.shortName || ag.unitName}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate max-w-[220px]">
                              {ag.responsibleName} · {ag.groupName}
                            </p>
                          </td>
                          {columns.map((col, cIdx) => {
                            const palette = COLUMN_COLOR_PALETTE[cIdx % COLUMN_COLOR_PALETTE.length];
                            return (
                              <SubPairCells
                                key={col}
                                cell={ag.orderTypes?.[col]}
                                bgClass={palette.cell}
                              />
                            );
                          })}
                          <td className="border border-slate-200 bg-emerald-50/50 px-2.5 py-2 text-right font-bold text-slate-900 tabular-nums">
                            {ag.totalOrders.toLocaleString("th-TH")}
                          </td>
                          <td className="border border-slate-200 bg-emerald-50/50 px-2.5 py-2 text-right font-bold text-slate-900 tabular-nums">
                            {ag.totalPersons.toLocaleString("th-TH")}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100 font-bold text-slate-900">
                      <td
                        colSpan={2}
                        className="sticky left-0 z-10 border border-slate-300 bg-emerald-200/80 px-3 py-2.5 text-center"
                      >
                        รวมทั้งหมด
                      </td>
                      {columns.map((col, idx) => {
                        const palette = COLUMN_COLOR_PALETTE[idx % COLUMN_COLOR_PALETTE.length];
                        return (
                          <SubPairCells
                            key={col}
                            cell={data.orderByAgencyTotals?.orderTypes?.[col]}
                            bgClass={palette.header}
                            bold
                          />
                        );
                      })}
                      <td className="border border-slate-300 bg-emerald-200/80 px-2.5 py-2.5 text-right tabular-nums">
                        {(data.orderByAgencyTotals?.totalOrders ?? 0).toLocaleString("th-TH")}
                      </td>
                      <td className="border border-slate-300 bg-emerald-200/80 px-2.5 py-2.5 text-right tabular-nums">
                        {(data.orderByAgencyTotals?.totalPersons ?? 0).toLocaleString("th-TH")}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </Card>
          )}

          {/* TAB 3: คำขอฯ · รายเดือน */}
          {activeTab === "request-monthly" && (
            <Card className="p-0 overflow-hidden">
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 text-center space-y-1">
                <p className="text-sm font-bold text-primary">
                  รายงานรายการคำขอฯ แยกรายเดือนและประเภทคำขอฯ ปีงบประมาณ {fiscalYear}
                </p>
                <p className="text-xs font-semibold text-slate-600">
                  เจ้าหน้าที่ผู้รับผิดชอบ : {data.responsibleName || user?.fullname || "—"}
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs min-w-[960px]">
                  <thead>
                    <tr>
                      <th
                        rowSpan={2}
                        className="sticky left-0 z-20 border border-slate-300 bg-rose-200/80 px-3 py-2 text-center font-bold text-slate-900 min-w-[110px]"
                      >
                        เดือน
                      </th>
                      <th
                        rowSpan={2}
                        className="sticky left-[110px] z-20 border border-slate-300 bg-rose-200/80 px-3 py-2 text-center font-bold text-slate-900 min-w-[70px]"
                      >
                        ปี
                      </th>
                      {reqColumns.map((col, idx) => {
                        const palette = COLUMN_COLOR_PALETTE[idx % COLUMN_COLOR_PALETTE.length];
                        return (
                          <th
                            key={col}
                            colSpan={2}
                            className={cn(
                              "border border-slate-300 px-3 py-2 text-center font-bold",
                              palette.header,
                            )}
                          >
                            {col}
                          </th>
                        );
                      })}
                      <th
                        colSpan={2}
                        className="border border-slate-300 bg-emerald-100 px-3 py-2 text-center font-bold text-emerald-950"
                      >
                        รวม
                      </th>
                    </tr>
                    <tr>
                      {reqColumns.map((col, idx) => {
                        const palette = COLUMN_COLOR_PALETTE[idx % COLUMN_COLOR_PALETTE.length];
                        return (
                          <SubPairHeaders
                            key={col}
                            headerClass={palette.header}
                            firstLabel="คำขอ"
                          />
                        );
                      })}
                      <SubPairHeaders
                        headerClass="bg-emerald-100 text-emerald-950"
                        firstLabel="คำขอ"
                      />
                    </tr>
                  </thead>
                  <tbody className="bg-white">
                    {data.requestMonths.map((row) => (
                      <tr key={`${row.month}-${row.yearBE}`} className="hover:bg-slate-50/90 transition-colors">
                        <td className="sticky left-0 z-10 border border-slate-200 bg-rose-50/70 px-3 py-2 font-semibold text-slate-800 whitespace-nowrap">
                          {row.monthName}
                        </td>
                        <td className="sticky left-[110px] z-10 border border-slate-200 bg-rose-50/70 px-3 py-2 text-center font-semibold text-slate-700 tabular-nums">
                          {row.yearBE}
                        </td>
                        {reqColumns.map((col, idx) => {
                          const palette = COLUMN_COLOR_PALETTE[idx % COLUMN_COLOR_PALETTE.length];
                          return (
                            <SubPairCells
                              key={col}
                              cell={row.requestTypes?.[col]}
                              bgClass={palette.cell}
                            />
                          );
                        })}
                        <td className="border border-slate-200 bg-emerald-50/50 px-3 py-2 text-right font-bold text-slate-900 tabular-nums">
                          {row.totalRequests.toLocaleString("th-TH")}
                        </td>
                        <td className="border border-slate-200 bg-emerald-50/50 px-3 py-2 text-right font-bold text-slate-900 tabular-nums">
                          {row.totalPersons.toLocaleString("th-TH")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100 font-bold text-slate-900">
                      <td
                        colSpan={2}
                        className="sticky left-0 z-10 border border-slate-300 bg-emerald-200/80 px-3 py-2.5 text-center"
                      >
                        รวม
                      </td>
                      {reqColumns.map((col, idx) => {
                        const palette = COLUMN_COLOR_PALETTE[idx % COLUMN_COLOR_PALETTE.length];
                        return (
                          <SubPairCells
                            key={col}
                            cell={data.requestTotals?.requestTypes?.[col]}
                            bgClass={palette.header}
                            bold
                          />
                        );
                      })}
                      <td className="border border-slate-300 bg-emerald-200/80 px-3 py-2.5 text-right tabular-nums">
                        {(data.requestTotals?.totalRequests ?? 0).toLocaleString("th-TH")}
                      </td>
                      <td className="border border-slate-300 bg-emerald-200/80 px-3 py-2.5 text-right tabular-nums">
                        {(data.requestTotals?.totalPersons ?? 0).toLocaleString("th-TH")}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </Card>
          )}

          {/* TAB 4: คำขอฯ · แยกพื้นที่รับผิดชอบ */}
          {activeTab === "request-agency" && (
            <Card className="p-0 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
                <div>
                  <p className="text-sm font-bold text-primary">
                    รายงานรายการคำขอฯ แยกตามพื้นที่รับผิดชอบและประเภทคำขอฯ ปีงบประมาณ {fiscalYear}
                  </p>
                  <p className="text-xs text-slate-500">
                    แสดง {filteredRequestByAgency.length.toLocaleString("th-TH")} หน่วยงาน · {data.responsibleName}
                  </p>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="text"
                    value={agencySearch}
                    onChange={(e) => setAgencySearch(e.target.value)}
                    placeholder="ค้นหาเขตพื้นที่ / ผู้รับผิดชอบ..."
                    aria-label="ค้นหาเขตพื้นที่หรือผู้รับผิดชอบ"
                    className="shadcn-input h-10 bg-white pl-9 text-xs"
                  />
                </div>
              </div>
              <div className="overflow-x-auto max-h-[68vh]">
                <table className="w-full border-collapse text-xs min-w-[1040px]">
                  <thead className="sticky top-0 z-20">
                    <tr>
                      <th
                        rowSpan={2}
                        className="sticky left-0 z-30 border border-slate-300 bg-slate-100 px-2.5 py-2 text-center font-bold text-slate-800 w-12"
                      >
                        ที่
                      </th>
                      <th
                        rowSpan={2}
                        className="sticky left-12 z-30 border border-slate-300 bg-slate-100 px-3 py-2 text-left font-bold text-slate-800 min-w-[220px]"
                      >
                        เขตพื้นที่ / ส่วนราชการ
                      </th>
                      {reqColumns.map((col, idx) => {
                        const palette = COLUMN_COLOR_PALETTE[idx % COLUMN_COLOR_PALETTE.length];
                        return (
                          <th
                            key={col}
                            colSpan={2}
                            className={cn(
                              "border border-slate-300 px-3 py-2 text-center font-bold",
                              palette.header,
                            )}
                          >
                            {col}
                          </th>
                        );
                      })}
                      <th
                        colSpan={2}
                        className="border border-slate-300 bg-emerald-100 px-3 py-2 text-center font-bold text-emerald-950"
                      >
                        รวม
                      </th>
                    </tr>
                    <tr>
                      {reqColumns.map((col, idx) => {
                        const palette = COLUMN_COLOR_PALETTE[idx % COLUMN_COLOR_PALETTE.length];
                        return (
                          <SubPairHeaders
                            key={col}
                            headerClass={palette.header}
                            firstLabel="คำขอ"
                          />
                        );
                      })}
                      <SubPairHeaders
                        headerClass="bg-emerald-100 text-emerald-950"
                        firstLabel="คำขอ"
                      />
                    </tr>
                  </thead>
                  <tbody className="bg-white">
                    {filteredRequestByAgency.length === 0 ? (
                      <tr>
                        <td colSpan={2 + reqColumns.length * 2 + 2} className="py-12 text-center text-slate-500">
                          ไม่พบหน่วยงานในพื้นที่รับผิดชอบ
                        </td>
                      </tr>
                    ) : (
                      filteredRequestByAgency.map((ag, idx) => (
                        <tr key={ag.agencyId} className="hover:bg-slate-50/90 transition-colors">
                          <td className="sticky left-0 z-10 border border-slate-200 bg-white px-2.5 py-2 text-center text-slate-500 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="sticky left-12 z-10 border border-slate-200 bg-white px-3 py-2">
                            <p className="font-bold text-slate-800 truncate max-w-[220px]" title={ag.unitName}>
                              {ag.shortName || ag.unitName}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate max-w-[220px]">
                              {ag.responsibleName} · {ag.groupName}
                            </p>
                          </td>
                          {reqColumns.map((col, cIdx) => {
                            const palette = COLUMN_COLOR_PALETTE[cIdx % COLUMN_COLOR_PALETTE.length];
                            return (
                              <SubPairCells
                                key={col}
                                cell={ag.requestTypes?.[col]}
                                bgClass={palette.cell}
                              />
                            );
                          })}
                          <td className="border border-slate-200 bg-emerald-50/50 px-3 py-2 text-right font-bold text-slate-900 tabular-nums">
                            {ag.totalRequests.toLocaleString("th-TH")}
                          </td>
                          <td className="border border-slate-200 bg-emerald-50/50 px-3 py-2 text-right font-bold text-slate-900 tabular-nums">
                            {ag.totalPersons.toLocaleString("th-TH")}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100 font-bold text-slate-900">
                      <td
                        colSpan={2}
                        className="sticky left-0 z-10 border border-slate-300 bg-emerald-200/80 px-3 py-2.5 text-center"
                      >
                        รวมทั้งหมด
                      </td>
                      {reqColumns.map((col, idx) => {
                        const palette = COLUMN_COLOR_PALETTE[idx % COLUMN_COLOR_PALETTE.length];
                        return (
                          <SubPairCells
                            key={col}
                            cell={data.requestByAgencyTotals?.requestTypes?.[col]}
                            bgClass={palette.header}
                            bold
                          />
                        );
                      })}
                      <td className="border border-slate-300 bg-emerald-200/80 px-3 py-2.5 text-right tabular-nums">
                        {(data.requestByAgencyTotals?.totalRequests ?? 0).toLocaleString("th-TH")}
                      </td>
                      <td className="border border-slate-300 bg-emerald-200/80 px-3 py-2.5 text-right tabular-nums">
                        {(data.requestByAgencyTotals?.totalPersons ?? 0).toLocaleString("th-TH")}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </Card>
          )}
        </>
      )}

      {/* HEAD / ADMIN / DIRECTOR: Per-Staff Group Summary */}
      {canSelectStaff && staffSummaries.length > 0 && (
        <Card className="p-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" aria-hidden="true" />
              <h2 className="text-sm font-bold text-slate-900">
                สรุปจำนวนรวมรายเจ้าหน้าที่ ({data?.groupName || "ในกลุ่ม"}) ปีงบประมาณ {fiscalYear}
              </h2>
            </div>
            <span className="text-xs text-slate-500">
              คลิกชื่อเจ้าหน้าที่เพื่อดูรายงานทุกแท็บเฉพาะบุคคลด้านบน
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs min-w-[1520px]">
              <thead>
                <tr>
                  <th
                    rowSpan={2}
                    className="sticky left-0 z-10 border border-slate-300 bg-slate-100 px-4 py-2 text-left font-bold text-slate-800 min-w-[200px]"
                  >
                    เจ้าหน้าที่ผู้รับผิดชอบ
                  </th>
                  {columns.map((col, idx) => {
                    const palette = COLUMN_COLOR_PALETTE[idx % COLUMN_COLOR_PALETTE.length];
                    return (
                      <th
                        key={col}
                        colSpan={2}
                        className={cn(
                          "border border-slate-300 px-2 py-1.5 text-center font-bold leading-tight min-w-[100px]",
                          palette.header,
                        )}
                      >
                        {col}
                      </th>
                    );
                  })}
                  <th colSpan={2} className="border border-slate-300 bg-indigo-100 px-2 py-1.5 text-center font-bold text-indigo-950">
                    คำขอฯ
                  </th>
                  <th colSpan={2} className="border border-slate-300 bg-purple-100 px-2 py-1.5 text-center font-bold text-purple-950">
                    รายงาน
                  </th>
                  <th colSpan={2} className="border border-slate-300 bg-emerald-100 px-2 py-1.5 text-center font-bold text-emerald-950">
                    รวมทั้งหมด
                  </th>
                </tr>
                <tr>
                  {columns.map((col, idx) => {
                    const palette = COLUMN_COLOR_PALETTE[idx % COLUMN_COLOR_PALETTE.length];
                    return <SubPairHeaders key={col} headerClass={palette.header} />;
                  })}
                  <SubPairHeaders headerClass="bg-indigo-100 text-indigo-950" />
                  <SubPairHeaders headerClass="bg-purple-100 text-purple-950" />
                  <SubPairHeaders headerClass="bg-emerald-100 text-emerald-950" />
                </tr>
              </thead>
              <tbody className="bg-white">
                {staffSummaries.map((st) => {
                  const isSelected = selectedStaffId === st.staffId;
                  return (
                    <tr
                      key={st.staffId}
                      className={cn(
                        "hover:bg-primary-50/40 transition-colors",
                        isSelected && "bg-primary-50/70",
                      )}
                    >
                      <td className="sticky left-0 z-10 border border-slate-200 bg-white px-4 py-2 font-bold text-slate-800 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedStaffId(isSelected ? "" : st.staffId)
                          }
                          aria-pressed={isSelected}
                          className={cn(
                            "text-left hover:text-primary hover:underline",
                            isSelected && "text-primary underline",
                          )}
                        >
                          {st.fullname}
                        </button>
                      </td>
                      {columns.map((col, idx) => {
                        const palette = COLUMN_COLOR_PALETTE[idx % COLUMN_COLOR_PALETTE.length];
                        return (
                          <SubPairCells
                            key={col}
                            cell={st.orderTypes?.[col]}
                            bgClass={palette.cell}
                          />
                        );
                      })}
                      <SubPairCells cell={st.requests} bgClass="bg-indigo-50/30" />
                      <SubPairCells cell={st.meetingMinutes} bgClass="bg-purple-50/30" />
                      <td className="border border-slate-200 bg-emerald-50/50 px-2.5 py-2 text-right font-bold text-slate-900 tabular-nums">
                        {st.totalOrders.toLocaleString("th-TH")}
                      </td>
                      <td className="border border-slate-200 bg-emerald-50/50 px-2.5 py-2 text-right font-bold text-slate-900 tabular-nums">
                        {st.totalPersons.toLocaleString("th-TH")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Public Open Data / Data Governance API Links */}
      <Card className="p-4 bg-slate-50 border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-slate-800">
              Open Data / Data Governance Public API (Zero PII)
            </p>
            <p className="text-xs text-slate-600">
              ข้อมูลสรุปรวมระดับสถิติแบบไม่ระบุตัวบุคคล สำหรับเชื่อมโยง Open Data:{" "}
              <code className="font-mono text-primary">
                /api/public/reports/monthly-survey?year={fiscalYear}
              </code>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/public/reports/monthly-survey?year=${fiscalYear}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-primary hover:text-primary transition-colors"
            >
              เปิด JSON
            </a>
            <a
              href={`/api/public/reports/monthly-survey?year=${fiscalYear}&format=csv`}
              download={`ocmd-open-data-fy-${fiscalYear}.csv`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-primary-200 bg-primary-50 px-3.5 py-2 text-xs font-bold text-primary hover:bg-primary hover:text-white transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              ดาวน์โหลด CSV
            </a>
          </div>
        </div>
      </Card>
    </div>
  );
}

function SubPairHeaders({
  headerClass,
  firstLabel = "คำสั่ง",
}: {
  headerClass: string;
  firstLabel?: string;
}) {
  return (
    <>
      <th className={cn("border border-slate-300 px-2 py-1 text-center font-bold whitespace-nowrap", headerClass)}>
        {firstLabel}
      </th>
      <th className={cn("border border-slate-300 px-2 py-1 text-center font-bold whitespace-nowrap", headerClass)}>
        ราย
      </th>
    </>
  );
}

function SubPairCells({
  cell,
  bgClass,
  bold = false,
}: {
  cell?: SurveyCell;
  bgClass: string;
  bold?: boolean;
}) {
  const count = cell?.count ?? 0;
  const persons = cell?.personCount ?? 0;
  return (
    <>
      <td
        className={cn(
          "border border-slate-200 px-2 py-2 text-right tabular-nums",
          bgClass,
          bold ? "font-bold text-slate-900" : count > 0 ? "font-semibold text-slate-800" : "text-slate-400",
        )}
      >
        {count.toLocaleString("th-TH")}
      </td>
      <td
        className={cn(
          "border border-slate-200 px-2 py-2 text-right tabular-nums",
          bgClass,
          bold ? "font-bold text-slate-900" : persons > 0 ? "font-semibold text-slate-800" : "text-slate-400",
        )}
      >
        {persons.toLocaleString("th-TH")}
      </td>
    </>
  );
}
