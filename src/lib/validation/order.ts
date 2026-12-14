import { z } from "zod";
import { getDocumentCategoryTerm } from "../constants/document-categories.ts";
import { isPilotRequestType } from "../constants/request-types.ts";
import { isWitthayatanaOrder } from "../constants/witthayatana.ts";
import { parseWithSchema, type ValidationResult } from "./result.ts";

export const personCountSchema = z
  .union([z.string(), z.number()])
  .transform((val, ctx) => {
    const normalized = typeof val === "string" ? val.trim() : val;
    if (normalized === "") {
      ctx.addIssue({
        code: "custom",
        message: "กรุณาระบุจำนวน (ราย) 1-999",
      });
      return z.NEVER;
    }
    const num = Number(normalized);
    if (!Number.isInteger(num) || num < 1 || num > 999) {
      ctx.addIssue({
        code: "custom",
        message: "กรุณาระบุจำนวน (ราย) 1-999",
      });
      return z.NEVER;
    }
    return num;
  });

const witthayatanaRowSchema = z.object({
  positionTitle: z.string(),
  academicStanding: z.string(),
  personCount: z.union([z.string(), z.number()]),
});

const clerkOrderSetSchema = z.object({
  orderNo: z.string(),
  orderDate: z.string(),
  positionTitle: z.string(),
  academicStanding: z.string(),
  personCount: z.union([z.string(), z.number()]),
  subject: z.string(),
  mainFileToken: z.string(),
});

const newOrderBaseSchema = z.looseObject({
  unitId: z.string(),
  affiliation: z.string(),
  documentCategory: z.string(),
  orderNo: z.string(),
  orderDate: z.string(),
  bookNoMoe: z.string().optional().default(""),
  dateMoe: z.string().optional().default(""),
  bookNoMission: z.string(),
  dateMission: z.string(),
  subject: z.string(),
  orderType: z.string(),
  orderTypeId: z.string(),
  personCount: z.union([z.string(), z.number()]),
  mainFileToken: z.string(),
  witthayatanaItems: z.array(witthayatanaRowSchema),
  clerkOrderSets: z.array(clerkOrderSetSchema).min(1, "กรุณาเพิ่มเอกสารอย่างน้อย 1 ชุด"),
});

export type NewOrderClerkSetInput = z.infer<typeof clerkOrderSetSchema>;
export type NewOrderWitthayatanaRowInput = z.infer<typeof witthayatanaRowSchema>;
export type NewOrderFormInput = z.infer<typeof newOrderBaseSchema>;

export interface NewOrderValidationContext {
  isAgency: boolean;
  userAgencyId?: string | null;
}

function isValidPersonCount(raw: string | number): boolean {
  return personCountSchema.safeParse(raw).success;
}

function validateCommonOrderRules(
  form: NewOrderFormInput,
  ctx: z.RefinementCtx,
): void {
  if (!form.unitId) {
    ctx.addIssue({
      code: "custom",
      path: ["unitId"],
      message: "กรุณาเลือกหน่วยงาน",
    });
  }
  if (!form.documentCategory) {
    ctx.addIssue({
      code: "custom",
      path: ["documentCategory"],
      message: "กรุณาเลือกรูปแบบเอกสาร / หนังสือราชการ",
    });
  }
  if (form.documentCategory === "ORDER" && !form.orderTypeId) {
    ctx.addIssue({
      code: "custom",
      path: ["orderTypeId"],
      message: "กรุณาเลือกประเภทของคำสั่ง",
    });
  }
  if (
    form.documentCategory === "REQUEST" &&
    !isPilotRequestType(form.orderType)
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["orderType"],
      message: "กรุณาเลือกประเภทคำขอ",
    });
  }
}

function validateOrderSets(
  form: NewOrderFormInput,
  ctx: z.RefinementCtx,
  requireWitthayatana: boolean,
): void {
  const docTerm = getDocumentCategoryTerm(form.documentCategory);
  form.clerkOrderSets.forEach((item, idx) => {
    if (form.documentCategory === "ORDER" && !item.orderNo.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["set", idx, "orderNo"],
        message: "กรุณากรอกเลขที่คำสั่ง",
      });
    }
    if (!z.iso.date().safeParse(item.orderDate).success) {
      ctx.addIssue({
        code: "custom",
        path: ["set", idx, "orderDate"],
        message: `กรุณาเลือกวันที่ออก${docTerm}`,
      });
    }
    if (
      requireWitthayatana &&
      (!item.positionTitle ||
        !item.academicStanding ||
        !isValidPersonCount(item.personCount))
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["set", idx, "witthayatana"],
        message: "กรุณาเลือกตำแหน่ง วิทยฐานะ และระบุจำนวนราย (1-999)",
      });
    }
    if (!requireWitthayatana && !isValidPersonCount(item.personCount)) {
      ctx.addIssue({
        code: "custom",
        path: ["set", idx, "witthayatana"],
        message: "กรุณาระบุจำนวนราย (1-999)",
      });
    }
    if (!item.subject.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["set", idx, "subject"],
        message: "กรุณาเลือกรายการเรื่อง",
      });
    }
    if (!item.mainFileToken.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["set", idx, "mainFileToken"],
        message: "กรุณาอัปโหลดเอกสารหลัก (PDF หรือรูปภาพ)",
      });
    }
  });
}

const clerkNewOrderSchema = newOrderBaseSchema.superRefine((form, ctx) => {
  const showWitthayatanaFields = isWitthayatanaOrder(
    form.documentCategory,
    form.orderType,
  );

  if (!form.affiliation) {
    ctx.addIssue({
      code: "custom",
      path: ["affiliation"],
      message: "กรุณาเลือกสังกัด",
    });
  }

  validateCommonOrderRules(form, ctx);
  validateOrderSets(form, ctx, showWitthayatanaFields);

  if (!form.bookNoMission.trim()) {
    ctx.addIssue({
      code: "custom",
      path: ["bookNoMission"],
      message: "กรุณากรอกเลขรับ ภต.",
    });
  }
  if (!form.dateMission) {
    ctx.addIssue({
      code: "custom",
      path: ["dateMission"],
      message: "กรุณาเลือกวันที่รับ ภต.",
    });
  }
});

const agencyNewOrderSchema = newOrderBaseSchema.superRefine((form, ctx) => {
  const showWitthayatanaFields = isWitthayatanaOrder(
    form.documentCategory,
    form.orderType,
  );

  if (!form.bookNoMoe.trim()) {
    ctx.addIssue({
      code: "custom",
      path: ["bookNoMoe"],
      message: "กรุณากรอกเลขที่ / วันที่ (หนังสือนำส่ง)",
    });
  }
  if (!form.dateMoe) {
    ctx.addIssue({
      code: "custom",
      path: ["dateMoe"],
      message: "กรุณาเลือกวันที่หนังสือส่ง",
    });
  }

  validateCommonOrderRules(form, ctx);
  validateOrderSets(form, ctx, showWitthayatanaFields);
});

export function validateNewOrder(
  input: NewOrderFormInput,
  context: NewOrderValidationContext,
): ValidationResult<NewOrderFormInput> {
  const effectiveUnitId = context.isAgency
    ? context.userAgencyId || input.unitId
    : input.unitId;
  const normalizedInput: NewOrderFormInput =
    effectiveUnitId === input.unitId
      ? input
      : { ...input, unitId: effectiveUnitId };

  return parseWithSchema(
    context.isAgency ? agencyNewOrderSchema : clerkNewOrderSchema,
    normalizedInput,
  );
}

const clerkDraftSchema = z
  .object({
    subject: z.string(),
    unitId: z.string(),
  })
  .refine((val) => Boolean(val.subject.trim() || val.unitId.trim()), {
    message: "กรุณาระบุชื่อเรื่องหรือหน่วยงานก่อนบันทึกร่าง",
  });

export function validateClerkDraft(input: {
  subject: string;
  unitId: string;
}): ValidationResult<{ subject: string; unitId: string }> {
  return parseWithSchema(clerkDraftSchema, input);
}

export interface AgencyOrderEditInput {
  documentCategory: string;
  orderNo: string;
  orderDate: string;
  subject: string;
  orderType: string;
  mainFileToken: string;
  witthayatanaItems: NewOrderWitthayatanaRowInput[];
}

export interface ValidatedAgencyOrderEdit {
  orderNo: string;
  orderDate: string;
  subject: string;
  orderType: string;
  mainFileToken: string;
  isWitthayatana: boolean;
  witthayatanaPayload: Array<{
    positionTitle: string;
    academicStanding: string;
    personCount: number;
  }>;
}

const agencyOrderEditSchema = z
  .object({
    documentCategory: z.string(),
    orderNo: z.string(),
    orderDate: z.string(),
    subject: z.string(),
    orderType: z.string(),
    mainFileToken: z.string(),
    witthayatanaItems: z.array(witthayatanaRowSchema),
  })
  .superRefine((form, ctx) => {
    const docTerm = getDocumentCategoryTerm(form.documentCategory);
    if (!form.subject.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["subject"],
        message: `กรุณากรอกชื่อเรื่อง${docTerm}`,
      });
    }
    if (!form.orderDate) {
      ctx.addIssue({
        code: "custom",
        path: ["orderDate"],
        message: `กรุณาเลือกวันที่ออก${docTerm}`,
      });
    }
    if (form.documentCategory === "ORDER" && !form.orderNo.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["orderNo"],
        message: `กรุณากรอกเลขที่${docTerm}`,
      });
    }
    if (
      form.documentCategory === "REQUEST" &&
      !isPilotRequestType(form.orderType)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["orderType"],
        message: "กรุณาเลือกประเภทคำขอ",
      });
    }
    if (!form.mainFileToken) {
      ctx.addIssue({
        code: "custom",
        path: ["mainFileToken"],
        message: `กรุณาอัปโหลดไฟล์${docTerm}หลัก (PDF หรือรูปภาพ)`,
      });
    }
    if (isWitthayatanaOrder(form.documentCategory, form.orderType)) {
      const hasInvalid =
        form.witthayatanaItems.length === 0 ||
        form.witthayatanaItems.some(
          (r) =>
            !r.positionTitle ||
            !r.academicStanding ||
            !isValidPersonCount(r.personCount),
        );
      if (hasInvalid) {
        ctx.addIssue({
          code: "custom",
          path: ["witthayatanaItems"],
          message:
            "กรุณาเลือกตำแหน่ง วิทยฐานะ และระบุจำนวนราย (1-999) ให้ครบทุกแถว",
        });
      }
    }
  })
  .transform((form): ValidatedAgencyOrderEdit => {
    const isWitthayatana = isWitthayatanaOrder(
      form.documentCategory,
      form.orderType,
    );
    const witthayatanaPayload = isWitthayatana
      ? form.witthayatanaItems.map((r) => ({
        positionTitle: r.positionTitle,
        academicStanding: r.academicStanding,
        personCount: Number(r.personCount) || 0,
      }))
      : [];
    return {
      orderNo: form.orderNo.trim(),
      orderDate: form.orderDate,
      subject: form.subject.trim(),
      orderType: form.orderType,
      mainFileToken: form.mainFileToken,
      isWitthayatana,
      witthayatanaPayload,
    };
  });

export function validateAgencyOrderEdit(
  input: AgencyOrderEditInput,
): ValidationResult<ValidatedAgencyOrderEdit> {
  return parseWithSchema(agencyOrderEditSchema, input);
}

export const receiveOrderSchema = z
  .object({
    bookNoOtepc: z.string().optional().default(""),
    bookNoMission: z
      .string()
      .trim()
      .min(1, "กรุณาระบุเลขรับ ภต. และลงวันที่ (รับ ภต.)"),
    dateMission: z
      .string()
      .trim()
      .min(1, "กรุณาระบุเลขรับ ภต. และลงวันที่ (รับ ภต.)"),
    note: z.string().optional().default(""),
    receiveBatch: z.boolean().optional().default(true),
  })
  .transform((v) => ({
    bookNoOtepc: v.bookNoOtepc.trim() || undefined,
    bookNoMission: v.bookNoMission,
    dateMission: v.dateMission,
    note: v.note.trim() || undefined,
    receiveBatch: v.receiveBatch,
  }));

export function validateReceiveOrder(input: {
  bookNoOtepc?: string;
  bookNoMission: string;
  dateMission: string;
  note?: string;
  receiveBatch?: boolean;
}): ValidationResult<{
  bookNoOtepc: string | undefined;
  bookNoMission: string;
  dateMission: string;
  note: string | undefined;
  receiveBatch: boolean;
}> {
  return parseWithSchema(receiveOrderSchema, input);
}

export const createInfoRequestSchema = z.object({
  requestNote: z
    .string()
    .trim()
    .min(1, "กรุณากรอกความประสงค์และข้อพิจารณาตามหลักฐานเอกสาร"),
  evidenceRef: z.string().trim().optional().default(""),
});

export function validateCreateInfoRequest(input: {
  requestNote: string;
  evidenceRef?: string;
}): ValidationResult<{ requestNote: string; evidenceRef: string }> {
  return parseWithSchema(createInfoRequestSchema, input);
}

export const reviewInfoRequestSchema = z
  .object({
    decision: z.enum(["APPROVE", "REJECT"]),
    reviewNote: z.string().trim().default(""),
  })
  .superRefine((val, ctx) => {
    if (val.decision === "REJECT" && !val.reviewNote) {
      ctx.addIssue({
        code: "custom",
        path: ["reviewNote"],
        message: "กรุณาระบุสาเหตุการไม่อนุมัติ (Reject) ก่อนยืนยัน",
      });
    }
  });

export function validateReviewInfoRequest(input: {
  decision: "APPROVE" | "REJECT";
  reviewNote: string;
}): ValidationResult<{ decision: "APPROVE" | "REJECT"; reviewNote: string }> {
  return parseWithSchema(reviewInfoRequestSchema, input);
}

export const respondInfoRequestSchema = z.object({
  responseNote: z
    .string()
    .trim()
    .min(1, "กรุณากรอกคำชี้แจงหรือเหตุผลตอบกลับเจ้าหน้าที่ ก.ค.ศ."),
  attachmentTokens: z.array(z.string()).default([]),
});

export function validateRespondInfoRequest(input: {
  responseNote: string;
  attachmentTokens: string[];
}): ValidationResult<{ responseNote: string; attachmentTokens: string[] }> {
  return parseWithSchema(respondInfoRequestSchema, input);
}
