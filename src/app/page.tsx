"use client";

import {
    ArrowUpRight,
    CheckCircle2,
    Clock3,
    FileText,
    Minus,
    ShieldCheck,
    TrendingDown,
    TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

interface ScoreStatusItem {
  status: string;
  label: string;
  count: number;
}

function BriefStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#d6def2] bg-white p-3">
      <p className="text-[11px] text-stone-500">{label}</p>
      <p
        className="mt-1 text-lg font-bold text-primary-700"
        style={{ fontFamily: "var(--font-display)" }}
      >
        {value}
      </p>
    </div>
  );
}

interface ScoreMonthItem {
  month: string;
  total: number;
  completed: number;
}

interface GovernanceMetric {
  key: string;
  label: string;
  value: number;
  unit: string;
  insight: string;
}

interface PublicDrillItem {
  id: string;
  orderCode: string;
  subject: string;
  status: string;
  statusLabel: string;
  unitName: string;
  createdAt: string;
  daysOpen: number;
}

interface ScoreCardData {
  updatedAt: string;
  period: string;
  compareTo: string;
  overview: {
    totalOrders: number;
    completedOrders: number;
    inProgressOrders: number;
    waitingApproval: number;
    completionRate: number;
  };
  compare?: {
    totalOrders: number;
    completedOrders: number;
    inProgressOrders: number;
    waitingApproval: number;
    completionRate: number;
    from: string;
    to: string;
  };
  byStatus: ScoreStatusItem[];
  monthly: ScoreMonthItem[];
  metrics: GovernanceMetric[];
}

export default function RootPage() {
  const [data, setData] = useState<ScoreCardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<"6m" | "12m" | "ytd">("6m");
  const [compareMode, setCompareMode] = useState(true);
  const [drillSegment, setDrillSegment] = useState<
    "all" | "completed" | "in_progress" | "waiting_approval" | "high_risk"
  >("all");
  const [drillItems, setDrillItems] = useState<PublicDrillItem[]>([]);
  const [drillTotal, setDrillTotal] = useState(0);
  const [drillLoading, setDrillLoading] = useState(false);
  const [drillSearch, setDrillSearch] = useState("");
  const [drillDebouncedSearch, setDrillDebouncedSearch] = useState("");

  const handleExportPdf = () => {
    window.print();
  };

  const handleExportCsv = () => {
    if (!data) return;

    const rows: string[][] = [];
    rows.push(["section", "key", "label", "value", "extra"]);

    rows.push([
      "overview",
      "totalOrders",
      "คำสั่งทั้งหมด",
      String(data.overview.totalOrders),
      "",
    ]);
    rows.push([
      "overview",
      "completedOrders",
      "ปิดงานสำเร็จ",
      String(data.overview.completedOrders),
      "",
    ]);
    rows.push([
      "overview",
      "inProgressOrders",
      "กำลังดำเนินการ",
      String(data.overview.inProgressOrders),
      "",
    ]);
    rows.push([
      "overview",
      "waitingApproval",
      "รอเห็นชอบ",
      String(data.overview.waitingApproval),
      "",
    ]);
    rows.push([
      "overview",
      "completionRate",
      "อัตราสำเร็จ",
      data.overview.completionRate.toFixed(2),
      "%",
    ]);

    if (data.compare) {
      rows.push([
        "compare",
        "period",
        data.compareTo,
        `${data.compare.from}..${data.compare.to}`,
        "",
      ]);
      rows.push([
        "compare",
        "totalOrders",
        "คำสั่งทั้งหมด (งวดก่อน)",
        String(data.compare.totalOrders),
        "",
      ]);
      rows.push([
        "compare",
        "completedOrders",
        "ปิดงานสำเร็จ (งวดก่อน)",
        String(data.compare.completedOrders),
        "",
      ]);
      rows.push([
        "compare",
        "inProgressOrders",
        "กำลังดำเนินการ (งวดก่อน)",
        String(data.compare.inProgressOrders),
        "",
      ]);
      rows.push([
        "compare",
        "waitingApproval",
        "รอเห็นชอบ (งวดก่อน)",
        String(data.compare.waitingApproval),
        "",
      ]);
      rows.push([
        "compare",
        "completionRate",
        "อัตราสำเร็จ (งวดก่อน)",
        data.compare.completionRate.toFixed(2),
        "%",
      ]);
    }

    data.byStatus.forEach((s) => {
      rows.push(["status", s.status, s.label, String(s.count), ""]);
    });

    data.monthly.forEach((m) => {
      rows.push(["monthly", m.month, "total", String(m.total), ""]);
      rows.push(["monthly", m.month, "completed", String(m.completed), ""]);
    });

    data.metrics.forEach((m) => {
      rows.push(["metric", m.key, m.label, m.value.toFixed(2), m.unit]);
    });

    const csv = rows
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","),
      )
      .join("\n");

    const blob = new Blob(["\ufeff" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `opengov-scorecard-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportXlsx = async () => {
    if (!data) return;

    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();

    const overviewRows: Array<Record<string, string | number>> = [
      {
        key: "totalOrders",
        label: "คำสั่งทั้งหมด",
        value: data.overview.totalOrders,
      },
      {
        key: "completedOrders",
        label: "ปิดงานสำเร็จ",
        value: data.overview.completedOrders,
      },
      {
        key: "inProgressOrders",
        label: "กำลังดำเนินการ",
        value: data.overview.inProgressOrders,
      },
      {
        key: "waitingApproval",
        label: "รอเห็นชอบ",
        value: data.overview.waitingApproval,
      },
      {
        key: "completionRate",
        label: "อัตราสำเร็จ",
        value: Number(data.overview.completionRate.toFixed(2)),
      },
    ];

    const statusRows = data.byStatus.map((s) => ({
      status: s.status,
      label: s.label,
      count: s.count,
    }));

    const monthlyRows = data.monthly.map((m) => ({
      month: m.month,
      total: m.total,
      completed: m.completed,
    }));

    const metricRows = data.metrics.map((m) => ({
      key: m.key,
      label: m.label,
      value: Number(m.value.toFixed(2)),
      unit: m.unit,
      insight: m.insight,
    }));

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(overviewRows),
      "Overview",
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(statusRows),
      "ByStatus",
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(monthlyRows),
      "Monthly",
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(metricRows),
      "Metrics",
    );

    if (data.compare) {
      const compareRows: Array<Record<string, string | number>> = [
        {
          key: "period",
          label: data.compareTo,
          value: `${data.compare.from}..${data.compare.to}`,
        },
        {
          key: "totalOrders",
          label: "คำสั่งทั้งหมด (งวดก่อน)",
          value: data.compare.totalOrders,
        },
        {
          key: "completedOrders",
          label: "ปิดงานสำเร็จ (งวดก่อน)",
          value: data.compare.completedOrders,
        },
        {
          key: "inProgressOrders",
          label: "กำลังดำเนินการ (งวดก่อน)",
          value: data.compare.inProgressOrders,
        },
        {
          key: "waitingApproval",
          label: "รอเห็นชอบ (งวดก่อน)",
          value: data.compare.waitingApproval,
        },
        {
          key: "completionRate",
          label: "อัตราสำเร็จ (งวดก่อน)",
          value: Number(data.compare.completionRate.toFixed(2)),
        },
      ];
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(compareRows),
        "Compare",
      );
    }

    XLSX.writeFile(wb, `opengov-scorecard-${range}.xlsx`);
  };

  useEffect(() => {
    setLoading(true);
    fetch(`/api/public/scorecard?range=${range}`)
      .then((r) => r.json())
      .then((res) => {
        if (res.success) setData(res.data);
      })
      .finally(() => setLoading(false));
  }, [range]);

  useEffect(() => {
    const t = setTimeout(
      () => setDrillDebouncedSearch(drillSearch.trim()),
      300,
    );
    return () => clearTimeout(t);
  }, [drillSearch]);

  useEffect(() => {
    setDrillLoading(true);
    const params = new URLSearchParams({
      segment: drillSegment,
      range,
      limit: "20",
    });
    if (drillDebouncedSearch) params.set("search", drillDebouncedSearch);

    fetch(`/api/public/orders?${params.toString()}`)
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          setDrillItems(res.data ?? []);
          setDrillTotal(res.total ?? 0);
        } else {
          setDrillItems([]);
          setDrillTotal(0);
        }
      })
      .finally(() => setDrillLoading(false));
  }, [drillSegment, range, drillDebouncedSearch]);

  const maxStatus = useMemo(() => {
    if (!data?.byStatus?.length) return 1;
    return Math.max(...data.byStatus.map((s) => s.count), 1);
  }, [data]);

  const maxMonthly = useMemo(() => {
    if (!data?.monthly?.length) return 1;
    return Math.max(...data.monthly.map((m) => m.total), 1);
  }, [data]);

  return (
    <main
      className="min-h-screen text-stone-900"
      style={{
        background:
          "radial-gradient(1200px 500px at 100% -5%, #dbe7ff 0%, transparent 60%), #f7f6f2",
      }}
    >
      <section className="mx-auto w-full max-w-[1880px] px-3 py-4 sm:px-5 sm:py-6 lg:px-8 lg:py-8">
        <header className="relative overflow-hidden rounded-2xl border border-[#d8d5cd] bg-white shadow-sm">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(120deg, rgba(27,61,122,0.96) 0%, rgba(27,61,122,0.88) 42%, rgba(27,61,122,0.08) 42.2%, rgba(255,255,255,0) 100%)",
            }}
          />
          <div className="relative grid grid-cols-1 gap-5 p-4 sm:p-6 lg:grid-cols-12 lg:gap-6 lg:p-7">
            <div className="lg:col-span-7">
              <p className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                OpenGovernance Command Monitor
              </p>
              <h1
                className="mt-3 text-xl font-bold leading-tight text-white sm:text-2xl lg:text-3xl"
                style={{ fontFamily: "var(--font-display)" }}
              >
                แดชบอร์ดสาธารณะธรรมาภิบาลภาครัฐ
                <br className="hidden sm:block" />
                สำหรับการตรวจสอบคำสั่งการบริหารงานบุคคล
              </h1>
              <p className="mt-3 max-w-2xl text-sm text-white/85 sm:text-base">
                แสดงภาพรวมการรับคำสั่ง การติดตามสถานะ และตัวชี้วัดความโปร่งใส
                เพื่อสนับสนุนการตรวจสอบได้ตามหลัก Open Governance
                โดยไม่ต้องเข้าสู่ระบบ
              </p>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-[#dbe4f6] bg-[#f7f9ff] p-4">
                <p className="text-xs font-semibold tracking-wide text-primary-700">
                  GOVERNANCE BRIEF
                </p>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <BriefStat
                    label="อัตราปิดงาน"
                    value={
                      loading
                        ? "..."
                        : `${(data?.overview.completionRate ?? 0).toFixed(1)}%`
                    }
                  />
                  <BriefStat
                    label="รอเห็นชอบ"
                    value={
                      loading
                        ? "..."
                        : String(data?.overview.waitingApproval ?? 0)
                    }
                  />
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#1b3d7a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#162e5b] shadow-sm transition-all active:scale-95"
                  >
                    เข้าสู่ระบบเจ้าหน้าที่ <ArrowUpRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/dashboard"
                    className="rounded-xl border-2 border-slate-100 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-all"
                  >
                    แดชบอร์ดภายใน
                  </Link>
                  <Link
                    href="/methodology"
                    className="rounded-xl border-2 border-indigo-50 bg-indigo-50/30 px-5 py-2.5 text-sm font-semibold text-primary hover:bg-indigo-50 transition-all"
                  >
                    วิธีคำนวณตัวชี้วัด
                  </Link>
                  <button
                    onClick={handleExportPdf}
                    className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100"
                  >
                    Export PDF Snapshot
                  </button>
                  <button
                    onClick={handleExportCsv}
                    className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100"
                  >
                    Export CSV
                  </button>
                  <button
                    onClick={handleExportXlsx}
                    className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100"
                  >
                    Export XLSX
                  </button>
                  <button
                    onClick={() => setCompareMode((s) => !s)}
                    className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100"
                  >
                    {compareMode ? "ปิด Compare Mode" : "เปิด Compare Mode"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </header>

        <section className="mt-4 grid grid-cols-2 gap-3 lg:mt-6 lg:grid-cols-4 lg:gap-4">
          <ScoreCard
            title="คำสั่งทั้งหมด"
            value={loading ? "..." : String(data?.overview.totalOrders ?? 0)}
            icon={<FileText className="h-5 w-5" />}
            tone="blue"
          />
          <ScoreCard
            title="กำลังดำเนินการ"
            value={
              loading ? "..." : String(data?.overview.inProgressOrders ?? 0)
            }
            icon={<Clock3 className="h-5 w-5" />}
            tone="amber"
          />
          <ScoreCard
            title="ปิดงานสำเร็จ"
            value={
              loading ? "..." : String(data?.overview.completedOrders ?? 0)
            }
            icon={<CheckCircle2 className="h-5 w-5" />}
            tone="green"
          />
          <ScoreCard
            title="อัตราสำเร็จ"
            value={
              loading
                ? "..."
                : `${(data?.overview.completionRate ?? 0).toFixed(1)}%`
            }
            icon={<ShieldCheck className="h-5 w-5" />}
            tone="slate"
          />
        </section>

        {compareMode && data?.compare && (
          <section className="mt-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm lg:mt-5">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <h2 className="text-sm font-bold text-primary-700 sm:text-base">
                Compare Mode: เทียบกับ{data.compareTo}
              </h2>
              <p className="text-xs text-stone-500">
                ช่วงเทียบ:{" "}
                {new Date(data.compare.from).toLocaleDateString("th-TH")} -{" "}
                {new Date(data.compare.to).toLocaleDateString("th-TH")}
              </p>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-5">
              <CompareCard
                label="คำสั่งทั้งหมด"
                current={data.overview.totalOrders}
                previous={data.compare.totalOrders}
                favorableWhen="neutral"
              />
              <CompareCard
                label="ปิดงานสำเร็จ"
                current={data.overview.completedOrders}
                previous={data.compare.completedOrders}
                favorableWhen="up"
              />
              <CompareCard
                label="กำลังดำเนินการ"
                current={data.overview.inProgressOrders}
                previous={data.compare.inProgressOrders}
                favorableWhen="down"
              />
              <CompareCard
                label="รอเห็นชอบ"
                current={data.overview.waitingApproval}
                previous={data.compare.waitingApproval}
                favorableWhen="down"
              />
              <CompareCard
                label="อัตราสำเร็จ (%)"
                current={Number(data.overview.completionRate.toFixed(1))}
                previous={Number(data.compare.completionRate.toFixed(1))}
                suffix="%"
                favorableWhen="up"
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-stone-500">
              <span className="inline-flex items-center gap-1">
                <TrendingUp className="h-3.5 w-3.5 text-emerald-700" />
                สีเขียว = แนวโน้มดีขึ้น
              </span>
              <span className="inline-flex items-center gap-1">
                <TrendingDown className="h-3.5 w-3.5 text-amber-700" />
                สีส้ม = ต้องเฝ้าระวัง
              </span>
              <span className="inline-flex items-center gap-1">
                <Minus className="h-3.5 w-3.5 text-stone-500" />
                สีเทา = คงที่
              </span>
            </div>
          </section>
        )}

        <section className="mt-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5 lg:mt-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h2 className="text-base font-bold text-primary-700 sm:text-lg">
                Drill-down: รายการคำสั่งเชิงตรวจสอบ
              </h2>
              <p className="mt-1 text-xs text-stone-500 sm:text-sm">
                แสดง {drillItems.length} จาก {drillTotal} รายการ (ช่วง{" "}
                {data?.period ?? "-"})
              </p>
            </div>
            <div className="w-full lg:w-80">
              <input
                type="search"
                value={drillSearch}
                onChange={(e) => setDrillSearch(e.target.value)}
                placeholder="ค้นหาเลขที่คำสั่งหรือเรื่อง..."
                className="shadcn-input"
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {[
              { key: "all", label: "ทั้งหมด" },
              { key: "completed", label: "ปิดงานสำเร็จ" },
              { key: "in_progress", label: "กำลังดำเนินการ" },
              { key: "waiting_approval", label: "รอเห็นชอบ" },
              { key: "high_risk", label: "เสี่ยงค้างนาน" },
            ].map((seg) => (
              <button
                key={seg.key}
                onClick={() =>
                  setDrillSegment(
                    seg.key as
                      | "all"
                      | "completed"
                      | "in_progress"
                      | "waiting_approval"
                      | "high_risk",
                  )
                }
                className="rounded-xl border px-3 py-1.5 text-xs font-semibold"
                style={
                  drillSegment === seg.key
                    ? {
                        background: "#1b3d7a",
                        color: "#fff",
                        borderColor: "#1b3d7a",
                      }
                    : {
                        background: "#fff",
                        color: "#4b5563",
                        borderColor: "#d6d3cc",
                      }
                }
              >
                {seg.label}
              </button>
            ))}
          </div>

          <div className="mt-4 overflow-x-auto rounded-2xl border border-stone-200">
            <table className="w-full text-sm">
              <thead className="bg-stone-50">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-stone-500">
                    เลขที่คำสั่ง
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-stone-500">
                    เรื่อง
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-stone-500">
                    หน่วยงาน
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-stone-500">
                    สถานะ
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-stone-500">
                    เปิดมาแล้ว (วัน)
                  </th>
                </tr>
              </thead>
              <tbody>
                {drillLoading ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-3 py-8 text-center text-stone-400"
                    >
                      กำลังโหลดข้อมูล...
                    </td>
                  </tr>
                ) : drillItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-3 py-8 text-center text-stone-400"
                    >
                      ไม่พบรายการในเงื่อนไขนี้
                    </td>
                  </tr>
                ) : (
                  drillItems.map((row) => (
                    <tr key={row.id} className="border-t border-stone-100">
                      <td className="px-3 py-2 font-mono text-xs text-primary-700">
                        {row.orderCode}
                      </td>
                      <td className="px-3 py-2 max-w-[360px]">
                        <p className="line-clamp-2">{row.subject}</p>
                      </td>
                      <td className="px-3 py-2 text-xs text-stone-600">
                        {row.unitName}
                      </td>
                      <td className="px-3 py-2 text-xs text-stone-600">
                        {row.statusLabel}
                      </td>
                      <td className="px-3 py-2 text-xs font-semibold text-stone-700">
                        {row.daysOpen}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-4 grid grid-cols-1 gap-4 lg:mt-6 lg:grid-cols-12 lg:gap-5">
          <article className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5 lg:col-span-4">
            <h2 className="text-base font-bold text-primary-700 sm:text-lg">
              สัดส่วนสถานะคำสั่ง
            </h2>
            <p className="mt-1 text-xs text-stone-500 sm:text-sm">
              เรียงตามวงจรการตรวจสอบในระบบ
            </p>
            <div className="mt-4 space-y-3">
              {(data?.byStatus ?? []).map((item) => (
                <div key={item.status} className="space-y-1">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="truncate text-stone-700">
                      {item.label}
                    </span>
                    <span className="font-semibold text-primary-700">
                      {item.count}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-stone-100">
                    <div
                      className="h-2 rounded-full bg-primary-600"
                      style={{ width: `${(item.count / maxStatus) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </article>

          <article className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5 lg:col-span-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-primary-700 sm:text-lg">
                  แนวโน้มคำสั่งตามช่วงเวลา
                </h2>
                <p className="mt-1 text-xs text-stone-500 sm:text-sm">
                  จำนวนคำสั่งที่เข้าสู่ระบบ เทียบกับคำสั่งที่ปิดงานสำเร็จ (
                  {data?.period ?? "-"})
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-stone-200 bg-stone-50 p-1">
                {[
                  { key: "6m", label: "6 เดือน" },
                  { key: "12m", label: "12 เดือน" },
                  { key: "ytd", label: "YTD" },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    onClick={() => setRange(opt.key as "6m" | "12m" | "ytd")}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors"
                    style={
                      range === opt.key
                        ? { background: "#1b3d7a", color: "#fff" }
                        : { color: "#4b5563" }
                    }
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4 grid grid-cols-6 items-end gap-2 sm:gap-3">
              {(data?.monthly ?? []).map((m) => (
                <div key={m.month} className="space-y-2 text-center">
                  <div className="mx-auto flex h-36 w-full max-w-11 items-end justify-center rounded-lg bg-stone-100 sm:h-44">
                    <div className="flex w-full items-end gap-0.5 rounded-lg px-0.5 pb-0.5">
                      <div
                        className="w-1/2 rounded bg-primary-300"
                        style={{
                          height: `${(m.completed / maxMonthly) * 100}%`,
                          minHeight: m.completed > 0 ? "6px" : 0,
                        }}
                        title={`ปิดงาน ${m.completed}`}
                      />
                      <div
                        className="w-1/2 rounded bg-primary-700"
                        style={{
                          height: `${(m.total / maxMonthly) * 100}%`,
                          minHeight: m.total > 0 ? "8px" : 0,
                        }}
                        title={`รวม ${m.total}`}
                      />
                    </div>
                  </div>
                  <p className="text-xs text-stone-500">
                    {m.month}
                  </p>
                  <p className="text-[11px] font-semibold text-stone-700 sm:text-xs">
                    {m.completed}/{m.total}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-4 text-xs text-stone-500">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded bg-primary-300" />{" "}
                ปิดงานสำเร็จ
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded bg-primary-700" />{" "}
                คำสั่งทั้งหมด
              </span>
            </div>
          </article>
        </section>

        <section className="mt-4 grid grid-cols-1 gap-4 lg:mt-6 lg:grid-cols-12">
          <article className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5 lg:col-span-8">
            <h2 className="text-base font-bold text-primary-700 sm:text-lg">
              ดัชนีธรรมาภิบาลการปฏิบัติงาน
            </h2>
            <p className="mt-1 text-xs text-stone-500 sm:text-sm">
              ตัวชี้วัดเพื่อการติดตามและตรวจสอบการบริหารงานบุคคลอย่างโปร่งใส
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {(data?.metrics ?? []).map((m) => (
                <div
                  key={m.key}
                  className="rounded-2xl border border-stone-200 bg-stone-50 p-4"
                >
                  <p className="text-xs text-stone-500">{m.label}</p>
                  <p
                    className="mt-1 text-2xl font-bold text-primary-700"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    {m.value.toFixed(1)}
                    {m.unit}
                  </p>
                  <p className="mt-2 text-xs text-stone-600">{m.insight}</p>
                </div>
              ))}
            </div>
          </article>

          <aside className="rounded-2xl border border-stone-200 bg-[#0f2147] p-4 text-white shadow-sm sm:p-5 lg:col-span-4">
            <h2
              className="text-base font-bold sm:text-lg"
              style={{ fontFamily: "var(--font-display)" }}
            >
              หลักการเปิดเผยข้อมูล
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-white/85">
              <li>• เผยแพร่เฉพาะข้อมูลสรุป ไม่เปิดเผยข้อมูลส่วนบุคคลเชิงลึก</li>
              <li>• ตรวจสอบย้อนกลับกระบวนการผ่านร่องรอยสถานะ</li>
              <li>• วัดผลด้วยตัวชี้วัดเดียวกันทุกช่วงเวลา</li>
              <li>• เปิดให้ติดตามแนวโน้มการบริหารคำสั่งอย่างต่อเนื่อง</li>
            </ul>
          </aside>
        </section>

        <footer className="mt-4 px-1 text-xs text-stone-500 sm:mt-6">
          อัปเดตล่าสุด:{" "}
          {data?.updatedAt
            ? new Date(data.updatedAt).toLocaleString("th-TH")
            : "-"}{" "}
          · ข้อมูลสาธารณะสำหรับการตรวจสอบคำสั่งการบริหารงานบุคคล ·{" "}
          <Link
            href="/methodology"
            className="text-primary-700 underline-offset-2 hover:underline"
          >
            Methodology
          </Link>
        </footer>
      </section>

      <style jsx global>{`
        @media print {
          body {
            background: #ffffff !important;
          }
          a[href],
          button {
            text-decoration: none !important;
          }
        }
      `}</style>
    </main>
  );
}

function CompareCard({
  label,
  current,
  previous,
  suffix = "",
  favorableWhen = "neutral",
}: {
  label: string;
  current: number;
  previous: number;
  suffix?: string;
  favorableWhen?: "up" | "down" | "neutral";
}) {
  const delta = current - previous;
  const trend = delta > 0 ? "up" : delta < 0 ? "down" : "equal";

  const isPositive =
    favorableWhen === "up"
      ? delta > 0
      : favorableWhen === "down"
        ? delta < 0
        : delta !== 0;

  const trendColor =
    trend === "equal" ? "#6b7280" : isPositive ? "#047857" : "#b45309";

  const TrendIcon =
    trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : Minus;

  return (
    <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
      <p className="text-xs text-stone-500">{label}</p>
      <p
        className="mt-1 text-xl font-bold text-primary-700"
        style={{ fontFamily: "var(--font-display)" }}
      >
        {current}
        {suffix}
      </p>
      <p className="mt-1 text-xs" style={{ color: trendColor }}>
        <span className="inline-flex items-center gap-1">
          <TrendIcon className="h-3.5 w-3.5" />
          เทียบงวดก่อน: {delta >= 0 ? "+" : ""}
          {delta}
          {suffix}
        </span>
      </p>
    </div>
  );
}

function ScoreCard({
  title,
  value,
  icon,
  tone,
}: {
  title: string;
  value: string;
  icon: React.ReactNode;
  tone: "blue" | "amber" | "green" | "slate";
}) {
  const toneMap: Record<
    typeof tone,
    { bg: string; fg: string; border: string }
  > = {
    blue: { bg: "#eef2fb", fg: "#1b3d7a", border: "#dbe5f7" },
    amber: { bg: "#fffbeb", fg: "#b45309", border: "#fde7b2" },
    green: { bg: "#ecfdf5", fg: "#047857", border: "#b7f0d1" },
    slate: { bg: "#f8fafc", fg: "#334155", border: "#dce3ea" },
  };

  const style = toneMap[tone];

  return (
    <article
      className="rounded-2xl border p-3 sm:p-4"
      style={{ background: style.bg, borderColor: style.border }}
    >
      <div className="flex items-center justify-between">
        <p
          className="text-xs font-medium sm:text-sm"
          style={{ color: style.fg }}
        >
          {title}
        </p>
        <span style={{ color: style.fg }}>{icon}</span>
      </div>
      <p
        className="mt-3 text-2xl font-bold sm:text-3xl"
        style={{ color: style.fg, fontFamily: "var(--font-display)" }}
      >
        {value}
      </p>
    </article>
  );
}
