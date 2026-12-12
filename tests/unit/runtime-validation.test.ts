import assert from "node:assert/strict";
import test from "node:test";
import { parseJwtPayload } from "../../src/lib/validation/jwt.ts";
import {
  parsePdfAnnotationBox,
  parseStringArrayJson,
  parseWsMessage,
} from "../../src/lib/validation/runtime.ts";

function makeFakeJwt(payload: unknown): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString(
    "base64url",
  );
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.sig`;
}

test("parseJwtPayload validates JWT structure, base64url encoding, and role claims", () => {
  // Include characters that force '-' / '_' in base64url encoding
  const token = makeFakeJwt({
    userId: "u-?>?>?",
    role: "STAFF",
    groupId: "g-3",
    groupName: "กลุ่มงานที่ 3",
    mustChangePassword: false,
    exp: 1999999999,
  });
  const encodedBody = token.split(".")[1];
  assert.ok(encodedBody.includes("-") || encodedBody.includes("_"));

  const parsed = parseJwtPayload(token);
  assert.ok(parsed);
  assert.equal(parsed.userId, "u-?>?>?");
  assert.equal(parsed.role, "STAFF");
  assert.equal(parsed.groupName, "กลุ่มงานที่ 3");

  assert.equal(parseJwtPayload("not-a-jwt"), null);
  assert.equal(parseJwtPayload(makeFakeJwt({ userId: "u-1" })), null);
  assert.equal(parseJwtPayload(makeFakeJwt({ exp: "1999999999" })), null);
  assert.equal(
    parseJwtPayload(makeFakeJwt({ exp: 1999999999, role: "SUPERUSER" })),
    null,
  );
});

test("parseWsMessage validates WebSocket JSON payloads safely", () => {
  assert.deepEqual(
    parseWsMessage(JSON.stringify({ event: "order:updated", payload: { id: "1" } })),
    { event: "order:updated", payload: { id: "1" } },
  );
  assert.equal(parseWsMessage("{broken"), null);
  assert.equal(parseWsMessage(JSON.stringify({ event: "" })), null);
  assert.equal(parseWsMessage(123), null);
});

test("parseStringArrayJson and parsePdfAnnotationBox guard malformed JSON", () => {
  assert.deepEqual(parseStringArrayJson('["DASHBOARD","ORDERS"]'), [
    "DASHBOARD",
    "ORDERS",
  ]);
  assert.deepEqual(parseStringArrayJson("[1,2]"), []);
  assert.deepEqual(parseStringArrayJson("{bad"), []);
  assert.deepEqual(parseStringArrayJson(null), []);

  assert.deepEqual(
    parsePdfAnnotationBox(JSON.stringify({ x: 10, y: 20, w: 30, h: 40 })),
    { x: 10, y: 20, w: 30, h: 40 },
  );
  assert.equal(parsePdfAnnotationBox('{"x":"bad","y":20}'), null);
  assert.equal(parsePdfAnnotationBox("{bad"), null);
});
