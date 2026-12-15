import { z } from "zod";
import { parseWithSchema, type ValidationResult } from "./result.ts";
import { roleEnumSchema } from "./roles.ts";

const emailSchema = z.email("รูปแบบอีเมลไม่ถูกต้อง");

export const groupFormSchema = z.object({
  groupName: z
    .string()
    .trim()
    .min(1, "กรุณากรอกชื่อกลุ่มผู้ใช้งาน")
    .max(100, "ชื่อกลุ่มต้องไม่เกิน 100 ตัวอักษร"),
  description: z
    .string()
    .trim()
    .max(500, "คำอธิบายต้องไม่เกิน 500 ตัวอักษร"),
});

export function validateGroupForm(input: {
  groupName: string;
  description: string;
}): ValidationResult<{ groupName: string; description: string }> {
  return parseWithSchema(groupFormSchema, input);
}

export const agencyFormSchema = z.object({
  unitName: z
    .string()
    .trim()
    .min(1, "กรุณากรอกชื่อหน่วยงาน")
    .max(255, "ชื่อหน่วยงานต้องไม่เกิน 255 ตัวอักษร"),
  affiliationCode: z
    .string()
    .trim()
    .min(1, "กรุณากรอกรหัสหน่วยงาน")
    .max(50, "รหัสหน่วยงานต้องไม่เกิน 50 ตัวอักษร"),
  shortName: z
    .string()
    .trim()
    .min(1, "กรุณากรอกชื่อย่อหน่วยงาน")
    .max(100, "ชื่อย่อต้องไม่เกิน 100 ตัวอักษร"),
  groupId: z.string().trim().min(1, "กรุณาเลือกกลุ่มที่รับผิดชอบ"),
});

export function validateAgencyForm(input: {
  unitName: string;
  affiliationCode: string;
  shortName: string;
  groupId: string;
}): ValidationResult<{
  unitName: string;
  affiliationCode: string;
  shortName: string;
  groupId: string;
}> {
  return parseWithSchema(agencyFormSchema, input);
}

const daysValidSchema = z
  .number({ message: "กรุณาระบุจำนวนวันเป็นจำนวนเต็ม" })
  .int("กรุณาระบุจำนวนวันเป็นจำนวนเต็ม")
  .min(1, "จำนวนวันต้องอยู่ระหว่าง 1 - 3650 วัน")
  .max(3650, "จำนวนวันต้องอยู่ระหว่าง 1 - 3650 วัน");

export const apiClientCreateSchema = z.object({
  name: z.string().trim().min(1, "กรุณากรอกชื่อแอปพลิเคชันเชื่อมต่อ"),
  description: z.string().trim(),
  daysValid: daysValidSchema,
});

export function validateApiClientCreate(input: {
  name: string;
  description: string;
  daysValid: number;
}): ValidationResult<{ name: string; description: string; daysValid: number }> {
  return parseWithSchema(apiClientCreateSchema, input);
}

export const apiClientUpdateSchema = z.object({
  name: z.string().trim().min(1, "กรุณากรอกชื่อแอปพลิเคชันเชื่อมต่อ"),
  description: z.string().trim(),
});

export function validateApiClientUpdate(input: {
  name: string;
  description: string;
}): ValidationResult<{ name: string; description: string }> {
  return parseWithSchema(apiClientUpdateSchema, input);
}

export const apiClientRenewSchema = z.object({
  daysValid: daysValidSchema,
});

export function validateApiClientRenew(input: {
  daysValid: number;
}): ValidationResult<{ daysValid: number }> {
  return parseWithSchema(apiClientRenewSchema, input);
}

const templateTypeSchema = z.enum(["ORDER", "LETTER", "CERT"], {
  message: "ประเภทรูปแบบเอกสารไม่ถูกต้อง",
});

export const templateCreateSchema = z.object({
  name: z.string().trim().min(1, "กรุณากรอกชื่อเทมเพลต"),
  type: templateTypeSchema,
  description: z.string().trim(),
  fileToken: z.string().trim().min(1, "กรุณาอัปโหลดไฟล์ต้นแบบเทมเพลต"),
});

export function validateTemplateCreate(input: {
  name: string;
  type: string;
  description: string;
  fileToken: string;
}): ValidationResult<z.infer<typeof templateCreateSchema>> {
  return parseWithSchema(templateCreateSchema, input);
}

export const templateUpdateSchema = z.object({
  name: z.string().trim().min(1, "กรุณากรอกชื่อเทมเพลต"),
  type: templateTypeSchema,
  description: z.string().trim(),
  fileToken: z.string().trim().optional(),
});

export function validateTemplateUpdate(input: {
  name: string;
  type: string;
  description: string;
  fileToken?: string;
}): ValidationResult<z.infer<typeof templateUpdateSchema>> {
  return parseWithSchema(templateUpdateSchema, input);
}

export const orderTypeFormSchema = z.object({
  typeName: z.string().trim().min(1, "กรุณากรอกชื่อประเภทคำสั่ง"),
  description: z.string().trim(),
});

export function validateOrderTypeForm(input: {
  typeName: string;
  description: string;
}): ValidationResult<z.infer<typeof orderTypeFormSchema>> {
  return parseWithSchema(orderTypeFormSchema, input);
}

export const masterItemFormSchema = z.object({
  name: z.string().trim().min(1, "กรุณากรอกชื่อรายการ"),
  orderTypeName: z.string().trim(),
  defaultPosition: z.string().trim(),
  defaultStanding: z.string().trim(),
  sortOrder: z
    .number({ message: "กรุณาระบุลำดับการแสดงผลเป็นจำนวนเต็ม" })
    .int("กรุณาระบุลำดับการแสดงผลเป็นจำนวนเต็ม")
    .min(0, "ลำดับการแสดงผลต้องไม่น้อยกว่า 0"),
  isActive: z.boolean(),
});

export function validateMasterItemForm(input: {
  name: string;
  orderTypeName: string;
  defaultPosition: string;
  defaultStanding: string;
  sortOrder: number;
  isActive: boolean;
}): ValidationResult<z.infer<typeof masterItemFormSchema>> {
  return parseWithSchema(masterItemFormSchema, input);
}

const GROUP_REQUIRED_ROLES = new Set(["HEAD", "STAFF", "CLERK"]);

const userBaseFields = {
  fullname: z.string().trim().min(1, "กรุณากรอกชื่อ-นามสกุลจริง"),
  role: roleEnumSchema,
  email: z
    .string()
    .trim()
    .min(1, "กรุณากรอกอีเมลสำหรับรับแจ้งเตือน")
    .pipe(emailSchema),
  phone: z.string().trim(),
  groupId: z.string().trim(),
  isActive: z.boolean(),
  mustChangePassword: z.boolean(),
};

function enforceGroupForRole(
  data: { role: string; groupId: string },
  ctx: z.RefinementCtx,
): void {
  if (GROUP_REQUIRED_ROLES.has(data.role) && !data.groupId) {
    ctx.addIssue({
      code: "custom",
      path: ["groupId"],
      message: "กรุณาเลือกกลุ่มงาน",
    });
  }
}

export const userCreateSchema = z
  .object({
    username: z.string().trim().min(1, "กรุณากรอกชื่อผู้ใช้ (Username)"),
    ...userBaseFields,
  })
  .superRefine(enforceGroupForRole)
  .transform((data) => ({
    ...data,
    groupId: data.role === "AGENCY" ? "" : data.groupId,
  }));

export const userEditSchema = z
  .object({
    username: z.string().trim(),
    ...userBaseFields,
  })
  .superRefine(enforceGroupForRole)
  .transform((data) => ({
    ...data,
    groupId: data.role === "AGENCY" ? "" : data.groupId,
  }));

export type ValidatedUserForm = z.infer<typeof userEditSchema>;

export interface UserFormInput {
  username: string;
  fullname: string;
  role: string;
  email: string;
  phone: string;
  groupId: string;
  isActive: boolean;
  mustChangePassword: boolean;
}

export function validateUserForm(
  input: UserFormInput,
  options: { isEdit: boolean },
): ValidationResult<ValidatedUserForm> {
  return parseWithSchema(
    options.isEdit ? userEditSchema : userCreateSchema,
    input,
  );
}

const IMPORT_GROUP_PLACEHOLDER =
  "ระบุ ID กลุ่ม หรือเว้นว่างสำหรับ ADMIN/DIRECTOR";

export interface NormalizedImportUser {
  username: string;
  fullname: string;
  role: z.infer<typeof roleEnumSchema>;
  email: string;
  phone: string;
  groupId: string;
  isActive: true;
}

const toTrimmedString = (v: string | number | null | undefined) =>
  v == null ? "" : String(v).trim();

const optionalCellSchema = z
  .union([z.string(), z.number()])
  .nullish()
  .transform(toTrimmedString);

const importUserRowSchema = z
  .looseObject({
    "ชื่อผู้ใช้ (Username)": optionalCellSchema,
    "ชื่อ-นามสกุล (Fullname)": optionalCellSchema,
    "บทบาท (Role)": optionalCellSchema.transform((v) => v.toUpperCase()),
    "อีเมล (Email)": optionalCellSchema,
    "เบอร์โทรศัพท์ (Phone)": optionalCellSchema,
    "ID กลุ่มงาน (GroupId)": optionalCellSchema.transform((v) =>
      v === IMPORT_GROUP_PLACEHOLDER ? "" : v,
    ),
  })
  .superRefine((row, ctx) => {
    if (!row["ชื่อผู้ใช้ (Username)"]) {
      ctx.addIssue({
        code: "custom",
        path: ["username"],
        message: "ไม่มีชื่อผู้ใช้ (Username)",
      });
    }
    if (!row["ชื่อ-นามสกุล (Fullname)"]) {
      ctx.addIssue({
        code: "custom",
        path: ["fullname"],
        message: "ไม่มีชื่อ-นามสกุล (Fullname)",
      });
    }
    if (!roleEnumSchema.safeParse(row["บทบาท (Role)"]).success) {
      ctx.addIssue({
        code: "custom",
        path: ["role"],
        message: "บทบาท (Role) ไม่ถูกต้อง",
      });
    }
    if (!emailSchema.safeParse(row["อีเมล (Email)"]).success) {
      ctx.addIssue({
        code: "custom",
        path: ["email"],
        message: "อีเมลไม่ถูกต้อง",
      });
    }
    if (
      (row["บทบาท (Role)"] === "HEAD" || row["บทบาท (Role)"] === "STAFF") &&
      !row["ID กลุ่มงาน (GroupId)"]
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["groupId"],
        message: "HEAD และ STAFF จำเป็นต้องระบุ ID กลุ่มงาน",
      });
    }
  })
  .transform(
    (row): NormalizedImportUser => ({
      username: row["ชื่อผู้ใช้ (Username)"],
      fullname: row["ชื่อ-นามสกุล (Fullname)"],
      role: roleEnumSchema.parse(row["บทบาท (Role)"]),
      email: row["อีเมล (Email)"],
      phone: row["เบอร์โทรศัพท์ (Phone)"],
      groupId:
        row["บทบาท (Role)"] === "AGENCY" ? "" : row["ID กลุ่มงาน (GroupId)"],
      isActive: true,
    }),
  );

export function validateImportUserRow(
  row: unknown,
): ValidationResult<NormalizedImportUser> {
  return parseWithSchema(importUserRowSchema, row);
}
