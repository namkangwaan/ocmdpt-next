# User Acceptance Testing (UAT) Preparation Guide

## oCMD Platform — Phase 8.6

**Version:** v0.11  
**Date:** 2026-04-13  
**Status:** Ready for UAT Execution

---

## 1. UAT Overview

### 1.1 Objectives

- Validate system meets user requirements
- Identify usability issues before production
- Gather feedback for future improvements
- Ensure workflows match real-world usage

### 1.2 Scope

- **In Scope:** All user-facing features, workflows, and interfaces
- **Out of Scope:** Backend API testing, performance testing (already done)

### 1.3 Timeline

- **Preparation:** 2 days
- **Testing Sessions:** 1 week (5-10 users)
- **Analysis:** 2 days
- **Fixes:** Ongoing

---

## 2. Test User Recruitment

### 2.1 Target Participants (5-10 users)

| Role         | Count | Responsibilities                    |
| ------------ | ----- | ----------------------------------- |
| **DIRECTOR** | 1     | Strategic oversight, reporting      |
| **HEAD**     | 2     | Task assignment, group management   |
| **STAFF**    | 3-4   | Order processing, document handling |
| **CLERK**    | 2-3   | Order creation, basic operations    |

### 2.2 Recruitment Criteria

- ✅ Familiar with current manual processes
- ✅ Representative of actual user base
- ✅ Available for 1-2 hour sessions
- ✅ Willing to provide honest feedback
- ❌ No prior system training (fresh perspective)

### 2.3 Recruitment Process

1. Email invitation to department heads
2. Schedule individual sessions (avoid group bias)
3. Confirm availability and technical setup
4. Send pre-test questionnaire (current pain points)

---

## 3. Test Environment Setup

### 3.1 UAT Server Configuration

```bash
# Use staging environment with production-like data
URL: https://uat.ocmd.ksp.go.th
Database: ocmd_uat (copy of production schema)
Data: Anonymized real data + test scenarios
```

### 3.2 Test Accounts

| Username        | Role     | Password | Purpose            |
| --------------- | -------- | -------- | ------------------ |
| uat_director    | DIRECTOR | UAT2026! | Strategic testing  |
| uat_head_01     | HEAD     | UAT2026! | Group 1 testing    |
| uat_head_02     | HEAD     | UAT2026! | Group 2 testing    |
| uat_staff_01-04 | STAFF    | UAT2026! | Processing testing |
| uat_clerk_01-03 | CLERK    | UAT2026! | Entry testing      |

### 3.3 Test Data Preparation

- [ ] Seed 100 test orders across all statuses
- [ ] Create 5 test agencies (different groups)
- [ ] Populate 20 test users (various roles)
- [ ] Add sample documents (PDF, DOCX)
- [ ] Configure realistic SLA timelines

---

## 4. Test Scenarios

### 4.1 Scenario 1: Order Creation (CLERK)

**Duration:** 15 minutes  
**Objective:** Validate order entry workflow

**Steps:**

1. Login as CLERK
2. Navigate to "สร้างคำสั่งใหม่"
3. Fill in order details:
   - Subject: "ทดสอบการสร้างคำสั่ง UAT"
   - Agency: Select from dropdown
   - Order Type: "บรรจุและแต่งตั้ง"
   - Priority: "ปกติ"
4. Upload sample document (PDF)
5. Submit order
6. Verify order appears in "ทะเบียนคำสั่ง"

**Success Criteria:**

- ✅ Form is intuitive and clear
- ✅ Validation errors are helpful
- ✅ File upload works smoothly
- ✅ Confirmation message appears
- ✅ Order visible in registry

**Feedback Questions:**

- Was the form easy to understand?
- Were any fields confusing?
- Did the upload process work well?
- What would you change?

---

### 4.2 Scenario 2: Task Assignment (HEAD)

**Duration:** 20 minutes  
**Objective:** Validate task assignment workflow

**Steps:**

1. Login as HEAD
2. Navigate to "มอบหมายงาน"
3. View unassigned orders in your group
4. Select an order
5. Assign to STAFF member
6. Add assignment notes
7. Confirm assignment
8. Verify order status changed to "AUDITING"

**Success Criteria:**

- ✅ Unassigned orders clearly visible
- ✅ Staff selection is intuitive
- ✅ Notes field is useful
- ✅ Status transition is clear
- ✅ Notification sent to staff

**Feedback Questions:**

- Could you easily find unassigned orders?
- Was staff selection clear?
- Did you understand the status change?
- What additional info would help?

---

### 4.3 Scenario 3: Order Processing (STAFF)

**Duration:** 25 minutes  
**Objective:** Validate order processing workflow

**Steps:**

1. Login as STAFF
2. View "งานของฉัน"
3. Open assigned order
4. Review order details and documents
5. Add processing notes
6. Update status to "AUDIT_FINISHED"
7. Upload audit report (if applicable)
8. Submit for approval

**Success Criteria:**

- ✅ Assigned tasks clearly visible
- ✅ Document viewer works well
- ✅ Notes are easy to add
- ✅ Status progression is logical
- ✅ Upload works for multiple files

**Feedback Questions:**

- Was the document viewer helpful?
- Could you easily track your progress?
- Were status options clear?
- What features are missing?

---

### 4.4 Scenario 4: Reporting (DIRECTOR)

**Duration:** 15 minutes  
**Objective:** Validate reporting and analytics

**Steps:**

1. Login as DIRECTOR
2. Navigate to Dashboard
3. Review pipeline state bar
4. Check order type distribution chart
5. Navigate to "รายงาน"
6. Generate summary report
7. Export to Excel
8. Review SLA monitoring page

**Success Criteria:**

- ✅ Dashboard data is accurate
- ✅ Charts are clear and useful
- ✅ Reports generate quickly
- ✅ Export works correctly
- ✅ SLA warnings are visible

**Feedback Questions:**

- Are the metrics useful?
- Is the dashboard layout clear?
- What additional reports needed?
- Are charts easy to understand?

---

### 4.5 Scenario 5: Mobile Usage (All Roles)

**Duration:** 10 minutes  
**Objective:** Validate mobile responsiveness

**Steps:**

1. Access system on mobile device
2. Login with test account
3. Navigate to main pages
4. Try creating/viewing orders
5. Test touch interactions

**Success Criteria:**

- ✅ Login works on mobile
- ✅ Navigation is touch-friendly
- ✅ Forms are usable
- ✅ No horizontal scrolling
- ✅ Text is readable

**Feedback Questions:**

- Would you use this on mobile?
- Were buttons easy to tap?
- Was text readable?
- Any layout issues?

---

## 5. Feedback Collection

### 5.1 During Session

- **Screen Recording:** Record session (with permission)
- **Think Aloud:** Ask user to verbalize thoughts
- **Observation Notes:** Document hesitations, errors, confusion
- **Time Tracking:** Note task completion times

### 5.2 Post-Session Questionnaire

**System Usability Scale (SUS)**

1. I think I would like to use this system frequently (1-5)
2. I found the system unnecessarily complex (1-5)
3. I thought the system was easy to use (1-5)
4. I would need support to use this system (1-5)
5. The functions in this system are well integrated (1-5)

**Open-Ended Questions:**

1. What did you like most about the system?
2. What frustrated you the most?
3. What features are missing?
4. How does this compare to current process?
5. Would you recommend this to colleagues?

### 5.3 Feedback Form Template

```markdown
# UAT Feedback Form — oCMD Platform

**Participant:** [Name/Role]  
**Date:** [Date]  
**Session Duration:** [Minutes]

## Scenario Completion

| Scenario         | Completed  | Time       | Issues |
| ---------------- | ---------- | ---------- | ------ |
| Order Creation   | ☐ Yes ☐ No | \_\_\_ min |        |
| Task Assignment  | ☐ Yes ☐ No | \_\_\_ min |        |
| Order Processing | ☐ Yes ☐ No | \_\_\_ min |        |
| Reporting        | ☐ Yes ☐ No | \_\_\_ min |        |
| Mobile Usage     | ☐ Yes ☐ No | \_\_\_ min |        |

## Usability Rating (1-5)

- Ease of Use: ☐ 1 ☐ 2 ☐ 3 ☐ 4 ☐ 5
- Visual Design: ☐ 1 ☐ 2 ☐ 3 ☐ 4 ☐ 5
- Navigation: ☐ 1 ☐ 2 ☐ 3 ☐ 4 ☐ 5
- Performance: ☐ 1 ☐ 2 ☐ 3 ☐ 4 ☐ 5
- Overall Satisfaction: ☐ 1 ☐ 2 ☐ 3 ☐ 4 ☐ 5

## Issues Encountered

| Issue | Severity                         | Description |
| ----- | -------------------------------- | ----------- |
| 1.    | ☐ Critical ☐ High ☐ Medium ☐ Low |             |
| 2.    | ☐ Critical ☐ High ☐ Medium ☐ Low |             |
| 3.    | ☐ Critical ☐ High ☐ Medium ☐ Low |             |

## Suggestions for Improvement

1. ***
2. ***
3. ***

## Additional Comments

---

---
```

---

## 6. Analysis & Prioritization

### 6.1 Issue Categorization

**P0 - Critical (Blockers)**

- System crashes or data loss
- Security vulnerabilities
- Cannot complete core workflows
- **Action:** Fix immediately before production

**P1 - High (Major Usability)**

- Confusing workflows
- Frequent errors
- Missing critical features
- **Action:** Fix before production or in v1.1

**P2 - Medium (Enhancements)**

- Minor UX improvements
- Nice-to-have features
- Cosmetic issues
- **Action:** Backlog for future releases

**P3 - Low (Suggestions)**

- Future feature requests
- Edge cases
- Personal preferences
- **Action:** Consider for roadmap

### 6.2 Analysis Report Template

```markdown
# UAT Analysis Report

**Test Period:** [Start Date] - [End Date]  
**Participants:** [Count] users  
**Scenarios Tested:** 5  
**Total Issues Found:** [Count]

## Executive Summary

- **Overall SUS Score:** [Score]/100
- **Completion Rate:** [%] of scenarios completed
- **Critical Issues:** [Count]
- **Recommendation:** ☐ Ready for Production ☐ Needs Fixes

## Key Findings

### Positive Feedback

1. ***
2. ***
3. ***

### Pain Points

1. ***
2. ***
3. ***

## Issue Breakdown

| Severity    | Count | % of Total |
| ----------- | ----- | ---------- |
| P0 Critical | X     | X%         |
| P1 High     | X     | X%         |
| P2 Medium   | X     | X%         |
| P3 Low      | X     | X%         |

## Action Items

### Must Fix Before Production (P0)

- [ ] Issue 1: [Description]
- [ ] Issue 2: [Description]

### Fix in v1.1 (P1)

- [ ] Issue 1: [Description]
- [ ] Issue 2: [Description]

### Backlog (P2/P3)

- [ ] Enhancement 1
- [ ] Enhancement 2

## Recommendations

1. ***
2. ***
3. ***
```

---

## 7. UAT Execution Checklist

### Pre-Testing

- [ ] UAT environment deployed and tested
- [ ] Test accounts created and verified
- [ ] Test data seeded
- [ ] Participants recruited and scheduled
- [ ] Feedback forms prepared
- [ ] Screen recording tools ready
- [ ] Backup plan for technical issues

### During Testing

- [ ] Welcome participant and explain process
- [ ] Obtain consent for recording
- [ ] Provide test account credentials
- [ ] Guide through scenarios (don't lead)
- [ ] Take detailed notes
- [ ] Collect immediate feedback
- [ ] Thank participant

### Post-Testing

- [ ] Compile all feedback forms
- [ ] Review session recordings
- [ ] Categorize issues by severity
- [ ] Create analysis report
- [ ] Present findings to stakeholders
- [ ] Prioritize fixes
- [ ] Update product roadmap

---

## 8. Success Criteria

UAT is considered successful if:

- ✅ **80%+ completion rate** across all scenarios
- ✅ **SUS score ≥ 70** (acceptable usability)
- ✅ **Zero P0 critical issues** remaining
- ✅ **< 5 P1 high-priority issues** identified
- ✅ **Positive feedback** from majority of users
- ✅ **Stakeholder approval** to proceed to production

---

## 9. Next Steps After UAT

1. **Fix P0 Issues** — Immediately (1-2 days)
2. **Fix P1 Issues** — Before production or v1.1 (3-5 days)
3. **Update Documentation** — Reflect changes (1 day)
4. **Final Regression Test** — Verify fixes (1 day)
5. **Stakeholder Sign-Off** — Get approval (1 day)
6. **Proceed to Production Deployment** — Phase 8.7

---

## 10. UAT Results & Tracking

### 10.1 Test Execution Summary

**UAT Period:** [Start Date] - [End Date]  
**Status:** ⏳ Not Started | 🔄 In Progress | ✅ Complete  
**Total Participants:** 0 / 10 target

| Participant | Role     | Session Date | Duration | Completion % | Status     |
| ----------- | -------- | ------------ | -------- | ------------ | ---------- |
| [Name]      | DIRECTOR | [Date]       | [Min]    | [%]          | ⏳ Pending |
| [Name]      | HEAD     | [Date]       | [Min]    | [%]          | ⏳ Pending |
| [Name]      | HEAD     | [Date]       | [Min]    | [%]          | ⏳ Pending |
| [Name]      | STAFF    | [Date]       | [Min]    | [%]          | ⏳ Pending |
| [Name]      | STAFF    | [Date]       | [Min]    | [%]          | ⏳ Pending |
| [Name]      | STAFF    | [Date]       | [Min]    | [%]          | ⏳ Pending |
| [Name]      | CLERK    | [Date]       | [Min]    | [%]          | ⏳ Pending |
| [Name]      | CLERK    | [Date]       | [Min]    | [%]          | ⏳ Pending |

---

### 10.2 Scenario Completion Results

| Scenario                    | Participants | Completed | Failed | Avg Time  | Success Rate |
| --------------------------- | ------------ | --------- | ------ | --------- | ------------ |
| 1. Order Creation (CLERK)   | 0/3          | 0         | 0      | - min     | -%           |
| 2. Task Assignment (HEAD)   | 0/2          | 0         | 0      | - min     | -%           |
| 3. Order Processing (STAFF) | 0/4          | 0         | 0      | - min     | -%           |
| 4. Reporting (DIRECTOR)     | 0/1          | 0         | 0      | - min     | -%           |
| 5. Mobile Usage (All)       | 0/8          | 0         | 0      | - min     | -%           |
| **TOTAL**                   | **0/18**     | **0**     | **0**  | **- min** | **-%**       |

---

### 10.3 System Usability Scale (SUS) Results

**Target Score:** ≥ 70 (Acceptable)  
**Current Score:** - / 100

| Question                     | Avg Score | Notes |
| ---------------------------- | --------- | ----- |
| 1. Would use frequently      | - / 5     |       |
| 2. Unnecessarily complex     | - / 5     |       |
| 3. Easy to use               | - / 5     |       |
| 4. Need support to use       | - / 5     |       |
| 5. Functions well integrated | - / 5     |       |

**SUS Calculation:**

```
Score = ((Q1 + Q3 + Q5 - 3) + (15 - Q2 - Q4)) × 2.5
Current: - / 100
Status: ⏳ Awaiting results
```

---

### 10.4 Issues Discovered

**Total Issues:** 0  
**P0 Critical:** 0 | **P1 High:** 0 | **P2 Medium:** 0 | **P3 Low:** 0

#### P0 Critical Issues (Must Fix Before Production)

| ID  | Description                  | Reported By | Date | Status | Fix ETA |
| --- | ---------------------------- | ----------- | ---- | ------ | ------- |
| -   | No critical issues found yet | -           | -    | -      | -       |

#### P1 High Priority Issues

| ID  | Description                       | Reported By | Date | Status | Fix ETA |
| --- | --------------------------------- | ----------- | ---- | ------ | ------- |
| -   | No high priority issues found yet | -           | -    | -      | -       |

#### P2 Medium Priority Issues

| ID  | Description                         | Reported By | Date | Status | Fix ETA |
| --- | ----------------------------------- | ----------- | ---- | ------ | ------- |
| -   | No medium priority issues found yet | -           | -    | -      | -       |

#### P3 Low Priority / Enhancements

| ID  | Description                      | Reported By | Date | Status | Backlog |
| --- | -------------------------------- | ----------- | ---- | ------ | ------- |
| -   | No low priority issues found yet | -           | -    | -      | -       |

---

### 10.5 Feedback Summary

#### Positive Feedback (What Users Liked)

1. ⏳ Awaiting feedback
2. ⏳ Awaiting feedback
3. ⏳ Awaiting feedback

#### Pain Points (What Frustrated Users)

1. ⏳ Awaiting feedback
2. ⏳ Awaiting feedback
3. ⏳ Awaiting feedback

#### Feature Requests

1. ⏳ Awaiting feedback
2. ⏳ Awaiting feedback
3. ⏳ Awaiting feedback

---

### 10.6 Quantitative Metrics

| Metric                       | Target                 | Actual | Status      |
| ---------------------------- | ---------------------- | ------ | ----------- |
| **Scenario Completion Rate** | ≥ 80%                  | -%     | ⏳ Pending  |
| **SUS Score**                | ≥ 70                   | -      | ⏳ Pending  |
| **P0 Critical Issues**       | 0                      | 0      | ✅ On Track |
| **P1 High Issues**           | < 5                    | 0      | ✅ On Track |
| **Average Task Time**        | Within 20% of estimate | -      | ⏳ Pending  |
| **User Satisfaction**        | ≥ 4/5                  | -      | ⏳ Pending  |

---

### 10.7 Go/No-Go Decision

**UAT Completion Date:** [Date]  
**Decision Date:** [Date]  
**Decision:** ⏳ Pending | ✅ GO to Production | ❌ NO-GO (Needs Fixes)

#### Go Criteria Checklist

- [ ] **Scenario Completion:** ≥ 80% of scenarios completed successfully
- [ ] **SUS Score:** ≥ 70 (acceptable usability)
- [ ] **P0 Issues:** Zero critical issues remaining
- [ ] **P1 Issues:** < 5 high-priority issues (or all have workarounds)
- [ ] **User Satisfaction:** ≥ 80% positive feedback
- [ ] **Stakeholder Approval:** Sign-off received

#### Decision Notes

```
[Date] - [Decision Maker]

Decision: [GO / NO-GO]

Reasoning:
_______________________________________________
_______________________________________________
_______________________________________________

Conditions (if applicable):
_______________________________________________
_______________________________________________
_______________________________________________
```

---

### 10.8 Post-UAT Action Plan

#### Immediate Actions (Week 1)

- [ ] **Fix P0 Critical Issues** (if any)
  - Issue ID: [ID] - [Description] - ETA: [Date]
  - Issue ID: [ID] - [Description] - ETA: [Date]

- [ ] **Document Findings**
  - [ ] Create UAT final report
  - [ ] Update user documentation based on feedback
  - [ ] Share results with stakeholders

#### Short-term Actions (Week 2-3)

- [ ] **Fix P1 High Priority Issues**
  - Issue ID: [ID] - [Description] - ETA: [Date]
  - Issue ID: [ID] - [Description] - ETA: [Date]

- [ ] **Regression Testing**
  - [ ] Test all P0/P1 fixes
  - [ ] Verify no new issues introduced
  - [ ] Get QA sign-off

#### Long-term Actions (v1.1 Backlog)

- [ ] **P2/P3 Enhancements**
  - Feature: [Description] - Priority: [Low/Medium]
  - Feature: [Description] - Priority: [Low/Medium]

- [ ] **User Training**
  - [ ] Create training materials based on UAT feedback
  - [ ] Schedule training sessions
  - [ ] Prepare FAQ from common questions

---

### 10.9 Lessons Learned

#### What Went Well

1. ⏳ To be filled after UAT completion
2. ⏳ To be filled after UAT completion
3. ⏳ To be filled after UAT completion

#### What Could Be Improved

1. ⏳ To be filled after UAT completion
2. ⏳ To be filled after UAT completion
3. ⏳ To be filled after UAT completion

#### Recommendations for Future UAT

1. ⏳ To be filled after UAT completion
2. ⏳ To be filled after UAT completion
3. ⏳ To be filled after UAT completion

---

### 10.10 UAT Sign-Off

**UAT Lead:** **********************\_\_\_**********************  
**Signature:** **********************\_\_\_********************** **Date:** ******\_\_\_******

**QA Lead:** **********************\_\_\_**********************  
**Signature:** **********************\_\_\_********************** **Date:** ******\_\_\_******

**Project Manager:** **********************\_\_\_**********************  
**Signature:** **********************\_\_\_********************** **Date:** ******\_\_\_******

**Stakeholder:** **********************\_\_\_**********************  
**Signature:** **********************\_\_\_********************** **Date:** ******\_\_\_******

---

**Document Owner:** Development Team  
**Review Frequency:** After each UAT cycle  
**Last Updated:** 2026-04-13  
**Status:** ⏳ Ready for UAT Execution
