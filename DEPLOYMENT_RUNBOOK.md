# Deployment Runbook — oCMD Platform v1.0
**Phase 8.7 Production Deployment**  
**Date:** 2026-04-13  
**Audience:** DevOps Team, System Administrator

---

## 📖 Overview

This runbook provides step-by-step instructions for deploying oCMD Platform v1.0 to production. Follow each section in order. This is a **live deployment guide** — do NOT deviate from documented steps without team approval.

**Estimated Duration:** 2-3 hours (including verification and rollback testing)

**Team Roles During Deployment:**
- **DevOps Lead:** Executes deployment, watches logs, makes go/no-go decisions
- **Backend Lead:** Verifies database migrations, API health
- **Frontend Lead:** Verifies web app loads, user flows work
- **QA Lead:** Conducts smoke tests, captures issues
- **Project Manager:** Communicates status to stakeholders, makes escalation decisions

---

## 🔍 Pre-Deployment Phase (2-3 hours before)

### Step 1: Team Alignment

**Time:** T-3 hours  
**Owner:** Project Manager

```bash
# 1. Hold pre-deployment meeting
- Confirm all team members present
- Review deployment plan
- Discuss escalation procedures
- Set communication protocol (Slack channel, phone numbers)

# 2. Verify go/no-go decision
- All tests passing: ✅ Confirm
- Documentation reviewed: ✅ Confirm  
- Rollback plan tested: ✅ Confirm
- All team ready: ✅ Confirm
```

**Sign-off:** All team leads acknowledge readiness

---

### Step 2: System Health Check

**Time:** T-2.5 hours  
**Owner:** DevOps Lead

```bash
# Verify production server is accessible and healthy
ssh -i ~/.ssh/ocmd-prod.pem ubuntu@ocmd.ksp.go.th

# Check server resources
free -h              # Memory usage should be < 50%
df -h /              # Disk usage should be < 70%
uptime               # Server uptime should be stable

# Check network connectivity
ping google.com
curl -I https://ocmd.ksp.go.th  # Should return 200 or 301 (redirect)

# Verify database accessibility
psql -h ocmd-db.internal -U postgres -c "SELECT 1"  # Should return 1

# Verify Docker is running
docker ps
docker compose --version

# Verify DNS resolution
nslookup ocmd.ksp.go.th
# Should resolve to production server IP
```

**Expected Results:**
- Server responding to SSH
- Memory/disk available
- Database accessible
- Docker running
- DNS resolving correctly

**If any check fails:** STOP — troubleshoot before proceeding

---

### Step 3: Backup Creation

**Time:** T-2 hours  
**Owner:** Backend Lead

```bash
# Connect to production server
ssh -i ~/.ssh/ocmd-prod.pem ubuntu@ocmd.ksp.go.th

# Create database backup
BACKUP_FILE="ocmd_backup_$(date +%Y%m%d_%H%M%S).sql.gz"

docker compose -f docker-compose.yml -f docker-compose.prod.yml \
  --env-file .env.production \
  exec -T postgres pg_dump -U postgres ocmd_production | \
  gzip > /backups/$BACKUP_FILE

# Verify backup
ls -lh /backups/$BACKUP_FILE
# Should show file size > 10MB

# Test restore (on test database)
gunzip < /backups/$BACKUP_FILE | \
docker compose -f docker-compose.yml -f docker-compose.prod.yml \
  --env-file .env.production \
  exec -T postgres psql -U postgres ocmd_backup_test

# Check backup completed
docker compose logs postgres | grep "pg_dump"
```

**Expected Results:**
- Backup file created with reasonable size
- Backup restore test successful
- No database errors in logs

**Backup Location:** `/backups/`  
**Retention:** Keep last 7 days of backups

---

### Step 4: Code Staging

**Time:** T-1.5 hours  
**Owner:** DevOps Lead

```bash
# On production server, prepare new code
cd /opt/ocmdpt-next

# Verify git is at clean state
git status                  # Should show: On branch release/v1.0
git log --oneline -1        # Should show recent commit

# Verify version tag exists
git tag -l | grep v1.0.0    # Should show: v1.0.0

# Create rollback snapshot (save current branch)
CURRENT_BRANCH=$(git rev-parse HEAD)
echo "Current: $CURRENT_BRANCH" > /tmp/rollback-checkpoint.txt

# Pull latest code for v1.0.0
git fetch origin v1.0.0
git checkout v1.0.0         # Detached HEAD at tag

# Verify no uncommitted changes
git status | grep "nothing to commit"
```

**Expected Results:**
- Git state clean
- v1.0.0 tag exists and checked out
- No uncommitted files

---

### Step 5: Environment Verification

**Time:** T-1 hour  
**Owner:** Backend Lead

```bash
# Verify .env.production has all required variables
grep "^JWT_SECRET=" .env.production       # Must exist
grep "^JWT_REFRESH_SECRET=" .env.production
grep "^ENCRYPTION_KEY=" .env.production
grep "^SALT_KEY=" .env.production
grep "^DATABASE_URL=" .env.production
grep "^NODE_ENV=production" .env.production

# Verify no secrets in git history
git log -p | grep -i "secret\|password\|key" | wc -l
# Should return 0

# Test database connection with provided URL
psql "$(grep DATABASE_URL .env.production | cut -d= -f2)" -c "SELECT version()"
# Should return PostgreSQL version
```

**Expected Results:**
- All env vars present
- No secrets in git
- Database connection successful

**If not:** Do NOT proceed. Fix environment variables.

---

## 🚀 Deployment Phase (1 hour)

### Step 6: Stop Current Services

**Time:** T-0.5 hours (30 min before deployment)  
**Owner:** DevOps Lead

```bash
# Note current state
docker compose ps > /tmp/pre-deployment-state.txt

# Gracefully stop services (allow 10 sec for cleanup)
docker compose down --timeout=10

# Verify all stopped
docker compose ps
# Should show: no running containers

# Wait for cleanup
sleep 5

# Verify no processes still running
docker ps | wc -l  # Should be 1 (header line only)
```

**Expected Results:**
- All containers stopped cleanly
- No zombie processes

---

### Step 7: Build New Docker Images

**Time:** T-0.25 hours (15 min before deployment)  
**Owner:** DevOps Lead

```bash
# Build with no cache (ensure clean build)
docker compose -f docker-compose.yml -f docker-compose.prod.yml \
  --env-file .env.production \
  build --no-cache

# Expected output:
# Building api   ... ✓
# Building web   ... ✓
# Building postgres ... ✓

# Verify images built
docker images | grep ocmdpt

# Check image sizes (should be reasonable)
docker images --format "{{.Repository}}\t{{.Size}}" | grep ocmdpt
```

**Expected Results:**
- Images built successfully
- No build errors
- Images have reasonable sizes

**Build Time:** ~3-5 minutes  
**If build fails:** Do NOT proceed. Fix build errors and restart from Step 6.

---

### Step 8: Start Services (with Monitoring)

**Time:** T (Deployment Start)  
**Owner:** DevOps Lead

**Terminal 1: Watch logs**
```bash
# Start watching logs in one terminal
docker compose -f docker-compose.yml -f docker-compose.prod.yml \
  --env-file .env.production \
  logs -f --tail=50
```

**Terminal 2: Start services**
```bash
# Start services
docker compose -f docker-compose.yml -f docker-compose.prod.yml \
  --env-file .env.production \
  up -d

# Watch startup (should see services initializing in Terminal 1)
# Expected sequence:
# 1. postgres: starting → healthy (30-60 sec)
# 2. api: connecting to database → ready (60-90 sec)
# 3. web: next.js build → ready (90-120 sec)
```

**Expected Duration:** 2-3 minutes total

**Verification - Check health:**
```bash
# After 2 minutes, verify services are healthy
docker compose ps

# Expected:
# postgres  running  healthy
# api       running  healthy
# web       running  healthy
```

**If any service is "unhealthy" or not running:**
1. Check logs: `docker compose logs [service-name]`
2. If critical error → execute rollback (Step 13)
3. If fixable → fix and restart that service only

---

### Step 9: Database Migrations

**Time:** T+2 min (after services up)  
**Owner:** Backend Lead

```bash
# Run pending migrations
docker compose -f docker-compose.yml -f docker-compose.prod.yml \
  --env-file .env.production \
  exec api pnpm run migrate

# Expected output:
# Running migrations...
# ✓ Migration 001 complete
# ✓ Migration 002 complete
# ... (all previous migrations already applied)
# ✓ Migration 00X complete (latest)
# All migrations applied successfully

# Verify migration logs
docker compose logs api | grep -i "migration\|error" | tail -20
# Should show only successful migrations

# Verify database schema version
docker compose -f docker-compose.yml -f docker-compose.prod.yml \
  --env-file .env.production \
  exec postgres psql -U postgres ocmd_production \
  -c "SELECT * FROM schema_versions ORDER BY id DESC LIMIT 1"
# Should show latest version
```

**Expected Results:**
- All migrations completed
- No errors in migration log
- Database schema is at v1.0.0 level

**If migration fails:**
1. Check error message: `docker compose logs api | grep -i error`
2. If reversible → rollback migration and fix
3. If critical → execute full rollback (Step 13)

---

## ✅ Verification Phase (30 min)

### Step 10: Health Checks

**Time:** T+5 min  
**Owner:** Backend Lead + Frontend Lead

```bash
# API Health
curl -s https://ocmd.ksp.go.th/api/health | jq .
# Expected: {"status": "healthy", "version": "1.0.0"}

# Database Health
curl -s https://ocmd.ksp.go.th/api/db-health | jq .
# Expected: {"status": "connected", "latency_ms": <50}

# Check API response time
time curl -s https://ocmd.ksp.go.th/api/status > /dev/null
# Expected: < 2 seconds

# Check all critical endpoints respond
declare -a endpoints=(
  "/api/auth/me"
  "/api/orders"
  "/api/tasks"
  "/api/users"
  "/api/reports"
  "/api/admin/users"
)

for endpoint in "${endpoints[@]}"; do
  status=$(curl -s -o /dev/null -w "%{http_code}" https://ocmd.ksp.go.th$endpoint)
  echo "$endpoint: $status"
  if [ "$status" != "200" ] && [ "$status" != "401" ]; then
    echo "❌ ALERT: Endpoint $endpoint returned $status"
  fi
done
```

**Expected Results:**
- API health endpoint responds
- Database connected
- All critical endpoints return 2xx or 401 (auth required)
- Response time < 2 seconds

---

### Step 11: Smoke Testing (QA Verification)

**Time:** T+10 min  
**Owner:** QA Lead

**Test #1: Authentication Flow**
```bash
# 1. Login as admin
curl -X POST https://ocmd.ksp.go.th/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@ocmd.ksp.go.th", "password": "..."}' \
  | jq .

# Expected: {"success": true, "data": {"user": {...}, "token": "..."}}

# 2. Verify token works
TOKEN="<token-from-above>"
curl -s https://ocmd.ksp.go.th/api/auth/me \
  -H "Authorization: Bearer $TOKEN" | jq .

# Expected: {"success": true, "data": {"user": {...}}}
```

**Test #2: Core Functionality**
```bash
# 1. Create order (STAFF role)
curl -X POST https://ocmd.ksp.go.th/api/orders \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title": "Test Order", "description": "UAT Test"}' | jq .

# Expected: {"success": true, "data": {"id": "...", "status": "draft"}}

# 2. List orders
curl -s https://ocmd.ksp.go.th/api/orders \
  -H "Authorization: Bearer $TOKEN" | jq '.data.items | length'

# Expected: Should return count of orders (> 0)

# 3. View dashboard
curl -s https://ocmd.ksp.go.th/api/dashboard/stats \
  -H "Authorization: Bearer $TOKEN" | jq '.data.totalOrders'

# Expected: Numeric value
```

**Test #3: Frontend Load**
```bash
# 1. Login and access main page
open https://ocmd.ksp.go.th/

# Expected (manual verification):
# - Page loads in < 3 seconds
# - Dashboard displays
# - Menu is clickable
# - No JavaScript errors (browser console)

# 2. Test on mobile
# Open on phone: https://ocmd.ksp.go.th/
# Expected:
# - Responsive layout
# - Touch elements are >= 44px
# - No horizontal scrolling
```

**If any test fails:**
1. Note which test failed
2. Check logs: `docker compose logs api | tail -50`
3. If fixable → fix and re-run test
4. If critical → proceed to rollback

---

### Step 12: Performance Baseline

**Time:** T+15 min  
**Owner:** Backend Lead

```bash
# Run load test (light, just baseline)
ab -n 100 -c 10 https://ocmd.ksp.go.th/api/orders

# Expected:
# Requests per second: > 50
# Time per request: < 200ms
# Failed requests: 0

# Monitor system resources during test
docker stats --no-stream

# Expected:
# CPU usage: < 30%
# Memory usage: < 60%
```

**Performance Baseline Recorded:** Yes/No ✓

---

### Step 13: Stakeholder Notification

**Time:** T+20 min  
**Owner:** Project Manager

```bash
# Send go-live notification
cat << EOF | mail -s "oCMD v1.0 - Production Deployment Complete ✅" \
  stakeholders@ocmd.ksp.go.th

Subject: oCMD Platform v1.0 — Now Live in Production

Dear Team,

The oCMD Platform v1.0 has been successfully deployed to production at:
🌐 https://ocmd.ksp.go.th

✅ All systems operational
✅ Database migrated successfully  
✅ Performance baseline established

For access and support:
📖 Documentation: https://ocmd.ksp.go.th/docs
💬 Support Email: support@ocmd.ksp.go.th
📞 Emergency: +66-X-XXX-XXXX

Please allow 30 minutes for first login cache to populate.

---
Deployment Team
$(date)
EOF
```

---

## 🔙 Rollback Phase (If Needed)

### Step 13: Rollback Procedure (Execute if Step 8-12 fail)

**Time:** Triggered by critical failure  
**Owner:** DevOps Lead + Backend Lead

**STOP ALL DEPLOYMENTS AND EXECUTE IMMEDIATELY IF:**
- ❌ Database migration failed and cannot be recovered
- ❌ API not responding after 3 minutes
- ❌ Data corruption detected
- ❌ Security issue discovered
- ❌ Critical functionality broken (auth, core workflows)

**Rollback Steps:**

```bash
# 1. Announce rollback
echo "⚠️  ROLLING BACK - notifying team" 
# Call Project Manager immediately

# 2. Stop all services
docker compose down --timeout=5

# 3. Restore from backup
BACKUP_FILE="/backups/ocmd_backup_*.sql.gz"
# Get most recent backup
LATEST_BACKUP=$(ls -t $BACKUP_FILE | head -1)

echo "Restoring from: $LATEST_BACKUP"

gunzip < $LATEST_BACKUP | \
docker compose -f docker-compose.yml -f docker-compose.prod.yml \
  --env-file .env.production \
  exec -T postgres psql -U postgres ocmd_production

# 4. Restore previous code version
git checkout $(cat /tmp/rollback-checkpoint.txt | cut -d' ' -f2)

# 5. Start services with previous version
docker compose -f docker-compose.yml -f docker-compose.prod.yml \
  --env-file .env.production \
  up -d

# 6. Verify services are healthy
sleep 30
docker compose ps

# 7. Run smoke tests again
curl -s https://ocmd.ksp.go.th/api/health | jq .

# 8. Notify team
echo "✅ Rollback completed at $(date)"
```

**Rollback Duration:** 5-10 minutes

**Post-Rollback Actions:**
1. Notify stakeholders that issue requires investigation
2. Document what went wrong
3. Plan fix for next deployment attempt
4. Do NOT re-deploy until root cause identified

---

## 📋 Post-Deployment Phase (24-48 hours)

### Step 14: Continuous Monitoring

**Time:** T+30 min to T+24 hours  
**Owner:** DevOps Lead

```bash
# Monitor logs for errors
docker compose logs -f api web postgres | grep -i error

# Monitor resource usage
watch -n 5 'docker stats --no-stream'

# Monitor user logins
docker compose logs api | grep -i "login\|auth\|user" | tail -20

# Check database performance
docker compose -f docker-compose.yml -f docker-compose.prod.yml \
  --env-file .env.production \
  exec postgres psql -U postgres ocmd_production \
  -c "SELECT query, calls, mean_exec_time FROM pg_stat_statements LIMIT 10;"

# Check error rate
curl -s https://ocmd.ksp.go.th/api/metrics | jq '.errors_per_minute'
# Should be close to 0
```

**Monitoring Schedule:**
- Every 5 minutes: Check container health
- Every 30 minutes: Review error logs
- Every 2 hours: Check resource usage
- Every 24 hours: Full system health report

---

### Step 15: Backup Verification

**Time:** T+6 hours, T+24 hours  
**Owner:** Backend Lead

```bash
# Verify daily backup was created
ls -lh /backups/ocmd_backup_$(date +%Y%m%d)*.sql.gz

# Test restore procedure (on test database)
# Do this at T+6 hours
gunzip < /backups/ocmd_backup_$(date +%Y%m%d)*.sql.gz | \
docker compose -f docker-compose.yml -f docker-compose.prod.yml \
  --env-file .env.production \
  exec -T postgres psql -U postgres ocmd_backup_test

# Verify backup integrity
echo "Backup test: $(if [ $? -eq 0 ]; then echo '✅ PASSED'; else echo '❌ FAILED'; fi)"
```

---

### Step 16: User Communication

**Time:** T+1 hour, T+24 hours  
**Owner:** Project Manager

```bash
# Send "system is stable" message
# Do this after 1 hour of successful operation

cat << EOF | mail -s "oCMD v1.0 - Deployment Stable ✅" \
  stakeholders@ocmd.ksp.go.th

Subject: oCMD Platform v1.0 — Deployment Stable

The oCMD Platform is running stably in production.

Status Report:
✅ All services healthy
✅ No errors reported
✅ Performance normal
✅ Users logged in successfully

Next Steps:
- System will be monitored 24/7
- Report any issues immediately: support@ocmd.ksp.go.th
- Scheduled maintenance window: Sundays 2am-4am

---
Deployment Team
EOF
```

---

## 📊 Deployment Summary Template

**To be completed after successful deployment:**

```
╔════════════════════════════════════════════════════════════════╗
║        oCMD PLATFORM v1.0 DEPLOYMENT SUMMARY                  ║
╚════════════════════════════════════════════════════════════════╝

Deployment Date: _______________
Deployment Time: _______________
Duration: _______________
Status: ✅ SUCCESS / ❌ ROLLBACK

Team Members:
- DevOps Lead: _______________
- Backend Lead: _______________
- Frontend Lead: _______________
- QA Lead: _______________
- Project Manager: _______________

Pre-Deployment Checks:
✅ All tests passing
✅ Backup created and verified
✅ Environment configured
✅ Code staged
✅ Go/no-go approved

Deployment Execution:
✅ Services stopped cleanly
✅ Images built successfully
✅ Services started and healthy
✅ Migrations completed
✅ Health checks passed
✅ Smoke tests passed

Post-Deployment Status (24 hours):
✅ No critical errors
✅ Performance normal
✅ Users logged in successfully
✅ Backup verified

Issues Encountered:
[List any issues, resolutions]

Lessons Learned:
[Document what went well, what to improve]

Approval Sign-off:
_______________  _______________
Project Manager  Technical Lead
Date: _______    Date: _______
```

---

## 🆘 Emergency Contacts

**During Deployment:**
- DevOps Lead: +66-XX-XXXX-XXXX
- Backup (Backend Lead): +66-XX-XXXX-XXXX
- Escalation (CTO): +66-XX-XXXX-XXXX

**Support Channels:**
- Slack: #ocmd-deployment
- Email: devops@ocmd.ksp.go.th
- On-call: [PagerDuty link]

---

**This runbook is LIVE. Do NOT deviate without approval.**  
**Last Updated:** 2026-04-13  
**Next Review:** [2 weeks after deployment]
