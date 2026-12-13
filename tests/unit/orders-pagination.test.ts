import assert from "node:assert/strict";
import test from "node:test";
import {
  buildOrdersQueryParams,
  calculatePageRange,
  filterAgencyActiveOrders,
  getPageWindow,
  hasCommittedStatusSelection,
  resolveOrdersPagination,
  shouldHideAgencyProposed,
} from "../../src/lib/utils/orders-pagination.ts";

test("calculatePageRange handles empty, middle, partial last page, and out-of-bounds page", () => {
  assert.deepEqual(calculatePageRange(1, 24, 0), {
    page: 1,
    pageSize: 24,
    total: 0,
    totalPages: 1,
    start: 0,
    end: 0,
  });

  assert.deepEqual(calculatePageRange(1, 24, 60), {
    page: 1,
    pageSize: 24,
    total: 60,
    totalPages: 3,
    start: 1,
    end: 24,
  });

  assert.deepEqual(calculatePageRange(3, 24, 60), {
    page: 3,
    pageSize: 24,
    total: 60,
    totalPages: 3,
    start: 49,
    end: 60,
  });

  // Clamps page above totalPages
  assert.deepEqual(calculatePageRange(10, 24, 60), {
    page: 3,
    pageSize: 24,
    total: 60,
    totalPages: 3,
    start: 49,
    end: 60,
  });
});

test("getPageWindow produces compact windows without single-page ellipsis", () => {
  assert.deepEqual(getPageWindow(1, 1), [1]);
  assert.deepEqual(getPageWindow(2, 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(getPageWindow(1, 10), [1, 2, 3, 4, "ellipsis", 10]);
  assert.deepEqual(getPageWindow(5, 10), [1, "ellipsis", 4, 5, 6, "ellipsis", 10]);
  assert.deepEqual(getPageWindow(10, 10), [1, "ellipsis", 7, 8, 9, 10]);
  // Gap of 1 between 1 and 3 should show 2 instead of ellipsis
  assert.deepEqual(getPageWindow(4, 10), [1, 2, 3, 4, 5, "ellipsis", 10]);
});

test("buildOrdersQueryParams applies AGENCY excludeStatus=PROPOSED only when active and no explicit status", () => {
  const agencyDefault = buildOrdersQueryParams({
    isAgency: true,
    agencyHideCompleted: true,
    hasExplicitStatusFilter: false,
    page: 2,
    pageSize: 24,
  });
  assert.equal(agencyDefault.get("excludeStatus"), "PROPOSED");
  assert.equal(agencyDefault.get("page"), "2");
  assert.equal(agencyDefault.get("pageSize"), "24");
  assert.equal(agencyDefault.get("all"), null);

  const agencyShowAll = buildOrdersQueryParams({
    isAgency: true,
    agencyHideCompleted: false,
    hasExplicitStatusFilter: false,
    page: 1,
    pageSize: 24,
  });
  assert.equal(agencyShowAll.get("excludeStatus"), null);

  const agencyExplicitStatus = buildOrdersQueryParams({
    isAgency: true,
    agencyHideCompleted: true,
    hasExplicitStatusFilter: true,
    committedStatuses: ["RECEIVED"],
    page: 1,
    pageSize: 24,
  });
  assert.equal(agencyExplicitStatus.get("excludeStatus"), null);
  assert.deepEqual(agencyExplicitStatus.getAll("status"), ["RECEIVED"]);

  const nonAgency = buildOrdersQueryParams({
    isAgency: false,
    agencyHideCompleted: true,
    hasExplicitStatusFilter: false,
    page: 1,
    pageSize: 48,
  });
  assert.equal(nonAgency.get("excludeStatus"), null);
  assert.equal(nonAgency.get("pageSize"), "48");
});

test("buildOrdersQueryParams sets all=true and omits page/pageSize for full Excel export", () => {
  const exportParams = buildOrdersQueryParams({
    search: "ก.ค.ศ.",
    isAgency: true,
    agencyHideCompleted: true,
    hasExplicitStatusFilter: false,
    page: 3,
    pageSize: 24,
    all: true,
  });

  assert.equal(exportParams.get("all"), "true");
  assert.equal(exportParams.get("page"), null);
  assert.equal(exportParams.get("pageSize"), null);
  assert.equal(exportParams.get("excludeStatus"), "PROPOSED");
  assert.equal(exportParams.get("search"), "ก.ค.ศ.");
});

test("shouldHideAgencyProposed and filterAgencyActiveOrders work as fallback", () => {
  assert.equal(shouldHideAgencyProposed(true, true, 0), true);
  assert.equal(shouldHideAgencyProposed(true, false, 0), false);
  assert.equal(shouldHideAgencyProposed(true, true, 1), false);
  assert.equal(shouldHideAgencyProposed(false, true, 0), false);

  const orders = [
    { id: "1", status: "RECEIVED" },
    { id: "2", status: "PROPOSED" },
    { id: "3", status: "DRAFT" },
  ];
  assert.deepEqual(
    filterAgencyActiveOrders(orders, true).map((o) => o.id),
    ["1", "3"],
  );
  assert.deepEqual(
    filterAgencyActiveOrders(orders, false).map((o) => o.id),
    ["1", "2", "3"],
  );
});

test("resolveOrdersPagination uses server pagination when present and slices client-side as fallback", () => {
  const serverRes = resolveOrdersPagination(
    [{ id: "a" }, { id: "b" }],
    { page: 2, pageSize: 24, total: 26, totalPages: 2 },
    2,
    24,
  );
  assert.equal(serverRes.items.length, 2);
  assert.deepEqual(serverRes.pagination, {
    page: 2,
    pageSize: 24,
    total: 26,
    totalPages: 2,
  });

  const allItems = Array.from({ length: 30 }, (_, i) => ({ id: String(i + 1) }));
  const fallbackRes = resolveOrdersPagination(allItems, undefined, 2, 12);
  assert.equal(fallbackRes.items.length, 12);
  assert.equal(fallbackRes.items[0].id, "13");
  assert.equal(fallbackRes.items[11].id, "24");
  assert.deepEqual(fallbackRes.pagination, {
    page: 2,
    pageSize: 12,
    total: 30,
    totalPages: 3,
  });
});

test("hasCommittedStatusSelection rejects draft-only filter for committed order export", () => {
  assert.equal(hasCommittedStatusSelection([]), true);
  assert.equal(hasCommittedStatusSelection(["ORDER_DRAFT"]), false);
  assert.equal(hasCommittedStatusSelection(["ORDER_DRAFT", "DRAFT"]), true);
  assert.equal(hasCommittedStatusSelection(["RECEIVED"]), true);
});
