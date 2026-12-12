# Production Requirement Documentation
## oCMD Platform — สำนักงาน ก.ค.ศ.

**Version:** v0.06  
**Date:** 2026-04-13  
**Status:** Ready for Production Deployment

---

## 1. Production Deployment Checklist

### 1.1 Pre-Deployment Requirements

#### Infrastructure

- [ ] **Server Provisioning**
  - [ ] Production server (VM or bare metal)
  - [ ] Minimum: 4 CPU, 8GB RAM, 50GB SSD
  - [ ] OS: Ubuntu 22.04 LTS or equivalent
  - [ ] Static IP address assigned

- [ ] **Domain & SSL**
  - [ ] Domain name configured (e.g., ocmd.ksp.go.th)
  - [ ] SSL certificate (Let's Encrypt or government CA)
  - [ ] DNS records configured (A, CNAME, MX)

- [ ] **Database Server**
  - [ ] PostgreSQL 15+ installed
  - [ ] Database created with proper encoding (UTF8)
  - [ ] Backup user configured
  - [ ] Connection string tested

- [ ] **Docker Environment**
  - [ ] Docker Engine 24+ installed
  - [ ] Docker Compose v2+ installed
  - [ ] Docker daemon configured for production

#### Security

- [ ] **Firewall Configuration**
  - [ ] Port 443 (HTTPS) open
  - [ ] Port 80 (HTTP) → redirect to HTTPS
  - [ ] Port 22 (SSH) restricted to admin IPs
  - [ ] Database port (5432) blocked from public

- [ ] **Secrets Management**
  - [ ] JWT_SECRET generated (32+ chars, crypto-random)
  - [ ] JWT_REFRESH_SECRET generated
  - [ ] DATABASE_URL configured (no defaults)
  - [ ] ENCRYPTION_KEY generated
  - [ ] SALT_KEY generated
  - [ ] All secrets stored in .env (not in git)

- [ ] **Access Control**
  - [ ] SSH key-based authentication only
  - [ ] Root login disabled
  - [ ] Fail2ban installed and configured
  - [ ] Admin users created with strong passwords

---

### 1.2 Environment Configuration

#### Production .env File

```bash
# Backend Configuration
DATABASE_URL=postgresql://ocmd_user:STRONG_PASSWORD@db:5432/ocmd_production?sslmode=require
JWT_SECRET=super-secret-32-char-random-string-here-change-me
JWT_REFRESH_SECRET=another-secret-32-char-random-string-change-me
ENCRYPTION_KEY=aes-256-key-32-characters-here
SALT_KEY=salt-key-32-characters-random
PORT=8090
NODE_ENV=production

# Frontend Configuration
NEXT_PUBLIC_API_URL=https://api.ocmd.ksp.go.th
NEXT_PUBLIC_APP_URL=https://ocmd.ksp.go.th

# Email Configuration (if applicable)
SMTP_HOST=smtp.ksp.go.th
SMTP_PORT=587
SMTP_USER=noreply@ksp.go.th
SMTP_PASS=email-password-here

# File Storage
FILE_STORAGE_PATH=/var/ocmd/files
MAX_FILE_SIZE=10485760

# Logging
LOG_LEVEL=info
LOG_FILE_PATH=/var/log/ocmd

# Rate Limiting
RATE_LIMIT_REQUESTS=100
RATE_LIMIT_WINDOW=60
```

#### Security Validation

```bash
# Verify no secrets in code
grep -r "JWT_SECRET=" --exclude-dir=node_modules --exclude-dir=.git .
grep -r "password" --include="*.go" --include="*.tsx" .

# Verify .env not in git
git ls-files | grep .env

# Verify secrets are random
echo $JWT_SECRET | wc -c  # Should be 33+ (32 chars + newline)
```

---

### 1.3 Build & Deployment

#### Backend Build

```bash
# Navigate to backend
cd backend

# Build production binary
go build -ldflags="-w -s" -o /app/api/main.exe ./cmd/main.go

# Verify binary
ls -lh /app/api/main.exe

# Test binary (in container)
docker compose run api ./main --version
```

#### Frontend Build

```bash
# Navigate to frontend
cd src

# Install dependencies
pnpm install --frozen-lockfile

# Build production bundle
pnpm build

# Verify build output
ls -lh .next/

# Check bundle size
du -sh .next/static/
```

#### Docker Deployment

```bash
# Pull latest images
docker compose pull

# Build custom images
docker compose build --no-cache

# Run database migrations
docker compose run api ./main migrate

# Seed initial data (first time only)
docker compose run api ./main seed

# Start services
docker compose up -d

# Verify services running
docker compose ps

# Check logs
docker compose logs -f api
docker compose logs -f web
docker compose logs -f db
```

---

### 1.4 Database Migration

#### Migration Strategy

```bash
# 1. Backup existing database
docker compose exec db pg_dump -U ocmd_user ocmd_production > backup_$(date +%Y%m%d_%H%M%S).sql

# 2. Review migration files
ls backend/db/migrations/

# 3. Run migrations
docker compose run api ./main migrate

# 4. Verify schema
docker compose exec db psql -U ocmd_user -d ocmd_production -c "\dt"

# 5. Check migration history
docker compose exec db psql -U ocmd_user -d ocmd_production -c "SELECT * FROM schema_migrations ORDER BY version;"
```

#### Rollback Plan

```bash
# If migration fails, rollback
docker compose exec db psql -U ocmd_user -d ocmd_production < backup_YYYYMMDD_HHMMSS.sql

# Verify rollback
docker compose exec db psql -U ocmd_user -d ocmd_production -c "SELECT COUNT(*) FROM orders;"
```

---

## 2. Post-Deployment Verification

### 2.1 Health Checks

#### API Health

```bash
# Backend health endpoint
curl -f https://api.ocmd.ksp.go.th/health

# Expected response
{
  "status": "ok",
  "database": "connected",
  "timestamp": "2026-04-13T10:00:00Z"
}
```

#### Frontend Health

```bash
# Frontend homepage
curl -f https://ocmd.ksp.go.th

# Check for 200 OK
curl -I https://ocmd.ksp.go.th
```

#### Database Connection

```bash
# Test database connection
docker compose exec db psql -U ocmd_user -d ocmd_production -c "SELECT NOW();"

# Expected: Current timestamp
```

### 2.2 Functional Testing

#### Authentication Flow

```bash
# 1. Login
curl -X POST https://api.ocmd.ksp.go.th/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@ocmd.go.th","password":"secure-password"}' \
  -c cookies.txt

# 2. Verify cookie set
cat cookies.txt

# 3. Access protected endpoint
curl https://api.ocmd.ksp.go.th/api/orders \
  -b cookies.txt

# 4. Logout
curl -X POST https://api.ocmd.ksp.go.th/api/auth/logout \
  -b cookies.txt
```

#### Critical User Flows

- [ ] **Login/Logout** — User can authenticate and session ends properly
- [ ] **Create Order** — CLERK can create new order with PDF attachment
- [ ] **Assign Task** — HEAD can assign order to staff
- [ ] **Update Status** — STAFF can update order status
- [ ] **View Reports** — All users can generate summary reports
- [ ] **Export Data** — Excel export works for large datasets
- [ ] **Upload Files** — PDF upload/download works (max 10MB)
- [ ] **Admin Functions** — User management, group management work

### 2.3 Performance Testing

#### Load Testing

```bash
# Install k6
sudo apt install k6

# Run load test
k6 run scripts/load-test.js

# Expected results:
# - HTTP Req: 1000+
# - Duration: 60s
# - Failed: 0
# - Avg Response Time: < 500ms
# - P95 Response Time: < 1000ms
```

#### Key Metrics

| Metric | Target | Actual | Status |
|--------|--------|--------|--------|
| Homepage Load | < 2s | ___ | ⬜ |
| API Response (avg) | < 500ms | ___ | ⬜ |
| API Response (p95) | < 1000ms | ___ | ⬜ |
| File Upload (10MB) | < 5s | ___ | ⬜ |
| Database Query | < 100ms | ___ | ⬜ |
| Concurrent Users | 100+ | ___ | ⬜ |

---

## 3. Monitoring & Alerting

### 3.1 Application Monitoring

#### Log Aggregation

```yaml
# docker-compose.yml - Logging configuration
services:
  api:
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"
  
  web:
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"
```

#### Log Levels

```go
// Production log levels
ERROR   // System errors, requires immediate attention
WARN    // Potential issues, monitor closely
INFO    // Normal operations (default)
DEBUG   // Detailed debugging (disable in production)
```

#### Key Events to Log

- User login/logout
- Failed authentication attempts
- Data modifications (CRUD)
- Permission denied events
- API errors (5xx)
- Database connection issues
- File upload/download
- Rate limit triggered

### 3.2 Infrastructure Monitoring

#### Resource Monitoring

```bash
# CPU usage
docker stats --no-stream

# Memory usage
docker compose exec api free -m

# Disk usage
df -h

# Network I/O
iftop -P
```

#### Alerting Thresholds

| Metric | Warning | Critical | Action |
|--------|---------|----------|--------|
| CPU Usage | > 70% | > 90% | Scale up or optimize |
| Memory Usage | > 80% | > 95% | Restart or scale |
| Disk Usage | > 75% | > 90% | Clean up or expand |
| Response Time | > 1s | > 3s | Investigate queries |
| Error Rate | > 1% | > 5% | Check logs immediately |
| Database Connections | > 80% | > 95% | Increase pool or optimize |

### 3.3 Uptime Monitoring

#### External Monitoring

```yaml
# Example: Uptime Kuma configuration
monitors:
  - name: oCMD Homepage
    url: https://ocmd.ksp.go.th
    interval: 60s
    timeout: 10s
    expected_status: 200
  
  - name: oCMD API
    url: https://api.ocmd.ksp.go.th/health
    interval: 60s
    timeout: 10s
    expected_status: 200
  
  - name: Database
    type: postgres
    host: db
    port: 5432
    interval: 60s
```

#### Alert Channels

- Email: ops-team@ksp.go.th
- LINE Notify: (configure webhook)
- SMS: (for critical alerts only)

---

## 4. Backup & Recovery

### 4.1 Backup Strategy

#### Database Backup

```bash
#!/bin/bash
# backup-db.sh

BACKUP_DIR="/var/backups/ocmd"
DATE=$(date +%Y%m%d_%H%M%S)
RETENTION_DAYS=30

# Create backup directory
mkdir -p $BACKUP_DIR

# Dump database
docker compose exec -T db pg_dump -U ocmd_user ocmd_production | gzip > $BACKUP_DIR/db_$DATE.sql.gz

# Delete old backups
find $BACKUP_DIR -name "db_*.sql.gz" -mtime +$RETENTION_DAYS -delete

# Upload to remote storage (optional)
# aws s3 cp $BACKUP_DIR/db_$DATE.sql.gz s3://ocmd-backups/db/
```

#### File Backup

```bash
#!/bin/bash
# backup-files.sh

BACKUP_DIR="/var/backups/ocmd"
DATE=$(date +%Y%m%d_%H%M%S)
FILE_STORAGE="/var/ocmd/files"

# Sync files
rsync -avz $FILE_STORAGE/ $BACKUP_DIR/files_$DATE/

# Create tarball
tar -czf $BACKUP_DIR/files_$DATE.tar.gz -C $BACKUP_DIR files_$DATE

# Cleanup
rm -rf $BACKUP_DIR/files_$DATE
```

#### Backup Schedule

```bash
# crontab -e

# Database backup: Daily at 02:00
0 2 * * * /opt/ocmd/backup-db.sh

# File backup: Daily at 03:00
0 3 * * * /opt/ocmd/backup-files.sh

# Weekly full backup: Sunday at 01:00
0 1 * * 0 /opt/ocmd/backup-full.sh
```

### 4.2 Recovery Procedures

#### Database Recovery

```bash
#!/bin/bash
# restore-db.sh

BACKUP_FILE=$1

if [ -z "$BACKUP_FILE" ]; then
  echo "Usage: restore-db.sh <backup-file.sql.gz>"
  exit 1
fi

# Stop application
docker compose stop api web

# Restore database
gunzip -c $BACKUP_FILE | docker compose exec -T db psql -U ocmd_user -d ocmd_production

# Start application
docker compose up -d api web

echo "Database restored from $BACKUP_FILE"
```

#### File Recovery

```bash
#!/bin/bash
# restore-files.sh

BACKUP_FILE=$1
FILE_STORAGE="/var/ocmd/files"

if [ -z "$BACKUP_FILE" ]; then
  echo "Usage: restore-files.sh <backup-file.tar.gz>"
  exit 1
fi

# Stop application
docker compose stop api web

# Extract backup
tar -xzf $BACKUP_FILE -C /tmp/

# Sync files
rsync -avz /tmp/files_/ $FILE_STORAGE/

# Start application
docker compose up -d api web

echo "Files restored from $BACKUP_FILE"
```

#### Recovery Time Objectives

| Scenario | RTO | RPO | Procedure |
|----------|-----|-----|-----------|
| Database corruption | 4 hours | 24 hours | Restore from latest backup |
| File loss | 2 hours | 24 hours | Restore from file backup |
| Server failure | 8 hours | 24 hours | Provision new server, restore all |
| Complete disaster | 24 hours | 7 days | Restore from off-site backups |

---

## 5. Security Hardening

### 5.1 Network Security

#### Firewall Rules

```bash
# UFW configuration
sudo ufw default deny incoming
sudo ufw default allow outgoing

# Allow SSH (restricted)
sudo ufw allow from 10.0.0.0/8 to any port 22

# Allow HTTPS
sudo ufw allow 443/tcp

# Allow HTTP (redirect only)
sudo ufw allow 80/tcp

# Enable firewall
sudo ufw enable
```

#### Docker Network Isolation

```yaml
# docker-compose.yml
networks:
  frontend:
    driver: bridge
  backend:
    driver: bridge
    internal: true  # No external access

services:
  web:
    networks:
      - frontend
      - backend
  
  api:
    networks:
      - backend
  
  db:
    networks:
      - backend  # Internal only
```

### 5.2 Application Security

#### Security Headers

```nginx
# nginx.conf
add_header X-Frame-Options "DENY" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-XSS-Protection "1; mode=block" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';" always;
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
```

#### Rate Limiting

```go
// backend/middleware/rate-limit.go
var limiter = rate.NewLimiter(rate.Every(time.Minute), 100)

func RateLimit() gin.HandlerFunc {
  return func(c *gin.Context) {
    if !limiter.Allow() {
      c.JSON(429, gin.H{"error": "Too many requests"})
      c.Abort()
      return
    }
    c.Next()
  }
}
```

### 5.3 Security Audit Checklist

- [ ] All secrets use `mustGetEnv()` (no defaults)
- [ ] JWT tokens use `crypto/rand` for generation
- [ ] File uploads validate MIME type from content
- [ ] File downloads set `Content-Disposition: attachment`
- [ ] All handlers verify resource ownership
- [ ] Database queries use parameterized statements
- [ ] CSRF protection enabled (X-Requested-With check)
- [ ] Security headers configured
- [ ] HTTPS enforced in production
- [ ] Database connections encrypted (sslmode=require)

---

## 6. Maintenance Procedures

### 6.1 Routine Maintenance

#### Daily Tasks

- [ ] Check error logs (`docker compose logs api | grep ERROR`)
- [ ] Verify backups completed successfully
- [ ] Check disk space (`df -h`)
- [ ] Monitor uptime dashboard

#### Weekly Tasks

- [ ] Review slow query logs
- [ ] Check for security updates
- [ ] Review user activity reports
- [ ] Test backup restoration (staging environment)

#### Monthly Tasks

- [ ] Apply security patches
- [ ] Review and rotate secrets (if needed)
- [ ] Performance optimization review
- [ ] User access review (remove inactive accounts)

### 6.2 Update Procedures

#### Minor Update (No Downtime)

```bash
# 1. Pull new images
docker compose pull

# 2. Recreate containers
docker compose up -d --force-recreate api web

# 3. Verify health
curl https://api.ocmd.ksp.go.th/health

# 4. Check logs
docker compose logs --tail=100 api
```

#### Major Update (Maintenance Window Required)

```bash
# 1. Announce maintenance window
# 2. Put system in maintenance mode
# 3. Backup database
docker compose exec db pg_dump -U ocmd_user ocmd_production | gzip > backup.sql.gz

# 4. Stop all services
docker compose down

# 5. Update images
docker compose pull

# 6. Run migrations
docker compose run api ./main migrate

# 7. Start services
docker compose up -d

# 8. Verify functionality
# 9. Announce completion
```

### 6.3 Incident Response

#### Severity Levels

| Level | Description | Response Time | Example |
|-------|-------------|---------------|---------|
| P0 | Critical - System down | Immediate | Database unreachable |
| P1 | High - Major feature broken | 1 hour | Login not working |
| P2 | Medium - Minor feature broken | 4 hours | Report export failing |
| P3 | Low - Cosmetic issue | 24 hours | UI alignment issue |

#### Incident Report Template

```markdown
## Incident Report

**Date:** YYYY-MM-DD HH:MM
**Severity:** P0/P1/P2/P3
**Duration:** X hours Y minutes
**Affected Services:** API, Web, Database

### Timeline
- HH:MM - Issue detected
- HH:MM - Investigation started
- HH:MM - Root cause identified
- HH:MM - Fix deployed
- HH:MM - Service restored

### Root Cause
[Description]

### Resolution
[Steps taken]

### Prevention
[Actions to prevent recurrence]
```

---

## 7. User Training & Documentation

### 7.1 User Roles Training

#### ADMIN Training (4 hours)

- System overview and architecture
- User and group management
- Role and permission configuration
- API client management
- Audit log review
- Backup and recovery procedures

#### HEAD Training (2 hours)

- Dashboard navigation
- Creating and managing orders
- Task assignment workflow
- Group-level reporting
- Team management

#### CLERK Training (2 hours)

- Order creation and processing
- Status updates
- Document attachment
- Communication with agencies
- Report generation

#### STAFF Training (1 hour)

- Viewing assigned tasks
- Updating task status
- Adding notes and comments
- Document viewing

### 7.2 Documentation Deliverables

- [ ] User Manual (Thai) — PDF download
- [ ] Admin Guide (Thai) — PDF download
- [ ] API Documentation — Swagger UI
- [ ] Video Tutorials — Screen recordings
- [ ] FAQ Document — Common issues
- [ ] Troubleshooting Guide — Step-by-step fixes

---

## 8. Acceptance Criteria

### 8.1 Functional Acceptance

- [ ] All user roles can perform their designated tasks
- [ ] All 7 workflow stages function correctly
- [ ] File upload/download works (max 10MB)
- [ ] Reports generate correctly (Excel, PDF, Word)
- [ ] Task assignment respects group boundaries
- [ ] Access control enforced at API level
- [ ] Audit logs capture all modifications

### 8.2 Non-Functional Acceptance

- [ ] Page load time < 2s (measured with Lighthouse)
- [ ] API response time < 500ms (p95)
- [ ] System handles 100+ concurrent users
- [ ] WCAG 2.1 AA compliance (78/100 minimum)
- [ ] Mobile responsive (320px - 1920px)
- [ ] Cross-browser compatible (Chrome, Firefox, Safari, Edge)

### 8.3 Security Acceptance

- [ ] All secrets validated (no defaults)
- [ ] JWT authentication working
- [ ] CSRF protection enabled
- [ ] SQL injection prevented (parameterized queries)
- [ ] XSS prevented (no dangerouslySetInnerHTML)
- [ ] File upload security validated
- [ ] HTTPS enforced in production

### 8.4 Operational Acceptance

- [ ] Backup procedures documented and tested
- [ ] Monitoring and alerting configured
- [ ] Incident response procedures defined
- [ ] Maintenance procedures documented
- [ ] User training completed
- [ ] Documentation delivered

---

## 9. Sign-Off

### Project Stakeholders

| Role | Name | Signature | Date |
|------|------|-----------|------|
| Project Manager | _______________ | _______________ | _______________ |
| Technical Lead | _______________ | _______________ | _______________ |
| Operations Lead | _______________ | _______________ | _______________ |
| Security Officer | _______________ | _______________ | _______________ |
| End User Representative | _______________ | _______________ | _______________ |

### Deployment Approval

- [ ] All acceptance criteria met
- [ ] All documentation delivered
- [ ] User training completed
- [ ] Backup and recovery tested
- [ ] Monitoring and alerting configured
- [ ] Security audit passed

**Production Deployment Approved:** _______________  
**Date:** _______________

---

**Document Control:**
- **Author:** Development Team
- **Reviewers:** Operations, Security, Stakeholders
- **Approval:** Project Manager
- **Last Updated:** 2026-04-13
- **Version:** v0.06
