import type { OrderStatus } from "@/types/enums";

export const STATUS_LABELS: Record<OrderStatus, string> = {
  DRAFT: "รอลงทะเบียนรับ/บันทึกร่าง",
  RECEIVED: "รับเรื่อง",
  AUDITING: "อยู่ระหว่างตรวจสอบข้อมูล",
  AUDIT_FINISHED: "เสร็จสิ้นการตรวจสอบข้อมูล",
  REQUESTING_INFO: "อยู่ระหว่างขอข้อมูล",
  INFO_RECEIVED: "เสร็จสิ้นการขอข้อมูล",
  WAITING_APPROVAL: "ขอความเห็นชอบและรอประชุม",
  PROPOSED: "เสนอ อ.ก.ค.ศ. แล้ว",
};

export const STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  DRAFT: ["RECEIVED"],
  RECEIVED: ["AUDITING"],
  AUDITING: ["AUDIT_FINISHED"],
  AUDIT_FINISHED: ["REQUESTING_INFO"],
  REQUESTING_INFO: ["INFO_RECEIVED"],
  INFO_RECEIVED: ["WAITING_APPROVAL"],
  WAITING_APPROVAL: ["PROPOSED"],
  PROPOSED: [],
};

export const STATUS_COLORS: Record<OrderStatus, string> = {
  DRAFT: "slate",
  RECEIVED: "slate",
  AUDITING: "blue",
  AUDIT_FINISHED: "cyan",
  REQUESTING_INFO: "amber",
  INFO_RECEIVED: "yellow",
  WAITING_APPROVAL: "orange",
  PROPOSED: "emerald",
};

export function isValidTransition(from: OrderStatus, to: OrderStatus): boolean {
  return STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}
