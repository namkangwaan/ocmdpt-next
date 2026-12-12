/**
 * Utility for Thai Official Document Standards
 */

const THAI_NUMERALS = ["๐", "๑", "๒", "๓", "๔", "๕", "๖", "๗", "๘", "๙"];

/**
 * Converts Arabic numerals to Thai numerals.
 * Used for .pdf and .docx exports.
 */
export function toThaiNumerals(input: string | number): string {
  return String(input).replace(/[0-9]/g, (digit) => THAI_NUMERALS[parseInt(digit)]);
}

/**
 * Constants for Official Paper Layout (A4)
 * Standardized according to Office of the Prime Minister Regulations
 */
export const OFFICIAL_LAYOUT = {
  font: "Sarabun",
  fontSize: {
    body: 16,
    header: 18,
    small: 14
  },
  margins: {
    top: "2.5cm",
    bottom: "2.0cm",
    left: "3.0cm",
    right: "2.0cm"
  },
  indent: "2.5cm"
};

/**
 * Alignment Standards for Thai Official Documents
 */
export const OFFICIAL_ALIGNMENT = {
  body: "thai-distributed", // กระจายแบบไทย
  header: "left",           // ส่วนหัวชิดซ้าย
  tableCaption: "center",   // คำอธิบายตารางกึ่งกลาง
  default: "left"           // ส่วนอื่น ๆ ชิดซ้าย
};
