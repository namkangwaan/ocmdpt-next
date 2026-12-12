import assert from "node:assert/strict";
import test from "node:test";
import { validateUploadFile } from "../../src/lib/validation/upload.ts";
import {
  validateAgencyForm,
  validateApiClientCreate,
  validateApiClientRenew,
  validateApiClientUpdate,
  validateGroupForm,
  validateImportUserRow,
  validateMasterItemForm,
  validateOrderTypeForm,
  validateTemplateCreate,
  validateTemplateUpdate,
  validateUserForm,
} from "../../src/lib/validation/admin.ts";

// Documented upload limit promise to users in FileUpload helper text ("สูงสุด 10MB")
const TEN_MB_BYTES = 10 * 1024 * 1024;

test("validateUploadFile enforces extension, MIME, and 10MB documented limit", () => {
  const validPdf = validateUploadFile({
    name: "order.pdf",
    type: "application/pdf",
    size: TEN_MB_BYTES,
  });
  assert.equal(validPdf.success, true);

  const octetStreamAllowed = validateUploadFile(
    {
      name: "template.docx",
      type: "application/octet-stream",
      size: 2048,
    },
    { allowedExts: [".docx", ".dotx"] },
  );
  assert.equal(octetStreamAllowed.success, true);

  const dotxStandardMime = validateUploadFile(
    {
      name: "template.dotx",
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.template",
      size: 2048,
    },
    { accept: ".docx,.dotx" },
  );
  assert.equal(dotxStandardMime.success, true);

  const wrongExt = validateUploadFile({
    name: "image.png",
    type: "image/png",
    size: 1024,
  });
  assert.equal(wrongExt.success, false);
  if (!wrongExt.success) {
    assert.ok(wrongExt.fieldErrors.file);
  }

  const wrongMime = validateUploadFile({
    name: "fake.pdf",
    type: "image/png",
    size: 1024,
  });
  assert.equal(wrongMime.success, false);
  if (!wrongMime.success) {
    assert.ok(wrongMime.fieldErrors.file);
  }

  const tooLarge = validateUploadFile({
    name: "huge.pdf",
    type: "application/pdf",
    size: TEN_MB_BYTES + 1,
  });
  assert.equal(tooLarge.success, false);
  if (!tooLarge.success) {
    assert.ok(tooLarge.fieldErrors.size);
  }
});

test("admin entity validators enforce required fields, bounds, and normalize valid inputs", () => {
  const badGroup = validateGroupForm({ groupName: " ", description: "" });
  assert.equal(badGroup.success, false);
  if (!badGroup.success) assert.ok(badGroup.fieldErrors.groupName);

  const okGroup = validateGroupForm({
    groupName: " กลุ่มงานที่ 1 ",
    description: " รายละเอียด ",
  });
  assert.equal(okGroup.success, true);
  if (okGroup.success) {
    assert.deepEqual(okGroup.data, {
      groupName: "กลุ่มงานที่ 1",
      description: "รายละเอียด",
    });
  }

  const badAgency = validateAgencyForm({
    unitName: "สพป. กทม.",
    affiliationCode: "001",
    shortName: "สพป.กทม.",
    groupId: "",
  });
  assert.equal(badAgency.success, false);
  if (!badAgency.success) assert.ok(badAgency.fieldErrors.groupId);

  const okAgency = validateAgencyForm({
    unitName: " สพป. กทม. ",
    affiliationCode: " 001 ",
    shortName: " สพป.กทม. ",
    groupId: " grp-1 ",
  });
  assert.equal(okAgency.success, true);
  if (okAgency.success) {
    assert.deepEqual(okAgency.data, {
      unitName: "สพป. กทม.",
      affiliationCode: "001",
      shortName: "สพป.กทม.",
      groupId: "grp-1",
    });
  }

  const badApiCreate = validateApiClientCreate({
    name: "HR",
    description: "",
    daysValid: 0,
  });
  assert.equal(badApiCreate.success, false);
  if (!badApiCreate.success) assert.ok(badApiCreate.fieldErrors.daysValid);

  const okApiCreate = validateApiClientCreate({
    name: " HR System ",
    description: " sync ",
    daysValid: 30,
  });
  assert.equal(okApiCreate.success, true);
  if (okApiCreate.success) {
    assert.deepEqual(okApiCreate.data, {
      name: "HR System",
      description: "sync",
      daysValid: 30,
    });
  }

  const badApiUpdate = validateApiClientUpdate({ name: "  ", description: "" });
  assert.equal(badApiUpdate.success, false);
  if (!badApiUpdate.success) assert.ok(badApiUpdate.fieldErrors.name);

  const okApiUpdate = validateApiClientUpdate({
    name: " HR v2 ",
    description: " desc ",
  });
  assert.equal(okApiUpdate.success, true);
  if (okApiUpdate.success) {
    assert.deepEqual(okApiUpdate.data, { name: "HR v2", description: "desc" });
  }

  const overMaxRenew = validateApiClientRenew({ daysValid: 3651 });
  assert.equal(overMaxRenew.success, false);
  if (!overMaxRenew.success) assert.ok(overMaxRenew.fieldErrors.daysValid);

  const nanRenew = validateApiClientRenew({ daysValid: Number.NaN });
  assert.equal(nanRenew.success, false);
  if (!nanRenew.success) {
    assert.ok(nanRenew.fieldErrors.daysValid);
    assert.doesNotMatch(nanRenew.firstError, /Invalid input|expected number|NaN/i);
  }
  assert.equal(validateApiClientRenew({ daysValid: 365 }).success, true);

  const badTemplateCreate = validateTemplateCreate({
    name: "เทมเพลตคำสั่ง",
    type: "ORDER",
    description: "",
    fileToken: "",
  });
  assert.equal(badTemplateCreate.success, false);
  if (!badTemplateCreate.success) {
    assert.ok(badTemplateCreate.fieldErrors.fileToken);
  }

  const okTemplateCreate = validateTemplateCreate({
    name: " เทมเพลตคำสั่ง ",
    type: "ORDER",
    description: " คำอธิบาย ",
    fileToken: " tok-docx ",
  });
  assert.equal(okTemplateCreate.success, true);
  if (okTemplateCreate.success) {
    assert.deepEqual(okTemplateCreate.data, {
      name: "เทมเพลตคำสั่ง",
      type: "ORDER",
      description: "คำอธิบาย",
      fileToken: "tok-docx",
    });
  }

  const badTemplateUpdate = validateTemplateUpdate({
    name: "  ",
    type: "LETTER",
    description: "",
  });
  assert.equal(badTemplateUpdate.success, false);
  if (!badTemplateUpdate.success) assert.ok(badTemplateUpdate.fieldErrors.name);

  const okTemplateUpdate = validateTemplateUpdate({
    name: " หนังสือภายนอก ",
    type: "LETTER",
    description: " ",
  });
  assert.equal(okTemplateUpdate.success, true);

  const badOrderType = validateOrderTypeForm({ typeName: "", description: "" });
  assert.equal(badOrderType.success, false);
  if (!badOrderType.success) assert.ok(badOrderType.fieldErrors.typeName);

  const okOrderType = validateOrderTypeForm({
    typeName: " วิทยฐานะ ",
    description: " desc ",
  });
  assert.equal(okOrderType.success, true);
  if (okOrderType.success) {
    assert.deepEqual(okOrderType.data, {
      typeName: "วิทยฐานะ",
      description: "desc",
    });
  }

  const badMaster = validateMasterItemForm({
    name: "ครู",
    orderTypeName: "",
    defaultPosition: "",
    defaultStanding: "",
    sortOrder: -1,
    isActive: true,
  });
  assert.equal(badMaster.success, false);
  if (!badMaster.success) assert.ok(badMaster.fieldErrors.sortOrder);

  const nanMaster = validateMasterItemForm({
    name: "ครู",
    orderTypeName: "",
    defaultPosition: "",
    defaultStanding: "",
    sortOrder: Number.NaN,
    isActive: true,
  });
  assert.equal(nanMaster.success, false);
  if (!nanMaster.success) {
    assert.ok(nanMaster.fieldErrors.sortOrder);
    assert.doesNotMatch(nanMaster.firstError, /Invalid input|expected number|NaN/i);
  }

  const okMaster = validateMasterItemForm({
    name: " ครู ",
    orderTypeName: " วิทยฐานะ ",
    defaultPosition: "",
    defaultStanding: "",
    sortOrder: 0,
    isActive: true,
  });
  assert.equal(okMaster.success, true);
});

test("validateUserForm and validateImportUserRow enforce role/groupId rules and cell normalization", () => {
  const createMissingUsername = validateUserForm(
    {
      username: "",
      fullname: "สมศรี",
      role: "ADMIN",
      email: "admin@otepc.go.th",
      phone: "",
      groupId: "",
      isActive: true,
      mustChangePassword: false,
    },
    { isEdit: false },
  );
  assert.equal(createMissingUsername.success, false);
  if (!createMissingUsername.success) {
    assert.ok(createMissingUsername.fieldErrors.username);
  }

  const createValidAdmin = validateUserForm(
    {
      username: " admin_new ",
      fullname: " สมศรี ใจดี ",
      role: "ADMIN",
      email: " admin@otepc.go.th ",
      phone: " 0811112222 ",
      groupId: "",
      isActive: true,
      mustChangePassword: false,
    },
    { isEdit: false },
  );
  assert.equal(createValidAdmin.success, true);
  if (createValidAdmin.success) {
    assert.equal(createValidAdmin.data.username, "admin_new");
    assert.equal(createValidAdmin.data.email, "admin@otepc.go.th");
  }

  const editStaffMissingGroup = validateUserForm(
    {
      username: "",
      fullname: "สมศรี",
      role: "STAFF",
      email: "staff@otepc.go.th",
      phone: "",
      groupId: "",
      isActive: true,
      mustChangePassword: false,
    },
    { isEdit: true },
  );
  assert.equal(editStaffMissingGroup.success, false);
  if (!editStaffMissingGroup.success) {
    assert.ok(editStaffMissingGroup.fieldErrors.groupId);
  }

  const editStaffWithGroup = validateUserForm(
    {
      username: "",
      fullname: " สมศรี ",
      role: "STAFF",
      email: "staff@otepc.go.th",
      phone: "",
      groupId: "grp-1",
      isActive: true,
      mustChangePassword: false,
    },
    { isEdit: true },
  );
  assert.equal(editStaffWithGroup.success, true);

  const importAdmin = validateImportUserRow({
    "ชื่อผู้ใช้ (Username)": " admin_1 ",
    "ชื่อ-นามสกุล (Fullname)": " แอดมิน หนึ่ง ",
    "บทบาท (Role)": "admin",
    "อีเมล (Email)": "admin1@otepc.go.th",
    "เบอร์โทรศัพท์ (Phone)": 812345678,
    "ID กลุ่มงาน (GroupId)": "ระบุ ID กลุ่ม หรือเว้นว่างสำหรับ ADMIN/DIRECTOR",
  });
  assert.equal(importAdmin.success, true);
  if (importAdmin.success) {
    assert.deepEqual(importAdmin.data, {
      username: "admin_1",
      fullname: "แอดมิน หนึ่ง",
      role: "ADMIN",
      email: "admin1@otepc.go.th",
      phone: "812345678",
      groupId: "",
      isActive: true,
    });
  }

  const importStaffMissingGroup = validateImportUserRow({
    "ชื่อผู้ใช้ (Username)": "staff_1",
    "ชื่อ-นามสกุล (Fullname)": "เจ้าหน้าที่",
    "บทบาท (Role)": "STAFF",
    "อีเมล (Email)": "staff1@otepc.go.th",
    "เบอร์โทรศัพท์ (Phone)": "",
    "ID กลุ่มงาน (GroupId)": "",
  });
  assert.equal(importStaffMissingGroup.success, false);
  if (!importStaffMissingGroup.success) {
    assert.ok(importStaffMissingGroup.fieldErrors.groupId);
  }

  const importMissingRequiredCells = validateImportUserRow({
    "เบอร์โทรศัพท์ (Phone)": "0812345678",
  });
  assert.equal(importMissingRequiredCells.success, false);
  if (!importMissingRequiredCells.success) {
    assert.deepEqual(Object.keys(importMissingRequiredCells.fieldErrors).sort(), [
      "email",
      "fullname",
      "role",
      "username",
    ]);
    assert.doesNotMatch(
      importMissingRequiredCells.firstError,
      /Invalid input|expected/i,
    );
  }
});
