# UAT Results Quick Update Guide
## How to Record UAT Test Results

**Document:** `UAT_PREPARATION_GUIDE.md` (Section 10)  
**Last Updated:** 2026-04-13

---

## 📝 Quick Start

After each UAT session, update the following sections in `UAT_PREPARATION_GUIDE.md`:

### 1. Update Test Execution Summary (Section 10.1)

**Location:** Line ~457

**What to update:**
```markdown
**UAT Period:** 2026-04-15 - 2026-04-22  ← Update dates
**Status:** 🔄 In Progress  ← Change status
**Total Participants:** 3 / 10 target  ← Update count
```

**For each participant:**
```markdown
| นายสมชาย ใจดี | HEAD | 2026-04-15 | 45 min | 100% | ✅ Complete |
```

---

### 2. Update Scenario Results (Section 10.2)

**Location:** Line ~472

**Example:**
```markdown
| 1. Order Creation (CLERK) | 3/3 | 3 | 0 | 12 min | 100% |
| 2. Task Assignment (HEAD) | 2/2 | 2 | 0 | 18 min | 100% |
```

**Calculate:**
- **Participants:** Completed / Total
- **Avg Time:** Sum of all times / Number of participants
- **Success Rate:** (Completed / Total) × 100%

---

### 3. Record SUS Scores (Section 10.3)

**Location:** Line ~488

**For each participant, collect 5 scores (1-5 scale):**

```markdown
| 1. Would use frequently | 4.2 / 5 | Most users rated 4-5 |
| 2. Unnecessarily complex | 2.1 / 5 | Lower is better |
| 3. Easy to use | 4.5 / 5 | High scores |
```

**Calculate SUS:**
```
Score = ((Q1 + Q3 + Q5 - 3) + (15 - Q2 - Q4)) × 2.5
Example: ((4.2 + 4.5 + 4.0 - 3) + (15 - 2.1 - 2.3)) × 2.5 = 78.25
```

---

### 4. Log Issues (Section 10.4)

**Location:** Line ~510

**For each issue found:**

**P0 Critical (Blockers):**
```markdown
| UAT-001 | Cannot submit order - validation error | นางสาวA | 2026-04-15 | 🔄 Fixing | 2026-04-16 |
```

**P1 High Priority:**
```markdown
| UAT-002 | Confusing status labels | นายB | 2026-04-15 | ⏳ Pending | 2026-04-20 |
```

**Update totals:**
```markdown
**Total Issues:** 5  
**P0 Critical:** 1 | **P1 High:** 2 | **P2 Medium:** 1 | **P3 Low:** 1
```

---

### 5. Collect Feedback (Section 10.5)

**Location:** Line ~538

**Positive Feedback:**
```markdown
1. ✅ "Dashboard is very clear and easy to understand"
2. ✅ "Love the mobile version - works perfectly on phone"
3. ✅ "Search function is fast and accurate"
```

**Pain Points:**
```markdown
1. ❌ "Status labels are confusing (AUDITING vs AUDIT_FINISHED)"
2. ❌ "File upload button is hard to find"
3. ❌ "Need more guidance on first login"
```

**Feature Requests:**
```markdown
1. 💡 "Add bulk actions for multiple orders"
2. 💡 "Email notifications for status changes"
3. 💡 "Export to PDF in addition to Excel"
```

---

### 6. Update Metrics (Section 10.6)

**Location:** Line ~560

```markdown
| **Scenario Completion Rate** | ≥ 80% | 95% | ✅ Exceeds |
| **SUS Score** | ≥ 70 | 78 | ✅ Exceeds |
| **P0 Critical Issues** | 0 | 1 | ❌ Needs Fix |
| **P1 High Issues** | < 5 | 2 | ✅ On Track |
```

---

### 7. Make Go/No-Go Decision (Section 10.7)

**Location:** Line ~577

**After all testing:**

```markdown
**UAT Completion Date:** 2026-04-22  
**Decision Date:** 2026-04-23  
**Decision:** ✅ GO to Production (with conditions)
```

**Checklist:**
```markdown
- [x] **Scenario Completion:** 95% completed successfully ✅
- [x] **SUS Score:** 78 (acceptable usability) ✅
- [ ] **P0 Issues:** 1 critical issue remaining ❌
- [x] **P1 Issues:** 2 high-priority issues (workarounds available) ✅
- [x] **User Satisfaction:** 85% positive feedback ✅
- [x] **Stakeholder Approval:** Sign-off received ✅
```

**Decision Notes:**
```markdown
2026-04-23 - Project Manager

Decision: GO to Production

Reasoning:
- Overall UAT results are excellent (95% completion, SUS 78)
- 1 P0 issue (UAT-001) has hotfix ready, will deploy before production
- 2 P1 issues are minor UX improvements, can be addressed in v1.1
- Strong positive feedback from all user groups
- Stakeholders approve production deployment

Conditions:
- Deploy UAT-001 hotfix before production launch
- Monitor P1 issues in first week of production
- Schedule v1.1 release for P1 fixes within 2 weeks
```

---

## 🎯 Daily UAT Checklist

**After each session:**

1. ✅ Update participant row in 10.1
2. ✅ Update scenario completion in 10.2
3. ✅ Record SUS scores in 10.3
4. ✅ Log any issues in 10.4
5. ✅ Add feedback in 10.5
6. ✅ Update metrics in 10.6

**End of UAT:**

7. ✅ Calculate final metrics
8. ✅ Make Go/No-Go decision in 10.7
9. ✅ Create action plan in 10.8
10. ✅ Document lessons learned in 10.9
11. ✅ Get sign-offs in 10.10

---

## 📊 Example: Complete UAT Session Entry

### Participant: นายสมชาย ใจดี (HEAD)
**Date:** 2026-04-15 | **Duration:** 45 min | **Status:** ✅ Complete

**Scenarios Completed:**
- ✅ Task Assignment (20 min) - Success
- ✅ Mobile Usage (10 min) - Success

**SUS Scores:** 4, 2, 5, 2, 4 → **SUS: 80**

**Issues Found:**
- UAT-002 (P1): "Status labels confusing"

**Feedback:**
- Positive: "Dashboard is clear"
- Pain Point: "Need better onboarding"
- Request: "Add email notifications"

---

## 🔄 Status Indicators Guide

Use these emojis for quick status updates:

- ⏳ **Pending** — Not started
- 🔄 **In Progress** — Currently working on it
- ✅ **Complete** — Finished successfully
- ❌ **Failed** — Did not complete
- 💡 **Idea** — Feature request
- 🐛 **Bug** — Issue found

---

## 📞 Need Help?

**Questions about UAT results?**
- Contact: UAT Lead
- Email: uat@otepc.go.th
- Reference: `UAT_PREPARATION_GUIDE.md` Section 10

---

**Quick Guide Version:** 1.0  
**Last Updated:** 2026-04-13  
**Maintained By:** QA Team
