# FR 2.1 Backend Schema & RLS Audit (Read-only)

Audit date: 2026-11-30
Supabase project: main project read-only inspection. No DDL or data changes made.
QA branch: `qa/unified-friendride-2-1-dashboard-workflows-2026-11-30`

## Existing relevant tables

### Vidyalaya
- `fr_vschools`: school registry
- `fr_vschool_members`: school role membership (admin/teacher/student), class/section/subjects/display name
- `fr_vschool_homework`: teacher, class/section, subject, title/instructions, attachment, due date
- `fr_vschool_submissions`: student, status, boolean checklist_done, submission text/attachment, submitted/checked timestamps, marks, feedback
- `fr_vschool_attendance`: student/date/status/class/section/marker/note
- `fr_vschool_notifications`: user-scoped notification, homework link, title/message/category/read timestamp

### Delivery / service
- `fr_parcel_orders`: customer/driver IDs, sender/receiver name and phone, pickup/drop addresses, parcel description/weight, status, delivery OTP hash/expiry/attempts, payment collection, delivered timestamp
- `fr_service_requests`: customer/provider IDs, service/category/name/address/work details, preferred date/time, status, quote, customer phone
- `fr_service_bookings`: customer/assigned provider, service/category/subcategory, date/time, address/notes, status, quoted/final amounts, payment metadata
- `fr_customer_service_requests`: customer, service kind/category, reference, provider name, preferred date/time, address/notes, status

## Existing RLS policy observations

- Vidyalaya membership reads are user-scoped or teacher/admin scoped; member writes are admin-gated.
- Homework member read uses `fr_vschool_is_member(school_id)`; teacher inserts require teacher/admin role and matching teacher_id; update limited to owner teacher or admin.
- Notifications select/update are scoped to `user_id = auth.uid()`.
- Student submission inserts require student identity and matching homework/class/section membership.
- Student updates currently allow submission states (pending/revision_required) and only own submission; teacher/admin review/update is role-gated by school.
- Attendance reads allow own student or teacher/admin; writes enforce teacher class/section scope or admin.
- Service bookings: customer owns insert/read; assigned provider can read their assigned bookings; admin read/update.
- Customer service requests: customer own insert/read, admin update/read.

## Important gaps/risks for 2.1

1. `fr_vschool_submissions.checklist_done` is boolean, not granular task checklist or percent completion. Need additive checklist item/progress data, carefully scoped.
2. Submission has marks and feedback but not a distinct structured remarks/correction history; should design additive teacher-review records or extend safely with audit history.
3. Notifications are user-targeted and linked to homework only in current visible schema; exact deep-link entity/type/ID and notification navigation need additive design.
4. Parent role and parent-child link are not evident in the inspected table set. Do not assume parent can access child records; audit related tables/functions before building.
5. Cycle dashboard must not expose parcel phone/address/photo fields to all partners. Existing parcel schema uses driver_id and recipient/sender details; partner assignment and privacy policies need audit.
6. Task service table shapes exist but assigned-provider dashboard lifecycle, accept/reject and status transitions need backend contract review before changes.
7. Existing RLS policies are not proof of full security. Need inspect triggers, functions, constraints, grants, storage policies and role-routing code.

## Safe implementation sequence
- Stage A: prototype UI/role route and test (done).
- Stage B: deeper function/trigger/notification/assignment privacy audit (in progress).
- Stage C: additive schema proposal for granular homework progress, teacher review history, deep-link notifications and service assignment lifecycle; prepare migration only, do not apply until user approval.
- Stage D: frontend integration on this isolated branch; preserve auth/OTP, FCM token registration, background delivery handlers and notification UI.
- Stage E: CI, Playwright and regression; only preview deploy after verified checks. No Main/Production changes.

## Verified CI
Prototype QA workflow latest run at audit time: completed/success (run ID 46474698805). Earlier corrected-locator run 46474587744 also success.
