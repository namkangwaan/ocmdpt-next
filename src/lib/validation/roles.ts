import { z } from "zod";

export const VALID_ROLES = [
  "ADMIN",
  "DIRECTOR",
  "HEAD",
  "STAFF",
  "CLERK",
  "AGENCY",
] as const;

export const roleEnumSchema = z.enum(VALID_ROLES, {
  message: "บทบาทหน้าที่ไม่ถูกต้อง",
});
