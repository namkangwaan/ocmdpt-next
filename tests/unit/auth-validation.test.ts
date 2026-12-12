import assert from "node:assert/strict";
import test from "node:test";
import {
  validateAdminSetPassword,
  validateForceChangePassword,
  validateForgotPassword,
  validateLogin,
  validateProfileChangePassword,
  validateProfileUpdate,
  validateResetPassword,
  validateUsernameUpdate,
} from "../../src/lib/validation/auth.ts";

test("password validators enforce Go policy (>=6 chars, upper, lower, digit, symbol) and confirmation match", () => {
  const invalidPasswords = [
    "Ab1!x",
    "abc123!",
    "ABC123!",
    "Abcdef!",
    "Abcdef1",
  ];
  for (const pw of invalidPasswords) {
    const res = validateAdminSetPassword({ password: pw, confirmPassword: pw });
    assert.equal(res.success, false);
    if (!res.success) assert.ok(res.fieldErrors.password);
  }

  const mismatchForce = validateForceChangePassword({
    oldPassword: "old",
    newPassword: "NewPass1!",
    confirmPassword: "NewPass2!",
  });
  assert.equal(mismatchForce.success, false);
  if (!mismatchForce.success) {
    assert.ok(mismatchForce.fieldErrors.confirmPassword);
  }

  const okForce = validateForceChangePassword({
    oldPassword: "old",
    newPassword: "NewPass1!",
    confirmPassword: "NewPass1!",
  });
  assert.equal(okForce.success, true);

  const weakProfile = validateProfileChangePassword({
    currentPassword: "old",
    newPassword: "weak",
    confirmPassword: "weak",
  });
  assert.equal(weakProfile.success, false);
  if (!weakProfile.success) assert.ok(weakProfile.fieldErrors.newPassword);

  const okProfilePw = validateProfileChangePassword({
    currentPassword: "old",
    newPassword: "NewPass1!",
    confirmPassword: "NewPass1!",
  });
  assert.equal(okProfilePw.success, true);

  const missingTokenReset = validateResetPassword({
    token: " ",
    password: "NewPass1!",
    confirmPassword: "NewPass1!",
  });
  assert.equal(missingTokenReset.success, false);
  if (!missingTokenReset.success) assert.ok(missingTokenReset.fieldErrors.token);

  const okReset = validateResetPassword({
    token: " reset-token ",
    password: "NewPass1!",
    confirmPassword: "NewPass1!",
  });
  assert.equal(okReset.success, true);
  if (okReset.success) assert.equal(okReset.data.token, "reset-token");

  assert.equal(
    validateAdminSetPassword({
      password: "Abcd1!",
      confirmPassword: "Abcd1!",
    }).success,
    true,
  );
});

test("validateLogin allows legacy passwords but rejects empty credentials", () => {
  const emptyUser = validateLogin({ username: "  ", password: "123" });
  assert.equal(emptyUser.success, false);
  if (!emptyUser.success) assert.ok(emptyUser.fieldErrors.username);

  const emptyPw = validateLogin({ username: "clerk", password: "" });
  assert.equal(emptyPw.success, false);
  if (!emptyPw.success) assert.ok(emptyPw.fieldErrors.password);

  const ok = validateLogin({ username: " clerk ", password: "temp" });
  assert.equal(ok.success, true);
  if (ok.success) assert.deepEqual(ok.data, { username: "clerk", password: "temp" });
});

test("validateForgotPassword enforces valid email and trims surrounding spaces", () => {
  const bad = validateForgotPassword({ email: "not-an-email" });
  assert.equal(bad.success, false);
  if (!bad.success) assert.ok(bad.fieldErrors.email);

  const ok = validateForgotPassword({ email: " user@otepc.go.th " });
  assert.equal(ok.success, true);
  if (ok.success) assert.equal(ok.data.email, "user@otepc.go.th");
});

test("validateProfileUpdate and validateUsernameUpdate enforce name/email/username constraints", () => {
  const emptyName = validateProfileUpdate({
    fullname: " ",
    email: "",
    phone: "",
  });
  assert.equal(emptyName.success, false);
  if (!emptyName.success) assert.ok(emptyName.fieldErrors.fullname);

  const badEmail = validateProfileUpdate({
    fullname: "สมชาย ใจดี",
    email: "bad-email",
    phone: "0812345678",
  });
  assert.equal(badEmail.success, false);
  if (!badEmail.success) assert.ok(badEmail.fieldErrors.email);

  const okBlankEmail = validateProfileUpdate({
    fullname: " สมชาย ใจดี ",
    email: "  ",
    phone: " 0812345678 ",
  });
  assert.equal(okBlankEmail.success, true);
  if (okBlankEmail.success) {
    assert.deepEqual(okBlankEmail.data, {
      fullname: "สมชาย ใจดี",
      email: "",
      phone: "0812345678",
    });
  }

  const badUsername = validateUsernameUpdate({ username: "  " });
  assert.equal(badUsername.success, false);
  if (!badUsername.success) assert.ok(badUsername.fieldErrors.username);

  const okUsername = validateUsernameUpdate({ username: " otepc_01 " });
  assert.equal(okUsername.success, true);
  if (okUsername.success) assert.equal(okUsername.data.username, "otepc_01");
});
