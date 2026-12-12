import assert from "node:assert/strict";
import test from "node:test";
import {
  buildOrderTypeOptions,
  countByDocumentCategory,
  matchesTaskFilters,
  normalizeDocumentCategory,
} from "../../src/lib/utils/task-filters.ts";

test("normalizeDocumentCategory defaults missing or unknown categories to ORDER", () => {
  assert.equal(normalizeDocumentCategory("ORDER"), "ORDER");
  assert.equal(normalizeDocumentCategory("REQUEST"), "REQUEST");
  assert.equal(normalizeDocumentCategory("OTHER"), "OTHER");
  assert.equal(normalizeDocumentCategory(undefined), "ORDER");
  assert.equal(normalizeDocumentCategory(null), "ORDER");
  assert.equal(normalizeDocumentCategory("UNKNOWN"), "ORDER");
});

test("countByDocumentCategory totals ALL, ORDER, REQUEST, and OTHER accurately", () => {
  const orders = [
    { documentCategory: "ORDER" },
    { documentCategory: "REQUEST" },
    { documentCategory: "OTHER" },
    { documentCategory: null },
  ];

  assert.deepEqual(countByDocumentCategory(orders), {
    ALL: 4,
    ORDER: 2,
    REQUEST: 1,
    OTHER: 1,
  });
});

test("buildOrderTypeOptions pins วิทยฐานะ first even with fewer records and sorts rest descending", () => {
  const orders = [
    { orderType: "บรรจุแต่งตั้ง" },
    { orderType: "บรรจุแต่งตั้ง" },
    { orderType: "บรรจุแต่งตั้ง" },
    { orderType: "ย้ายและแต่งตั้ง" },
    { orderType: "ย้ายและแต่งตั้ง" },
    { orderType: "วิทยฐานะ" },
    { orderType: "การโอน" },
    { orderType: "" },
  ];

  const options = buildOrderTypeOptions(orders);
  assert.deepEqual(options, [
    { name: "วิทยฐานะ", count: 1, isWitthayatana: true },
    { name: "บรรจุแต่งตั้ง", count: 3, isWitthayatana: false },
    { name: "ย้ายและแต่งตั้ง", count: 2, isWitthayatana: false },
    { name: "การโอน", count: 1, isWitthayatana: false },
  ]);
});

test("matchesTaskFilters filters by documentCategory and orderType cleanly", () => {
  const witthayatanaOrder = { documentCategory: "ORDER", orderType: "วิทยฐานะ" };
  const requestDoc = { documentCategory: "REQUEST", orderType: "คำขอโอน" };
  const otherDoc = { documentCategory: "OTHER", orderType: "" };

  assert.equal(matchesTaskFilters(witthayatanaOrder, "ALL", "ALL"), true);
  assert.equal(matchesTaskFilters(witthayatanaOrder, "ORDER", "วิทยฐานะ"), true);
  assert.equal(matchesTaskFilters(witthayatanaOrder, "ORDER", "การโอน"), false);
  assert.equal(matchesTaskFilters(requestDoc, "REQUEST", "วิทยฐานะ"), true);
  assert.equal(matchesTaskFilters(requestDoc, "ORDER", "ALL"), false);
  assert.equal(matchesTaskFilters(otherDoc, "OTHER", "ALL"), true);
});
