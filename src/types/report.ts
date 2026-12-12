import type { OrderStatus, OrderType } from "./enums";

export type { OrderStatus, OrderType };

export interface ProgressReportFilters {
  groupId?: string;
  staffId?: string;
  status?: OrderStatus;
  from?: string;
  to?: string;
  search?: string;
}

export interface ProgressOrderRow {
  id: string;
  orderCode: string;
  subject: string;
  unitName: string;
  groupName: string;
  status: OrderStatus;
  statusLabel: string;
  assigneeName: string | null;
  createdAt: string;
  daysElapsed: number;
  statusHistory: {
    id: string;
    fromStatus: OrderStatus | null;
    toStatus: OrderStatus;
    changedAt: string;
    note: string | null;
  }[];
}

export interface SummaryFilters {
  period: "monthly" | "quarterly" | "yearly";
  year?: number;
  month?: number;
  quarter?: number;
}

export interface GroupStat {
  groupId: string;
  groupName: string;
  count: number;
}

export interface SummaryData {
  label: string;
  from: string;
  to: string;
  total: number;
  byStatus: Record<string, number>;
  byGroup: GroupStat[];
  byType: Record<string, number>;
}
