import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getDocumentCategoryTerm } from "../../src/lib/constants/document-categories.ts";

describe("getDocumentCategoryTerm", () => {
  it("maps the 4 default categories", () => {
    assert.equal(getDocumentCategoryTerm("ORDER"), "คำสั่ง");
    assert.equal(getDocumentCategoryTerm("REQUEST"), "คำขอ");
    assert.equal(getDocumentCategoryTerm("MEETING_MINUTES"), "รายงานการประชุม");
    assert.equal(getDocumentCategoryTerm("OTHER"), "เอกสาร");
  });

  it("handles lowercase, whitespace, and null/empty defaults", () => {
    assert.equal(getDocumentCategoryTerm(" request "), "คำขอ");
    assert.equal(getDocumentCategoryTerm(""), "คำสั่ง");
    assert.equal(getDocumentCategoryTerm(null), "คำสั่ง");
    assert.equal(getDocumentCategoryTerm(undefined), "คำสั่ง");
  });

  it("looks up custom admin categories and strips trailing ฯ", () => {
    const custom = [{ code: "CAT_ABC123", name: "หนังสือหารือฯ" }];
    assert.equal(getDocumentCategoryTerm("cat_abc123", custom), "หนังสือหารือ");
    assert.equal(getDocumentCategoryTerm("UNKNOWN", custom), "เอกสาร");
  });
});
