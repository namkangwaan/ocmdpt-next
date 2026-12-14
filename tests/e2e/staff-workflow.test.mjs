import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

const BASE_URL = (process.env.API_BASE_URL || "http://127.0.0.1:8090").replace(/\/+$/, "");

const GROUP1_ID = "01a23ac6-cf53-7820-9fe6-613bf2cfc01b";

// Minimal 1x1 transparent PNG
const VALID_PNG_BYTES = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

function buildValidPdfBuffer() {
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    "4 0 obj\n<< /Length 48 >>\nstream\nBT /F1 12 Tf 72 720 Td (oCMD Test Order PDF) Tj ET\nendstream\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, "utf8");
}

class ApiClient {
  constructor(label) {
    this.label = label;
    this.cookies = new Map();
  }

  storeSetCookies(headers) {
    const rawList =
      typeof headers.getSetCookie === "function"
        ? headers.getSetCookie()
        : headers.get("set-cookie")
          ? [headers.get("set-cookie")]
          : [];
    for (const raw of rawList) {
      if (!raw) continue;
      const firstPart = raw.split(";")[0];
      const eqIdx = firstPart.indexOf("=");
      if (eqIdx <= 0) continue;
      const name = firstPart.slice(0, eqIdx).trim();
      const val = firstPart.slice(eqIdx + 1).trim();
      if (val === "" || raw.toLowerCase().includes("max-age=0")) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, val);
      }
    }
  }

  cookieHeader() {
    if (this.cookies.size === 0) return "";
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }

  async request(path, options = {}) {
    const method = (options.method || "GET").toUpperCase();
    const headers = new Headers(options.headers || {});
    const cookie = this.cookieHeader();
    if (cookie) headers.set("Cookie", cookie);
    if (method !== "GET" && method !== "HEAD" && !headers.has("X-Requested-With")) {
      headers.set("X-Requested-With", "XMLHttpRequest");
    }

    let body = options.body;
    if (body && typeof body === "object" && !(body instanceof FormData) && !(body instanceof Buffer)) {
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(body);
    }

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const res = await fetch(`${BASE_URL}${path}`, {
        method,
        headers,
        body,
      });
      this.storeSetCookies(res.headers);
      if (res.status !== 429) {
        return res;
      }
      await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
    }
    return fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body,
    });
  }

  async json(path, options = {}) {
    const res = await this.request(path, options);
    const data = await res.json().catch(() => ({}));
    return { status: res.status, ok: res.ok, data, headers: res.headers };
  }

  async login(username, password) {
    const res = await this.json("/api/auth/login", {
      method: "POST",
      body: { username, password },
    });
    assert.equal(
      res.status,
      200,
      `[${this.label}] login failed for ${username}: ${JSON.stringify(res.data)}`,
    );
    assert.equal(res.data.success, true);
    return res.data;
  }

  async uploadFile(filename, mimeType, bytes) {
    const form = new FormData();
    form.append("file", new Blob([bytes], { type: mimeType }), filename);
    const res = await this.json("/api/files/upload", {
      method: "POST",
      body: form,
    });
    assert.equal(
      res.status,
      200,
      `[${this.label}] upload failed for ${filename}: ${JSON.stringify(res.data)}`,
    );
    assert.equal(res.data.success, true);
    assert.ok(res.data.token, "upload response must return file token");
    return res.data.token;
  }
}

describe("STAFF 10-point workflow & document viewer/download E2E", () => {
  const adminClient = new ApiClient("ADMIN");
  const clerkClient = new ApiClient("CLERK");
  const headClient = new ApiClient("HEAD");
  const staffClient = new ApiClient("STAFF-u1001");
  const otherStaffClient = new ApiClient("STAFF-u1002");
  const agencyClient = new ApiClient("AGENCY-e2e");

  let createdOrderId = null;
  let createdAgencyUserId = null;
  let group1AgencyId = "";
  let witthayatanaOrderTypeId = "";
  let mainFileToken = "";
  let otherAttachmentToken = "";
  let agencyResponseAttachmentToken = "";
  let rejectedReqId = "";
  let approvedReqId = "";

  async function assertQueued(client, action, expected = true) {
    const path = "/api/actions?action=" + action + "&page=";
    let pages = 1;
    let matches = 0;
    for (let page = 1; page <= pages; page++) {
      const res = await client.json(path + page);
      assert.equal(res.status, 200, JSON.stringify(res.data.message));
      const { data, counts, pageSize } = res.data;
      assert.equal(pageSize, 5);
      assert.ok(data.every((row) => row.action === action && !("mainFileToken" in row)));
      assert.ok(data.length <= pageSize);
      pages = Math.ceil((counts[action] ?? 0) / pageSize);
      matches += data.filter((row) => row.id === createdOrderId).length;
    }
    assert.equal(matches, expected ? 1 : 0, action);
  }

  before(async () => {
    const healthRes = await fetch(`${BASE_URL}/health`);
    assert.equal(healthRes.status, 200, "API /health must return 200");

    await adminClient.login("admin", "password_admin");
    await clerkClient.login("u1005", "password_admin");
    await headClient.login("head1", "password_admin");
    await staffClient.login("u1001", "password_admin");
    await otherStaffClient.login("u1002", "password_admin");

    const orderTypesRes = await clerkClient.json("/api/config/order-types");
    assert.equal(orderTypesRes.status, 200);
    const wType = (orderTypesRes.data.data || []).find((t) => t.typeName === "วิทยฐานะ");
    assert.ok(wType, "seeded order_types must contain วิทยฐานะ");
    witthayatanaOrderTypeId = wType.id;

    const agenciesRes = await clerkClient.json("/api/config/agencies");
    assert.equal(agenciesRes.status, 200);
    const g1Agency = (agenciesRes.data.data || []).find((a) => a.groupId === GROUP1_ID);
    assert.ok(g1Agency, "seeded agencies must include a Group 1 agency");
    group1AgencyId = g1Agency.id;

    const suffix = Date.now();
    const createUserRes = await adminClient.json("/api/users", {
      method: "POST",
      body: {
        username: `e2e_agency_${suffix}`,
        password: "TestAgency#2026",
        fullname: "ผู้ประสานงานหน่วยงานทดสอบ E2E",
        role: "AGENCY",
        groupId: GROUP1_ID,
        agencyId: group1AgencyId,
        email: `e2e_agency_${suffix}@example.local`,
      },
    });
    assert.equal(
      createUserRes.status,
      201,
      `failed creating ephemeral AGENCY user: ${JSON.stringify(createUserRes.data)}`,
    );
    createdAgencyUserId = createUserRes.data.data.id;
    await agencyClient.login(`e2e_agency_${suffix}`, "TestAgency#2026");

    mainFileToken = await clerkClient.uploadFile(
      "main-order.pdf",
      "application/pdf",
      buildValidPdfBuffer(),
    );
    otherAttachmentToken = await clerkClient.uploadFile(
      "attachment-1.png",
      "image/png",
      VALID_PNG_BYTES,
    );
    agencyResponseAttachmentToken = await agencyClient.uploadFile(
      "agency-evidence.png",
      "image/png",
      VALID_PNG_BYTES,
    );
  });

  after(async () => {
    if (createdOrderId) {
      const delOrder = await adminClient.json(`/api/orders/${createdOrderId}`, { method: "DELETE" });
      assert.equal(delOrder.status, 200, `cleanup DELETE order failed: ${JSON.stringify(delOrder.data)}`);
    }
    if (createdAgencyUserId) {
      const delUser = await adminClient.json(`/api/users/${createdAgencyUserId}`, { method: "DELETE" });
      assert.equal(delUser.status, 200, `cleanup DELETE user failed: ${JSON.stringify(delUser.data)}`);
    }
  });

  it("1-3: CLERK records issuing unit + 5 registration fields; unassigned STAFF is view-only", async () => {
    const createRes = await clerkClient.json("/api/orders", {
      method: "POST",
      body: {
        unitId: group1AgencyId,
        documentCategory: "ORDER",
        orderNo: `E2E-${Date.now()}/2569`,
        orderDate: "2026-12-06",
        bookNoMoe: "ศธ 04009/888",
        dateMoe: "2026-12-05",
        bookNoOtepc: "ก.ค.ศ. 9912",
        dateOtepc: "2026-12-06",
        bookNoMission: "ภต. 5511",
        dateMission: "2026-12-06",
        subject: "[E2E] คำสั่งให้ข้าราชการครูและบุคลากรทางการศึกษามีวิทยฐานะชำนาญการพิเศษ",
        orderType: "วิทยฐานะ",
        orderTypeId: witthayatanaOrderTypeId,
        witthayatanaItems: [
          {
            positionTitle: "ครู",
            academicStanding: "ชำนาญการพิเศษ",
            personCount: 2,
          },
        ],
        personCount: 2,
        mainFileToken,
        attachmentTokens: [otherAttachmentToken],
        status: "RECEIVED",
      },
    });
    assert.equal(
      createRes.status,
      201,
      `CLERK CreateOrder failed: ${JSON.stringify(createRes.data)}`,
    );
    createdOrderId = createRes.data.data.id;
    assert.equal(createRes.data.data.status, "RECEIVED");
    await assertQueued(headClient, "assign");
    assert.equal(createRes.data.data.unitId, group1AgencyId);
    assert.equal(createRes.data.data.criteriaCircular, "ว.9/2564");

    // STAFF sees unassigned group order in unassigned[], not in data[], and can GET /api/orders/:id
    const staffTasks = await staffClient.json("/api/tasks");
    assert.equal(staffTasks.status, 200);
    assert.ok(
      staffTasks.data.unassigned.some((o) => o.id === createdOrderId),
      "unassigned group order must appear in GET /api/tasks unassigned[]",
    );
    assert.ok(
      !staffTasks.data.data.some((o) => o.id === createdOrderId),
      "unassigned group order must NOT appear in assigned data[]",
    );

    const viewRes = await staffClient.json(`/api/orders/${createdOrderId}`);
    assert.equal(viewRes.status, 200);
    assert.equal(viewRes.data.data.mainFileToken, mainFileToken);
    assert.deepEqual(viewRes.data.data.attachmentTokens, [otherAttachmentToken]);

    // Unassigned STAFF is blocked from accepting, mutating status, or requesting info
    const blockedAccept = await staffClient.json(`/api/tasks/${createdOrderId}/accept`, {
      method: "POST",
    });
    assert.equal(blockedAccept.status, 403);

    const blockedStatus = await staffClient.json(`/api/orders/${createdOrderId}/status`, {
      method: "PATCH",
      body: { status: "AUDITING" },
    });
    assert.equal(blockedStatus.status, 403);

    const blockedInfoReq = await staffClient.json(`/api/orders/${createdOrderId}/info-requests`, {
      method: "POST",
      body: { requestNote: "ทดสอบส่งก่อนรับมอบหมาย" },
    });
    assert.equal(blockedInfoReq.status, 403);
  });

  it("4-6: HEAD assigns STAFF; STAFF must accept task (ASSIGNED -> AUDITING) before mutations", async () => {
    assert.ok(createdOrderId);
    const staffMe = await staffClient.json("/api/auth/me");
    const staffId = staffMe.data.user.id;

    const assignRes = await headClient.json("/api/tasks/assign", {
      method: "POST",
      body: { orderId: createdOrderId, staffId },
    });
    assert.equal(assignRes.status, 200);
    assert.equal(assignRes.data.success, true);

    const staffTasks = await staffClient.json("/api/tasks");
    const assignedOrder = staffTasks.data.data.find((o) => o.id === createdOrderId);
    assert.ok(assignedOrder, "assigned order must appear in STAFF data[]");
    assert.equal(assignedOrder.status, "ASSIGNED");
    await assertQueued(headClient, "assign", false);
    await assertQueued(staffClient, "accept");
    await assertQueued(otherStaffClient, "accept", false);

    // Different STAFF still blocked
    const wrongStaffAccept = await otherStaffClient.json(`/api/tasks/${createdOrderId}/accept`, {
      method: "POST",
    });
    assert.equal(wrongStaffAccept.status, 403);

    // Assigned STAFF cannot mutate status or create info request before clicking accept
    const beforeAcceptStatus = await staffClient.json(`/api/orders/${createdOrderId}/status`, {
      method: "PATCH",
      body: { status: "AUDIT_FINISHED" },
    });
    assert.equal(beforeAcceptStatus.status, 403);

    const beforeAcceptInfoReq = await staffClient.json(
      `/api/orders/${createdOrderId}/info-requests`,
      {
        method: "POST",
        body: { requestNote: "ทดสอบขอข้อมูลก่อนกดรับงาน" },
      },
    );
    assert.equal(beforeAcceptInfoReq.status, 400);

    // Assigned STAFF clicks "กดเพื่อรับงาน" -> AUDITING
    const acceptRes = await staffClient.json(`/api/tasks/${createdOrderId}/accept`, {
      method: "POST",
    });
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.data.success, true);

    const orderAfterAccept = await staffClient.json(`/api/orders/${createdOrderId}`);
    assert.equal(orderAfterAccept.data.data.status, "AUDITING");
  });

  it("7-9: STAFF cannot bypass HEAD for REQUESTING_INFO; HEAD can REJECT with reason", async () => {
    assert.ok(createdOrderId);

    // Direct status change to REQUESTING_INFO is rejected
    const bypassRes = await staffClient.json(`/api/orders/${createdOrderId}/status`, {
      method: "PATCH",
      body: { status: "REQUESTING_INFO" },
    });
    assert.equal(bypassRes.status, 400);

    // STAFF submits Info Request #1 with requestNote & evidenceRef
    const createReq1 = await staffClient.json(`/api/orders/${createdOrderId}/info-requests`, {
      method: "POST",
      body: {
        requestNote: "ขอสำเนาคำสั่งแต่งตั้งคณะกรรมการประเมินเพิ่มเติม",
        evidenceRef: "ตามรายละเอียดคำสั่ง หน้า 2 ข้อ 3",
      },
    });
    assert.equal(createReq1.status, 201);
    rejectedReqId = createReq1.data.data.id;
    assert.equal(createReq1.data.data.status, "PENDING_HEAD");
    await assertQueued(headClient, "review");
    await assertQueued(staffClient, "inspect", false);

    // AGENCY cannot see unapproved PENDING_HEAD request yet
    const agencyListBefore = await agencyClient.json(`/api/orders/${createdOrderId}/info-requests`);
    assert.equal(agencyListBefore.status, 200);
    assert.equal(agencyListBefore.data.data.length, 0);

    // HEAD sees request in pending approval queue
    const pendingRes = await headClient.json("/api/info-requests/pending");
    assert.equal(pendingRes.status, 200);
    assert.ok(
      pendingRes.data.data.some((r) => r.id === rejectedReqId),
      "HEAD queue must include PENDING_HEAD request",
    );

    // HEAD reject without reason returns 400
    const rejectNoReason = await headClient.json(
      `/api/orders/${createdOrderId}/info-requests/${rejectedReqId}/review`,
      {
        method: "POST",
        body: { decision: "REJECT", reviewNote: "" },
      },
    );
    assert.equal(rejectNoReason.status, 400);

    // HEAD reject with reason succeeds and keeps order at AUDITING
    const rejectOk = await headClient.json(
      `/api/orders/${createdOrderId}/info-requests/${rejectedReqId}/review`,
      {
        method: "POST",
        body: { decision: "REJECT", reviewNote: "เอกสารหน้า 2 ชัดเจนแล้ว ไม่ต้องขอเพิ่ม" },
      },
    );
    assert.equal(rejectOk.status, 200);
    assert.equal(rejectOk.data.data.status, "REJECTED");
    await assertQueued(staffClient, "inspect");

    const orderAfterReject = await staffClient.json(`/api/orders/${createdOrderId}`);
    assert.equal(orderAfterReject.data.data.status, "AUDITING");
  });

  it("10: HEAD APPROVE -> AGENCY sees CLERK-created order & responds -> notifies STAFF & HEAD", async () => {
    assert.ok(createdOrderId);

    const createReq2 = await staffClient.json(`/api/orders/${createdOrderId}/info-requests`, {
      method: "POST",
      body: {
        requestNote: "ขอเอกสารประกอบ ว.9/2564 แบบสรุปผลการประเมิน",
        evidenceRef: "คำสั่งส่วนท้าย หน้า 4",
      },
    });
    assert.equal(createReq2.status, 201);
    approvedReqId = createReq2.data.data.id;

    // HEAD approves -> REQUESTING_INFO & APPROVED_SENT
    const approveRes = await headClient.json(
      `/api/orders/${createdOrderId}/info-requests/${approvedReqId}/review`,
      {
        method: "POST",
        body: { decision: "APPROVE", reviewNote: "อนุมัติให้ขอข้อมูลเพิ่มเติมจากหน่วยงาน" },
      },
    );
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.data.data.status, "APPROVED_SENT");

    // AGENCY (even though order was created by CLERK) can view order and see REQUESTING_INFO + APPROVED_SENT request
    const agencyOrder = await agencyClient.json(`/api/orders/${createdOrderId}`);
    assert.equal(agencyOrder.status, 200);
    assert.equal(agencyOrder.data.data.status, "REQUESTING_INFO");
    await assertQueued(agencyClient, "respond");

    const agencyReqs = await agencyClient.json(`/api/orders/${createdOrderId}/info-requests`);
    assert.equal(agencyReqs.status, 200);
    assert.equal(agencyReqs.data.data.length, 1);
    assert.equal(agencyReqs.data.data[0].id, approvedReqId);
    assert.equal(agencyReqs.data.data[0].status, "APPROVED_SENT");

    // AGENCY responds with explanation + uploaded attachment
    const respondRes = await agencyClient.json(
      `/api/orders/${createdOrderId}/info-requests/${approvedReqId}/respond`,
      {
        method: "POST",
        body: {
          responseNote: "แนบแบบสรุปผลการประเมิน ว.9/2564 ฉบับรับรองสำเนาเรียบร้อยแล้ว",
          attachmentTokens: [agencyResponseAttachmentToken],
        },
      },
    );
    assert.equal(respondRes.status, 200);
    assert.equal(respondRes.data.data.status, "RESPONDED");
    assert.deepEqual(respondRes.data.data.responseAttachmentTokens, [
      agencyResponseAttachmentToken,
    ]);

    const orderAfterRespond = await staffClient.json(`/api/orders/${createdOrderId}`);
    assert.equal(orderAfterRespond.data.data.status, "INFO_RECEIVED");
    await assertQueued(staffClient, "recheck");
    await assertQueued(agencyClient, "respond", false);

    // Both STAFF and HEAD received notifications for this response
    const [staffNotifs, headNotifs] = await Promise.all([
      staffClient.json("/api/notifications?limit=20"),
      headClient.json("/api/notifications?limit=20"),
    ]);
    assert.equal(staffNotifs.status, 200);
    assert.equal(headNotifs.status, 200);
    assert.ok(
      staffNotifs.data.data.items.some(
        (n) => n.orderId === createdOrderId && n.title.includes("หน่วยงานตอบกลับ"),
      ),
      "STAFF must receive response notification",
    );
    assert.ok(
      headNotifs.data.data.items.some(
        (n) => n.orderId === createdOrderId && n.title.includes("หน่วยงานตอบกลับ"),
      ),
      "HEAD must receive response notification",
    );
  });

  it("Document viewer & attachment download force Content-Disposition: attachment", async () => {
    // Even with ?view=1, backend enforces attachment + no-store per security policy (v0.50+)
    const inlineRes = await staffClient.request(
      `/api/files/download/${encodeURIComponent(mainFileToken)}?view=1`,
    );
    assert.equal(inlineRes.status, 200);
    assert.match(inlineRes.headers.get("content-type") || "", /^application\/pdf/);
    assert.match(inlineRes.headers.get("content-disposition") || "", /^attachment;/);

    // Main file direct download (no ?view=1)
    const mainDlRes = await staffClient.request(
      `/api/files/download/${encodeURIComponent(mainFileToken)}`,
    );
    assert.equal(mainDlRes.status, 200);
    assert.match(mainDlRes.headers.get("content-disposition") || "", /^attachment;/);

    // Other attachment forced download (attachment; without ?view=1)
    const otherDlRes = await staffClient.request(
      `/api/files/download/${encodeURIComponent(otherAttachmentToken)}`,
    );
    assert.equal(otherDlRes.status, 200);
    assert.match(otherDlRes.headers.get("content-disposition") || "", /^attachment;/);
  });

  it("v0.61 precheck detects repeated numbers, dates and re-uploaded identical content within scope", async () => {
    const order = (await clerkClient.json("/api/orders/" + createdOrderId)).data.data;
    const token = await agencyClient.uploadFile("renamed.pdf", "application/pdf", buildValidPdfBuffer());
    const item = { orderNo: order.orderNo, orderDate: "2026-12-06", mainFileToken: token };
    const check = (items, unitId = group1AgencyId) => agencyClient.json("/api/order-drafts/precheck", {
      method: "POST", body: { items, unitId, documentCategory: "ORDER" },
    });
    const original = await check([item]);
    assert.equal(original.status, 200, JSON.stringify(original.data));
    assert.ok(original.data.unitName);
    assert.deepEqual(original.data.checks, [{ numberRepeated: true, fileRepeated: true, fileUnavailable: false }]);
    const changed = await check([{ ...item, orderDate: "2026-11-30" }]);
    assert.equal(changed.data.checks[0].numberRepeated, false);
    const fresh = { ...item, orderNo: crypto.randomUUID() };
    const batch = await check([fresh, { ...fresh, orderNo: "  " + fresh.orderNo.toUpperCase() }]);
    assert.ok(batch.data.checks.every((row) => row.numberRepeated && row.fileRepeated));
    const missing = await check([{ ...fresh, mainFileToken: "missing" }]);
    assert.equal(missing.data.checks[0].fileUnavailable, true);
    assert.equal((await check([item], crypto.randomUUID())).status, 403);
    assert.equal((await check([{ ...item, orderDate: "2026-02-30" }])).status, 400);
    const cleared = await agencyClient.json("/api/files/" + token + "/clear", { method: "POST", body: { reason: "E2E" } });
    assert.equal(cleared.status, 200);
    assert.equal((await check([item])).data.checks[0].fileUnavailable, true);
  });

  it("v0.59 protects draft files and atomically replays five items", async () => {
    const swagger = await adminClient.request("/swagger/index.html");
    assert.equal(swagger.status, 200);
    assert.match(await swagger.text(), /swagger-ui/i);
    const spec = await adminClient.json("/swagger/doc.json");
    assert.ok(spec.data.paths["/order-drafts/{id}/submit"].post);
    assert.ok(spec.data.paths["/actions"].get);
    assert.ok(spec.data.paths["/order-drafts/precheck"].post);
    assert.equal((await clerkClient.json("/api/actions?page=0")).status, 400);
    const clerkQueue = await clerkClient.json("/api/actions");
    assert.equal(clerkQueue.status, 200);
    assert.equal(new Set(clerkQueue.data.data.map((row) => row.id)).size, clerkQueue.data.data.length);
    assert.ok(clerkQueue.data.data.every((row) => ["receive", "accept", "inspect", "recheck"].includes(row.action)));
    assert.equal((await adminClient.json("/api/actions")).status, 200);
    const prefix = "Batch" + crypto.randomUUID();
    const post = (client, path, body) => client.json(path, { method: "POST", body });
    const orphanList = async (token) => {
      const response = await adminClient.json("/api/admin/orphan-files?search=" + token);
      assert.equal(response.status, 200);
      return response.data.data.find((row) => row.token === token);
    };
    assert.equal(await orphanList(agencyResponseAttachmentToken), undefined);
    const disposable = await agencyClient.uploadFile("unused.pdf", "application/pdf", buildValidPdfBuffer());
    const unused = await orphanList(disposable);
    assert.ok(unused);
    const purged = await post(adminClient, "/api/admin/orphan-files/purge", { ids: [unused.id] });
    assert.equal(purged.data.purgedCount, 1);
    assert.equal(await orphanList(disposable), undefined);
    const token = await agencyClient.uploadFile("draft.pdf", "application/pdf", buildValidPdfBuffer());
    const upload = await orphanList(token);
    assert.ok(upload);
    const draft = await post(agencyClient, "/api/order-drafts", {
      payload: JSON.stringify({ clerkOrderSets: [{ mainFileToken: token }] }),
      setCount: 5,
    });
    assert.equal(draft.status, 201);
    const id = draft.data.data.id;
    const url = "/api/order-drafts/" + id;
    const submit = (items) => post(agencyClient, url + "/submit", { items });
    const list = async () => {
      const res = await agencyClient.json("/api/orders?search=" + prefix);
      assert.equal(res.status, 200);
      return res.data.data.filter((row) => row.batchId === id);
    };
    try {
      assert.equal(await orphanList(token), undefined);
      const blocked = await post(adminClient, "/api/admin/orphan-files/purge", { ids: [upload.id] });
      assert.deepEqual(blocked.data.failedIds, [upload.id]);
      const items = Array.from({ length: 5 }, (_, i) => ({
        documentCategory: "REQUEST", subject: prefix + i, mainFileToken: token,
        orderDate: "2026-12-06", bookNoMoe: prefix, dateMoe: "2026-12-05",
      }));
      const invalid = structuredClone(items);
      invalid[3].subject = "";
      assert.equal((await submit(invalid)).status, 400);
      assert.equal((await list()).length, 0);
      const [first, retry] = await Promise.all([submit(items), submit(items)]);
      assert.equal(first.status, 200, JSON.stringify(first.data));
      assert.equal(retry.status, 200, JSON.stringify(retry.data));
      assert.deepEqual(first.data.codes, retry.data.codes);
      assert.ok(Number.isFinite(Date.parse(first.data.submittedAt)));
      assert.equal(first.data.submittedAt, retry.data.submittedAt);
      assert.equal(new Set(first.data.codes).size, 5);
      assert.equal((await list()).length, 5);
      assert.equal((await submit(invalid)).status, 409);
      assert.equal((await agencyClient.json(url)).status, 410);
    } finally {
      for (const row of await list()) {
        assert.equal((await adminClient.json("/api/orders/" + row.id, { method: "DELETE" })).status, 200);
      }
      if ((await agencyClient.json(url)).status === 200) {
        await agencyClient.json(url, { method: "DELETE" });
      }
    }
  });

  it("v0.59 refreshes changed primary role and limits secondary HEAD to current group", async () => {
    const update = async (body) => {
      const res = await adminClient.json("/api/users/" + createdAgencyUserId, { method: "PUT", body });
      assert.equal(res.status, 200);
    };
    await update({ role: "DIRECTOR", extraRoles: [] });
    assert.equal((await agencyClient.json("/api/auth/me")).status, 200);
    const overview = await agencyClient.json("/api/actions");
    assert.equal(overview.status, 200);
    assert.ok(Object.keys(overview.data.counts).every((action) => action === "monitor"));
    await update({ role: "STAFF", extraRoles: ["HEAD"], groupId: GROUP1_ID });
    assert.equal((await agencyClient.json("/api/orders")).status, 401);
    assert.equal((await agencyClient.json("/api/auth/me")).status, 200);
    const users = await agencyClient.json("/api/users");
    assert.equal(users.status, 200);
    assert.ok(users.data.data.length && users.data.data.every((user) => user.groupId === GROUP1_ID));
    const other = (await adminClient.json("/api/users")).data.data.find((user) => user.groupId && user.groupId !== GROUP1_ID);
    assert.ok(other);
    assert.equal((await agencyClient.json("/api/users/" + other.id)).status, 403);
    await update({ role: "HEAD", extraRoles: ["STAFF"] });
    assert.equal((await agencyClient.json("/api/users")).status, 401);
    assert.equal((await agencyClient.json("/api/auth/me")).status, 200);
    assert.equal((await agencyClient.json("/api/users")).status, 200);
    await update({ groupId: other.groupId });
    assert.equal((await agencyClient.json("/api/users")).status, 401);
    await update({ groupId: "" });
    assert.equal((await agencyClient.json("/api/auth/me")).status, 200);
    assert.equal((await agencyClient.json("/api/users")).status, 403);
  });
});
