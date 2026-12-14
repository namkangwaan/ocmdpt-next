"use client";

import Link from "next/link";
import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuthStore } from "@/stores/auth-store";
import { useToast } from "@/hooks/use-toast";
import {
  ClipboardCheck, UserCheck, User,
  Layers, Clock, Search, ChevronRight,
  ShieldCheck, CheckCircle2,
  AlertCircle, History, X, Loader2
} from "lucide-react";
import { cn } from "@/lib/utils";

interface AssignableOrder {
  id: string;
  orderCode: string;
  unitId?: string;
  unitName?: string;
  unit?: { id: string; unitName: string; shortName?: string };
  subject: string;
  createdAt: string;
  status: string;
}

interface StaffAgencyMapping {
  userId: string;
  agencyId: string;
}

interface StaffStat {
  userId: string;
  fullname: string;
  role: string;
  stats: {
    ASSIGNED: number;
    AUDITING: number;
    FINISHED: number;
  }
}

interface PendingInfoRequestSummary {
  id: string;
  orderId: string;
  requestNote: string;
  createdAt: string;
  order?: { id: string; orderCode: string; unit?: { unitName: string } | null } | null;
  requestedBy?: { fullname: string } | null;
}

export default function AssignmentsPage() {
  const { user } = useAuthStore();
  const { success, error } = useToast();
  const [orders, setOrders] = useState<AssignableOrder[]>([]);
  const [pendingInfoRequests, setPendingInfoRequests] = useState<PendingInfoRequestSummary[]>([]);
  const [staffStats, setStaffStats] = useState<StaffStat[]>([]);
  const [staffAgencies, setStaffAgencies] = useState<StaffAgencyMapping[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [assigning, setAssigning] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const fetchData = useCallback(async () => {
    if (!user?.groupId) { setLoading(false); return; }

    try {
      const [ordersRes, statsRes, mappingRes, infoReqRes] = await Promise.all([
        fetch("/api/tasks/unassigned", { credentials: "include" }),
        fetch(`/api/users/group-stats?groupId=${user.groupId}`, { credentials: "include" }),
        fetch(`/api/staff-agencies?groupId=${user.groupId}`, { credentials: "include" }),
        fetch("/api/info-requests/pending", { credentials: "include" }),
      ]);

      const [ordersData, statsData, mappingData, infoReqData] = await Promise.all([
        ordersRes.json(),
        statsRes.json(),
        mappingRes.json(),
        infoReqRes.json(),
      ]);

      if (ordersData.success) {
        setOrders(ordersData.data);
        const target = new URLSearchParams(window.location.search).get("orderId");
        if (target) {
          if (ordersData.data.some((order: AssignableOrder) => order.id === target)) {
            setSelectedOrderId(target);
          } else {
            error("ไม่พบงานในคิว", "รายการอาจได้รับมอบหมายแล้ว");
          }
          window.history.replaceState(null, "", "/assignments");
        }
      }
      if (statsData.success) setStaffStats(statsData.data);
      if (mappingData.success) setStaffAgencies(mappingData.data || []);
      if (infoReqData.success) {
        setPendingInfoRequests(Array.isArray(infoReqData.data) ? infoReqData.data : []);
      }
    } catch {
      error("โหลดข้อมูลไม่สำเร็จ", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setLoading(false);
    }
  }, [user?.groupId, error]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleAssign = async (staffId: string) => {
    if (!selectedOrderId) return;
    setAssigning(true);

    try {
      const res = await fetch("/api/tasks/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
        body: JSON.stringify({ orderId: selectedOrderId, staffId }),
      });
      const data = await res.json();

      if (data.success) {
        success("มอบหมายงานสำเร็จ", "เจ้าหน้าที่ได้รับแจ้งเตือนและสามารถกดรับงานได้ทันที");
        setSelectedOrderId(null);
        fetchData();
      } else {
        error("มอบหมายไม่สำเร็จ", data.message);
        // 409: the order changed since this list loaded; reload and clear the stale selection.
        if (res.status === 409) {
          setSelectedOrderId(null);
          fetchData();
        }
      }
    } catch {
      error("เกิดข้อผิดพลาด", "ไม่สามารถติดต่อเซิร์ฟเวอร์ได้");
    } finally {
      setAssigning(false);
    }
  };

  const filteredOrders = useMemo(() => {
    return orders.filter(o =>
      o.orderCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.subject.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [orders, searchTerm]);

  const selectedOrder = useMemo(() => orders.find(o => o.id === selectedOrderId), [orders, selectedOrderId]);

  const matchedStaffIds = useMemo(() => {
    const agencyId = selectedOrder?.unit?.id || selectedOrder?.unitId;
    if (!agencyId) return new Set<string>();
    return new Set(
      staffAgencies.filter(m => m.agencyId === agencyId).map(m => m.userId)
    );
  }, [selectedOrder, staffAgencies]);

  const sortedStaffStats = useMemo(() => {
    if (matchedStaffIds.size === 0) return staffStats;
    return [...staffStats].sort((a, b) => {
      const aMatch = matchedStaffIds.has(a.userId) ? 1 : 0;
      const bMatch = matchedStaffIds.has(b.userId) ? 1 : 0;
      return bMatch - aMatch;
    });
  }, [staffStats, matchedStaffIds]);

  return (
    <div className="animate-in space-y-8 pb-20">
      {/* Header Area */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-primary-50 text-primary border border-primary-200 rounded-2xl flex items-center justify-center shadow-sm">
            <ClipboardCheck className="w-7 h-7" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-primary tracking-tight leading-none mb-1">มอบหมายภารกิจ</h1>
            <p className="text-slate-500 text-sm font-medium">
              ศูนย์ควบคุมการกระจายงานและติดตามประสิทธิภาพภายในกลุ่ม
            </p>
          </div>
        </div>

        <div className="bg-white px-6 py-3 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <div>
            <p className="text-xs font-semibold text-slate-500 leading-none mb-1">สังกัดกลุ่มงาน</p>
            <p className="text-sm font-bold text-slate-800 leading-none">{user?.groupName || "—"}</p>
          </div>
        </div>
      </div>

      {/* HEAD Approval Queue for Pending Info Requests */}
      {pendingInfoRequests.length > 0 && (
        <section className="rounded-2xl border border-amber-300 bg-amber-50 p-6 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 text-amber-900">
              <AlertCircle className="w-5 h-5 text-amber-700 shrink-0" aria-hidden="true" />
              <h2 className="text-base font-bold">
                คำขอข้อมูลเพิ่มเติมจากเจ้าหน้าที่รออนุมัติ ({pendingInfoRequests.length} รายการ)
              </h2>
            </div>
            <span className="text-xs font-semibold text-amber-800">
              กดพิจารณาเพื่ออนุมัติส่งแจ้งหน่วยงานหรือไม่อนุมัติพร้อมระบุเหตุผล
            </span>
          </div>
          <div className="space-y-2.5">
            {pendingInfoRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white p-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-primary">
                      {req.order?.orderCode || req.orderId}
                    </span>
                    <span className="text-slate-600 font-semibold">
                      {req.order?.unit?.unitName || "หน่วยงาน"}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600">
                      ผู้ขอ: {req.requestedBy?.fullname || "เจ้าหน้าที่"}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800 line-clamp-2">{req.requestNote}</p>
                </div>
                <Link
                  href={`/orders/${req.orderId}#info-request`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-700 transition-colors shrink-0"
                >
                  พิจารณาอนุมัติ / ไม่อนุมัติ
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Staff Workload Dashboard */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {staffStats.map((staff) => (
          <div key={staff.userId} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-primary-200 transition-colors group">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary-50 text-primary border border-primary-200 rounded-xl flex items-center justify-center transition-colors">
                  <User className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{staff.fullname}</p>
                  <p className="text-xs font-medium text-slate-500">{staff.role}</p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-4">
              <div className="text-center">
                <p className="text-sm font-bold text-amber-600">{staff.stats.ASSIGNED}</p>
                <p className="text-xs font-medium text-slate-500 mt-0.5">รอรับ</p>
              </div>
              <div className="text-center">
                <p className="text-sm font-bold text-primary">{staff.stats.AUDITING}</p>
                <p className="text-xs font-medium text-slate-500 mt-0.5">กำลังทำ</p>
              </div>
              <div className="text-center">
                <p className="text-sm font-bold text-emerald-600">{staff.stats.FINISHED}</p>
                <p className="text-xs font-medium text-slate-500 mt-0.5">สำเร็จ</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Pending Orders */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5 border-b border-slate-200 bg-slate-50">
              <div>
                <h3 className="text-lg font-bold text-primary flex items-center gap-2.5 tracking-tight">
                  <Layers className="w-5 h-5 text-primary" aria-hidden="true" /> รายการใหม่รอมอบหมาย
                </h3>
                <p className="text-slate-500 text-xs font-semibold mt-1">รายการรอมอบหมาย ({orders.length})</p>
              </div>
              <div className="relative">
                <input
                  type="text"
                  placeholder="ค้นหาเลขที่หรือชื่อเรื่อง..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="h-10 bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 rounded-xl py-2 pl-10 pr-4 text-xs font-medium focus:border-primary focus:ring-2 focus:ring-primary-100 w-52 transition-all focus:w-64 outline-none"
                />
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              </div>
            </div>

            <div className="p-5 space-y-3 max-h-[600px] overflow-y-auto no-scrollbar">
            {loading ? (
              <div className="py-20 text-center">
                <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-primary" aria-hidden="true" />
                <p className="text-xs font-bold text-slate-500">เชื่อมต่อฐานข้อมูล...</p>
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="py-20 text-center space-y-4">
                <div className="w-20 h-20 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <p className="text-slate-800 font-bold">ไม่มีรายการค้างมอบหมาย</p>
                  <p className="text-slate-500 text-xs font-medium">ไม่มีรายการคำสั่งใหม่ในขณะนี้</p>
                </div>
              </div>
            ) : (
              filteredOrders.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  aria-pressed={selectedOrderId === order.id}
                  onClick={() => setSelectedOrderId(order.id)}
                  className={cn(
                    "w-full text-left p-5 rounded-2xl border-2 transition-colors cursor-pointer group",
                    selectedOrderId === order.id
                      ? "bg-primary-50 border-primary ring-2 ring-primary-200 hover:bg-primary-100"
                      : "bg-white border-slate-200 hover:bg-slate-50 hover:border-primary-200"
                  )}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-2 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={cn(
                          "px-2.5 py-0.5 rounded-md text-xs font-bold font-mono",
                          selectedOrderId === order.id ? "bg-primary text-white" : "bg-primary-50 text-primary border border-primary-200"
                        )}>
                          {order.orderCode}
                        </span>
                        <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" /> {new Date(order.createdAt).toLocaleDateString("th-TH")}
                        </span>
                      </div>
                      <h4 className={cn(
                        "text-base font-bold leading-snug line-clamp-2",
                        selectedOrderId === order.id ? "text-primary" : "text-slate-900"
                      )}>{order.subject}</h4>
                      <p className="text-xs font-semibold text-slate-500 truncate">
                        {order.unit?.shortName || order.unit?.unitName || order.unitName || "—"}
                      </p>
                    </div>
                    <div className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all",
                      selectedOrderId === order.id ? "bg-primary text-white rotate-90" : "bg-slate-100 text-slate-400 group-hover:text-primary"
                    )}>
                      <ChevronRight className="w-5 h-5" aria-hidden="true" />
                    </div>
                  </div>
                </button>
              ))
            )}
            </div>
          </div>
        </div>

        {/* Right Column: Staff Assignment */}
        <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-8">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-200 bg-slate-50">
              <h3 className="text-lg font-bold text-primary tracking-tight">ระบุเจ้าหน้าที่รับผิดชอบ</h3>
              <p className="text-slate-500 text-xs font-semibold">เลือกเจ้าหน้าที่ภายในกลุ่มงาน</p>
            </div>
            
            <div className="p-6">
              {selectedOrderId ? (
                <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
                  <div className="p-4 bg-primary-50 rounded-2xl border border-primary-200 flex items-start gap-3">
                    <div className="w-9 h-9 bg-white rounded-xl flex items-center justify-center shrink-0 border border-primary-200">
                      <AlertCircle className="w-5 h-5 text-primary" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-primary mb-1">กำลังดำเนินการมอบหมาย:</p>
                      <p className="text-sm font-bold text-slate-900 line-clamp-2 leading-tight">{selectedOrder?.subject}</p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <span className="text-xs font-bold text-slate-500 px-1 block">เจ้าหน้าที่ภายในกลุ่ม</span>
                    <div className="space-y-2">
                      {sortedStaffStats.map((s) => {
                        const totalWork = s.stats.ASSIGNED + s.stats.AUDITING;
                        const isHighLoad = totalWork > 5;
                        const isMatched = matchedStaffIds.has(s.userId);
                        
                        return (
                          <button
                            key={s.userId}
                            type="button"
                            disabled={assigning}
                            onClick={() => handleAssign(s.userId)}
                            className={cn(
                              "w-full flex items-center justify-between p-4 bg-white hover:bg-primary-50 border rounded-2xl transition-colors group hover:border-primary-200 shadow-sm",
                              isMatched ? "border-emerald-300 bg-emerald-50/40" : "border-slate-200"
                            )}
                          >
                            <div className="flex items-center gap-3.5">
                              <div className="w-11 h-11 bg-slate-50 rounded-xl flex items-center justify-center text-slate-500 group-hover:bg-primary group-hover:text-white transition-colors">
                                <User className="w-5 h-5" aria-hidden="true" />
                              </div>
                              <div className="text-left">
                                <p className="text-sm font-bold text-slate-900 leading-none group-hover:text-primary transition-colors">{s.fullname}</p>
                                <div className="flex items-center flex-wrap gap-2 mt-1.5">
                                  <span className="text-xs font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded">{s.role}</span>
                                  {isMatched && <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded">ผู้รับผิดชอบหน่วยงานนี้</span>}
                                  {isHighLoad && <span className="text-xs font-semibold text-rose-600 flex items-center gap-0.5"><AlertCircle className="w-3.5 h-3.5" aria-hidden="true" /> ภาระงานสูง</span>}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-3">
                              <div className="text-right">
                                <p className={cn("text-base font-bold leading-none", isHighLoad ? "text-rose-600" : "text-primary")}>{totalWork}</p>
                                <p className="text-xs font-medium text-slate-500 mt-0.5">รายการ</p>
                              </div>
                              <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 group-hover:bg-primary group-hover:text-white transition-colors">
                                <UserCheck className="w-4 h-4" aria-hidden="true" />
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedOrderId(null)}
                    className="w-full py-3 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:text-primary hover:border-primary-200 font-bold text-xs tracking-wider transition-colors flex items-center justify-center gap-2"
                  >
                    <X className="w-4 h-4" aria-hidden="true" /> ยกเลิกการเลือก
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-20 text-center gap-5 text-slate-400 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                  <div className="w-16 h-16 bg-white rounded-2xl border border-slate-200 shadow-sm flex items-center justify-center">
                    <ShieldCheck className="w-8 h-8 text-primary" aria-hidden="true" />
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-base font-bold text-slate-700">พร้อมมอบหมายภารกิจ</p>
                    <p className="text-xs font-medium text-slate-500 max-w-[220px] leading-relaxed mx-auto">เลือกรายการคำสั่งเพื่อเริ่มขั้นตอนการทำงาน</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Audit History Hint */}
          <div className="bg-primary-50 rounded-2xl p-6 border border-primary-200 text-slate-800 shadow-sm">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center border border-primary-200">
                  <History className="w-5 h-5 text-primary" aria-hidden="true" />
                </div>
                <h4 className="font-bold text-sm text-primary">ระบบตรวจสอบประวัติ</h4>
              </div>
              <p className="text-slate-600 text-xs leading-relaxed font-medium">
                ทุกการมอบหมายจะถูกบันทึกลงในระบบติดตามสถานะแบบเรียลไทม์ เพื่อความโปร่งใสและตรวจสอบได้ในทุกขั้นตอนการดำเนินงาน
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
