import type { Role } from "@/types/enums";
import {
  Bell,
  HardDrive,
  Settings,
  Shield,
  ShieldCheck,
  TableProperties,
  type LucideIcon,
} from "lucide-react";

export interface SettingsNavItem {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
  color: string;
  roles: Role[];
}

export const SETTINGS_NAV_ITEMS: SettingsNavItem[] = [
  {
    href: "/admin/settings/general",
    label: "ตั้งค่าทั่วไป",
    description: "ชื่อระบบ, ชื่อหน่วยงาน และปีงบประมาณ",
    icon: Settings,
    color: "bg-indigo-50 text-indigo-600",
    roles: ["ADMIN"],
  },
  {
    href: "/admin/settings/base-data",
    label: "ตั้งค่าข้อมูลพื้นฐาน",
    description: "จัดการประเภทคำสั่ง และข้อมูลอ้างอิงพื้นฐานของระบบ",
    icon: TableProperties,
    color: "bg-rose-50 text-rose-600",
    roles: ["ADMIN"],
  },
  {
    href: "/admin/settings/permissions",
    label: "ตั้งค่าเมนูการใช้งาน",
    description: "กำหนดว่าบทบาทใดบ้างที่สามารถเห็นเมนูใน Sidebar",
    icon: ShieldCheck,
    color: "bg-amber-50 text-amber-600",
    roles: ["ADMIN"],
  },
  {
    href: "/admin/settings/security",
    label: "ความปลอดภัย",
    description: "กำหนดเวลา Session และการยืนยันตัวตน",
    icon: Shield,
    color: "bg-emerald-50 text-emerald-600",
    roles: ["ADMIN"],
  },
  {
    href: "/admin/settings/notifications",
    label: "การแจ้งเตือน Email",
    description: "ตั้งค่า SMTP และระบบการส่งเมลแจ้งเตือน",
    icon: Bell,
    color: "bg-sky-50 text-sky-600",
    roles: ["ADMIN"],
  },
  {
    href: "/admin/settings/orphan-files",
    label: "จัดการไฟล์ค้าง / ลบไฟล์รายไตรมาส",
    description: "ตรวจสอบและลบไฟล์ที่ไม่ได้เชื่อมโยงกับคำสั่งออกจากเซิร์ฟเวอร์",
    icon: HardDrive,
    color: "bg-amber-50 text-amber-700",
    roles: ["ADMIN"],
  },
];
