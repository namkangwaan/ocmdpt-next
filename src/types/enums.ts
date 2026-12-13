// Shared enums — match Go backend models exactly

export type Role = "ADMIN" | "DIRECTOR" | "HEAD" | "STAFF" | "CLERK" | "AGENCY";

export type OrderStatus =
  | "DRAFT"
  | "RECEIVED"
  | "AUDITING"
  | "AUDIT_FINISHED"
  | "REQUESTING_INFO"
  | "INFO_RECEIVED"
  | "WAITING_APPROVAL"
  | "PROPOSED";

export type DocumentCategory =
  | "ORDER"
  | "REQUEST"
  | "MEETING_MINUTES"
  | "OTHER"
  | (string & {});

export type OrderType = string;
