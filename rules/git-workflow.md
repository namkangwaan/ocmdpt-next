# Git Workflow — oCMD Platform

## What MUST NOT be committed

```gitignore
.env
.env.local
.env.production
backend/uploads/
```

These are already in `.gitignore` — never force-add them.

## Commit Message Format

```
<type>(<scope>): <description in Thai or English>

feat(orders): เพิ่มฟีเจอร์ export Excel
fix(auth): แก้ bug refresh token หมดอายุ
security(files): เปลี่ยน token generation เป็น crypto/rand
refactor(handlers): ปรับ error handling ให้ consistent
chore(docker): อัปเดต NODE_ENV ใน docker-compose
```

Types: `feat` / `fix` / `security` / `refactor` / `chore` / `docs`

## Before Every Commit Checklist

1. ไม่มี `.env` หรือ secret ติดมาใน staged files
2. ไม่มี `console.log` debug ค้างในโค้ด frontend
3. ไม่มี `fmt.Println` debug ค้างในโค้ด Go
4. Code Review Checklist ใน `rules/security.md` ผ่านครบ 7 ข้อ
5. ถ้าแก้ Go backend → rebuild Docker ผ่านแล้ว (`docker compose ps` healthy)

## Branch Naming

```
feature/<short-description>    → feature/sla-management
fix/<short-description>        → fix/order-note-idor
security/<short-description>   → security/file-token-rand
```

## Pull Request / Code Review

ทุก PR ที่แก้ Go backend ต้อง:
- ระบุว่า rebuild Docker แล้วและ container healthy
- ระบุ route ใหม่ที่เพิ่ม (ถ้ามี) พร้อมบอก middleware ที่ใช้
- ถ้าเพิ่ม env var ใหม่ → อัปเดต `docker-compose.yml` และแจ้งทีมด้วย
