import assert from "node:assert/strict";
import test from "node:test";
import {
  validateAgencyOrderEdit,
  validateClerkDraft,
  validateCreateInfoRequest,
  validateNewOrder,
  validateReceiveOrder,
  validateRespondInfoRequest,
  validateReviewInfoRequest,
  type NewOrderFormInput,
} from "../../src/lib/validation/order.ts";
import { parseWitthayatanaItems } from "../../src/lib/validation/order-parser.ts";

function makeBaseNewOrderForm(
  overrides: Partial<NewOrderFormInput> = {},
): NewOrderFormInput {
  return {
    unitId: "unit-1",
    affiliation: "OBEC",
    documentCategory: "ORDER",
    orderNo: "100/2569",
    orderDate: "2026-12-01",
    bookNoMoe: "ศธ 04009/100",
    dateMoe: "2026-12-01",
    bookNoMission: "ภต. 123/2569",
    dateMission: "2026-12-02",
    subject: "คำสั่งเลื่อนวิทยฐานะ",
    orderType: "วิทยฐานะ",
    orderTypeId: "ot-1",
    personCount: "1",
    mainFileToken: "tok-main",
    witthayatanaItems: [
      {
        positionTitle: "ครู",
        academicStanding: "ชำนาญการ",
        personCount: "2",
      },
    ],
    clerkOrderSets: [
      {
        orderNo: "101/2569",
        orderDate: "2026-12-01",
        positionTitle: "ครู",
        academicStanding: "ชำนาญการ",
        personCount: "3",
        subject: "ให้ข้าราชการครูมีวิทยฐานะชำนาญการ",
        mainFileToken: "tok-set-1",
      },
    ],
    ...overrides,
  };
}

test("validateNewOrder succeeds for valid CLERK bundled sets and AGENCY single order", () => {
  const clerkResult = validateNewOrder(makeBaseNewOrderForm(), {
    isAgency: false,
  });
  assert.equal(clerkResult.success, true);

  const agencyResult = validateNewOrder(
    makeBaseNewOrderForm({
      affiliation: "",
      bookNoMission: "",
      dateMission: "",
      unitId: "",
    }),
    { isAgency: true, userAgencyId: "agency-from-session" },
  );
  assert.equal(agencyResult.success, true);
  if (agencyResult.success) {
    assert.equal(agencyResult.data.unitId, "agency-from-session");
  }
});

test("validateNewOrder reports exact fieldErrors keys for CLERK bundled sets and Witthayatana 1-999 bounds", () => {
  const invalidClerk = makeBaseNewOrderForm({
    affiliation: "",
    unitId: "",
    bookNoMission: "  ",
    dateMission: "",
    orderTypeId: "",
    clerkOrderSets: [
      {
        orderNo: " ",
        orderDate: "",
        positionTitle: "ครู",
        academicStanding: "",
        personCount: "1000",
        subject: "",
        mainFileToken: "",
      },
      {
        orderNo: "102/2569",
        orderDate: "2026-12-01",
        positionTitle: "ครู",
        academicStanding: "ชำนาญการ",
        personCount: "0",
        subject: "เรื่องที่ 2",
        mainFileToken: "tok-2",
      },
    ],
  });

  const res = validateNewOrder(invalidClerk, { isAgency: false });
  assert.equal(res.success, false);
  if (!res.success) {
    assert.deepEqual(Object.keys(res.fieldErrors).sort(), [
      "affiliation",
      "bookNoMission",
      "dateMission",
      "orderTypeId",
      "set_0_mainFileToken",
      "set_0_orderDate",
      "set_0_orderNo",
      "set_0_subject",
      "set_0_witthayatana",
      "set_1_witthayatana",
      "unitId",
    ]);
  }
});

test("validateNewOrder enforces AGENCY non-witthayatana personCount and REQUEST pilot types", () => {
  const invalidAgency = makeBaseNewOrderForm({
    documentCategory: "REQUEST",
    orderType: "ประเภทไม่อยู่ในรายการ",
    orderTypeId: "",
    orderNo: "",
    clerkOrderSets: [
      {
        orderNo: "",
        orderDate: "2026-12-01",
        positionTitle: "",
        academicStanding: "",
        personCount: "1.5",
        subject: " ",
        mainFileToken: "",
      },
    ],
  });

  const res = validateNewOrder(invalidAgency, {
    isAgency: true,
    userAgencyId: "agency-1",
  });
  assert.equal(res.success, false);
  if (!res.success) {
    assert.deepEqual(Object.keys(res.fieldErrors).sort(), [
      "orderType",
      "set_0_mainFileToken",
      "set_0_subject",
      "set_0_witthayatana",
    ]);
  }

  const validRequest = validateNewOrder(
    makeBaseNewOrderForm({
      documentCategory: "REQUEST",
      orderType: "คำขอโอน",
      orderTypeId: "",
      orderNo: "",
      personCount: "999",
    }),
    { isAgency: true, userAgencyId: "agency-1" },
  );
  assert.equal(validRequest.success, true);
});

test("validateClerkDraft requires at least subject or unitId", () => {
  assert.equal(validateClerkDraft({ subject: "  ", unitId: "" }).success, false);
  assert.equal(validateClerkDraft({ subject: "ร่างคำสั่ง", unitId: "" }).success, true);
  assert.equal(validateClerkDraft({ subject: "", unitId: "unit-1" }).success, true);
});

test("validateAgencyOrderEdit normalizes payload and enforces Witthayatana rows", () => {
  const validWitthayatana = validateAgencyOrderEdit({
    documentCategory: "ORDER",
    orderNo: " 55/2569 ",
    orderDate: "2026-12-01",
    subject: " ขอเลื่อนวิทยฐานะ ",
    orderType: "วิทยฐานะ",
    mainFileToken: "tok-main",
    witthayatanaItems: [
      { positionTitle: "ครู", academicStanding: "ชำนาญการ", personCount: "4" },
    ],
  });
  assert.equal(validWitthayatana.success, true);
  if (validWitthayatana.success) {
    assert.equal(validWitthayatana.data.orderNo, "55/2569");
    assert.equal(validWitthayatana.data.subject, "ขอเลื่อนวิทยฐานะ");
    assert.equal(validWitthayatana.data.isWitthayatana, true);
    assert.deepEqual(validWitthayatana.data.witthayatanaPayload, [
      { positionTitle: "ครู", academicStanding: "ชำนาญการ", personCount: 4 },
    ]);
  }

  const validRegular = validateAgencyOrderEdit({
    documentCategory: "OTHER",
    orderNo: "",
    orderDate: "2026-12-01",
    subject: " เอกสารอื่น ",
    orderType: "",
    mainFileToken: "tok-main",
    witthayatanaItems: [],
  });
  assert.equal(validRegular.success, true);
  if (validRegular.success) {
    assert.equal(validRegular.data.isWitthayatana, false);
    assert.deepEqual(validRegular.data.witthayatanaPayload, []);
  }

  const invalidRows = validateAgencyOrderEdit({
    documentCategory: "ORDER",
    orderNo: "55/2569",
    orderDate: "2026-12-01",
    subject: "ขอเลื่อนวิทยฐานะ",
    orderType: "วิทยฐานะ",
    mainFileToken: "tok-main",
    witthayatanaItems: [
      { positionTitle: "ครู", academicStanding: "ชำนาญการ", personCount: "0" },
    ],
  });
  assert.equal(invalidRows.success, false);
  if (!invalidRows.success) {
    assert.ok(invalidRows.fieldErrors.witthayatanaItems);
  }
});

test("validateReceiveOrder and InfoRequest validators trim valid data and reject missing fields", () => {
  const badReceive = validateReceiveOrder({
    bookNoOtepc: " ",
    bookNoMission: " ",
    dateMission: "2026-12-01",
  });
  assert.equal(badReceive.success, false);
  if (!badReceive.success) assert.ok(badReceive.fieldErrors.bookNoMission);

  const okReceive = validateReceiveOrder({
    bookNoOtepc: " 1234 ",
    bookNoMission: " 5678 ",
    dateMission: "2026-12-01",
    note: "  ",
    receiveBatch: true,
  });
  assert.equal(okReceive.success, true);
  if (okReceive.success) {
    assert.deepEqual(okReceive.data, {
      bookNoOtepc: "1234",
      bookNoMission: "5678",
      dateMission: "2026-12-01",
      note: undefined,
      receiveBatch: true,
    });
  }

  const badCreateReq = validateCreateInfoRequest({
    requestNote: "  ",
    evidenceRef: "",
  });
  assert.equal(badCreateReq.success, false);
  if (!badCreateReq.success) assert.ok(badCreateReq.fieldErrors.requestNote);

  const okCreateReq = validateCreateInfoRequest({
    requestNote: " ขอเอกสารแนบ ",
    evidenceRef: " หน้า 2 ",
  });
  assert.equal(okCreateReq.success, true);
  if (okCreateReq.success) {
    assert.deepEqual(okCreateReq.data, {
      requestNote: "ขอเอกสารแนบ",
      evidenceRef: "หน้า 2",
    });
  }

  assert.equal(
    validateReviewInfoRequest({ decision: "APPROVE", reviewNote: "" }).success,
    true,
  );
  const badReject = validateReviewInfoRequest({
    decision: "REJECT",
    reviewNote: "  ",
  });
  assert.equal(badReject.success, false);
  if (!badReject.success) assert.ok(badReject.fieldErrors.reviewNote);

  const badRespond = validateRespondInfoRequest({
    responseNote: "",
    attachmentTokens: [],
  });
  assert.equal(badRespond.success, false);
  if (!badRespond.success) assert.ok(badRespond.fieldErrors.responseNote);

  const okRespond = validateRespondInfoRequest({
    responseNote: " แนบหลักฐานครบถ้วน ",
    attachmentTokens: ["att-1"],
  });
  assert.equal(okRespond.success, true);
  if (okRespond.success) {
    assert.deepEqual(okRespond.data, {
      responseNote: "แนบหลักฐานครบถ้วน",
      attachmentTokens: ["att-1"],
    });
  }
});

test("parseWitthayatanaItems resolves details JSON, falls back to parsedData, and ignores malformed JSON", () => {
  const fromDetails = parseWitthayatanaItems(
    JSON.stringify([
      { positionTitle: "ครู", academicStanding: "เชี่ยวชาญ", personCount: 5 },
    ]),
    { positionTitle: "fallback", academicStanding: "ชำนาญการ" },
  );
  assert.deepEqual(fromDetails, [
    { positionTitle: "ครู", academicStanding: "เชี่ยวชาญ", personCount: 5 },
  ]);

  const fromParsedArray = parseWitthayatanaItems("{broken-json", {
    witthayatanaItems: [
      {
        positionTitle: "ศึกษานิเทศก์",
        academicStanding: "ชำนาญการพิเศษ",
        personCount: 2,
      },
    ],
  });
  assert.deepEqual(fromParsedArray, [
    {
      positionTitle: "ศึกษานิเทศก์",
      academicStanding: "ชำนาญการพิเศษ",
      personCount: 2,
    },
  ]);

  const fromLegacyScalar = parseWitthayatanaItems(null, {
    positionTitle: "ครู",
    academicStanding: "ไม่มีวิทยฐานะ",
    personCount: 7,
  });
  assert.deepEqual(fromLegacyScalar, [
    { positionTitle: "ครู", academicStanding: "ไม่มีวิทยฐานะ", personCount: 7 },
  ]);

  const fromStringCount = parseWitthayatanaItems(
    JSON.stringify([
      { positionTitle: "ครู", academicStanding: "ชำนาญการ", personCount: "5" },
    ]),
  );
  assert.deepEqual(fromStringCount, [
    { positionTitle: "ครู", academicStanding: "ชำนาญการ", personCount: 5 },
  ]);

  assert.deepEqual(parseWitthayatanaItems("null", {}), []);
});

test("precheck rejects an empty batch and targets the invalid date and file in the second set", () => {
  const context = { isAgency: true, userAgencyId: "unit-1" };
  assert.equal(validateNewOrder(makeBaseNewOrderForm({ clerkOrderSets: [] }), context).success, false);
  const form = makeBaseNewOrderForm();
  form.clerkOrderSets.push({ ...form.clerkOrderSets[0], orderDate: "2026-02-30", mainFileToken: "  " });
  const result = validateNewOrder(form, context);
  assert.equal(result.success, false);
  if (!result.success) assert.deepEqual(Object.keys(result.fieldErrors), ["set_1_orderDate", "set_1_mainFileToken"]);
});
