import assert from "node:assert/strict";
import test from "node:test";
import { elapsedLabel, orderTimeline } from "../../src/lib/utils/order-timeline.ts";

const request = {
  createdAt: "2026-12-01T01:00:00Z", requestNote: "แนบหลักฐาน",
  reviewedAt: "2026-12-01T02:00:00Z", reviewNote: "ภายใน",
  respondedAt: "2026-12-02T02:00:00Z", responseNote: "ครบแล้ว",
  responseAttachmentTokens: ["attachment"], status: "RESPONDED",
};
const history = [
  { toStatus: "REQUESTING_INFO", createdAt: "2026-12-01T02:00:01Z" },
  { toStatus: "INFO_RECEIVED", createdAt: "2026-12-02T02:00:01Z" },
];
test("merges automatic transitions and notes, preserving separate rounds and file history", () => {
  const events = orderTimeline([...history, { ...history[0], createdAt: "2026-11-01T02:00:00Z" }], {
    requests: [request], agency: false,
    notes: [
      { createdAt: request.createdAt, content: "[คำชี้แจง/ข้อมูลเพิ่มเติมจากหน่วยงาน]\nครบแล้ว" },
      { createdAt: request.createdAt, content: "บันทึก" },
    ],
    files: [{ version: 3, createdAt: "2026-12-03T01:00:00Z", fileName: "test.pdf" }],
  });
  assert.equal(events.length, 6);
  assert.equal(events[0].detail, "test.pdf");
  assert.match(events[1].title, /1 ไฟล์/);
  assert.equal(events.at(-1)?.status, "REQUESTING_INFO");
});
test("agency history omits internal requests, review notes, private notes and status comments", () => {
  const events = orderTimeline([{ ...history[0], note: "ภายใน" }], {
    requests: [request, { ...request, status: "REJECTED" }, { ...request, status: "PENDING_HEAD" }],
    agency: true, files: [], notes: [{ content: "ภายใน", isPrivate: true, createdAt: request.createdAt }],
  });
  assert.deepEqual(events.map((event) => event.detail), ["ครบแล้ว", "แนบหลักฐาน"]);
  assert.ok(!JSON.stringify(events).includes("attachment"));
});
test("duration uses actual elapsed time across offsets", () => {
  assert.equal(elapsedLabel("2026-12-01T08:00:00+07:00", request.respondedAt), "1 วัน 1 ชม.");
  assert.equal(elapsedLabel(request.createdAt, request.createdAt), "");
});
