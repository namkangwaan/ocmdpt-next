# oCMD Platform — Staging & k6 Load Testing Guide

คู่มือสำหรับตั้งค่า **Staging Environment** (แยกจาก Development 100%) และทดสอบประสิทธิภาพด้วย **k6 Load Test** ก่อนติดตั้งขึ้น **Test Server** และ **Production Server**

---

## 1. โครงสร้างไฟล์ที่เกี่ยวข้อง

- [docker-compose.staging.yml](file:///d:/src/ocmdpt-next/docker-compose.staging.yml) — Stack แยก (`ocmdpt_staging_db`, `ocmdpt_staging_api`, `ocmdpt_staging_nginx`, และ profile `loadtest` สำหรับ `k6`)
- [.env.staging.example](file:///d:/src/ocmdpt-next/.env.staging.example) — แม่แบบตัวแปรสภาพแวดล้อมสำหรับ Staging (`NODE_ENV=production`)
- [deploy/nginx/nginx.staging.conf](file:///d:/src/ocmdpt-next/deploy/nginx/nginx.staging.conf) — Nginx Reverse Proxy พร้อม `limit_req_zone`, Security Headers, WebSocket proxy และปิด `/swagger/` จากภายนอก
- [tests/load/api-load.js](file:///d:/src/ocmdpt-next/tests/load/api-load.js) — สคริปต์ k6 รองรับ 3 โปรไฟล์ (`smoke`, `load`, `stress`)

---

## 2. การเตรียมและเปิดใช้งาน Staging

1. คัดลอกไฟล์ `.env.staging.example` เป็น `.env.staging` และสร้างค่า secret ที่แข็งแรง (ห้ามใช้ค่าว่างหรือค่า default):
   ```powershell
   Copy-Item .env.staging.example .env.staging
   ```
   กำหนดค่า `POSTGRES_PASSWORD`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `SALT_KEY`, `ENCRYPTION_KEY` (อย่างน้อย 32 bytes) ให้ครบ

2. เปิด Staging stack:
   ```powershell
   pnpm staging:up
   ```
   - Nginx Staging ฟังที่ `http://127.0.0.1:8091`
   - Go API Staging ฟังที่ `http://127.0.0.1:8092` (ไม่ชนกับ Dev ที่ `8090`)
   - ตรวจสอบสถานะ:
     ```powershell
     Invoke-RestMethod http://127.0.0.1:8091/health
     ```

3. ปิด Staging stack เมื่อทดสอบเสร็จ:
   ```powershell
   pnpm staging:down
   ```

---

## 3. การรัน k6 Load Test

### โปรไฟล์ที่รองรับ (`K6_PROFILE`)
| โปรไฟล์ | คำสั่ง | รูปแบบโหลด | จุดประสงค์ |
| --- | --- | --- | --- |
| `smoke` | `pnpm test:load:smoke` | 5 VUs นาน 35 วินาที | ยืนยันระบบ/route/DB ทำงานปกติหลัง deploy |
| `load` | `pnpm test:load:load` | 15 → 30 → 50 VUs (~2 นาที 10 วินาที) | ทดสอบโหลดใช้งานจริงและตรวจ p95 < 500ms |
| `stress` | `pnpm test:load:stress` | 30 → 60 → 100 VUs (2 นาที) | หาจุดคอขวดของ DB Pool, CPU และ Nginx rate limit |

### กรณีต้องการทดสอบ Endpoint ที่ต้อง Login (`/api/orders`, `/api/reports/summary`)
ตั้งค่า `K6_USERNAME` และ `K6_PASSWORD` ใน `.env.staging` (ใช้บัญชีทดสอบสำหรับ Staging เท่านั้น) แล้วรันคำสั่งเดิม — `setup()` จะ login เพื่อรับ `access_token` cookie อัตโนมัติ

### กรณีรัน k6 บนเครื่อง Test Server โดยตรง (ไม่ผ่าน Docker k6)
```bash
k6 run -e BASE_URL=http://127.0.0.1:8091 -e K6_PROFILE=load tests/load/api-load.js
```

---

## 4. การอ่านผล k6 และปรับจูน Pool / Nginx สำหรับ Production

1. **ดูค่า `http_req_duration` (`p(95)`, `p(99)`) และ `http_req_failed`:**
   - เป้าหมายมาตรฐาน: `p(95) < 500ms`, `p(99) < 1200ms`, `http_req_failed < 1%`
   - หาก `p(95)` สูงเมื่อ VU เพิ่ม ให้เพิ่ม `DB_MAX_OPEN_CONNS` / `DB_MAX_IDLE_CONNS` ใน `.env.staging` (โดยให้ผลรวม `DB_MAX_OPEN_CONNS × จำนวน API replicas` น้อยกว่า `max_connections` ของ PostgreSQL อย่างน้อย 15–20%)
2. **ดูค่า `rate_limited_rate` (HTTP 429):**
   - ใน [nginx.staging.conf](file:///d:/src/ocmdpt-next/deploy/nginx/nginx.staging.conf) ตั้งค่า `api_limit` ไว้ที่ `20r/s` (`burst=40`) และ `auth_limit` ไว้ที่ `10r/m` (`burst=5`)
   - หากทราฟฟิกจริงจากหน่วยงาน (NAT IP เดียวกัน) ติด 429 มากเกินไป ให้ปรับ `rate=...r/s` ใน Nginx และ `RATE_LIMIT_RPS` / `RATE_LIMIT_BURST` ใน `.env` ให้สอดคล้องกัน และตั้ง `r.SetTrustedProxies(...)` ใน [backend/main.go](file:///d:/src/ocmdpt-next/backend/main.go) ให้ตรง IP ของ Nginx จริง
3. **ใช้ร่วมกับ `scripts/benchmark-capacity.mjs`:**
   ```powershell
   node scripts/benchmark-capacity.mjs --base-url=http://127.0.0.1:8091 --pg-max-conns=150
   ```
