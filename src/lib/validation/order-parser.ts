import { z } from "zod";

const finiteNumberSchema = z
  .union([z.number(), z.string()])
  .transform((v) => {
    if (typeof v === "number") return v;
    const trimmed = v.trim();
    if (!trimmed) return Number.NaN;
    return Number(trimmed);
  })
  .pipe(z.number().finite())
  .optional()
  .catch(undefined);

const optionalStringSchema = z.string().optional().catch(undefined);

export const witthayatanaItemDataSchema = z.looseObject({
  positionTitle: optionalStringSchema,
  academicStanding: optionalStringSchema,
  personCount: finiteNumberSchema,
});

export type WitthayatanaItemData = z.infer<typeof witthayatanaItemDataSchema>;

export const parsedOrderDataSchema = z.looseObject({
  documentCategoryLabel: optionalStringSchema,
  orderNo: optionalStringSchema,
  orderDate: optionalStringSchema,
  orderYear: optionalStringSchema,
  orderType: optionalStringSchema,
  orderTypeId: optionalStringSchema,
  positionTitle: optionalStringSchema,
  academicStanding: optionalStringSchema,
  criteriaCircular: optionalStringSchema,
  personCount: finiteNumberSchema,
  witthayatanaItems: z
    .array(witthayatanaItemDataSchema)
    .optional()
    .catch(undefined),
  bookNoMoe: optionalStringSchema,
  dateMoe: optionalStringSchema,
  bookNoOtepc: optionalStringSchema,
  dateOtepc: optionalStringSchema,
  bookNoMission: optionalStringSchema,
  dateMission: optionalStringSchema,
  attachmentTokens: z.array(z.string()).optional().catch(undefined),
});

export type ParsedOrderData = z.infer<typeof parsedOrderDataSchema>;

export function parseOrderData(raw?: string | null): ParsedOrderData {
  if (!raw) return {};
  try {
    const rawJson: unknown = JSON.parse(raw);
    const result = parsedOrderDataSchema.safeParse(rawJson);
    return result.success ? result.data : {};
  } catch {
    return {};
  }
}

const witthayatanaArraySchema = z.array(witthayatanaItemDataSchema);

function normalizeWitthayatanaItem(
  item: WitthayatanaItemData,
): WitthayatanaItemData {
  return {
    positionTitle: item.positionTitle ?? "",
    academicStanding: item.academicStanding ?? "",
    personCount: item.personCount ?? 1,
  };
}

export function parseWitthayatanaItems(
  witthayatanaDetails?: string | null,
  parsedData?: ParsedOrderData,
): WitthayatanaItemData[] {
  if (witthayatanaDetails) {
    try {
      const rawArr: unknown = JSON.parse(witthayatanaDetails);
      const parsedArr = witthayatanaArraySchema.safeParse(rawArr);
      if (parsedArr.success && parsedArr.data.length > 0) {
        return parsedArr.data.map(normalizeWitthayatanaItem);
      }
    } catch {
      // ignore malformed JSON
    }
  }

  if (
    Array.isArray(parsedData?.witthayatanaItems) &&
    parsedData.witthayatanaItems.length > 0
  ) {
    return parsedData.witthayatanaItems.map(normalizeWitthayatanaItem);
  }

  if (parsedData?.positionTitle || parsedData?.academicStanding) {
    return [normalizeWitthayatanaItem(parsedData)];
  }

  return [];
}

export function getOtherAttachmentTokens(
  mainFileToken?: string | null,
  attachmentTokens?: string[] | null,
  parsed?: ParsedOrderData,
): string[] {
  const seen = new Set<string>();
  const main = mainFileToken?.trim() || "";
  const result: string[] = [];

  const pushToken = (raw: unknown) => {
    if (typeof raw !== "string") return;
    const token = raw.trim();
    if (!token || token === main || seen.has(token)) return;
    seen.add(token);
    result.push(token);
  };

  if (Array.isArray(attachmentTokens)) {
    for (const token of attachmentTokens) pushToken(token);
  }
  if (Array.isArray(parsed?.attachmentTokens)) {
    for (const token of parsed.attachmentTokens) pushToken(token);
  }

  return result;
}
