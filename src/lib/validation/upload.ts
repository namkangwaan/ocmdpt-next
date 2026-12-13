import { z } from "zod";
import { type ValidationResult } from "./result.ts";

export const DEFAULT_MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const EXT_MIME_MAP: Record<string, string[]> = {
  ".pdf": ["application/pdf"],
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"],
  ".png": ["image/png"],
  ".doc": ["application/msword"],
  ".docx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  ".dotx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.template",
  ],
  ".xls": ["application/vnd.ms-excel"],
  ".xlsx": [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ],
};

export function normalizeExtensions(
  allowedExts?: string[],
  accept?: string,
): string[] {
  const rawList =
    allowedExts && allowedExts.length > 0
      ? allowedExts
      : accept
        ? accept
            .split(",")
            .map((s) => s.trim())
            .filter((s) => Boolean(s) && !s.includes("/"))
        : [".pdf"];

  const normalized = rawList.map((ext) =>
    ext.startsWith(".") ? ext.toLowerCase() : `.${ext.toLowerCase()}`,
  );
  return normalized.length > 0 ? normalized : [".pdf"];
}

const uploadFileBaseSchema = z.object({
  name: z.string().min(1, "กรุณาเลือกไฟล์"),
  type: z.string(),
  size: z.number().nonnegative(),
});

export type UploadFileMetadata = z.infer<typeof uploadFileBaseSchema>;

export function validateUploadFile(
  file: UploadFileMetadata,
  options?: {
    allowedExts?: string[];
    accept?: string;
    maxSizeBytes?: number;
  },
): ValidationResult<UploadFileMetadata> {
  const base = uploadFileBaseSchema.safeParse(file);
  if (!base.success) {
    const firstError = base.error.issues[0]?.message ?? "กรุณาเลือกไฟล์";
    return {
      success: false,
      firstError,
      fieldErrors: { file: firstError },
    };
  }

  const normalizedExts = normalizeExtensions(
    options?.allowedExts,
    options?.accept,
  );
  const isPdfOnly =
    normalizedExts.length === 1 && normalizedExts[0] === ".pdf";
  const allowedMimes = normalizedExts.flatMap(
    (ext) => EXT_MIME_MAP[ext] || [],
  );
  const maxBytes = options?.maxSizeBytes ?? DEFAULT_MAX_UPLOAD_BYTES;
  const maxMb = Math.round(maxBytes / (1024 * 1024));

  const lowerName = base.data.name.toLowerCase();
  const hasAllowedExt = normalizedExts.some((ext) =>
    lowerName.endsWith(ext),
  );
  const hasAllowedMime =
    !base.data.type ||
    base.data.type === "application/octet-stream" ||
    allowedMimes.length === 0 ||
    allowedMimes.includes(base.data.type);

  if (!hasAllowedExt || !hasAllowedMime) {
    const msg = isPdfOnly
      ? "รองรับเฉพาะไฟล์ PDF เท่านั้น"
      : `รองรับเฉพาะไฟล์ ${normalizedExts
          .map((ext) => ext.replace(".", "").toUpperCase())
          .join(", ")} เท่านั้น`;
    return {
      success: false,
      firstError: msg,
      fieldErrors: { file: msg },
    };
  }

  if (base.data.size > maxBytes) {
    const msg = `ขนาดไฟล์ต้องไม่เกิน ${maxMb}MB`;
    return {
      success: false,
      firstError: msg,
      fieldErrors: { size: msg },
    };
  }

  return { success: true, data: base.data };
}
