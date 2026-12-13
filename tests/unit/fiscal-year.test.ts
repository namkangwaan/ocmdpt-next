import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getFiscalQuarter,
  getFiscalYear,
  getFiscalYearRange,
} from "../../src/lib/constants/fiscal-year.ts";

describe("Thai fiscal year helpers", () => {
  it("computes FY 2570 Q1 for 2026-12-13", () => {
    const dec13 = new Date(2026, 11, 13, 12, 0, 0);
    assert.equal(getFiscalYear(dec13), 2570);
    assert.equal(getFiscalQuarter(dec13), "Q1");
  });

  it("rolls over on October 1", () => {
    const sep30 = new Date(2026, 8, 30, 23, 59, 0);
    const oct01 = new Date(2026, 9, 1, 0, 0, 0);
    assert.equal(getFiscalYear(sep30), 2569);
    assert.equal(getFiscalQuarter(sep30), "Q4");
    assert.equal(getFiscalYear(oct01), 2570);
    assert.equal(getFiscalQuarter(oct01), "Q1");
  });

  it("computes fiscal year date range Oct(year-1) to Sep(year)", () => {
    const { start, end } = getFiscalYearRange(2570);
    assert.equal(start.getFullYear(), 2026);
    assert.equal(start.getMonth(), 9);
    assert.equal(start.getDate(), 1);
    assert.equal(end.getFullYear(), 2027);
    assert.equal(end.getMonth(), 8);
    assert.equal(end.getDate(), 30);
  });
});
