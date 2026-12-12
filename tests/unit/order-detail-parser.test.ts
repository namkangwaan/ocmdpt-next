import assert from "node:assert/strict";
import test from "node:test";
import {
  getOtherAttachmentTokens,
  parseOrderData,
} from "../../src/lib/utils/order-detail-parser.ts";

test("parseOrderData parses valid registration JSON and ignores malformed values", () => {
  const valid = JSON.stringify({
    bookNoMoe: "ศธ 04009/123",
    dateMoe: "2026-12-01",
    bookNoOtepc: "ก.ค.ศ. 456",
    bookNoMission: "ภต. 789",
    dateMission: "2026-12-02",
    attachmentTokens: ["att-1", "att-2"],
  });

  const parsed = parseOrderData(valid);
  assert.equal(parsed.bookNoMoe, "ศธ 04009/123");
  assert.equal(parsed.bookNoOtepc, "ก.ค.ศ. 456");
  assert.deepEqual(parsed.attachmentTokens, ["att-1", "att-2"]);

  assert.deepEqual(parseOrderData(null), {});
  assert.deepEqual(parseOrderData(undefined), {});
  assert.deepEqual(parseOrderData(""), {});
  assert.deepEqual(parseOrderData("{broken-json"), {});
  assert.deepEqual(parseOrderData('"just-a-string"'), {});
  assert.deepEqual(parseOrderData("[1,2,3]"), {});

  const partial = parseOrderData(
    JSON.stringify({ bookNoMoe: "ศธ 04009/99", personCount: "not-a-number" }),
  );
  assert.equal(partial.bookNoMoe, "ศธ 04009/99");
  assert.equal(partial.personCount, undefined);
});

test("getOtherAttachmentTokens merges sources, excludes main token, trims, and deduplicates", () => {
  const result = getOtherAttachmentTokens(
    "main-token",
    ["att-a", " main-token ", "att-b", "att-a", ""],
    {
      attachmentTokens: ["att-b", "att-c", "main-token", "  att-d  "],
    },
  );

  assert.deepEqual(result, ["att-a", "att-b", "att-c", "att-d"]);
});

test("getOtherAttachmentTokens handles empty and missing attachment arrays", () => {
  assert.deepEqual(getOtherAttachmentTokens("main-only", null, {}), []);
  assert.deepEqual(getOtherAttachmentTokens(undefined, ["only-other"], {}), [
    "only-other",
  ]);
});
