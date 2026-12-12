# Docker Workflow — oCMD Platform

## When to Rebuild

| เปลี่ยนอะไร | ต้องทำอะไร |
|------------|-----------|
| ไฟล์ `.go` ใดก็ตามใน `backend/` | `docker compose build --no-cache api && docker compose up -d api` |
| `docker-compose.yml` (env vars, ports) | `docker compose up -d` (ไม่ต้อง build ใหม่) |
| ไฟล์ frontend `.ts` / `.tsx` | `pnpm dev` reload อัตโนมัติ — ไม่ต้อง rebuild Docker |
| `go.mod` / `go.sum` (เพิ่ม dependency) | `docker compose build --no-cache api && docker compose up -d api` |

## Standard Commands

```bash
# Rebuild + restart backend only
docker compose build --no-cache api && docker compose up -d api

# Restart without rebuild (env change only)
docker compose up -d

# Check if containers are running
docker compose ps

# Follow backend logs live
docker compose logs -f api

# Check last 50 lines of logs
docker compose logs --tail=50 api

# Restart everything from scratch
docker compose down && docker compose up -d
```

## Health Check

หลัง rebuild เสมอให้ตรวจสอบ:
```bash
docker compose ps
# ต้องเห็น: ocmdpt_api → healthy, ocmdpt_db → healthy
```

ถ้า `api` ขึ้นไม่ได้:
```bash
docker compose logs api
# ดู error message — ส่วนใหญ่คือ missing env var หรือ DB connection fail
```

## Common Problems

| อาการ | สาเหตุที่พบบ่อย | วิธีแก้ |
|-------|--------------|--------|
| `api` start แล้ว crash ทันที | env var ขาด (`mustGetEnv` panic) | เช็ค `.env` ว่ามี `JWT_SECRET`, `JWT_REFRESH_SECRET`, `DATABASE_URL` |
| `api` ขึ้นแต่ connect DB ไม่ได้ | `db` container ยังไม่ healthy | รอ 10-15 วิ แล้ว `docker compose up -d api` ใหม่ |
| Docker context error | Context ไม่ใช่ `default` | `docker context use default` |
| Build นาน (cache miss ทั้งหมด) | `--no-cache` flag | ปกติ ≈ 2-3 นาที |

## Production Deployment

ก่อน deploy production เสมอต้องเซ็ต `.env`:
```env
NODE_ENV=production
JWT_SECRET=<random 64+ chars>
JWT_REFRESH_SECRET=<random 64+ chars>
DATABASE_URL=postgresql://user:pass@host:5432/db
ENCRYPTION_KEY=<exactly 32 bytes>
SALT_KEY=<random string>
```
