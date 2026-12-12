---
description: กฎ Deployment — วิธี deploy บน Production Server และวิธีรัน Docker บนเครื่อง Dev
globs: ["docker-compose*.yml", "Dockerfile*", ".env*", "Makefile"]
---

# กฎ Deployment

## ภาพรวม Infrastructure

```
root/
├── docker-compose.yml          ← Base config (ทุก environment)
├── docker-compose.dev.yml      ← Dev override (auto-loaded)
├── docker-compose.prod.yml     ← Production override
├── docker-compose.scaled.yml   ← Scaled override (3x web, 2x OCR)
├── .env                        ← Dev env (auto-loaded)
├── .env.production             ← Production env (--env-file)
├── Makefile                    ← Shortcut commands (ใช้ตัวนี้เสมอ)
└── my-circular-app/
    ├── Dockerfile              ← Unified multi-stage (ไฟล์จริงที่ compose ใช้)
    │   targets: deps, deps-worker, builder, web-builder,
    │            runner (dev), runner-prod (prod), worker
    ├── Dockerfile.prod         ← Legacy standalone (ไม่ได้ใช้ใน compose)
    ├── Dockerfile.worker       ← Standalone worker (deploy แยก)
    └── src/workers/
        └── package.json        ← Worker-only deps (amqplib + @prisma/client)
```

---

## 🖥️ Production Server (Ubuntu)

Working directory ต้องเป็น **root เสมอ**: `circular-app-claude/`

### Deploy ครั้งแรก / Full restart

```bash
make prod
```

### Rebuild + Deploy (เมื่อมีโค้ดใหม่)

```bash
make prod-rebuild
# = down → build → up (ทุก service)
```

### Rebuild เฉพาะ service (เร็วกว่า — ไม่กระทบ service อื่น)

```bash
make prod-build-web       # rebuild web-app เท่านั้น
make prod-build-worker    # rebuild worker เท่านั้น
```

### กรณีพิเศษ: Schema เปลี่ยน (เพิ่ม/ลบ column)

```bash
# 1. รัน migration บน production database โดยตรง (ทำก่อนเสมอ)
docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.production \
  exec postgres psql -U circularx_admin -d circular_data \
  -c 'ALTER TABLE "circulars" ADD COLUMN IF NOT EXISTS "newCol" TEXT;'

# 2. Rebuild ทันที — Prisma client ต้อง sync กับ schema ใหม่
make prod-build-web
make prod-build-worker
```

> ⚠️ ถ้า rebuild ช้าหรือข้าม browser จะเห็น "Failed to find Server Action"
> และหน้ารายละเอียดจะ redirect กลับทันที เพราะ Prisma query ล้มเหลว

### Scaled mode (3x web-app, 2x OCR + Nginx LB)

```bash
make prod-scaled
```

### ดู logs / Health

```bash
make prod-logs            # ทุก service (follow)
make health               # ตรวจ Web App, OCR, Storage, gRPC, PostgreSQL
make status               # แสดงสถานะ container ทั้งหมด
```

### กฎ Production ที่ห้ามทำ

- ห้ามใช้ `.env` แทน `.env.production` — ค่า config ผิด อาจ expose dev secrets
- ห้าม `docker compose up` จาก `my-circular-app/` — ใช้ compose file ผิดชุด
- ห้ามแก้ `my-circular-app/docker-compose.yml` เพื่อ prod — ไฟล์นั้นเป็น dev standalone
- ห้ามข้าม rebuild หลัง schema change — Prisma mismatch ทำให้หน้า detail ใช้ไม่ได้

---

## 💻 Dev Machine (Local Docker)

Working directory: `circular-app-claude/`

### รัน Docker stack สำหรับ dev

```bash
make dev
# ไม่ต้องใส่ --env-file เพราะ .env ถูก auto-load
```

### Rebuild เฉพาะ service

```bash
make dev-build-web       # web-app (target: runner)
make dev-build-worker    # worker (target: worker)
```

### ความแตกต่าง Dev vs Prod image

| รายการ | Dev runner | Prod runner-prod |
|--------|-----------|-----------------|
| User | root | nextjs (non-root, uid 1001) |
| Healthcheck | ไม่มี | มี /api/health |
| tini (graceful shutdown) | ไม่มี | มี |
| TZ=Asia/Bangkok | ไม่มี | มี |
| Hot-reload | ไม่มี ต้อง rebuild | ไม่มี |

ต้องการ hot-reload ให้รัน pnpm dev ตรงบน machine — เร็วกว่า Docker

---

## ⚡ Local Development (ไม่ผ่าน Docker)

```bash
cd my-circular-app
pnpm install      # ติดตั้ง deps ทั้งหมด
pnpm validate     # TypeScript check
pnpm dev          # hot-reload ที่ http://localhost:3000
```

Infrastructure services (postgres, redis, rabbitmq, ocr, storage) ยังต้องรันผ่าน Docker:

```bash
make dev          # start Docker services ก่อน
# แล้วค่อยรัน pnpm dev แยก บน terminal อีกหน้าต่าง
```

---

## 📦 Docker Image Architecture

### Dockerfile Stages (my-circular-app/Dockerfile)

| Stage | Base | บทบาท | ใช้โดย |
|-------|------|--------|--------|
| deps | node:22-alpine | Full deps + native addons (sharp) | web-app build |
| deps-worker | node:22-alpine | Minimal: amqplib + @prisma/client | worker เท่านั้น |
| builder | node:22-alpine | Prisma generate + source copy | ทุก stage |
| web-builder | builder | pnpm build (Next.js standalone) | runner stages |
| runner | node:22-alpine | Dev web-app (root user) | make dev |
| runner-prod | node:22-alpine | Prod web-app (non-root, tini) | make prod |
| worker | node:22-alpine | Worker (deps-worker + src/workers/) | make prod |

### Worker Dependencies (src/workers/package.json)

Worker ใช้เพียง 2 production packages:
- amqplib — RabbitMQ (queue jobs)
- @prisma/client — PostgreSQL (database)
- HTTP calls ใช้ native fetch (Node.js built-in) ไม่ต้องการ axios หรือ undici

ห้ามเพิ่ม frontend packages ลง src/workers/package.json
ถ้า worker ต้องการ package ใหม่ ให้ตรวจสอบก่อนว่า import จาก worker code จริงๆ

### Image Sizes (reference)

| Image | Size | Stage |
|-------|------|-------|
| web-app | ~647MB | runner-prod |
| worker | ~389MB | worker |
| ocr-service | ~578MB | Python/FastAPI |
| storage-service | ~24MB | Go binary |

---

## 🔁 Workflow หลัง Code Change

```
แก้โค้ด
    ↓
pnpm validate && pnpm lint     ← ต้องผ่านก่อน commit เสมอ
    ↓
git commit & push
    ↓
(บน production server) git pull
    ↓
เปลี่ยน Prisma schema?
  YES → ALTER TABLE + make prod-build-web + make prod-build-worker
  NO ↓
แก้ web-app code?
  YES → make prod-build-web
  NO ↓
แก้ worker code?
  YES → make prod-build-worker
  NO ↓
  make prod-rebuild  (safe เสมอ ถ้าไม่แน่ใจ)
```
