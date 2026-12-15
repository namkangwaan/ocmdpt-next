# oCMD Platform — Multi-Environment Docker & k6 Load Testing Guide

คู่มือสำหรับตั้งค่า Docker Compose แยกตามสภาพแวดล้อม (**Staging**, **Test Server**, **Production Server**) และทดสอบประสิทธิภาพด้วย **k6 Load Test**

---

## 1. ตารางเปรียบเทียบแต่ละสภาพแวดล้อม

| รายการ | Staging (`staging`) | Test Server (`test-server`) | Production (`prod`) |
| --- | --- | --- | --- |
| **Compose Project (`-p`)** | `ocmdpt-staging` | `ocmdpt-test` | `ocmdpt-prod` |
| **Compose Files** | `compose.base.yml` + `compose.staging.yml` | `compose.base.yml` + `compose.test-server.yml` | `compose.base.yml` + `compose.prod.yml` |
| **Env File** | `deploy/env/.env.staging` | `deploy/env/.env.test` | `deploy/env/.env.prod` |
| **Nginx Config** | [nginx.staging.conf](file:///d:/src/ocmdpt-next/deploy/nginx/nginx.staging.conf) | [nginx.test.conf](file:///d:/src/ocmdpt-next/deploy/nginx/nginx.test.conf) | [nginx.prod.conf](file:///d:/src/ocmdpt-next/deploy/nginx/nginx.prod.conf) |
| **Nginx Port (Host)** | `127.0.0.1:8091` | `127.0.0.1:8080` | `127.0.0.1:8088` |
| **Go API Port (Host)** | `127.0.0.1:8092` | `127.0.0.1:8093` | `127.0.0.1:8090` |
| **PG `max_connections`** | `150` | `200` | `300` |
| **DB Pool (Open / Idle)** | `50` / `25` | `80` / `30` | `100` / `40` |
| **Rate Limit (API / Auth)** | `20r/s` / `10r/m` | `30r/s` / `15r/m` | `15r/s` / `6r/m` |
| **Swagger (`/swagger/`)** | ปิด (`403`) | เฉพาะ IP ภายใน / VPN | ปิด (`403`) |
| **k6 Loadtest Profile** | มี (`--profile loadtest`) | มี (`--profile loadtest`) | ไม่มี (ไม่ติดตั้งบน Prod) |

---

## 2. ขั้นตอนการเปิดใช้งานตามสภาพแวดล้อม

1. คัดลอกไฟล์แม่แบบของสภาพแวดล้อมที่ต้องการ และกรอก secrets (`POSTGRES_PASSWORD`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `SALT_KEY`, `ENCRYPTION_KEY`) ให้ครบ:
   ```powershell
   # ตัวอย่าง Staging
   Copy-Item deploy/env/.env.staging.example deploy/env/.env.staging

   # ตัวอย่าง Test Server
   Copy-Item deploy/env/.env.test.example deploy/env/.env.test

   # ตัวอย่าง Production
   Copy-Item deploy/env/.env.prod.example deploy/env/.env.prod
   ```

2. สั่ง Start / Stop ด้วยคำสั่งใน `package.json`:
   - **Staging:** `pnpm staging:up` / `pnpm staging:down`
   - **Test Server:** `pnpm test-server:up` / `pnpm test-server:down`
   - **Production:** `pnpm prod:up` / `pnpm prod:down`

> **หมายเหตุ:** แต่ละสภาพแวดล้อมใช้ชื่อ project (`-p`) แยกกัน จึงมี volumes (`pgdata`, `uploads`) และ network แยกจากกัน 100%

---

## 3. การรัน k6 Load Test

| โปรไฟล์ | คำสั่ง | รูปแบบโหลด | จุดประสงค์ |
| --- | --- | --- | --- |
| `smoke` | `pnpm test:load:smoke` | 5 VUs (35 วินาที) | ยืนยันระบบ/route/DB ทำงานปกติหลัง deploy |
| `load` | `pnpm test:load:load` | 15 → 30 → 50 VUs (~2 นาที 10 วินาที) | ทดสอบโหลดใช้งานจริงและตรวจ `p(95) < 500ms` |
| `stress` | `pnpm test:load:stress` | 30 → 60 → 100 VUs (2 นาที) | หาจุดคอขวดของ DB Pool, CPU และ Nginx rate limit |

หากต้องการทดสอบ Endpoint ที่ต้อง Login (`/api/orders`, `/api/reports/summary`) ให้กำหนด `K6_USERNAME` และ `K6_PASSWORD` ใน `.env.staging` หรือ `.env.test` (เฉพาะบัญชีทดสอบ) ก่อนรัน

### การปรับจูนสำหรับ Production
- ใช้ `scripts/benchmark-capacity.mjs` ควบคู่กับผล `k6` เพื่อปรับ `DB_MAX_OPEN_CONNS` / `DB_MAX_IDLE_CONNS` และ `RATE_LIMIT_RPS` ใน `deploy/env/.env.prod` รวมถึง `limit_req_zone` ใน [nginx.prod.conf](file:///d:/src/ocmdpt-next/deploy/nginx/nginx.prod.conf)
- เมื่อนำ Nginx ไปอยู่หน้าสุด (Edge Proxy) บน Production ให้กำหนด `r.SetTrustedProxies(...)` ใน [backend/main.go](file:///d:/src/ocmdpt-next/backend/main.go) ให้ตรงกับ IP ของ proxy จริง
