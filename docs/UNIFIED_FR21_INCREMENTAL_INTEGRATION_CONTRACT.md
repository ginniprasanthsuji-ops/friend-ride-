# FR 2.1 Integration Plan — Incremental UI Contract

Audit source: current QA branch `index.html` (1006094 characters). This document records the safe integration contract; no app runtime code or database changed in this step.

## Preserve / Locked
- OTP/authentication/login routing.
- FCM/token registration, notification permission, background delivery handlers and current notification UI.
- Existing Ride, Food, Shop, Parcel, Goods, service requests, subscriptions, and existing campaign features.
- Existing legacy QA branches and Main/Production.

## Cycle Delivery Partner Dashboard (first implementation module)
- Dedicated dashboard role entry separate from Driver and Shop Partner dashboards.
- Inbox tabs: New, Accepted, Pickup, In Transit, Delivered, Cancelled.
- Order card: order number, placed time, store/pickup, drop location, item summary, customer display name, phone only after assigned/accepted, customer image only if privacy-authorized, payment/collection status, current status.
- Actions: accept/reject with server validation; accepted -> pickup confirmed -> in transit -> delivered; show evidence/proof if existing backend supports.
- Deep link: notification action opens exact order detail, not home.
- Data contracts: shop order, item rows, delivery assignment; validate provider role and assignment on server/RLS.
- Privacy: before assignment, mask/omit customer phone and image; after assignment, show only assigned partner. Do not expose unrelated orders.

## Task Partner Dashboard
- Separate TASKO dashboard: New Requests, Quotes, Assigned, In Progress, Review/Waiting, Completed.
- Request detail: request ID, service, description, customer, phone/location only when assigned/authorized, due schedule, budget/quote, attachments if available.
- Accept/reject, quote/respond, start, submit completion, review.
- My Tasks cards with due date, status, progress, and actionable deep links.
- Reuse existing service request/booking tables/functions; inspect acceptance RPC and RLS before wiring.

## Vidyalaya — Teacher and Student separated
### Teacher Desk
- Class selector and daily roster.
- Homework compose/assign; checklist items; due date; notification sent confirmation.
- Student submission list; progress %; marks; satisfaction/rubric score; mistakes/correction notes; daily progress record.
- Requests/quotes/admission review queue with approval/reject/respond, role and school scope.
### Student Desk
- Today, Homework, Checklist, Progress, Teacher Remarks.
- Item completion and progress percent; daily progress statement; teacher marks, corrections and feedback.
- Exact homework notification deep-link.
### Parent (lower priority)
- Child selector only for authorized linked child.
- Requests/quotes/admission status; concern to assigned teacher and teacher response thread.
- Do not expose other students or unlinked child records.

## Notifications contract
- Create event only from backend trusted action.
- Target assigned user(s) and role/school/class scope; dedupe repeated events.
- Persist inbox item and push via existing dispatcher; never bypass promo consent for marketing.
- `action_url` / deep-link target exact record, validate authorization on page open.
- Notification click fallback: inbox detail if exact route not ready; not generic home.
- OTP/background push internals are not modified.

## Work order
1. Cycle Delivery dashboard integration, targeted tests and review.
2. Task Partner dashboard.
3. Teacher Desk.
4. Student Desk.
5. Parent view/teacher communication (only after relationship permissions audit).
6. Backend migration review and approval; never apply unapproved SQL.
7. Regression suite for Ride, Food, Shop, Parcel, Goods, OTP, push, roles, and new flows.
8. Preview deployment after checks pass; no production deploy.

## Current limitation
Current app audit is incomplete. Existing UI additions include service registration and Vidyalaya assignment/review flows. Actual order/assignment RPCs, route handler, and RLS must be traced before production-like integration. This plan is not evidence that implementation or deploy is complete.
