# Unified FRIEND RIDE 2.1 — Modular Dashboard Split

Branch: `unified-friendride-2.1-registration-wizard`

## Scope (Whistle AI excluded from the dashboard split)
Separate dashboard modules: Customer, Driver, Partner, Admin, TASKO/Task, Cycle Delivery, and Vidyalaya. Vidyalaya is one HTML module with Parent, Student, Teacher tabs. Core pages remain separately planned: `index.html`, `registration.html`, `services.html`.

## Prototype status
- Added independent page shells under `dashboards/` plus shared CSS/JS.
- Vidyalaya prototype has Parent/Student/Teacher tabs, parent concern demo, student checklist, teacher homework demo, and free predefined teaching/learning guidance.
- These are **prototype shells**, not live connected dashboards. Existing index app remains unchanged and live dashboard functions have not been extracted yet.
- No paid AI API added. No Main/Production code changed. Push notification implementation untouched.

## Migration gates
1. Audit each dashboard markup, global function dependencies, CSS, role routing and auth/session state.
2. Extract real sections and implement page routing, role guards, shared session context and return navigation.
3. Keep OTP/login and background FCM/push registration, permission, delivery handlers/UI locked and regression-tested.
4. QA Supabase audit currently shows no `fr_vschool*` base tables. Existing frontend references missing tables/functions; migration must be designed from the full schema and role/privacy model before applying.
5. Add additive Vidhyalaya schema: school, membership, parent-child linking, homework, submissions, notifications, attendance, role/class scoped RLS and RPCs. Validate references and security first; then apply only to QA.
6. Playwright: module load/navigation, Vidyalaya tabs and prototype interactions, access/privacy boundary checks, plus auth and existing ride/order regression.
7. CI on this branch and PR; upload reports/traces. Main/Production untouched.


## Audit update (2026-12-01)
- Verified the branch contains seven dashboard prototype pages and shared styles/scripts.
- Verified Playwright prototype tests and workflow file are present; tests have not been executed in a browser environment in this session.
- CI now runs on feature-branch pushes and PRs targeting Main. Main itself is not modified.
- Vidyalaya migration draft was inspected and is **not safe to apply yet**: the SQL contains malformed policy statements/parentheses and ambiguous unqualified column references in policy subqueries. It is held for correction and validation; no SQL was applied to any Supabase project.
- QA Supabase remains the only target for eventual migration. Main/Production are prohibited.
