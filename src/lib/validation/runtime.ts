import { z } from "zod";

export const wsMessageSchema = z.object({
  event: z.string().min(1),
  payload: z.unknown().optional(),
});

export type ParsedWsMessage = z.infer<typeof wsMessageSchema>;

export function parseWsMessage(raw: unknown): ParsedWsMessage | null {
  if (typeof raw !== "string") return null;
  try {
    const parsedJson: unknown = JSON.parse(raw);
    const result = wsMessageSchema.safeParse(parsedJson);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

const stringArraySchema = z.array(z.string());

export function parseStringArrayJson(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const parsedJson: unknown = JSON.parse(raw);
    const result = stringArraySchema.safeParse(parsedJson);
    return result.success ? result.data : [];
  } catch {
    return [];
  }
}

export const pdfAnnotationBoxSchema = z.looseObject({
  x: z.number().finite(),
  y: z.number().finite(),
  w: z.number().finite().optional(),
  h: z.number().finite().optional(),
});

export type PdfAnnotationBox = z.infer<typeof pdfAnnotationBoxSchema>;

export function parsePdfAnnotationBox(
  raw?: string | null,
): PdfAnnotationBox | null {
  if (!raw) return null;
  try {
    const parsedJson: unknown = JSON.parse(raw);
    const result = pdfAnnotationBoxSchema.safeParse(parsedJson);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
