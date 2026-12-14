import { PDFDocument, PageSizes } from "pdf-lib";
import { saveAs } from "file-saver";

export type Receipt = {
  batchId: string;
  submittedAt: string;
  unitName: string;
  isAgency: boolean;
  reference: string;
  items: { code: string; number: string; date: string; subject: string }[];
};

const perPage = 7;
const font = '"Noto Sans Thai Looped", Tahoma, sans-serif';
const dateFormat = new Intl.DateTimeFormat("th-TH", {
  dateStyle: "medium", timeZone: "Asia/Bangkok",
});
const dateTimeFormat = new Intl.DateTimeFormat("th-TH", {
  dateStyle: "long", timeStyle: "medium", timeZone: "Asia/Bangkok",
});

// Let the browser shape Thai vowels and tone marks using the same local font as the form.
function drawPage(ctx: CanvasRenderingContext2D, receipt: Receipt, page: number, pages: number) {
  const ink = "#142d47", muted = "#445b70", teal = "#00645f";
  function box(x: number, y: number, width: number, height: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  }
  function text(value: string, x: number, y: number, size: number, width: number, bold = false, color = ink) {
    ctx.font = `${bold ? 700 : 400} ${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.fillText(value.replace(/\s+/g, " ").trim(), x, y, width);
  }
  box(0, 0, 800, 1132, "#ffffff");
  box(52, 50, 696, 5, teal);
  text("oCMD   /   สำนักงาน ก.ค.ศ.", 52, 92, 20, 450, true, teal);
  text(`หน้า ${page + 1} / ${pages}`, 655, 92, 16, 94, false, muted);
  text(receipt.isAgency ? "ใบยืนยันการส่งเอกสาร" : "ใบยืนยันการลงทะเบียนรับเอกสาร", 52, 149, 32, 690, true);
  text(receipt.unitName, 52, 187, 20, 690, true);
  text(`${receipt.isAgency ? "หนังสือนำส่ง" : "เลขรับ ภต."}  ${receipt.reference}`, 52, 224, 17, 690);
  text(`บันทึกเมื่อ ${dateTimeFormat.format(new Date(receipt.submittedAt))} น. (เวลาไทย)`, 52, 256, 17, 550);
  text(`รวม ${receipt.items.length} รายการ`, 613, 256, 17, 135, true, teal);
  box(52, 282, 696, 44, "#e6f2f1");
  text("ที่", 65, 311, 16, 40, true, teal);
  text("รหัสติดตาม / เรื่อง", 115, 311, 16, 265, true, teal);
  text("เลขที่เอกสาร", 430, 311, 16, 180, true, teal);
  text("ลงวันที่", 618, 311, 16, 110, true, teal);
  const start = page * perPage;
  receipt.items.slice(start, start + perPage).forEach((item, i) => {
    const y = 362 + i * 94;
    text(String(start + i + 1), 65, y, 17, 40, false, muted);
    text(item.code, 115, y, 18, 302, true);
    text(item.number || "—", 430, y, 16, 170);
    text(dateFormat.format(new Date(item.date)), 618, y, 16, 122);
    const subject = Array.from(item.subject.trim());
    text(subject.length > 92 ? subject.slice(0, 91).join("") + "…" : item.subject, 115, y + 33, 16, 620, false, muted);
    box(52, y + 58, 696, 1, "#d8e2e8");
  });
  text("เลขอ้างอิงชุด  " + receipt.batchId, 52, 1021, 15, 696, false, muted);
  text(receipt.isAgency ? "เอกสารนี้ยืนยันการส่งเข้าระบบเท่านั้น กรุณาติดตามผลการลงทะเบียนรับด้วยรหัสติดตาม" :
    "เอกสารนี้ยืนยันการลงทะเบียนรับในระบบ กรุณาติดตามผลการตรวจสอบด้วยรหัสติดตาม", 52, 1058, 16, 696, true, teal);
}

export async function downloadSubmissionReceipt(receipt: Receipt) {
  await Promise.all([400, 700].map((weight) => document.fonts.load(`${weight} 20px ${font}`, "ยืนยัน oCMD 123")));
  const pdf = await PDFDocument.create();
  pdf.setTitle("ใบยืนยัน oCMD " + receipt.batchId);
  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  canvas.height = 2264;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.scale(2, 2);
  const pages = Math.ceil(receipt.items.length / perPage);
  for (let i = 0; i < pages; i++) {
    drawPage(ctx, receipt, i, pages);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((data) => data ? resolve(data) : reject(new Error("Cannot render receipt")), "image/png"));
    const image = await pdf.embedPng(await blob.arrayBuffer());
    const page = pdf.addPage(PageSizes.A4);
    page.drawImage(image, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
    await image.embed();
  }
  const bytes = await pdf.save();
  saveAs(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }), "oCMD-" + receipt.batchId + ".pdf");
}
