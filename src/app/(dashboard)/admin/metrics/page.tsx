"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  Cpu,
  Database,
  Gauge,
  HardDrive,
  MemoryStick,
  RefreshCw,
  Server,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface MetricsData {
  system: {
    os: string;
    arch: string;
    cpuCount: number;
    goVersion: string;
    goroutines: number;
  };
  memory: {
    alloc: number;
    totalAlloc: number;
    sys: number;
    numGC: number;
  };
  uptime: string;
}

const formatMB = (value: number) => `${value.toLocaleString()} MB`;

export default function AdminMetricsPage() {
  const [metrics, setMetrics] = useState<MetricsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchMetrics = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/admin/metrics", {
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "โหลดข้อมูลระบบไม่สำเร็จ");
      }
      setMetrics(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดข้อมูลระบบไม่สำเร็จ");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void fetchMetrics();
  }, []);

  const cards = metrics
    ? [
        {
          label: "Runtime",
          value: metrics.system.goVersion,
          detail: `${metrics.system.os}/${metrics.system.arch}`,
          icon: Server,
          tone: "bg-primary-50 text-primary border border-primary-200",
        },
        {
          label: "CPU Cores",
          value: metrics.system.cpuCount.toLocaleString(),
          detail: "logical processors",
          icon: Cpu,
          tone: "bg-primary text-white",
        },
        {
          label: "Goroutines",
          value: metrics.system.goroutines.toLocaleString(),
          detail: "active routines",
          icon: Activity,
          tone: "bg-emerald-600 text-white",
        },
        {
          label: "Garbage Collection",
          value: metrics.memory.numGC.toLocaleString(),
          detail: "completed cycles",
          icon: RefreshCw,
          tone: "bg-amber-500 text-white",
        },
      ]
    : [];

  return (
    <div className="animate-in space-y-8 pb-20">
      <div className="flex flex-col gap-6 rounded-xl bg-white border border-slate-200 p-8 text-slate-900 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-3 text-xs font-semibold text-primary">
            <Gauge className="h-4 w-4" />
            เมตริกระบบ
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">สถานะระบบ Backend</h1>
          <p className="max-w-2xl text-sm font-medium leading-relaxed text-slate-600">
            ติดตาม runtime, memory และ process health สำหรับบริการ Go API
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchMetrics(true)}
          disabled={refreshing || loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-xs font-semibold text-white transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-100 bg-white py-32 text-xs font-medium text-slate-300">
          Loading metrics...
        </div>
      ) : error ? (
        <div className="rounded-xl border border-rose-100 bg-rose-50 p-8 text-sm font-bold text-rose-700">
          {error}
        </div>
      ) : metrics ? (
        <>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
            {cards.map((card) => (
              <div key={card.label} className="rounded-xl border border-slate-100 bg-white p-6 shadow-sm">
                <div className={cn("mb-6 flex h-12 w-12 items-center justify-center rounded-lg", card.tone)}>
                  <card.icon className="h-6 w-6" />
                </div>
                <p className="text-xs font-medium text-slate-400">{card.label}</p>
                <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{card.value}</p>
                <p className="mt-1 text-xs font-medium text-slate-400">{card.detail}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
            <div className="rounded-xl border border-slate-100 bg-white p-8 shadow-sm">
              <div className="mb-8 flex items-center gap-3">
                <MemoryStick className="h-5 w-5 text-primary" />
                <h2 className="text-lg font-bold text-slate-900">Memory Snapshot</h2>
              </div>
              <div className="space-y-5">
                {[
                  ["Allocated", formatMB(metrics.memory.alloc)],
                  ["Total Allocated", formatMB(metrics.memory.totalAlloc)],
                  ["System Reserved", formatMB(metrics.memory.sys)],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between border-b border-slate-50 pb-4 last:border-0 last:pb-0">
                    <span className="text-xs font-medium text-slate-400">{label}</span>
                    <span className="font-mono text-lg font-bold text-slate-900">{value}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-100 bg-white p-8 shadow-sm">
              <div className="mb-8 flex items-center gap-3">
                <HardDrive className="h-5 w-5 text-primary" />
                <h2 className="text-lg font-bold text-slate-900">Runtime Details</h2>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-lg bg-slate-50 p-5">
                  <p className="text-xs font-medium text-slate-400">Platform</p>
                  <p className="mt-2 text-sm font-bold text-slate-900">{metrics.system.os}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-5">
                  <p className="text-xs font-medium text-slate-400">Architecture</p>
                  <p className="mt-2 text-sm font-bold text-slate-900">{metrics.system.arch}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-5 sm:col-span-2">
                  <p className="text-xs font-medium text-slate-400">Uptime</p>
                  <p className="mt-2 font-mono text-sm font-bold text-slate-900">{metrics.uptime}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50 p-6 text-sm font-semibold text-emerald-800">
            <Database className="h-5 w-5 shrink-0" />
            Metrics endpoint responded successfully.
          </div>
        </>
      ) : null}
    </div>
  );
}
