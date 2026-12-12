# UAT Strategy Summary — Phase 8.6
**oCMD Platform**  
**Date:** 2026-04-13  
**Status:** Ready for Execution

---

## Executive Summary

User Acceptance Testing (UAT) will validate the oCMD Platform meets real-world requirements before production deployment. Testing will involve 5-10 actual users across all roles, conducting realistic workflows over 1 week.

---

## 👥 Recruitment Strategy

### Target User Composition (10 users total)

| Role | Count | From Department | Availability |
|------|-------|-----------------|--------------|
| **DIRECTOR** | 1 | Management | 2 hours (1 session) |
| **HEAD** | 2 | Operations (2 groups) | 2 hours each (2 sessions) |
| **CLERK** | 3 | Document Processing | 1.5 hours each (3 sessions) |
| **STAFF** | 2-3 | Field Operations | 1.5 hours each (2-3 sessions) |
| **ADMIN** | 1-2 | IT Support | 2 hours (1-2 sessions) |

**Total Testing Hours:** ~15-18 hours spread over 1 week

### Recruitment Criteria

**✅ SELECT users who:**
- Have 6+ months experience with current manual processes
- Represent actual user base (geographic distribution if possible)
- Have no prior access to new system (fresh perspective)
- Are willing to provide honest, critical feedback
- Available for scheduled 1-2 hour sessions

**❌ AVOID:**
- Power users who are too familiar with system
- Users with conflicting schedules
- Users who may bias feedback toward management
- Users unfamiliar with current workflows

### Recruitment Timeline

| Date | Action |
|------|--------|
| **Day 0** | Email invitation to department heads with participant criteria |
| **Day 0-1** | Confirm 10 participants and their availability |
| **Day 1-2** | Schedule individual sessions (30-min intervals) |
| **Day 2** | Send pre-test questionnaire (current pain points) |
| **Day 3-7** | Conduct UAT sessions |
| **Day 8-9** | Analyze feedback and create action items |

---

## 📋 Testing Scenarios by Role

### DIRECTOR (1 session, 2 hours)

**Objectives:** Validate executive dashboard, reporting, and strategic planning features

**Test Scenarios:**
1. **Dashboard View** — Load stats, review completion metrics, filter by date
2. **Report Generation** — Export data to Excel, verify accuracy
3. **Strategic Planning** — Access planning page, create/edit initiatives
4. **Approvals** — Review pending orders, approve/reject with comments
5. **Mobile Access** — Access on tablet (iPad), verify responsive design

**Success Criteria:**
- Charts load within 2 seconds
- Export files are properly formatted
- Mobile view is usable without horizontal scrolling
- Navigation is intuitive

---

### HEAD (2 sessions, 2 hours each)

**Objectives:** Validate group management, task assignment, and oversight features

**Test Scenarios:**
1. **Group Dashboard** — View group members, track progress
2. **Order Assignment** — Assign orders to team members, track status
3. **Task Tracking** — View calendar, filter by member
4. **Team Performance** — Review individual completion rates
5. **Filter & Search** — Find specific orders using various filters

**Success Criteria:**
- All assignments save immediately
- Filters respond within 1 second
- Modal dialogs are easy to navigate
- Focus management works correctly

---

### CLERK (3 sessions, 1.5 hours each)

**Objectives:** Validate data entry, order creation, and document management

**Test Scenarios:**
1. **Create Order** — Complete full order form with all required fields
2. **Upload Document** — Attach supporting documents, verify file types
3. **Edit Order** — Modify existing order, verify changes save
4. **List Management** — Search and filter orders by status/date
5. **Form Validation** — Trigger validation errors, verify messages are clear

**Success Criteria:**
- Form submission completes within 2 seconds
- Error messages are helpful and in Thai
- File uploads work for PDF/Excel formats
- No validation surprises

---

### STAFF (2-3 sessions, 1.5 hours each)

**Objectives:** Validate task execution, calendar views, and feedback submission

**Test Scenarios:**
1. **Task Calendar** — View assigned tasks by date
2. **Task Completion** — Mark task complete with notes
3. **Feedback Submission** — Submit feedback on completed orders
4. **Mobile Tasks** — View tasks on phone while in field
5. **Status Updates** — View task status changes in real-time

**Success Criteria:**
- Calendar loads without lag
- Mobile view is readable and responsive
- Status updates appear immediately
- Submission confirmation is clear

---

### ADMIN (1-2 sessions, 2 hours)

**Objectives:** Validate system administration, user management, configuration

**Test Scenarios:**
1. **User Management** — Create user, edit details, reset password, deactivate
2. **Group Configuration** — Manage group members, set permissions
3. **API Client Setup** — Create API client, generate credentials
4. **System Logs** — View audit logs, filter by user/action
5. **SLA Configuration** — Configure SLA rules, verify calculation

**Success Criteria:**
- All CRUD operations complete without errors
- Changes reflect immediately in UI
- Validation messages are helpful
- Audit trail is complete

---

## 📊 Feedback Collection Method

### Primary: Structured Feedback Form

**During Session:**
- Observer takes detailed notes on user behavior
- Record screen to capture clicks/navigation
- Note moments of confusion or hesitation

**Post-Session (15 min):**
Collect feedback on:
1. **Ease of Use** (1-5 scale)
   - Is the system intuitive?
   - Are menu items where you expect them?
   
2. **Feature Completeness** (1-5 scale)
   - Does the system do what you need?
   - Are there missing features?
   
3. **Performance** (1-5 scale)
   - Is the system responsive?
   - Any noticeable delays?
   
4. **Accessibility** (1-5 scale)
   - Is text readable?
   - Are buttons/links easy to click?
   - Any mobile usability issues?

5. **Overall Satisfaction** (1-5 scale)
   - Would you recommend this system?
   - Is this better than current process?

6. **Open Feedback:**
   - What was most confusing?
   - What surprised you?
   - What would improve the system?

### Secondary: Issue Tracking

Log each issue in spreadsheet with:
- **User:** Who reported it
- **Feature:** Which feature
- **Issue:** Description
- **Severity:** Critical / High / Medium / Low
- **Steps to Reproduce:** Exact steps
- **Screenshot:** Visual evidence
- **Status:** New / In Progress / Fixed / Deferred

---

## ✅ Success Criteria for UAT Completion

**UAT is PASS if:**
- ✅ 80%+ users rate system ≥ 4/5 for ease of use
- ✅ 90%+ features function without errors
- ✅ No critical (blocking) issues remain unfixed
- ✅ All user roles can complete primary workflows
- ✅ Mobile access works on at least iOS + Android
- ✅ Response time < 2 seconds for primary actions
- ✅ All error messages are clear and in Thai

**UAT is FAIL if:**
- ❌ Users cannot complete primary workflows
- ❌ Critical data corruption or loss occurs
- ❌ Security vulnerabilities found (unauth access, data leak)
- ❌ System crashes during normal use
- ❌ Performance is unacceptable (>5 sec response)

---

## 📅 Execution Timeline

| Phase | Days | Owner | Deliverable |
|-------|------|-------|------------|
| **Recruitment** | 2-3 | PM | 10 confirmed participants |
| **Prep** | 2 | DevOps + QA | UAT environment + test accounts |
| **Testing** | 5-7 | QA + Participants | Feedback forms + issue log |
| **Analysis** | 2 | QA Lead | Bug report + priority list |
| **Fixes** | 3-5 | Dev Team | Issues resolved + re-tested |
| **Sign-off** | 1 | PM + Director | UAT approval for deployment |

**Total Duration:** 15-23 days

---

## 🚨 Risk Mitigation

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Users cancel sessions | Medium | High | Recruit 12 users (20% buffer) |
| UAT environment crashes | Low | Critical | Have staging backup ready |
| Critical issues found | Medium | Critical | Fix immediately, extend testing |
| Users struggle with Thai UI | Low | Medium | Provide brief orientation |
| Network issues during testing | Low | Medium | Have backup WiFi + mobile hotspot |

---

## 📝 Next Steps

1. **This Week:** Send recruitment emails to department heads
2. **Next Week:** Confirm participants, schedule sessions
3. **Week 2:** Deploy UAT environment, prepare test accounts
4. **Week 3:** Execute UAT sessions
5. **Week 4:** Analyze feedback, fix issues
6. **Week 5:** Deploy to production

---

**UAT Lead:** [To be assigned]  
**Contact:** [To be determined]  
**Questions?** See `UAT_PLAN.md` for detailed scenarios
