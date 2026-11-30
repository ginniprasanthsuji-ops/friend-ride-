# Unified FRIEND RIDE 2.1 — Initial Existing-App Audit

Branch audited: `qa/unified-friendride-2-1-dashboard-workflows-2026-11-30`
Audited file: `index.html` (current branch snapshot)
Audit scope: UI markers, navigation/role presence, notification shell, and existing service placeholders. This is not a backend/RLS/security audit.

## Observed existing UI
- Home/service hub has additions labelled Cycle Delivery, TASKO, and Vidyalaya.
- Added service modal opens Cycle Delivery and TASKO request forms.
- Partner registration UI categories include Cycle Delivery, Vidyalaya (Teacher/Tutor/Institute), and TASKO; application requires admin approval per UI.
- Notification page has a live notification shell, recent activity feed, enable-device-notification control and marketing notification section.
- Existing notification UI reports live notifications connect after login.
- Existing marketing section states hourly reminders require notification permission and app open; server push scheduling not yet connected (visible UI statement).
- Existing app already contains a large HTML frontend (~1 MB); safe incremental additions must be isolated, avoid broad rewrites.

## Gaps vs approved FR 2.1 concept (UI-level audit)
- No separate role-specific Cycle Delivery partner dashboard found in inspected markers; Cycle service request/registration UI exists.
- Task/TASKO has registration/request entry points; dedicated task partner dashboard lifecycle needs implementation.
- Vidyalaya role chooser/registration concept exists, but separate Teacher/Student/Parent academic dashboards, homework checklist progress/review/marks/remarks and parent-teacher request routing require implementation/audit.
- Notification inbox deep-linking and assignment-scoped notification routing need backend/code review before design is finalized.
- Existing app has push/notification code and background service worker. Treat FCM/token registration, permission, background delivery and current notification UI as locked during future work.
- OTP/auth is locked and must not be edited.

## Next audit steps
1. Inspect role/auth routing and existing Supabase table/RPC contracts.
2. Inspect service request persistence and notification event dispatch.
3. Audit RLS/privacy for customer phone/photo and student/parent/teacher data access.
4. Design migration only after reviewing schema; do not apply migration without user approval.
5. Add integration plan and regression coverage for Ride, Food, Shop, Parcel, Goods, OTP and background push.

## Status
Prototype and design scope only. No production integrations, database changes or deployment in this audit.
