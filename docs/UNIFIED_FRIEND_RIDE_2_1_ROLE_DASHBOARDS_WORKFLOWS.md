# Unified FRIEND RIDE 2.1 — Role Dashboards & Workflows (Approved Concept)

Status: Design direction approved by user; implementation must be staged and regression-tested.
Branch: `qa/unified-friendride-2-1-dashboard-workflows-2026-11-30`
Safety: OTP/login and existing background push notification behavior are locked. Do not modify Main/Production. Do not touch legacy QA branches YT/YF. No SQL migrations without user approval.

## Dashboard modules
1. Cycle Delivery Partner dashboard (dedicated role dashboard)
   - New orders, active deliveries, completed deliveries, earnings summary.
   - Order detail includes customer name, phone, customer photo (when available/consented), order/package details, pickup/drop addresses, distance, price and instructions.
   - Accept/reject request; accepted order enters My Deliveries.
   - Status lifecycle: accepted -> pickup -> in transit -> delivered; show proof of delivery (photo/signature/OTP according to existing supported flow) and completion.
   - Customer contact details are visible only to the assigned partner for the accepted order and authorized roles.

2. Task Service Partner dashboard (dedicated role dashboard)
   - Incoming task requests and My Tasks tabs; task count and completed count.
   - Details: task/service description, customer contact, location, budget/quote, due date/time, instructions, and order/booking reference.
   - Accept/reject; status: assigned -> in progress -> review (where required) -> completed.
   - Task history, progress/checklist, completion evidence and earnings where relevant.

3. Vidyalaya Teacher dashboard (priority)
   - Teacher-only dashboard: classes/students, homework/assignments, submissions, review queue, progress, marks, remarks, parent messages/concerns, requests/quotations and approvals.
   - Teacher can create/assign homework from Teacher dashboard; it appears automatically in the relevant student dashboard/inbox.
   - Daily and cumulative academic progress: subject-wise checklist and completion percentage (0/50/75/100 or custom progress), marks/satisfaction score, teacher remarks, mistakes and improvement areas.
   - Review/approve/reject student/parent requests and quotations; notify involved parties; preserve audit trail and assignment scope.

4. Vidyalaya Student dashboard (priority)
   - Separate student role dashboard, not a teacher dashboard variant.
   - Today’s homework, due dates, subject-wise checklist, completion percentage, submissions, marks, teacher remarks and correction/improvement feedback.
   - Daily progress and historical report; notification when homework/remarks/review is updated.
   - Student can update checklist/submission only within assigned work; teacher review controls marks/official remarks.

5. Vidyalaya Parent dashboard (secondary)
   - Child-specific attendance/progress/homework, teacher remarks, messages, concerns/requests, admission/fee notices and notification status.
   - Parent concern routes to the assigned teacher or authorized school workflow; never expose another child’s data.

6. Learning/session marketplace workflow (concept from supplied visual)
   - Service/class/subject selection -> teacher/package selection -> schedule/date/time/session type -> request/booking -> payment (only if existing payment flow supports it) -> session progress/materials/assignments -> completion -> feedback/next booking.
   - This workflow is a concept; do not assume current marketplace/payment functionality or add a payment integration without auditing existing code and explicit approval.

## Shared notification and request workflow
- Backend event -> targeted notification inbox + existing push dispatcher -> notification deep-link to the exact order/task/quote/admission/homework/session detail.
- Accept/reject/respond -> status update -> notification to requester -> assigned work/dashboard -> progress -> completion/review.
- Notifications must be role-, assignment-, and consent-scoped; avoid sending generic home-page links or duplicate notifications.
- Preserve existing FCM/token registration, push permission, background delivery handlers and notification UI; OTP/auth flows are locked.

## Visual direction
- Mobile-first, professional light navy/blue and white cards, readable typography, accessible states and clear action hierarchy.
- Cycle: courier/delivery operations dashboard.
- Task: service/task management dashboard.
- Teacher: academic management and review dashboard.
- Student: motivational, progress-first dashboard.
- Parent: simple child-focused dashboard.
- Use the supplied concept images as design references; do not reproduce mock data as real records.

## Implementation gates
- First audit existing frontend, schema, RLS, RPCs, notification dispatch, role routing, CI and Playwright coverage on this branch.
- Design migrations only after schema audit; do not apply SQL until user approval.
- Add regression tests for existing role/login/navigation, locked OTP and background push paths, and unaffected ride/food/shop/parcel/goods flows.
- Add targeted Playwright tests for dashboards, assignment, notification deep-links, acceptance/rejection, checklist/progress, teacher review, privacy/role boundaries and lifecycle transitions.
- CI must run syntax/static checks and Playwright; report actual results and deployment separately.
- Deploy preview only after tests and user-approved SQL are complete. Main and Production remain untouched.
