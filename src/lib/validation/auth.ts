import { z } from "zod";
import { parseWithSchema, type ValidationResult } from "./result.ts";

/**
 * Matches Go backend `validatePasswordPolicy` in `backend/handlers/auth.go`:
 * at least 6 Unicode code points, plus uppercase, lowercase, digit, and symbol/punctuation.
 */
export const passwordPolicySchema = z.string().superRefine((password, ctx) => {
  if (Array.from(password).length < 6) {
    ctx.addIssue({
      code: "custom",
      message: "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร",
    });
    return;
  }
  if (!/\p{Lu}/u.test(password)) {
    ctx.addIssue({
      code: "custom",
      message: "ต้องมีตัวพิมพ์ใหญ่อย่างน้อย 1 ตัว",
    });
    return;
  }
  if (!/\p{Ll}/u.test(password)) {
    ctx.addIssue({
      code: "custom",
      message: "ต้องมีตัวพิมพ์เล็กอย่างน้อย 1 ตัว",
    });
    return;
  }
  if (!/\p{Nd}/u.test(password)) {
    ctx.addIssue({
      code: "custom",
      message: "ต้องมีตัวเลขอย่างน้อย 1 ตัว",
    });
    return;
  }
  if (!/[\p{P}\p{S}]/u.test(password)) {
    ctx.addIssue({
      code: "custom",
      message: "ต้องมีสัญลักษณ์อย่างน้อย 1 ตัว (เช่น !@#$)",
    });
  }
});

export const loginSchema = z.object({
  username: z.string().trim().min(1, "กรุณากรอกชื่อผู้ใช้หรืออีเมล"),
  password: z.string().min(1, "กรุณากรอกรหัสผ่าน"),
});

export function validateLogin(input: {
  username: string;
  password: string;
}): ValidationResult<{ username: string; password: string }> {
  return parseWithSchema(loginSchema, input);
}

const emailSchema = z.email("รูปแบบอีเมลไม่ถูกต้อง");

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "กรุณากรอกอีเมล")
    .pipe(emailSchema),
});

export function validateForgotPassword(input: {
  email: string;
}): ValidationResult<{ email: string }> {
  return parseWithSchema(forgotPasswordSchema, input);
}

export const forceChangePasswordSchema = z
  .object({
    oldPassword: z.string().min(1, "กรุณากรอกรหัสผ่านเดิม"),
    newPassword: passwordPolicySchema,
    confirmPassword: z.string().min(1, "กรุณายืนยันรหัสผ่านใหม่"),
  })
  .superRefine((data, ctx) => {
    if (data.newPassword !== data.confirmPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "รหัสผ่านใหม่ไม่ตรงกัน",
      });
    }
  });

export function validateForceChangePassword(input: {
  oldPassword: string;
  newPassword: string;
  confirmPassword: string;
}): ValidationResult<{
  oldPassword: string;
  newPassword: string;
  confirmPassword: string;
}> {
  return parseWithSchema(forceChangePasswordSchema, input);
}

export const profileChangePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "กรุณากรอกรหัสผ่านปัจจุบัน"),
    newPassword: passwordPolicySchema,
    confirmPassword: z.string().min(1, "กรุณายืนยันรหัสผ่านใหม่"),
  })
  .superRefine((data, ctx) => {
    if (data.newPassword !== data.confirmPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "รหัสผ่านไม่ตรงกัน",
      });
    }
  });

export function validateProfileChangePassword(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): ValidationResult<{
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}> {
  return parseWithSchema(profileChangePasswordSchema, input);
}

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(1, "ลิงก์ไม่ถูกต้องหรือหมดอายุ"),
    password: passwordPolicySchema,
    confirmPassword: z.string().min(1, "กรุณายืนยันรหัสผ่านใหม่"),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "รหัสผ่านไม่ตรงกัน",
      });
    }
  });

export function validateResetPassword(input: {
  token: string;
  password: string;
  confirmPassword: string;
}): ValidationResult<{
  token: string;
  password: string;
  confirmPassword: string;
}> {
  return parseWithSchema(resetPasswordSchema, input);
}

export const adminSetPasswordSchema = z
  .object({
    password: passwordPolicySchema,
    confirmPassword: z.string().min(1, "กรุณายืนยันรหัสผ่านใหม่"),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "รหัสผ่านไม่ตรงกัน",
      });
    }
  });

export function validateAdminSetPassword(input: {
  password: string;
  confirmPassword: string;
}): ValidationResult<{ password: string; confirmPassword: string }> {
  return parseWithSchema(adminSetPasswordSchema, input);
}

export const profileUpdateSchema = z.object({
  fullname: z.string().trim().min(1, "กรุณากรอกชื่อ-นามสกุล"),
  email: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || emailSchema.safeParse(val).success,
      "รูปแบบอีเมลไม่ถูกต้อง",
    ),
  phone: z.string().trim(),
  agencyId: z.string().optional(),
});

export function validateProfileUpdate(input: {
  fullname: string;
  email: string;
  phone: string;
  agencyId?: string;
}): ValidationResult<{
  fullname: string;
  email: string;
  phone: string;
  agencyId?: string;
}> {
  return parseWithSchema(profileUpdateSchema, input);
}

export const usernameUpdateSchema = z.object({
  username: z.string().trim().min(1, "กรุณากรอก Username"),
});

export function validateUsernameUpdate(input: {
  username: string;
}): ValidationResult<{ username: string }> {
  return parseWithSchema(usernameUpdateSchema, input);
}
