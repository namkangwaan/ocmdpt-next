/**
 * ปีงบประมาณไทย: ต.ค. ปีก่อน → ก.ย. ปีปัจจุบัน
 * Q1: ต.ค. - ธ.ค.
 * Q2: ม.ค. - มี.ค.
 * Q3: เม.ย. - มิ.ย.
 * Q4: ก.ค. - ก.ย.
 */

export type FiscalQuarter = "Q1" | "Q2" | "Q3" | "Q4";

export const QUARTER_LABELS: Record<FiscalQuarter, string> = {
  Q1: "ไตรมาส 1 (ต.ค. - ธ.ค.)",
  Q2: "ไตรมาส 2 (ม.ค. - มี.ค.)",
  Q3: "ไตรมาส 3 (เม.ย. - มิ.ย.)",
  Q4: "ไตรมาส 4 (ก.ค. - ก.ย.)",
};

export function getFiscalYear(date: Date): number {
  const month = date.getMonth(); // 0-based
  const year = date.getFullYear();
  // ต.ค. (9) เป็นต้นไปจัดเป็นปีงบประมาณถัดไป
  const fiscalYearCE = month >= 9 ? year + 1 : year;
  return fiscalYearCE + 543; // แปลงเป็น พ.ศ.
}

export function getFiscalQuarter(date: Date): FiscalQuarter {
  const month = date.getMonth();
  if (month >= 9 && month <= 11) return "Q1"; // ต.ค. - ธ.ค.
  if (month >= 0 && month <= 2) return "Q2";  // ม.ค. - มี.ค.
  if (month >= 3 && month <= 5) return "Q3";  // เม.ย. - มิ.ย.
  return "Q4";                                  // ก.ค. - ก.ย.
}

export function getFiscalYearRange(fiscalYearBE: number): { start: Date; end: Date } {
  const yearCE = fiscalYearBE - 543;
  return {
    start: new Date(yearCE - 1, 9, 1),  // 1 ต.ค. ปีก่อน
    end: new Date(yearCE, 8, 30, 23, 59, 59, 999), // 30 ก.ย. ปีปัจจุบัน
  };
}

export function getFiscalQuarterRange(
  fiscalYearBE: number,
  quarter: FiscalQuarter
): { start: Date; end: Date } {
  const yearCE = fiscalYearBE - 543;
  switch (quarter) {
    case "Q1":
      return {
        start: new Date(yearCE - 1, 9, 1),   // 1 ต.ค.
        end: new Date(yearCE - 1, 11, 31, 23, 59, 59, 999), // 31 ธ.ค.
      };
    case "Q2":
      return {
        start: new Date(yearCE, 0, 1),        // 1 ม.ค.
        end: new Date(yearCE, 2, 31, 23, 59, 59, 999), // 31 มี.ค.
      };
    case "Q3":
      return {
        start: new Date(yearCE, 3, 1),        // 1 เม.ย.
        end: new Date(yearCE, 5, 30, 23, 59, 59, 999), // 30 มิ.ย.
      };
    case "Q4":
      return {
        start: new Date(yearCE, 6, 1),        // 1 ก.ค.
        end: new Date(yearCE, 8, 30, 23, 59, 59, 999), // 30 ก.ย.
      };
  }
}

export function getMonthRange(year: number, month: number): { start: Date; end: Date } {
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0, 23, 59, 59, 999); // last day of month
  return { start, end };
}
