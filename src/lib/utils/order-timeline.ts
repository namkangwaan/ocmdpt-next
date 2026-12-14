type Actor = { fullname?: string; role?: string };
type History = { createdAt: string; toStatus: string; changedByUser?: Actor; note?: string | null };
type Request = {
  createdAt: string; requestedBy?: Actor | null; requestNote: string; status: string;
  reviewedAt?: string | null; reviewedBy?: Actor | null; reviewNote?: string;
  respondedAt?: string | null; respondedBy?: Actor | null; responseNote?: string;
  responseAttachmentTokens?: string[];
};
type Note = { createdAt: string; content: string; isPrivate?: boolean; author?: Actor };
export type FileVersion = { createdAt: string; fileName: string; version: number };
export type TimelineSources = { requests: Request[]; notes: Note[]; agency: boolean; files: FileVersion[] };
type Event = { at: string; title: string; actor?: Actor | null; detail?: string | null; status?: string };

export function orderTimeline(history: History[], { requests, notes, agency, files }: TimelineSources) {
  const events: Event[] = history.map((h) => ({
    at: h.createdAt, title: "", status: h.toStatus, actor: h.changedByUser, detail: agency ? undefined : h.note,
  }));
  // A review or response also writes a status transition in the same transaction.
  // Pair only the closest unused transition to preserve earlier rounds and manual updates.
  function transition(status: string, event: Event) {
    const distance = (e: Event) => Math.abs(Date.parse(e.at) - Date.parse(event.at));
    const match = events.filter((e) => e.status === status && !e.title && distance(e) < 60000)
      .sort((a, b) => distance(a) - distance(b))[0];
    if (match) Object.assign(match, event);
    else events.push(event);
  }
  for (const r of requests) {
    if (agency && !["APPROVED_SENT", "RESPONDED"].includes(r.status)) continue;
    if (!agency) events.push({ at: r.createdAt, title: "ส่งคำขอข้อมูลให้หัวหน้าพิจารณา", actor: r.requestedBy, detail: r.requestNote });
    if (r.reviewedAt) {
      if (r.status === "REJECTED") {
        events.push({ at: r.reviewedAt, title: "ส่งคำขอกลับให้เจ้าหน้าที่แก้ไข", actor: r.reviewedBy, detail: r.reviewNote });
      } else {
        transition("REQUESTING_INFO", { at: r.reviewedAt, title: "ส่งคำขอข้อมูลไปยังหน่วยงาน", actor: r.reviewedBy, detail: r.requestNote });
      }
    }
    if (r.respondedAt) {
      const n = r.responseAttachmentTokens?.length ?? 0;
      transition("INFO_RECEIVED", { at: r.respondedAt, title: "หน่วยงานตอบกลับ" + (n ? ` · แนบ ${n} ไฟล์` : ""), actor: r.respondedBy, detail: r.responseNote });
    }
  }
  for (const note of notes) {
    if (agency && note.isPrivate) continue;
    if (note.content.startsWith("[คำขอข้อมูลเพิ่มเติม — อนุมัติโดยหัวหน้ากลุ่ม]") ||
        note.content.startsWith("[คำชี้แจง/ข้อมูลเพิ่มเติมจากหน่วยงาน]")) continue;
    events.push({ at: note.createdAt, title: note.isPrivate ? "บันทึกส่วนตัว" : "ข้อความ", actor: note.author, detail: note.content });
  }
  for (const f of files) events.push({ at: f.createdAt, title: `เอกสารรุ่นที่ ${f.version}`, detail: f.fileName });
  return events.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

export function elapsedLabel(start: string, end: string) {
  const minutes = Math.floor((Date.parse(end) - Date.parse(start)) / 60000);
  if (!(minutes > 0)) return "";
  if (minutes < 60) return `${minutes} นาที`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} ชม. ${minutes % 60} นาที`;
  return `${Math.floor(minutes / 1440)} วัน ${Math.floor(minutes / 60) % 24} ชม.`;
}
