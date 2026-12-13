import type { DocumentCategory } from "../../types/enums.ts";

export interface DocumentCategoryOption {
  id?: string;
  code: DocumentCategory;
  name: string;
  description?: string;
}

export const DEFAULT_DOCUMENT_CATEGORIES: DocumentCategoryOption[] = [
  {
    code: "ORDER",
    name: "คำสั่ง",
    description: "คำสั่งการบริหารงานบุคคลทุกประเภท",
  },
  {
    code: "REQUEST",
    name: "คำขอฯ",
    description: "คำขอโอน, บรรจุกลับ, แก้ไขวันเดือนปีเกิด, คำขอหารือ",
  },
  {
    code: "MEETING_MINUTES",
    name: "รายงานการประชุม",
    description: "อ.ก.ค.ศ. เขตพื้นที่การศึกษา / ศธจ. / ส่วนราชการ / หน่วยงานการศึกษา",
  },
  {
    code: "OTHER",
    name: "อื่น ๆ",
    description: "หนังสือราชการหรือเอกสารอื่น ๆ ที่เกี่ยวข้อง",
  },
];

export function getDocumentCategoryTerm(
  category?: string | null,
  categories?: ReadonlyArray<{ code: string; name: string }>,
): string {
  const code = (category ?? "").trim().toUpperCase() || "ORDER";
  if (code === "ORDER") return "คำสั่ง";
  if (code === "REQUEST") return "คำขอ";
  if (code === "MEETING_MINUTES") return "รายงานการประชุม";
  if (code === "OTHER") return "เอกสาร";

  const matched = categories?.find((c) => c.code.toUpperCase() === code)?.name?.trim();
  if (matched) {
    const cleaned = matched.replace(/ฯ+$/, "").trim();
    return cleaned || "เอกสาร";
  }
  return "เอกสาร";
}
