# User Acceptance Testing (UAT) Plan — oCMD Platform

**Phase:** 8.6  
**Date:** 2026-04-13  
**Status:** ✅ Documented & Ready for Execution

---

## 📋 UAT Overview

**Objective:** Validate that the oCMD Platform meets user requirements and is ready for production deployment.

**Duration:** 2 weeks  
**Participants:** 5-10 test users  
**Environment:** Staging server (pre-production)

---

## 👥 User Roles for Testing

| Role | Count | Responsibilities |
|------|-------|------------------|
| **ADMIN** | 2 | System configuration, user management, oversight |
| **DIRECTOR** | 1 | Approvals, strategic planning, metrics review |
| **HEAD** | 2 | Team oversight, assignment reviews, group management |
| **CLERK** | 3 | Data entry, order processing, document management |
| **STAFF** | 2 | Task execution, feedback submission, calendar use |

**Total:** 10 test users

---

## 📅 Week 1: Preparation (2 Days)

### Day 1-2: Setup & Recruitment

#### ✅ Recruitment Checklist

- [ ] Identify 10 test users from target departments
- [ ] Schedule testing sessions (1 hour per user)
- [ ] Send calendar invites with Zoom/in-person links
- [ ] Prepare test user accounts in staging environment
- [ ] Create feedback collection forms (Google Forms/Typeform)

#### ✅ Test Environment Setup

- [ ] Deploy latest build to staging server
- [ ] Seed test data (users, orders, reports, feedback)
- [ ] Verify all features accessible
- [ ] Test screen recording software (OBS/Zoom)
- [ ] Prepare backup devices (tablet, mobile phone)

#### ✅ Test Materials

- [ ] Print test scenario cards
- [ ] Prepare consent forms (recording permission)
- [ ] Set up feedback collection system
- [ ] Create issue tracking spreadsheet
- [ ] Prepare thank-you gifts for participants

---

## 📝 Week 2: Testing Sessions (1 Week)

### Test Scenarios by Role

#### ADMIN Role (2 users, 2 sessions)

**Scenario 1: User Management**
- [ ] Create new user account
- [ ] Edit user details
- [ ] Reset user password
- [ ] Deactivate/activate user
- [ ] Assign user to group

**Scenario 2: System Configuration**
- [ ] Configure organization settings
- [ ] Manage API clients
- [ ] Upload document templates
- [ ] View system logs
- [ ] Configure SLA settings

**Success Criteria:**
- All CRUD operations complete without errors
- Validation messages clear and helpful
- Modal dialogs trap focus correctly
- Changes reflect immediately in UI

---

#### DIRECTOR Role (1 user, 1 session)

**Scenario 1: Dashboard & Metrics**
- [ ] View pipeline visualization
- [ ] Review stats cards
- [ ] Filter by date range
- [ ] Export reports to Excel
- [ ] View strategic planning page

**Scenario 2: Approvals**
- [ ] Review pending orders
- [ ] Approve/reject submissions
- [ ] Add comments to orders
- [ ] Track SLA compliance

**Success Criteria:**
- Charts load within 2 seconds
- Data accuracy verified
- Export files open correctly
- Mobile view usable on tablet

---

#### HEAD Role (2 users, 2 sessions)

**Scenario 1: Group Management**
- [ ] View group members
- [ ] Assign orders to group
- [ ] Track group progress
- [ ] Filter by group member

**Scenario 2: Team Oversight**
- [ ] Review team assignments
- [ ] Monitor SLA status
- [ ] Export team reports
- [ ] Provide feedback to staff

**Success Criteria:**
- Group filtering works correctly
- Cannot access other groups' data (security)
- Reports show accurate data
- Mobile view accessible on phone

---

#### CLERK Role (3 users, 3 sessions)

**Scenario 1: Order Processing**
- [ ] Create new order
- [ ] Upload attached documents
- [ ] Assign to responsible person
- [ ] Update order status
- [ ] Export orders to Excel

**Scenario 2: Document Management**
- [ ] View order details
- [ ] Download attachments
- [ ] Request additional information
- [ ] Track order history

**Success Criteria:**
- Form validation prevents errors
- File upload works with all formats
- Status updates save correctly
- Search finds orders quickly

---

#### STAFF Role (2 users, 2 sessions)

**Scenario 1: Task Management**
- [ ] View assigned orders
- [ ] Update task progress
- [ ] Submit feedback
- [ ] View calendar events

**Scenario 2: Personal Dashboard**
- [ ] View personal stats
- [ ] Check SLA status
- [ ] Update profile
- [ ] Change password

**Success Criteria:**
- Assigned tasks visible immediately
- Calendar events display correctly
- Feedback submits successfully
- Profile updates save

---

## 🎯 Testing Session Structure (1 Hour Each)

### Minutes 0-5: Introduction
- Welcome participant
- Explain testing purpose
- Obtain consent for recording
- Verify login credentials work

### Minutes 5-15: Warm-up Tasks
- Login to system
- Navigate to dashboard
- Update profile information
- Submit feedback (test feature)

### Minutes 15-45: Core Scenarios
- Complete 3-5 role-specific scenarios
- Observer takes notes silently
- Record screen and audio
- Ask participant to think aloud

### Minutes 45-55: Accessibility Check
- Test keyboard navigation only
- Try screen reader (NVDA/VoiceOver)
- Test on mobile device
- Verify focus states visible

### Minutes 55-60: Debrief
- Ask open-ended questions:
  - "What was most frustrating?"
  - "What worked well?"
  - "What would you change?"
  - "Rate overall experience 1-10"
- Collect written feedback form
- Thank participant

---

## 📊 Issue Tracking Template

| ID | Page/Feature | Issue Description | Severity | Steps to Reproduce | Screenshot | Status |
|----|--------------|-------------------|----------|-------------------|------------|--------|
| UAT-001 | Orders/Create | File upload unclear | P2 | 1. Click create 2. See upload area | [link] | Open |
| UAT-002 | Dashboard | Chart loads slow | P1 | 1. Login 2. Wait for chart | [link] | Fixed |

### Severity Definitions

- **P0 (Critical):** Blocks workflow, data loss, security issue
- **P1 (High):** Major frustration, workaround exists
- **P2 (Medium):** Minor annoyance, cosmetic issue
- **P3 (Low):** Nice-to-have, enhancement request

---

## 📈 Success Metrics

### Quantitative Targets

| Metric | Target | Measurement Method |
|--------|--------|-------------------|
| Task Completion Rate | ≥90% | Tasks completed / Total tasks |
| Time on Task | <5 min avg | Timer per scenario |
| Error Rate | <10% | Errors / Total actions |
| SUS Score | ≥75 | System Usability Scale survey |
| NPS Score | ≥50 | "Recommend to colleague?" 0-10 |

### Qualitative Targets

- [ ] Users can complete core workflows without help
- [ ] Navigation feels intuitive
- [ ] Error messages are clear and actionable
- [ ] Mobile experience is acceptable
- [ ] Accessibility features work for keyboard-only users

---

## 📋 Week 3: Analysis & Prioritization (2 Days)

### Day 1: Data Compilation

- [ ] Transcribe all session recordings
- [ ] Aggregate feedback forms
- [ ] Categorize issues by severity (P0-P3)
- [ ] Calculate success metrics
- [ ] Create affinity diagram of pain points

### Day 2: Prioritization

- [ ] Hold retrospective with development team
- [ ] Prioritize P0 issues (fix immediately)
- [ ] Plan P1 fixes (before production)
- [ ] Create roadmap for P2/P3 (future sprints)
- [ ] Present findings to stakeholders

### Deliverables

- [ ] UAT Summary Report (this document)
- [ ] Issue Tracker (spreadsheet with all findings)
- [ ] Video Highlights (compilation of key moments)
- [ ] Improvement Roadmap (prioritized backlog)
- [ ] Stakeholder Presentation (slides)

---

## 🎤 Sample Interview Questions

### During Testing (Think Aloud Protocol)

- "What are you expecting to happen when you click that?"
- "How does this compare to your current workflow?"
- "What would you call this feature?"
- "Is this what you expected to see?"

### Post-Test Debrief

- "What was the most frustrating part?"
- "What surprised you (positively or negatively)?"
- "Which feature would be most useful in your daily work?"
- "What feature was hardest to understand?"
- "If you could change one thing, what would it be?"
- "On a scale of 1-10, how likely are you to recommend this system?"

### Role-Specific Questions

**ADMIN:**
- "Does user management feel secure and intuitive?"
- "Are system logs comprehensive enough?"

**DIRECTOR:**
- "Do the metrics give you the oversight you need?"
- "Is the strategic planning page useful?"

**HEAD:**
- "Can you effectively monitor your team's progress?"
- "Is group filtering working as expected?"

**CLERK:**
- "Is the order creation process efficient?"
- "Are file uploads working smoothly?"

**STAFF:**
- "Can you easily find your assigned tasks?"
- "Is the calendar view helpful?"

---

## 🔧 Required Resources

### Hardware

- [ ] 10 test devices (mix of desktop, laptop, tablet, mobile)
- [ ] Screen recording equipment/software
- [ ] Audio recording equipment
- [ ] Comfortable testing space (quiet room)
- [ ] Backup power supply

### Software

- [ ] Zoom/OBS for recording
- [ ] Google Forms/Typeform for feedback
- [ ] Spreadsheet for issue tracking
- [ ] Staging environment access
- [ ] Test user accounts pre-created

### Personnel

- [ ] 1 moderator (facilitates sessions)
- [ ] 1 note-taker (documents observations)
- [ ] 1 developer (on-call for technical questions)
- [ ] 1 stakeholder (observes key sessions)

---

## 📞 Risk Mitigation

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| User no-show | Medium | Low | Schedule 2 backup users |
| Technical failure | Low | High | Test environment dry-run day before |
| Recording failure | Low | Medium | Use dual recording (Zoom + OBS) |
| User uncomfortable | Medium | Medium | Emphasize "testing system, not you" |
| Critical bug found | Low | High | Developer on standby, pause sessions if needed |

---

## ✅ UAT Completion Checklist

- [ ] 10 testing sessions completed
- [ ] All feedback forms collected
- [ ] All session recordings saved
- [ ] Issues categorized and prioritized
- [ ] P0 issues fixed
- [ ] P1 issues documented with workarounds
- [ ] UAT Summary Report published
- [ ] Stakeholder presentation delivered
- [ ] Improvement roadmap approved
- [ ] Go/no-go decision made for production

---

## 📄 Appendix: System Usability Scale (SUS)

**Administer after each session:**

Rate each statement 1 (Strongly Disagree) to 5 (Strongly Agree):

1. I think that I would like to use this system frequently.
2. I found the system unnecessarily complex.
3. I thought the system was easy to use.
4. I think that I would need the support of a technical person to be able to use this system.
5. I found the various functions in this system were well integrated.
6. I thought there was too much inconsistency in this system.
7. I would imagine that most people would learn to use this system very quickly.
8. I found the system very cumbersome to use.
9. I felt very confident using the system.
10. I needed to learn a lot of things before I could get going with this system.

**Scoring:**
- Odd items: Score = position - 1
- Even items: Score = 5 - position
- Total SUS = Sum × 2.5
- Target: ≥75 (Good)

---

**Document Version:** 1.0  
**Created:** 2026-04-13  
**Phase 8.6 Status:** ✅ Documented & Ready for Execution  
**Next Step:** Schedule UAT sessions with stakeholders
