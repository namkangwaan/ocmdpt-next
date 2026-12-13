"use client";

import Link from "next/link";
import { BookOpen, ClipboardCheck, FileText, LayoutDashboard, Plus, Settings, Users } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/Card";
import { useAuthStore } from "@/stores/auth-store";

const ROLE_GUIDES = [
  {
    role: "น้องธุรการ (CLERK)",
    icon: Plus,
    href: "/orders/new",
    summary: "ลงทะเบียนรับคำสั่งใหม่ แนบไฟล์ PDF หลัก และตรวจสอบความครบถ้วนก่อนส่งเข้าคิวมอบหมาย",
  },
  {
    role: "หัวหน้ากลุ่ม (HEAD)",
    icon: ClipboardCheck,
    href: "/assignments",
    summary: "ตรวจคิวงานใหม่ มอบหมายงานให้เจ้าหน้าที่ในกลุ่มงาน ติดตามงานใกล้ครบกำหนด (SLA) และอนุมัติผลตรวจ",
  },
  {
    role: "เจ้าหน้าที่ (STAFF)",
    icon: FileText,
    href: "/tasks",
    summary: "ตรวจสอบรายละเอียดคำสั่ง บันทึกผลการตรวจ ขอข้อมูลเพิ่มเติมจากหน่วยงาน และส่งรอความเห็นชอบ",
  },
  {
    role: "ผู้อำนวยการ (DIRECTOR)",
    icon: LayoutDashboard,
    href: "/reports/summary",
    summary: "ติดตามภาพรวมข้ามกลุ่มงาน สถิติแยกตามประเภทคำสั่ง และรายงานความคืบหน้าสำหรับผู้บริหาร",
  },
  {
    role: "ผู้ดูแลระบบ (ADMIN)",
    icon: Settings,
    href: "/admin/settings",
    summary: "จัดการผู้ใช้ กลุ่มงาน หน่วยงาน สิทธิ์เมนู การตั้งค่า SLA บันทึกการใช้งาน (Audit Log) และตั้งค่าระบบ",
  },
];

export default function DocsPage() {
  const { user } = useAuthStore();

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="คู่มือการใช้งานระบบ"
        description={`คำแนะนำการใช้งานระบบ oCMD Platform แยกตามบทบาทหน้าที่ (บัญชีปัจจุบัน: ${user?.fullname ?? user?.username ?? "-"})`}
      />

      <Card>
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-primary-200 bg-primary-50 text-primary">
            <BookOpen size={18} aria-hidden />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-ink">ลำดับขั้นตอนงานหลัก (Pipeline 7 ขั้น)</h2>
            <p className="text-sm text-muted-foreground">
              (1) รับเรื่อง → (2) กำลังตรวจ → (3) ตรวจเสร็จ → (4) ขอข้อมูลเพิ่ม → (5) ได้ข้อมูลแล้ว → (6) รออนุมัติ → (7) เสนอ อ.ก.ค.ศ.
            </p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {ROLE_GUIDES.map((guide) => {
          const Icon = guide.icon;
          return (
            <Card key={guide.role} className="flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-8 w-8 place-items-center rounded-md bg-secondary text-ink">
                    <Icon size={16} aria-hidden />
                  </span>
                  <h3 className="text-base font-semibold text-ink">{guide.role}</h3>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">{guide.summary}</p>
              </div>
              <div>
                <Link
                  href={guide.href}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-accent-teal hover:underline"
                >
                  <Users size={14} aria-hidden />
                  ไปยังหน้างานที่เกี่ยวข้อง
                </Link>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
