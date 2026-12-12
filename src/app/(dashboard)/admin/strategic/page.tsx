"use client";

import { useEffect, useState } from "react";
import { 
  AlertTriangle, 
  MapPin, Clock, ArrowUpRight, 
  Activity, Target, ShieldCheck,
  Calendar, Download, Award
} from "lucide-react";
import { cn } from "@/lib/utils";
import dynamic from "next/dynamic";

const ResponsiveContainer = dynamic(() => import("recharts").then(mod => mod.ResponsiveContainer), { ssr: false });
const AreaChart = dynamic(() => import("recharts").then(mod => mod.AreaChart), { ssr: false });
const Area = dynamic(() => import("recharts").then(mod => mod.Area), { ssr: false });
const XAxis = dynamic(() => import("recharts").then(mod => mod.XAxis), { ssr: false });
const YAxis = dynamic(() => import("recharts").then(mod => mod.YAxis), { ssr: false });
const CartesianGrid = dynamic(() => import("recharts").then(mod => mod.CartesianGrid), { ssr: false });
const Tooltip = dynamic(() => import("recharts").then(mod => mod.Tooltip), { ssr: false });
const BarChart = dynamic(() => import("recharts").then(mod => mod.BarChart), { ssr: false });
const Bar = dynamic(() => import("recharts").then(mod => mod.Bar), { ssr: false });
const Cell = dynamic(() => import("recharts").then(mod => mod.Cell), { ssr: false });

interface Bottleneck {
  group_name: string;
  avg_days: number;
}

interface TopRevision {
  unit_name: string;
  revision_count: number;
}

interface StrategicData {
  bottlenecks: Bottleneck[];
  topRevisions: TopRevision[];
}

const SkeletonChart = () => (
  <div className="h-64 bg-slate-100 rounded-xl animate-pulse" />
);

export default function StrategicDashboard() {
  const [data, setData] = useState<StrategicData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/analytics/strategic")
      .then(r => r.json())
      .then(res => {
        if (res.success) setData(res.data);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-40 gap-6">
        <div className="relative">
          <div className="w-20 h-20 border-4 border-primary/10 border-t-primary rounded-full animate-spin" />
          <ShieldCheck className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 text-primary" />
        </div>
        <p className="text-sm font-semibold text-slate-400 animate-pulse">กำลังประมวลผลข้อมูลยุทธศาสตร์...</p>
      </div>
    );
  }

  return (
    <div className="space-y-10 pb-20 max-w-[1600px] mx-auto overflow-hidden">
      {/* Header: Executive Command Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-8 bg-white border border-slate-200 rounded-2xl p-10 text-slate-900 shadow-sm relative overflow-hidden animate-stagger stagger-1">
        <div className="absolute top-0 right-0 w-1/2 h-full bg-primary-50/70 skew-x-12 -mr-20" aria-hidden="true" />
        <div className="relative z-10 space-y-2">
          <div className="flex items-center gap-3 mb-2">
            <span className="px-3 py-1 bg-primary-50 text-primary rounded-full text-xs font-semibold border border-primary-200">
              Live Monitoring
            </span>
            <span className="text-slate-500 text-xs font-medium flex items-center gap-1">
              <Calendar className="w-3 h-3" aria-hidden="true" /> ประจำปีงบประมาณ 2567
            </span>
          </div>
          <h1 className="text-4xl font-bold font-display tracking-tight text-slate-900 leading-tight">
            ระบบกำกับติดตาม <br/>ยุทธศาสตร์การบริหารงานบุคคล
          </h1>
          <p className="text-slate-600 text-sm font-medium max-w-md">
            สรุปผลการดำเนินงานเชิงลึกเพื่อการตัดสินใจเชิงบริหาร สำหรับผู้บริหารระดับสูง สำนักงาน ก.ค.ศ.
          </p>
        </div>

        <div className="relative z-10 flex gap-4">
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6">
            <p className="text-xs font-semibold text-primary mb-1">Efficiency Rate</p>
            <p className="text-3xl font-bold font-mono text-slate-900">94.2%</p>
            <div className="flex items-center gap-1 text-emerald-600 text-xs font-medium mt-1">
              <ArrowUpRight className="w-3 h-3" aria-hidden="true" /> +2.4% vs Last Year
            </div>
          </div>
          <button className="h-fit px-8 py-4 bg-primary text-white rounded-lg font-semibold text-xs hover:bg-primary-700 shadow-sm transition-colors active:scale-95 flex items-center gap-2">
            <Download className="w-4 h-4" aria-hidden="true" /> ส่งออกรายงานฉบับสมบูรณ์
          </button>
        </div>
      </div>

      {/* Primary KPI Scorecards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 animate-stagger stagger-2">
        {[
          { label: "คำสั่งที่ดำเนินการเสร็จสิ้น", value: "1,284", icon: Award, color: "primary", trend: "+12%" },
          { label: "ระยะเวลาเฉลี่ย (วัน)", value: "8.4", icon: Clock, color: "warning", trend: "-1.2 วัน" },
          { label: "หน่วยงานที่ส่งเรื่อง", value: "245", icon: MapPin, color: "info", trend: "Active" },
          { label: "รายการที่ต้องแก้ไข (Revision)", value: "42", icon: AlertTriangle, color: "danger", trend: "High Priority" },
        ].map((kpi, idx) => (
          <div key={idx} className="glass-card p-8 group relative hover:translate-y-[-4px]">
            <div className={cn(
              "w-14 h-14 rounded-lg flex items-center justify-center mb-6 shadow-sm group-hover:scale-110 transition-transform",
              kpi.color === "primary" ? "bg-primary text-white shadow-primary/20" :
              kpi.color === "warning" ? "bg-warning text-white shadow-warning/20" :
              kpi.color === "info" ? "bg-info text-white shadow-info/20" :
              "bg-danger text-white shadow-danger/20"
            )} aria-hidden="true">
              <kpi.icon className="w-7 h-7" />
            </div>
            <p className="text-4xl font-bold text-slate-900 font-mono tracking-tighter mb-1">{kpi.value}</p>
            <p className="text-xs font-medium text-slate-400 mb-4">{kpi.label}</p>
            <div className="flex items-center justify-between text-xs font-medium border-t border-slate-50 pt-4">
              <span className="text-slate-400">Growth Monitor</span>
              <span className={cn(
                "px-2 py-0.5 rounded-full",
                idx === 3 ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600"
              )}>{kpi.trend}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Strategic Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-stagger stagger-3">
        {/* Bottleneck Analysis (7/12) */}
        <div className="lg:col-span-7 glass-card p-10">
          <div className="flex items-center justify-between mb-10">
            <div>
              <h3 className="text-xl font-bold text-slate-900 tracking-tight">วิเคราะห์จุดติดขัด (Bottleneck Analysis)</h3>
              <p className="text-slate-400 text-xs font-medium mt-1">Average processing days per task group</p>
            </div>
            <div className="flex items-center gap-2 px-4 py-2 bg-slate-50 rounded-xl border border-slate-100">
              <Clock className="w-4 h-4 text-warning" aria-hidden="true" />
              <span className="text-xs font-medium text-slate-600">Alert: Over 10 Days</span>
            </div>
          </div>

          <div className="h-[400px] min-h-0">
            {!data ? (
              <SkeletonChart />
            ) : (
              <ResponsiveContainer width="100%" height="100%" minHeight={0}>
                <BarChart 
                  data={data.bottlenecks || []} 
                  layout="vertical"
                  margin={{ left: 40, right: 40 }}
                >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis type="number" hide />
                <YAxis 
                  dataKey="group_name" 
                  type="category" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 12, fontWeight: 700, fill: '#1b3d7a' }}
                  width={150}
                />
                <Tooltip 
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: '24px', border: 'none', boxShadow: '0 20px 50px rgba(0,0,0,0.1)', padding: '20px' }}
                />
                <Bar 
                  dataKey="avg_days" 
                  radius={[0, 12, 12, 0]} 
                  barSize={32}
                >
                  {(data?.bottlenecks || []).map((entry: Bottleneck, index: number) => (
                    <Cell key={`cell-${index}`} fill={entry.avg_days > 10 ? '#ef4444' : '#1b3d7a'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Issue Distribution (5/12) */}
        <div className="lg:col-span-5 glass-card p-10 bg-white text-slate-900 border border-slate-200 shadow-sm">
          <div className="flex items-center gap-4 mb-10">
            <div className="w-12 h-12 bg-primary-50 border border-primary-200 rounded-lg flex items-center justify-center shadow-sm" aria-hidden="true">
              <AlertTriangle className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900 tracking-tight">หน่วยงานที่มีการแก้ไขบ่อยที่สุด</h3>
              <p className="text-slate-500 text-xs font-medium mt-1">Quality Control Monitoring</p>
            </div>
          </div>

          <div className="space-y-6">
            {data?.topRevisions?.map((unit: TopRevision, idx: number) => (
              <div key={idx} className="space-y-2 group cursor-default">
                <div className="flex justify-between items-end">
                  <span className="text-sm font-semibold text-slate-700 group-hover:text-slate-900 transition-colors">{unit.unit_name}</span>
                  <span className="text-xs font-semibold text-rose-600 font-mono">{unit.revision_count} ครั้ง</span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-rose-500 to-rose-400 rounded-full transition-all duration-1000" 
                    style={{ width: `${(unit.revision_count / (data.topRevisions[0]?.revision_count || 1)) * 100}%` }} 
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-12 p-6 bg-slate-50 rounded-xl border border-slate-200">
            <div className="flex items-start gap-4">
              <div className="mt-1 p-2 bg-rose-50 border border-rose-200 rounded-lg text-rose-600" aria-hidden="true">
                <Target className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-primary mb-1">Recommendation</p>
                <p className="text-xs text-slate-600 leading-relaxed font-medium">
                  พิจารณาจัดอบรมการจัดทำเอกสารให้กับหน่วยงาน 3 ลำดับแรก เพื่อลดอัตราการแก้ไขและประหยัดเวลาในการตรวจสอบ
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Global Activity Pulse */}
      <div className="bg-white rounded-2xl p-10 border border-slate-100 shadow-sm relative overflow-hidden animate-stagger stagger-4">
        <div className="flex items-center gap-4 mb-10">
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-lg flex items-center justify-center shadow-sm" aria-hidden="true">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-slate-900 tracking-tight">ภาพรวมการส่งเรื่องรายเดือน (Trend Analysis)</h3>
            <p className="text-slate-400 text-xs font-medium mt-1">Monthly Workload Volatility</p>
          </div>
        </div>

        <div className="h-[300px] min-h-0">
          <ResponsiveContainer width="100%" height="100%" minHeight={0}>
            <AreaChart data={[
              { name: "ม.ค.", val: 120 }, { name: "ก.พ.", val: 150 }, { name: "มี.ค.", val: 180 },
              { name: "เม.ย.", val: 140 }, { name: "พ.ค.", val: 210 }, { name: "มิ.ย.", val: 250 },
              { name: "ก.ค.", val: 230 }, { name: "ส.ค.", val: 280 }, { name: "ก.ย.", val: 320 },
            ]}>
              <defs>
                <linearGradient id="colorVal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1b3d7a" stopOpacity={0.1}/>
                  <stop offset="95%" stopColor="#1b3d7a" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 700, fill: '#94a3b8' }} />
              <YAxis hide />
              <Tooltip />
              <Area 
                type="monotone" 
                dataKey="val" 
                stroke="#1b3d7a" 
                strokeWidth={4}
                fillOpacity={1} 
                fill="url(#colorVal)" 
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
