export const THAI_MONTHS = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน",
  "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม",
  "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];

export const THAI_MONTHS_SHORT = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.",
  "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.",
  "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];

export const THAI_DAYS_SHORT = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

export interface ThaiDateParts {
  year: number;
  month: number;
  day: number;
}

export function toBE(year: number) {
  return year + 543;
}

export function parseISO(iso: string): ThaiDateParts | null {
  if (!iso) return null;
  const match = iso.split("T")[0].match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  return { year: +match[1], month: +match[2] - 1, day: +match[3] };
}

export function toISO(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

export function firstWeekday(year: number, month: number) {
  return new Date(year, month, 1).getDay();
}

export function formatThaiDate(iso: string | null | undefined, options?: { long?: boolean }): string {
  if (!iso) return "-";
  const parsed = parseISO(iso);
  if (!parsed) return iso;
  const month = options?.long ? THAI_MONTHS[parsed.month] : THAI_MONTHS_SHORT[parsed.month];
  return `${parsed.day} ${month} ${toBE(parsed.year)}`;
}

/** Formats ISO timestamp as e.g. "6 ธ.ค. 2569 01:05 น." in Asia/Bangkok. */
export function formatThaiDateTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return formatThaiDate(iso);

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  const day = Number(get("day"));
  const monthIdx = Number(get("month")) - 1;
  const year = Number(get("year"));
  const hour = get("hour");
  const minute = get("minute");

  if (!day || monthIdx < 0 || monthIdx > 11 || !year) {
    return formatThaiDate(iso);
  }
  return `${day} ${THAI_MONTHS_SHORT[monthIdx]} ${toBE(year)} ${hour}:${minute} น.`;
}
