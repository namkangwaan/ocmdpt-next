import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getUserRoles,
  hasAnyRole,
  hasClerkPrivilege,
  hasRole,
} from "../../src/lib/constants/roles.ts";

test("getUserRoles merges primary role and extraRoles without duplicates", () => {
  assert.deepEqual(
    getUserRoles({ role: "CLERK", extraRoles: ["STAFF", "CLERK"] }),
    ["CLERK", "STAFF"],
  );
  assert.deepEqual(
    getUserRoles({ role: "CLERK", roles: ["CLERK", "STAFF"] }),
    ["CLERK", "STAFF"],
  );
  assert.deepEqual(getUserRoles(null), []);
});

test("hasRole and hasAnyRole recognize dual CLERK+STAFF user", () => {
  const dualUser = { role: "CLERK", roles: ["CLERK", "STAFF"] as const };
  assert.equal(hasRole(dualUser, "CLERK"), true);
  assert.equal(hasRole(dualUser, "STAFF"), true);
  assert.equal(hasRole(dualUser, "HEAD"), false);
  assert.equal(hasAnyRole(dualUser, ["ADMIN", "STAFF"]), true);
  assert.equal(hasAnyRole(dualUser, ["ADMIN", "HEAD"]), false);
});

test("hasClerkPrivilege supports dual-role and Group 3 STAFF", () => {
  assert.equal(hasClerkPrivilege({ role: "CLERK" }), true);
  assert.equal(
    hasClerkPrivilege({ role: "STAFF", extraRoles: ["CLERK"] }),
    true,
  );
  assert.equal(
    hasClerkPrivilege({ role: "STAFF", groupName: "กลุ่มงานที่ 3" }),
    true,
  );
  assert.equal(
    hasClerkPrivilege({ role: "STAFF", groupName: "กลุ่มงานที่ 1" }),
    false,
  );
});
