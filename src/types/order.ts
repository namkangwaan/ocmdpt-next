import type { DocumentCategory, OrderStatus, OrderType } from "./enums";

export type { DocumentCategory, OrderStatus, OrderType };

export interface CreateOrderRequest {
  unitId: string;
  documentCategory: DocumentCategory;
  orderNo?: string;
  orderDate: string;
  bookNoMoe?: string;
  dateMoe?: string;
  bookNoOtepc?: string;
  dateOtepc?: string;
  bookNoMission: string;
  dateMission: string;
  subject: string;
  orderType?: OrderType;
  orderTypeId?: string;
}

export interface StatusHistory {
  id: string;
  orderId: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  changedBy: string;
  changedAt: string;
  note: string | null;
}

export interface OrderListItem {
  id: string;
  orderCode: string;
  unitId: string;
  unitName?: string;
  unit: { unitName: string; shortName?: string; groupId: string | null };
  documentCategory?: DocumentCategory;
  orderNo?: string;
  orderDate?: string | null;
  bookNoMoe?: string | null;
  dateMoe?: string | null;
  orderType?: OrderType;
  subject: string;
  status: OrderStatus;
  data?: string | null;
  statusHistory?: Array<{
    toStatus: OrderStatus | "ASSIGNED" | (string & {});
    createdAt?: string;
    changedAt?: string;
  }>;
  slaStatus?: string;
  dueDate?: string | null;
  assignedTo: { id: string; fullname: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderDetail extends OrderListItem {
  bookNoMoe: string | null;
  dateMoe: string | null;
  bookNoOtepc: string | null;
  dateOtepc: string | null;
  bookNoMission: string;
  dateMission: string;
  orderType: OrderType;
  headAssignedBy: { id: string; fullname: string } | null;
  createdBy: { id: string; fullname: string } | null;
  statusHistory: StatusHistory[];
}

export interface AssignTaskRequest {
  orderId: string;
  staffId: string;
}

export interface UpdateStatusRequest {
  status: OrderStatus;
  note?: string;
}
