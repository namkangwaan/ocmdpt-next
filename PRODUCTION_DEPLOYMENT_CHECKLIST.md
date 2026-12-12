# Production Deployment Checklist
## oCMD Platform — Phase 8.7

**Version:** v1.00 (Production Release)  
**Date:** 2026-04-13  
**Status:** Ready for Deployment

---

## 🎯 Deployment Overview

### Timeline
- **Pre-Deployment:** 2 days
- **Deployment Day:** 1 day
- **Post-Deployment:** 2 days
- **Total:** 5 days

### Team Roles
- **DevOps Lead:** Server setup, Docker deployment
- **Backend Lead:** Database migrations, API verification
- **Frontend Lead:** Build verification, CDN setup
- **QA Lead:** Smoke testing, regression verification
- **Project Manager:** Stakeholder communication, go/no-go decision

---

## ✅ Phase 1: Pre-Deployment (Day -2 to Day -1)

### 1.1 Environment Validation

- [ ] **Server Infrastructure**
  - [ ] Production server provisioned (4 CPU, 8GB RAM, 50GB SSD)
  - [ ] Ubuntu 22.04 LTS installed and updated
  - [ ] Static IP assigned and verified
  - [ ] Hostname configured: `ocmd.ksp.go.th`
  - [ ] Firewall rules configured (443, 80, 22 only)

- [ ] **Domain & SSL**
  - [ ] Domain DNS configured (A record → server IP)
  - [ ] SSL certificate obtained (Let's Encrypt or gov CA)
  - [ ] Certificate installed and verified
  - [ ] HTTPS redirect configured (80 → 443)
  - [ ] SSL Labs test: A+ rating

- [ ] **Database Server**
  - [ ] PostgreSQL 15+ installed
  - [ ] Production database created: `ocmd_production`
  - [ ] Database user created with strong password
  - [ ] Connection tested from app server
  - [ ] Backup user configured
  - [ ] Daily backup cron job configured

---

### 1.2 Security Hardening

- [ ] **Secrets Generation**
  ```bash
  # Generate all secrets using crypto-random
  JWT_SECRET=$(openssl rand -base64 32)
  JWT_REFRESH_SECRET=$(openssl rand -base64 32)
  ENCRYPTION_KEY=$(openssl rand -base64 32)
  SALT_KEY=$(openssl rand -base64 32)
  DB_PASSWORD=$(openssl rand -base64 24)
  ```

- [ ] **Environment Variables**
  - [ ] Create `.env.production` file
  - [ ] Set `NODE_ENV=production`
  - [ ] Configure `DATABASE_URL` with SSL mode
  - [ ] Set all JWT secrets (no defaults)
  - [ ] Configure encryption keys
  - [ ] Set `NEXT_PUBLIC_API_URL` to production domain
  - [ ] Verify NO secrets in git history

- [ ] **Access Control**
  - [ ] SSH key-based auth only (password auth disabled)
  - [ ] Root login disabled
  - [ ] Fail2ban installed and configured
  - [ ] UFW firewall enabled
  - [ ] Admin users created with sudo access
  - [ ] Audit logs enabled

- [ ] **Docker Security**
  - [ ] Docker daemon configured for production
  - [ ] Non-root user for containers
  - [ ] Resource limits set (CPU, memory)
  - [ ] Health checks configured
  - [ ] Restart policies set to `unless-stopped`

---

### 1.3 Code Preparation

- [ ] **Version Control**
  - [ ] Create `release/v1.0` branch from `main`
  - [ ] Tag release: `git tag -a v1.0.0 -m "Production Release v1.0"`
  - [ ] Push tags: `git push origin v1.0.0`
  - [ ] Verify no uncommitted changes

- [ ] **Build Verification**
  ```bash
  # Frontend build
  cd frontend
  pnpm install --frozen-lockfile
  pnpm build
  # Verify no build errors
  # Check bundle size < 250KB (gzip)
  
  # Backend build
  cd backend
  go mod download
  go build -o ocmd-api
  # Verify binary runs
  ```

- [ ] **Dependency Audit**
  ```bash
  # Frontend
  pnpm audit --production
  # Fix critical/high vulnerabilities
  
  # Backend
  go list -m all | nancy sleuth
  # Review and fix vulnerabilities
  ```

- [ ] **Environment-Specific Config**
  - [ ] Verify `docker-compose.prod.yml` exists
  - [ ] Check `NODE_ENV=production` in compose file
  - [ ] Verify API port binding: `127.0.0.1:8090:8090`
  - [ ] Check database connection uses SSL
  - [ ] Verify no debug flags enabled

---

### 1.4 Database Migration Dry-Run

- [ ] **Backup Current State**
  ```bash
  # If migrating from existing system
  pg_dump -h localhost -U ocmd_user ocmd_staging > backup_pre_migration.sql
  ```

- [ ] **Test Migrations**
  ```bash
  # Run migrations on staging
  cd backend
  go run cmd/migrate/main.go up
  # Verify schema matches expected state
  # Test rollback
  go run cmd/migrate/main.go down 1
  go run cmd/migrate/main.go up
  ```

- [ ] **Data Validation**
  - [ ] Verify all tables created
  - [ ] Check indexes exist
  - [ ] Verify foreign keys
  - [ ] Test sample queries
  - [ ] Confirm no data loss

- [ ] **Seed Production Data**
  - [ ] Import real agencies (if applicable)
  - [ ] Create admin user accounts
  - [ ] Import user groups
  - [ ] Set up initial SLA configurations
  - [ ] Verify data integrity

---

### 1.5 Monitoring & Logging Setup

- [ ] **Application Logging**
  - [ ] Configure log rotation (logrotate)
  - [ ] Set log level to `info` (not `debug`)
  - [ ] Verify logs written to `/var/log/ocmd/`
  - [ ] Test log aggregation (if using ELK/Loki)

- [ ] **System Monitoring**
  - [ ] Install monitoring agent (Prometheus/Grafana)
  - [ ] Configure CPU/Memory/Disk alerts
  - [ ] Set up uptime monitoring (UptimeRobot/Pingdom)
  - [ ] Configure email alerts for downtime

- [ ] **Application Metrics**
  - [ ] API response time tracking
  - [ ] Error rate monitoring
  - [ ] Database query performance
  - [ ] User session tracking

- [ ] **Backup Verification**
  - [ ] Test database backup script
  - [ ] Verify backup storage location
  - [ ] Test restore procedure
  - [ ] Set up off-site backup (if required)

---

### 1.6 Pre-Deployment Testing

- [ ] **Staging Environment Test**
  - [ ] Deploy to staging with production config
  - [ ] Run full regression test suite
  - [ ] Test all critical user flows
  - [ ] Verify SSL certificate works
  - [ ] Test database connections
  - [ ] Verify file uploads work
  - [ ] Test email notifications (if applicable)

- [ ] **Performance Baseline**
  ```bash
  # Load testing
  k6 run load-test.js
  # Target: 100 concurrent users, < 500ms response
  # Verify no memory leaks
  # Check database connection pool
  ```

- [ ] **Security Scan**
  ```bash
  # OWASP ZAP scan
  zap-cli quick-scan https://staging.ocmd.ksp.go.th
  # Review and fix critical/high issues
  
  # SSL test
  testssl.sh staging.ocmd.ksp.go.th
  # Verify A+ rating
  ```

---

## 🚀 Phase 2: Deployment Day (Day 0)

### 2.1 Pre-Deployment Communication

- [ ] **Stakeholder Notification**
  - [ ] Send deployment notice 24h in advance
  - [ ] Confirm maintenance window (e.g., 2:00-4:00 AM)
  - [ ] Provide rollback plan
  - [ ] Set up war room (Zoom/Teams)

- [ ] **Team Readiness**
  - [ ] All team members on standby
  - [ ] Rollback procedure reviewed
  - [ ] Emergency contacts confirmed
  - [ ] Backup plan documented

---

### 2.2 Deployment Execution

**Time: 02:00 AM (Maintenance Window Start)**

- [ ] **Step 1: Final Backup** (02:00 - 02:10)
  ```bash
  # Backup current production database (if exists)
  pg_dump -h localhost -U ocmd_user ocmd_production > backup_$(date +%Y%m%d_%H%M%S).sql
  # Verify backup file size > 0
  # Upload to backup storage
  ```

- [ ] **Step 2: Stop Old Services** (02:10 - 02:15)
  ```bash
  # If replacing existing system
  docker compose -f docker-compose.old.yml down
  # Verify all containers stopped
  docker ps -a
  ```

- [ ] **Step 3: Deploy New Application** (02:15 - 02:30)
  ```bash
  # Pull latest code
  cd /opt/ocmd-platform
  git fetch --all
  git checkout v1.0.0
  
  # Copy production env file
  cp .env.production .env
  
  # Build and start services
  docker compose -f docker-compose.prod.yml build --no-cache
  docker compose -f docker-compose.prod.yml up -d
  
  # Verify containers running
  docker compose ps
  ```

- [ ] **Step 4: Run Database Migrations** (02:30 - 02:40)
  ```bash
  # Run migrations
  docker compose exec api /app/migrate up
  
  # Verify migration success
  docker compose logs api | grep "migration"
  
  # Check database schema
  docker compose exec db psql -U ocmd_user -d ocmd_production -c "\dt"
  ```

- [ ] **Step 5: Seed Initial Data** (02:40 - 02:50)
  ```bash
  # Run seed script (if needed)
  docker compose exec api /app/seed
  
  # Verify admin user exists
  docker compose exec db psql -U ocmd_user -d ocmd_production \
    -c "SELECT username, role FROM users WHERE role = 'ADMIN';"
  ```

- [ ] **Step 6: Health Checks** (02:50 - 03:00)
  ```bash
  # Check API health
  curl https://api.ocmd.ksp.go.th/health
  # Expected: {"status":"ok","version":"1.0.0"}
  
  # Check frontend
  curl -I https://ocmd.ksp.go.th
  # Expected: HTTP/2 200
  
  # Check database connection
  docker compose exec api /app/healthcheck
  ```

---

### 2.3 Smoke Testing (03:00 - 03:30)

- [ ] **Critical Path Testing**
  - [ ] Login as admin user
  - [ ] Create test order
  - [ ] Assign task to staff
  - [ ] Update order status
  - [ ] Generate report
  - [ ] Export to Excel
  - [ ] Upload document
  - [ ] View PDF in viewer

- [ ] **Multi-Role Testing**
  - [ ] Login as DIRECTOR
  - [ ] Login as HEAD
  - [ ] Login as STAFF
  - [ ] Login as CLERK
  - [ ] Verify role-based access control

- [ ] **Mobile Testing**
  - [ ] Access on mobile device
  - [ ] Verify responsive layout
  - [ ] Test touch interactions

---

### 2.4 Go/No-Go Decision (03:30)

**Criteria for GO:**
- ✅ All containers running
- ✅ Database migrations successful
- ✅ Health checks passing
- ✅ Smoke tests passed
- ✅ No critical errors in logs
- ✅ SSL certificate valid
- ✅ Performance acceptable

**If NO-GO:**
- Execute rollback procedure (see Section 2.5)
- Investigate issues
- Reschedule deployment

---

### 2.5 Rollback Procedure (If Needed)

```bash
# Stop new services
docker compose -f docker-compose.prod.yml down

# Restore database backup
docker compose exec db psql -U ocmd_user -d ocmd_production < backup_YYYYMMDD_HHMMSS.sql

# Start old services (if applicable)
docker compose -f docker-compose.old.yml up -d

# Verify rollback successful
curl https://ocmd.ksp.go.th/health

# Notify stakeholders
```

---

## 📊 Phase 3: Post-Deployment (Day +1 to Day +2)

### 3.1 Monitoring & Observation (Day +1)

- [ ] **System Health**
  - [ ] Monitor CPU usage (< 70%)
  - [ ] Monitor memory usage (< 80%)
  - [ ] Monitor disk usage (< 80%)
  - [ ] Check error rates (< 0.1%)
  - [ ] Verify no memory leaks

- [ ] **Application Metrics**
  - [ ] API response times (< 500ms p95)
  - [ ] Database query performance
  - [ ] User session count
  - [ ] Error logs review

- [ ] **User Feedback**
  - [ ] Monitor support tickets
  - [ ] Check user reports
  - [ ] Review feedback forms
  - [ ] Address critical issues immediately

---

### 3.2 Performance Baseline (Day +1)

- [ ] **Establish Baselines**
  ```bash
  # Record metrics for comparison
  - Average response time: ___ ms
  - Peak concurrent users: ___
  - Database connections: ___
  - Memory usage: ___ MB
  - CPU usage: ___ %
  ```

- [ ] **Load Testing**
  - [ ] Run production load test
  - [ ] Verify performance under load
  - [ ] Check auto-scaling (if configured)
  - [ ] Verify database connection pool

---

### 3.3 Documentation Updates (Day +2)

- [ ] **Runbooks**
  - [ ] Update deployment runbook
  - [ ] Document production URLs
  - [ ] Update monitoring dashboards
  - [ ] Create incident response guide

- [ ] **User Documentation**
  - [ ] Update user manual
  - [ ] Create quick start guide
  - [ ] Record training videos
  - [ ] Prepare FAQ document

- [ ] **Handoff to Operations**
  - [ ] Train operations team
  - [ ] Transfer admin credentials (securely)
  - [ ] Provide support contact list
  - [ ] Schedule knowledge transfer sessions

---

### 3.4 Post-Deployment Review (Day +2)

- [ ] **Retrospective Meeting**
  - What went well?
  - What could be improved?
  - Any unexpected issues?
  - Lessons learned for next deployment

- [ ] **Update Procedures**
  - [ ] Update deployment checklist
  - [ ] Document any deviations
  - [ ] Improve automation
  - [ ] Update rollback procedure

---

## 🎉 Phase 4: Production Stabilization (Week 1)

### 4.1 Daily Checks (First Week)

- [ ] **Day 1-7 Monitoring**
  - [ ] Review error logs daily
  - [ ] Check system metrics
  - [ ] Monitor user feedback
  - [ ] Address issues promptly

### 4.2 Week 1 Review

- [ ] **Metrics Review**
  - [ ] Uptime: Target 99.9%
  - [ ] Error rate: Target < 0.1%
  - [ ] User satisfaction: Target > 80%
  - [ ] Performance: Target < 500ms p95

- [ ] **Issue Resolution**
  - [ ] All P0 issues resolved
  - [ ] P1 issues tracked in backlog
  - [ ] User feedback incorporated
  - [ ] Documentation updated

---

## 📋 Deployment Checklist Summary

### Pre-Deployment
- [ ] Infrastructure ready
- [ ] Security hardened
- [ ] Code prepared
- [ ] Database tested
- [ ] Monitoring configured
- [ ] Staging tested

### Deployment Day
- [ ] Stakeholders notified
- [ ] Backup completed
- [ ] Services deployed
- [ ] Migrations run
- [ ] Health checks passed
- [ ] Smoke tests passed

### Post-Deployment
- [ ] Monitoring active
- [ ] Performance baselined
- [ ] Documentation updated
- [ ] Team trained
- [ ] Retrospective completed

---

## 🚨 Emergency Contacts

| Role | Name | Phone | Email |
|------|------|-------|-------|
| DevOps Lead | [Name] | [Phone] | [Email] |
| Backend Lead | [Name] | [Phone] | [Email] |
| Frontend Lead | [Name] | [Phone] | [Email] |
| Project Manager | [Name] | [Phone] | [Email] |
| Stakeholder | [Name] | [Phone] | [Email] |

---

## 📈 Success Criteria

Deployment is considered successful if:

- ✅ **Zero downtime** during deployment window
- ✅ **All smoke tests passed** within 30 minutes
- ✅ **No P0 issues** in first 24 hours
- ✅ **Uptime > 99%** in first week
- ✅ **User satisfaction > 80%** in first week
- ✅ **Performance meets SLA** (< 500ms p95)

---

**Document Owner:** DevOps Team  
**Review Frequency:** After each deployment  
**Last Updated:** 2026-04-13  
**Next Review:** After v1.0 deployment
