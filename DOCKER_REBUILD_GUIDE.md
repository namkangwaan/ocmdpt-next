# 🐳 คู่มือ Rebuild Docker API Service

## 📋 ภาพรวม

เมื่อมีการแก้ไข Backend API (Go) จำเป็นต้อง **rebuild Docker container** เสมอ เพราะ:
- Go เป็น compiled language ต้อง compile ใหม่
- Docker image ต้อง rebuild เพื่อให้มีโค้ดใหม่
- Container เดิมยังใช้ image เก่าอยู่

---

## 🚀 วิธี Rebuild (แนะนำ)

### วิธีที่ 1: ใช้ PowerShell Script (ง่ายที่สุด)

```powershell
.\rebuild-api.ps1
```

**คุณสมบัติ:**
- ✅ เมนูเลือกวิธี Rebuild
- ✅ Rebuild เฉพาะ API หรือทั้งหมด
- ✅ Clean Build (ลบ cache)
- ✅ ดูสถานะและ Logs
- ✅ คำแนะนำแบบ Step-by-step

---

### วิธีที่ 2: ใช้ Docker Compose Commands

#### 🎯 Rebuild เฉพาะ API (แนะนำ)
```bash
# 1. หยุด API container
docker-compose stop api

# 2. ลบ API container เดิม
docker-compose rm -f api

# 3. Build API image ใหม่ (ไม่ใช้ cache)
docker-compose build --no-cache api

# 4. เริ่ม API container
docker-compose up -d api

# 5. ดู logs
docker-compose logs -f api
```

#### 🔄 Rebuild ทั้งหมด (API + Database)
```bash
# 1. หยุดทุก service
docker-compose down

# 2. Build ใหม่
docker-compose build --no-cache

# 3. เริ่มทุก service
docker-compose up -d

# 4. ดู logs
docker-compose logs -f
```

#### 🧹 Clean Build (แก้ปัญหา)
```bash
# 1. หยุดและลบทุกอย่าง
docker-compose down --rmi all

# 2. ลบ build cache
docker builder prune -af

# 3. Build ใหม่
docker-compose build --no-cache

# 4. เริ่ม services
docker-compose up -d
```

---

## 📊 ตรวจสอบสถานะ

### ดูสถานะ Container
```bash
docker-compose ps
```

**ผลลัพธ์ที่ถูกต้อง:**
```
NAME         STATUS         PORTS
ocmdpt_api   Up 2 minutes   0.0.0.0:8090->8090/tcp
ocmdpt_db    Up 2 minutes   5432/tcp
```

### ดู Logs
```bash
# Logs ของ API
docker-compose logs -f api

# Logs ของ Database
docker-compose logs -f db

# Logs ทั้งหมด
docker-compose logs -f

# Logs 50 บรรทัดล่าสุด
docker-compose logs --tail=50 api
```

### ตรวจสอบ Health
```bash
# ตรวจสอบ API health endpoint
curl http://localhost:8090/health

# ตรวจสอบใน PowerShell
Invoke-WebRequest http://localhost:8090/health
```

---

## 🔍 เมื่อไหร่ต้อง Rebuild?

### ✅ ต้อง Rebuild เมื่อ:
- แก้ไขโค้ด Go ใน `backend/` folder
- เพิ่ม/ลบ dependencies ใน `go.mod`
- แก้ไข `backend/Dockerfile`
- แก้ไข `docker-compose.yml`
- เพิ่ม/แก้ไข API endpoints
- แก้ไข database models
- แก้ไข environment variables

### ❌ ไม่ต้อง Rebuild เมื่อ:
- แก้ไข Frontend (Next.js) - ใช้ Hot Reload
- แก้ไข CSS/Tailwind
- แก้ไข React Components
- แก้ไข `.env` (แค่ restart container)

---

## 🛠️ คำสั่งที่มีประโยชน์

### การจัดการ Container

```bash
# เริ่ม services
docker-compose up -d

# หยุด services
docker-compose stop

# Restart services
docker-compose restart

# Restart เฉพาะ API
docker-compose restart api

# หยุดและลบ containers
docker-compose down

# หยุดและลบ containers + volumes
docker-compose down -v
```

### การดู Logs

```bash
# Logs แบบ real-time
docker-compose logs -f api

# Logs 100 บรรทัดล่าสุด
docker-compose logs --tail=100 api

# Logs ตั้งแต่เวลาที่กำหนด
docker-compose logs --since 10m api

# Logs ทั้งหมด
docker-compose logs api
```

### เข้าไปใน Container

```bash
# เข้าไปใน API container
docker exec -it ocmdpt_api sh

# เข้าไปใน Database container
docker exec -it ocmdpt_db psql -U postgres -d ocmdpt

# รัน command ใน container
docker exec ocmdpt_api ls -la
```

### ตรวจสอบทรัพยากร

```bash
# ดูการใช้ CPU/Memory
docker stats ocmdpt_api ocmdpt_db

# ดูขนาด Images
docker images | grep ocmdpt

# ดูขนาด Volumes
docker volume ls
docker volume inspect ocmdpt-next_pgdata
```

---

## 🐛 แก้ปัญหาที่พบบ่อย

### 1. Container ไม่เริ่มหลัง Rebuild

**สาเหตุ:** Port ถูกใช้งานอยู่

**แก้ไข:**
```bash
# ตรวจสอบ port 8090
netstat -ano | findstr :8090

# หยุด process ที่ใช้ port
taskkill /PID <PID> /F

# หรือเปลี่ยน port ใน docker-compose.yml
ports:
  - "8091:8090"  # เปลี่ยนจาก 8090 เป็น 8091
```

### 2. Build ล้มเหลว

**สาเหตุ:** Cache เก่าหรือ dependencies ผิดพลาด

**แก้ไข:**
```bash
# Clean build
docker-compose down --rmi all
docker builder prune -af
docker-compose build --no-cache
docker-compose up -d
```

### 3. Database Connection Error

**สาเหตุ:** Database ยังไม่พร้อม

**แก้ไข:**
```bash
# ตรวจสอบ database
docker-compose logs db

# Restart database
docker-compose restart db

# ตรวจสอบ health
docker-compose ps
```

### 4. API ตอบช้า

**สาเหตุ:** Container ใช้ทรัพยากรมาก

**แก้ไข:**
```bash
# ดูการใช้ทรัพยากร
docker stats ocmdpt_api

# Restart container
docker-compose restart api

# เพิ่ม memory limit ใน docker-compose.yml
deploy:
  resources:
    limits:
      memory: 512M
```

### 5. Changes ไม่มีผล

**สาเหตุ:** ลืม rebuild หรือใช้ cache เก่า

**แก้ไข:**
```bash
# Rebuild แบบไม่ใช้ cache
docker-compose build --no-cache api
docker-compose up -d api
```

---

## 📝 Workflow แนะนำ

### การพัฒนา API ปกติ

```bash
# 1. แก้ไขโค้ด Go
# 2. Rebuild API
.\rebuild-api.ps1
# เลือก option 1 (Rebuild API เท่านั้น)

# 3. ทดสอบ
curl http://localhost:8090/health

# 4. ดู logs
docker-compose logs -f api
```

### การแก้ไขครั้งใหญ่

```bash
# 1. Commit โค้ดเดิม
git add .
git commit -m "Before major changes"

# 2. แก้ไขโค้ด
# 3. Clean build
.\rebuild-api.ps1
# เลือก option 3 (Clean Build)

# 4. ทดสอบทั้งหมด
# 5. Commit ถ้าผ่าน
git add .
git commit -m "After major changes"
```

---

## 🎯 Best Practices

### 1. ใช้ .dockerignore
```
# backend/.dockerignore
*.log
*.tmp
.git
.env
node_modules
```

### 2. Multi-stage Build
```dockerfile
# Stage 1: Build
FROM golang:1.21-alpine AS builder
WORKDIR /app
COPY . .
RUN go build -o main .

# Stage 2: Run
FROM alpine:latest
WORKDIR /app
COPY --from=builder /app/main .
CMD ["./main"]
```

### 3. Health Checks
```yaml
healthcheck:
  test: ["CMD-SHELL", "wget -qO- http://localhost:8090/health || exit 1"]
  interval: 15s
  timeout: 5s
  retries: 3
```

### 4. Logging
```bash
# ใช้ structured logging
docker-compose logs -f api | grep ERROR
docker-compose logs -f api | grep WARN
```

---

## 📊 Checklist หลัง Rebuild

- [ ] Container เริ่มสำเร็จ (`docker-compose ps`)
- [ ] Health check ผ่าน (`curl http://localhost:8090/health`)
- [ ] Database connection สำเร็จ (ดู logs)
- [ ] API endpoints ตอบกลับถูกต้อง
- [ ] Frontend เชื่อมต่อ API ได้
- [ ] ไม่มี Error ใน logs
- [ ] Memory/CPU usage ปกติ

---

## 🚨 คำเตือนสำคัญ

### ⚠️ ข้อควรระวัง:
1. **Rebuild จะใช้เวลา** - อาจใช้เวลา 1-5 นาที
2. **Database จะ restart** - ถ้า rebuild ทั้งหมด
3. **Cache จะหาย** - ถ้าใช้ clean build
4. **Connection จะขาด** - ระหว่าง rebuild

### ✅ แนะนำ:
1. **Backup database** - ก่อน rebuild ครั้งใหญ่
2. **Test ใน dev** - ก่อน deploy production
3. **ใช้ Git** - commit ก่อนแก้ไข
4. **ดู logs** - หลัง rebuild ทุกครั้ง

---

## 📚 เอกสารเพิ่มเติม

- [Docker Compose Documentation](https://docs.docker.com/compose/)
- [Dockerfile Best Practices](https://docs.docker.com/develop/dev-best-practices/)
- [Go Docker Guide](https://docs.docker.com/language/golang/)

---

## 🎉 สรุป

### คำสั่งที่ใช้บ่อย:

```bash
# Rebuild API (แนะนำ)
.\rebuild-api.ps1

# หรือ
docker-compose build --no-cache api
docker-compose up -d api

# ดูสถานะ
docker-compose ps

# ดู logs
docker-compose logs -f api

# Restart
docker-compose restart api
```

### เมื่อแก้ไข API:
1. ✅ แก้ไขโค้ด
2. ✅ Rebuild container
3. ✅ ตรวจสอบ logs
4. ✅ ทดสอบ API
5. ✅ Commit โค้ด

**อย่าลืม: แก้ API = ต้อง Rebuild!** 🔄

---

**อัพเดทล่าสุด:** 11 เมษายน 2026

## Required secrets: SALT_KEY and ENCRYPTION_KEY

The API refuses to start unless `SALT_KEY` and `ENCRYPTION_KEY` (>= 32 bytes) are set; there are no defaults.
`docker-compose.yml` passes both (plus optional `SALT_KEY_OLD`) from `.env`.

Existing databases created while the container used the old built-in default (`SALT_KEY` was not passed
to Docker) must keep that value as `SALT_KEY_OLD` so old password hashes and encrypted ID cards still verify/decrypt.
New ID-card encryption uses `ENCRYPTION_KEY`; old ciphertext is still read via `SALT_KEY` / `SALT_KEY_OLD`.
Note: `generateIDCode` aliases are salted with `SALT_KEY`, so aliases created before this change in Docker will differ.
