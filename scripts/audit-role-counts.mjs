import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const BASE_URL = (process.env.API_BASE_URL || "http://127.0.0.1:8090").replace(/\/+$/, "");

function loadEnvConfig() {
  const envPath = path.resolve(process.cwd(), ".env");
  const cfg = {
    POSTGRES_USER: process.env.POSTGRES_USER || "postgres",
    POSTGRES_DB: process.env.POSTGRES_DB || "ocmdpt_db",
  };
  if (fs.existsSync(envPath)) {
    const raw = fs.readFileSync(envPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
      if (key === "POSTGRES_USER" || key === "POSTGRES_DB") {
        cfg[key] = val;
      }
    }
  }
  return cfg;
}

function currentThaiFiscalYearBE(now = new Date()) {
  const bkk = new Date(now.getTime() + 7 * 3600 * 1000);
  const year = bkk.getUTCFullYear();
  const month = bkk.getUTCMonth() + 1;
  return month >= 10 ? year + 544 : year + 543;
}

function fiscalYearWindowISO(fyBE) {
  const yearCE = fyBE - 543;
  return {
    from: `${yearCE - 1}-10-01T00:00:00+07:00`,
    to: `${yearCE}-10-01T00:00:00+07:00`,
  };
}

function sqlLiteral(value) {
  if (value === null || value === undefined) return "NULL";
  return `'${String(value).replace(/'/g, "''")}'`;
}

function runSqlRows(envCfg, sql) {
  const out = execFileSync(
    "docker",
    [
      "exec",
      "ocmdpt_db",
      "psql",
      "-U",
      envCfg.POSTGRES_USER,
      "-d",
      envCfg.POSTGRES_DB,
      "-t",
      "-A",
      "-F",
      "\t",
      "-c",
      sql,
    ],
    { encoding: "utf8" },
  );
  return out
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.length > 0)
    .map((l) => l.split("\t"));
}

/**
 * Compares API counts against DB ground-truth counts.
 * Returns an array of mismatch strings (empty = match).
 * Throws if required inputs are missing (never reports missing input as a match).
 */
export function compareSummaryCounts(label, apiData, dbData) {
  if (!apiData || !dbData) {
    throw new Error(`[${label}] missing required input: apiData=${Boolean(apiData)} dbData=${Boolean(dbData)}`);
  }
  const diffs = [];
  if (Number(apiData.total) !== Number(dbData.total)) {
    diffs.push(`${label}.total: api=${apiData.total} db=${dbData.total}`);
  }
  if (Number(apiData.totalPersons) !== Number(dbData.totalPersons)) {
    diffs.push(`${label}.totalPersons: api=${apiData.totalPersons} db=${dbData.totalPersons}`);
  }

  const allStatuses = new Set([
    ...Object.keys(apiData.byStatus || {}),
    ...Object.keys(dbData.byStatus || {}),
  ]);
  for (const st of allStatuses) {
    const aCnt = Number(apiData.byStatus?.[st] ?? 0);
    const dCnt = Number(dbData.byStatus?.[st] ?? 0);
    if (aCnt !== dCnt) {
      diffs.push(`${label}.byStatus[${st}]: api=${aCnt} db=${dCnt}`);
    }
    const aPers = Number(apiData.byStatusPersons?.[st] ?? 0);
    const dPers = Number(dbData.byStatusPersons?.[st] ?? 0);
    if (aPers !== dPers) {
      diffs.push(`${label}.byStatusPersons[${st}]: api=${aPers} db=${dPers}`);
    }
  }
  return diffs;
}

function runSelftest() {
  const base = {
    total: 10,
    totalPersons: 25,
    byStatus: { DRAFT: 4, RECEIVED: 6 },
    byStatusPersons: { DRAFT: 10, RECEIVED: 15 },
  };

  assert.deepEqual(compareSummaryCounts("match", base, base), []);

  const badTotal = { ...base, total: 9 };
  const diffTotal = compareSummaryCounts("badTotal", badTotal, base);
  assert.ok(diffTotal.some((d) => d.includes("badTotal.total: api=9 db=10")), `unexpected diff: ${diffTotal}`);

  const badPersons = {
    ...base,
    byStatusPersons: { DRAFT: 10, RECEIVED: 14 },
  };
  const diffPersons = compareSummaryCounts("badPersons", badPersons, base);
  assert.ok(diffPersons.some((d) => d.includes("badPersons.byStatusPersons[RECEIVED]: api=14 db=15")));

  const missingStatus = {
    ...base,
    byStatus: { DRAFT: 4 },
    byStatusPersons: { DRAFT: 10 },
  };
  const diffMissingStatus = compareSummaryCounts("missingStatus", missingStatus, base);
  assert.ok(diffMissingStatus.some((d) => d.includes("missingStatus.byStatus[RECEIVED]: api=0 db=6")));

  assert.throws(() => compareSummaryCounts("missingInput", null, base), /missing required input/);

  console.log("SELFTEST PASS: all 5 comparator assertions (match, total, personCount, missingStatus, missingInput) verified.");
}

class ApiClient {
  constructor(label) {
    this.label = label;
    this.cookies = new Map();
  }

  storeCookies(headers) {
    const rawList =
      typeof headers.getSetCookie === "function"
        ? headers.getSetCookie()
        : headers.get("set-cookie")
          ? [headers.get("set-cookie")]
          : [];
    for (const raw of rawList) {
      if (!raw) continue;
      const firstPart = raw.split(";")[0];
      const eq = firstPart.indexOf("=");
      if (eq <= 0) continue;
      const name = firstPart.slice(0, eq).trim();
      const val = firstPart.slice(eq + 1).trim();
      if (val === "" || raw.toLowerCase().includes("max-age=0")) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, val);
      }
    }
  }

  async json(reqPath, options = {}) {
    const method = (options.method || "GET").toUpperCase();
    const headers = new Headers(options.headers || {});
    if (this.cookies.size > 0) {
      headers.set(
        "Cookie",
        Array.from(this.cookies.entries())
          .map(([k, v]) => `${k}=${v}`)
          .join("; "),
      );
    }
    if (method !== "GET" && method !== "HEAD" && !headers.has("X-Requested-With")) {
      headers.set("X-Requested-With", "XMLHttpRequest");
    }
    let body = options.body;
    if (body && typeof body === "object" && !(body instanceof FormData) && !(body instanceof Buffer)) {
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(body);
    }
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const res = await fetch(`${BASE_URL}${reqPath}`, { method, headers, body });
      this.storeCookies(res.headers);
      if (res.status !== 429) {
        const data = await res.json().catch(() => ({}));
        return { status: res.status, ok: res.ok, data };
      }
      await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
    }
    const res = await fetch(`${BASE_URL}${reqPath}`, { method, headers, body });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, ok: res.ok, data };
  }

  async login(username, password) {
    const res = await this.json("/api/auth/login", {
      method: "POST",
      body: { username, password },
    });
    assert.equal(res.status, 200, `[${this.label}] login failed for ${username}: ${JSON.stringify(res.data)}`);
    assert.equal(res.data.success, true);
    return res.data;
  }
}

function buildValidPdfBuffer() {
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    "4 0 obj\n<< /Length 44 >>\nstream\nBT /F1 12 Tf 72 720 Td (oCMD Audit Test) Tj ET\nendstream\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, "utf8");
}

function scopeWhereSql({ role, userId, groupId, agencyId, isGroup3Staff }) {
  switch (role) {
    case "AGENCY":
      return agencyId ? `o.unit_id = ${sqlLiteral(agencyId)}` : "1 = 0";
    case "CLERK":
      return groupId
        ? `(o.created_by_id = ${sqlLiteral(userId)} OR COALESCE(a.group_id::text, o.group_id::text) = ${sqlLiteral(groupId)})`
        : `o.created_by_id = ${sqlLiteral(userId)}`;
    case "STAFF":
      if (isGroup3Staff) {
        return groupId
          ? `(o.assigned_to_id = ${sqlLiteral(userId)} OR o.created_by_id = ${sqlLiteral(userId)} OR COALESCE(a.group_id::text, o.group_id::text) = ${sqlLiteral(groupId)})`
          : `(o.assigned_to_id = ${sqlLiteral(userId)} OR o.created_by_id = ${sqlLiteral(userId)})`;
      }
      return groupId
        ? `(o.assigned_to_id = ${sqlLiteral(userId)} OR COALESCE(a.group_id::text, o.group_id::text) = ${sqlLiteral(groupId)})`
        : `o.assigned_to_id = ${sqlLiteral(userId)}`;
    case "HEAD":
      return groupId ? `a.group_id = ${sqlLiteral(groupId)}` : "1 = 0";
    default:
      return "TRUE";
  }
}

function queryDbSummary(envCfg, actor, range) {
  const scopeSql = scopeWhereSql(actor);
  const rangeSql = range
    ? `AND o.created_at >= ${sqlLiteral(range.from)}::timestamptz AND o.created_at < ${sqlLiteral(range.to)}::timestamptz`
    : "";
  const sql = `
    SELECT o.status, COUNT(*)::bigint, COALESCE(SUM(o.person_count), 0)::bigint
    FROM orders o
    LEFT JOIN agencies a ON a.id = o.unit_id AND a.deleted_at IS NULL
    WHERE o.deleted_at IS NULL
      AND (${scopeSql})
      ${rangeSql}
    GROUP BY o.status
  `;
  const rows = runSqlRows(envCfg, sql);
  const byStatus = {};
  const byStatusPersons = {};
  let total = 0;
  let totalPersons = 0;
  for (const [status, cntStr, persStr] of rows) {
    const cnt = Number(cntStr);
    const pers = Number(persStr);
    byStatus[status] = cnt;
    byStatusPersons[status] = pers;
    total += cnt;
    totalPersons += pers;
  }
  return { total, totalPersons, byStatus, byStatusPersons };
}

function summarizeOrdersList(orders) {
  const byStatus = {};
  const byStatusPersons = {};
  let total = 0;
  let totalPersons = 0;
  for (const o of orders) {
    total += 1;
    const p = Number(o.personCount ?? 0);
    totalPersons += p;
    byStatus[o.status] = (byStatus[o.status] ?? 0) + 1;
    byStatusPersons[o.status] = (byStatusPersons[o.status] ?? 0) + p;
  }
  return { total, totalPersons, byStatus, byStatusPersons };
}

function queryDbSla(envCfg, actor) {
  const scopeSql = scopeWhereSql(actor);
  const sql = `
    SELECT
      COALESCE(SUM(CASE WHEN o.sla_status NOT IN ('OVERDUE', 'NEAR_DUE') OR o.sla_status IS NULL THEN 1 ELSE 0 END), 0)::bigint,
      COALESCE(SUM(CASE WHEN o.sla_status = 'NEAR_DUE' THEN 1 ELSE 0 END), 0)::bigint,
      COALESCE(SUM(CASE WHEN o.sla_status = 'OVERDUE' THEN 1 ELSE 0 END), 0)::bigint
    FROM orders o
    LEFT JOIN agencies a ON a.id = o.unit_id AND a.deleted_at IS NULL
    WHERE o.deleted_at IS NULL
      AND o.status NOT IN ('DRAFT', 'PROPOSED')
      AND (${scopeSql})
  `;
  const [row] = runSqlRows(envCfg, sql);
  return {
    normal: Number(row?.[0] ?? 0),
    nearDue: Number(row?.[1] ?? 0),
    overdue: Number(row?.[2] ?? 0),
  };
}

async function main() {
  if (process.argv.includes("--selftest")) {
    runSelftest();
    return;
  }

  const envCfg = loadEnvConfig();
  const health = await fetch(`${BASE_URL}/health`);
  assert.equal(health.status, 200, "API /health must return 200");

  const fyBE = currentThaiFiscalYearBE();
  const fyWindow = fiscalYearWindowISO(fyBE);

  const adminClient = new ApiClient("ADMIN");
  await adminClient.login("admin", "password_admin");

  const tempUserIds = [];
  let tempOrderId = null;

  try {
    const group3Rows = runSqlRows(
      envCfg,
      "SELECT id FROM groups WHERE group_name = 'กลุ่มงานที่ 3' AND deleted_at IS NULL LIMIT 1",
    );
    const group3Id = group3Rows[0]?.[0] || "";
    assert.ok(group3Id, "กลุ่มงานที่ 3 must exist in groups");

    const group1Rows = runSqlRows(
      envCfg,
      "SELECT id FROM groups WHERE group_name = 'กลุ่มงานที่ 1' AND deleted_at IS NULL LIMIT 1",
    );
    const group1Id = group1Rows[0]?.[0] || "";
    assert.ok(group1Id, "กลุ่มงานที่ 1 must exist in groups");

    const g1AgencyRows = runSqlRows(
      envCfg,
      `SELECT a.id FROM agencies a WHERE a.group_id = ${sqlLiteral(group1Id)} AND a.deleted_at IS NULL ORDER BY (SELECT COUNT(*) FROM orders o WHERE o.unit_id = a.id AND o.deleted_at IS NULL) DESC LIMIT 1`,
    );
    const g1AgencyId = g1AgencyRows[0]?.[0] || "";
    assert.ok(g1AgencyId, "Group 1 agency must exist");

    const randPass = `Audit#${crypto.randomBytes(6).toString("hex")}`;
    const suffix = Date.now();

    const createEphemeralUser = async (payload) => {
      const res = await adminClient.json("/api/users", { method: "POST", body: payload });
      assert.equal(res.status, 201, `failed creating ephemeral ${payload.role}: ${JSON.stringify(res.data)}`);
      tempUserIds.push(res.data.data.id);
      const client = new ApiClient(payload.role);
      await client.login(payload.username, payload.password);
      return { user: res.data.data, client };
    };

    const director = await createEphemeralUser({
      username: `audit_dir_${suffix}`,
      password: randPass,
      fullname: "ผู้อำนวยการทดสอบ Audit",
      role: "DIRECTOR",
      email: `audit_dir_${suffix}@example.local`,
    });

    const staffG3 = await createEphemeralUser({
      username: `audit_g3_${suffix}`,
      password: randPass,
      fullname: "เจ้าหน้าที่กลุ่ม 3 Audit",
      role: "STAFF",
      groupId: group3Id,
      email: `audit_g3_${suffix}@example.local`,
    });

    const agency = await createEphemeralUser({
      username: `audit_agency_${suffix}`,
      password: randPass,
      fullname: "หน่วยงานทดสอบ Audit",
      role: "AGENCY",
      groupId: group1Id,
      agencyId: g1AgencyId,
      email: `audit_agency_${suffix}@example.local`,
    });

    const headClient = new ApiClient("HEAD");
    const headMe = await headClient.login("head1", "password_admin");
    const clerkClient = new ApiClient("CLERK");
    const clerkMe = await clerkClient.login("u1005", "password_admin");
    const staffClient = new ApiClient("STAFF-G1");
    const staffMe = await staffClient.login("u1001", "password_admin");
    const adminMe = await adminClient.json("/api/auth/me");

    const actors = [
      {
        label: "ADMIN",
        role: "ADMIN",
        userId: adminMe.data.user.id,
        groupId: null,
        agencyId: null,
        isGroup3Staff: false,
        client: adminClient,
        checkSla: true,
        checkSummary: true,
      },
      {
        label: "DIRECTOR",
        role: "DIRECTOR",
        userId: director.user.id,
        groupId: null,
        agencyId: null,
        isGroup3Staff: false,
        client: director.client,
        checkSla: true,
        checkSummary: true,
      },
      {
        label: "HEAD (G1)",
        role: "HEAD",
        userId: headMe.user.id,
        groupId: headMe.user.groupId,
        agencyId: null,
        isGroup3Staff: false,
        client: headClient,
        checkSla: true,
        checkSummary: true,
      },
      {
        label: "CLERK (G1)",
        role: "CLERK",
        userId: clerkMe.user.id,
        groupId: clerkMe.user.groupId,
        agencyId: null,
        isGroup3Staff: false,
        client: clerkClient,
        checkSla: false,
        checkSummary: true,
      },
      {
        label: "STAFF (G1)",
        role: "STAFF",
        userId: staffMe.user.id,
        groupId: staffMe.user.groupId,
        agencyId: null,
        isGroup3Staff: false,
        client: staffClient,
        checkSla: false,
        checkSummary: true,
      },
      {
        label: "STAFF (G3)",
        role: "STAFF",
        userId: staffG3.user.id,
        groupId: group3Id,
        agencyId: null,
        isGroup3Staff: true,
        client: staffG3.client,
        checkSla: false,
        checkSummary: true,
      },
      {
        label: "AGENCY (G1)",
        role: "AGENCY",
        userId: agency.user.id,
        groupId: group1Id,
        agencyId: g1AgencyId,
        isGroup3Staff: false,
        client: agency.client,
        checkSla: false,
        checkSummary: false,
      },
    ];

    const verifyAllActors = async (phaseLabel) => {
      const diffs = [];
      const rows = [];
      for (const actor of actors) {
        const ordersRes = await actor.client.json("/api/orders");
        assert.equal(ordersRes.status, 200, `[${phaseLabel}] ${actor.label} GET /api/orders failed`);
        const apiOrdersSum = summarizeOrdersList(ordersRes.data.data || []);
        const dbAll = queryDbSummary(envCfg, actor, null);
        diffs.push(...compareSummaryCounts(`${phaseLabel}/${actor.label}/orders`, apiOrdersSum, dbAll));

        let fyTotal = "-";
        let fyPersons = "-";
        if (actor.checkSummary) {
          const sumAllRes = await actor.client.json("/api/reports/summary?period=all");
          assert.equal(sumAllRes.status, 200, `[${phaseLabel}] ${actor.label} summary?period=all failed`);
          diffs.push(...compareSummaryCounts(`${phaseLabel}/${actor.label}/summaryAll`, sumAllRes.data.data, dbAll));

          const sumFyRes = await actor.client.json(`/api/reports/summary?period=yearly&year=${fyBE}`);
          assert.equal(sumFyRes.status, 200, `[${phaseLabel}] ${actor.label} summary?period=yearly failed`);
          const dbFy = queryDbSummary(envCfg, actor, fyWindow);
          diffs.push(...compareSummaryCounts(`${phaseLabel}/${actor.label}/summaryFY${fyBE}`, sumFyRes.data.data, dbFy));
          fyTotal = sumFyRes.data.data.total;
          fyPersons = sumFyRes.data.data.totalPersons;

          if (actor.role === "STAFF") {
            const [myRow] = runSqlRows(
              envCfg,
              `SELECT COUNT(*)::bigint, COALESCE(SUM(o.person_count), 0)::bigint FROM orders o WHERE o.deleted_at IS NULL AND o.assigned_to_id = ${sqlLiteral(actor.userId)} AND o.created_at >= ${sqlLiteral(fyWindow.from)}::timestamptz AND o.created_at < ${sqlLiteral(fyWindow.to)}::timestamptz`,
            );
            const apiMyTotal = Number(sumFyRes.data.data.myAssigned?.total ?? 0);
            const apiMyPersons = Number(sumFyRes.data.data.myAssigned?.totalPersons ?? 0);
            if (apiMyTotal !== Number(myRow[0]) || apiMyPersons !== Number(myRow[1])) {
              diffs.push(`${phaseLabel}/${actor.label}/myAssigned: api=(${apiMyTotal},${apiMyPersons}) db=(${myRow[0]},${myRow[1]})`);
            }
          }

          if (actor.role === "HEAD") {
            const u1001Row = (sumFyRes.data.data.byStaff || []).find((s) => s.staffId === staffMe.user.id);
            const [dbStaffRow] = runSqlRows(
              envCfg,
              `SELECT COUNT(*)::bigint, COALESCE(SUM(o.person_count), 0)::bigint FROM orders o LEFT JOIN agencies a ON a.id = o.unit_id AND a.deleted_at IS NULL WHERE o.deleted_at IS NULL AND a.group_id = ${sqlLiteral(actor.groupId)} AND o.assigned_to_id = ${sqlLiteral(staffMe.user.id)} AND o.created_at >= ${sqlLiteral(fyWindow.from)}::timestamptz AND o.created_at < ${sqlLiteral(fyWindow.to)}::timestamptz`,
            );
            if (
              Number(u1001Row?.total ?? 0) !== Number(dbStaffRow[0]) ||
              Number(u1001Row?.totalPersons ?? 0) !== Number(dbStaffRow[1])
            ) {
              diffs.push(`${phaseLabel}/HEAD/byStaff[u1001]: api=(${u1001Row?.total},${u1001Row?.totalPersons}) db=(${dbStaffRow[0]},${dbStaffRow[1]})`);
            }
          }
        } else {
          const draftsRes = await actor.client.json("/api/order-drafts");
          assert.equal(draftsRes.status, 200);
          const [dbDraftRow] = runSqlRows(
            envCfg,
            `SELECT COUNT(*)::bigint FROM order_drafts WHERE deleted_at IS NULL AND unit_id = ${sqlLiteral(actor.agencyId)}`,
          );
          if ((draftsRes.data.data || []).length !== Number(dbDraftRow[0])) {
            diffs.push(`${phaseLabel}/AGENCY/drafts: api=${(draftsRes.data.data || []).length} db=${dbDraftRow[0]}`);
          }
        }

        if (actor.checkSla) {
          const slaRes = await actor.client.json("/api/orders/sla");
          assert.equal(slaRes.status, 200, `[${phaseLabel}] ${actor.label} /api/orders/sla failed`);
          const dbSla = queryDbSla(envCfg, actor);
          const apiSla = slaRes.data.data?.summary;
          if (
            !apiSla ||
            Number(apiSla.normal) !== dbSla.normal ||
            Number(apiSla.nearDue) !== dbSla.nearDue ||
            Number(apiSla.overdue) !== dbSla.overdue
          ) {
            diffs.push(`${phaseLabel}/${actor.label}/sla: api=${JSON.stringify(apiSla)} db=${JSON.stringify(dbSla)}`);
          }
        }

        rows.push({
          role: actor.label,
          orders: apiOrdersSum.total,
          persons: apiOrdersSum.totalPersons,
          draft: apiOrdersSum.byStatus.DRAFT ?? 0,
          fyOrders: fyTotal,
          fyPersons,
        });
      }

      if (diffs.length > 0) {
        throw new Error(`Reconciliation mismatches in ${phaseLabel}:\n  - ${diffs.join("\n  - ")}`);
      }
      console.log(`\n[${phaseLabel}] PASS (${actors.length} roles matched 100% against PostgreSQL):`);
      console.table(rows);
    };

    // 1. Baseline check across all roles
    await verifyAllActors("BASELINE");

    // 2. State-transition lifecycle check: DRAFT -> RECEIVED -> ASSIGNED -> AUDITING -> DELETE
    const form = new FormData();
    form.append("file", new Blob([buildValidPdfBuffer()], { type: "application/pdf" }), "audit.pdf");
    const upRes = await agency.client.json("/api/files/upload", { method: "POST", body: form });
    assert.equal(upRes.status, 200, `upload failed: ${JSON.stringify(upRes.data)}`);

    const orderTypesRes = await agency.client.json("/api/config/order-types");
    const firstOrderType = (orderTypesRes.data.data || [])[0];
    assert.ok(firstOrderType, "order-types must not be empty");

    const createRes = await agency.client.json("/api/orders", {
      method: "POST",
      body: {
        unitId: g1AgencyId,
        documentCategory: "ORDER",
        orderNo: `AUD-${suffix}`,
        orderDate: "2026-12-13",
        bookNoMoe: `ศธ Audit/${suffix}`,
        dateMoe: "2026-12-13",
        subject: "[AUDIT] ทดสอบความสอดคล้องยอดคำสั่งและจำนวนราย",
        orderType: firstOrderType.typeName,
        orderTypeId: firstOrderType.id,
        positionTitle: "ครู",
        academicStanding: "ชำนาญการ",
        personCount: 3,
        mainFileToken: upRes.data.token,
        attachmentTokens: [],
      },
    });
    assert.equal(createRes.status, 201, `create DRAFT order failed: ${JSON.stringify(createRes.data)}`);
    tempOrderId = createRes.data.data.id;
    await verifyAllActors("AFTER_CREATE_DRAFT");

    const recvRes = await clerkClient.json(`/api/orders/${tempOrderId}/receive`, {
      method: "POST",
      body: { bookNoOtepc: `กคศ-AUD-${suffix}`, bookNoMission: `ภต-AUD-${suffix}`, dateMission: "2026-12-13" },
    });
    assert.equal(recvRes.status, 200, `receive failed: ${JSON.stringify(recvRes.data)}`);
    await verifyAllActors("AFTER_RECEIVE");

    const assignRes = await headClient.json("/api/tasks/assign", {
      method: "POST",
      body: { orderId: tempOrderId, staffId: staffMe.user.id },
    });
    assert.equal(assignRes.status, 200, `assign failed: ${JSON.stringify(assignRes.data)}`);
    await verifyAllActors("AFTER_ASSIGN");

    const acceptRes = await staffClient.json(`/api/tasks/${tempOrderId}/accept`, { method: "POST" });
    assert.equal(acceptRes.status, 200, `accept failed: ${JSON.stringify(acceptRes.data)}`);
    await verifyAllActors("AFTER_ACCEPT_AUDITING");

    const delRes = await adminClient.json(`/api/orders/${tempOrderId}`, { method: "DELETE" });
    assert.equal(delRes.status, 200, `soft delete order failed: ${JSON.stringify(delRes.data)}`);
    tempOrderId = null;
    await verifyAllActors("AFTER_SOFT_DELETE");
  } finally {
    if (tempOrderId) {
      await adminClient.json(`/api/orders/${tempOrderId}`, { method: "DELETE" }).catch(() => {});
    }
    for (const uid of tempUserIds) {
      await adminClient.json(`/api/users/${uid}`, { method: "DELETE" }).catch(() => {});
    }
  }
}

main().catch((err) => {
  console.error(err?.stack || err);
  process.exit(1);
});
