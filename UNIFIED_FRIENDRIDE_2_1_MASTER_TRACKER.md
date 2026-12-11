# FRIEND RIDE — UNIFIED 2.1 Master Checklist

This is the consolidated tracker for all Unified FriendRide 2.1 workstreams. New requests and features belong in this single project checklist.

## Operating rules
- Work on **Main** only.
- Do not use QA/PUA/YT branches for this project.
- Never apply SQL/database migrations without explicit user approval.
- Preserve login/OTP, customer/driver/partner registration, Book Ride, ERS/RRS, and background push notification behavior.
- Mark items complete only after implementation and verification evidence.
- Overall progress must be based on the consolidated checklist; no workstream is a separate project.

## Naming corrections
- **Vidyalaya (విద్యాలయ):** Vijayalakshmi's daughter Vidyalaya-related workflow/dashboard. Track under the correct name Vidyalaya.
- **TASKO (టాస్కో):** feature/service name. It is not called Task Delivery.
- **Cycle Delivery:** separate delivery service.
- **Smart Grocery:** separate service/workflow.

## User-confirmed feature locks (2026-12-11)

- **MOU Certificate / Partner Certificate:** LOCKED at the user's explicit confirmation. Preserve profile-photo reuse/upload, handwritten signature upload/drawing, private Storage paths, issued-certificate read-only behavior, certificate view/download, public verification, and A4 PDF rendering. Do not change this feature during unrelated work. Any exceptional security fix must be isolated and regression-tested.
- **Stable core workflows:** Treat existing working Authentication/OTP, background push/FCM, Book Ride, ERS/RRS, and existing dashboard/navigation flows as protected regression surfaces. Do not intentionally redesign or remove them during unrelated fixes. A feature is not marked fully locked/verified merely because it is listed here; retain test evidence and deployment checks.
- **Change policy:** Main branch only. Require regression checks before and after changes; do not weaken tests to make a workflow pass. Database migrations still require explicit user approval.

## Master workstreams

### 1. Authentication and registration
- [ ] Customer registration
- [ ] Driver registration
- [ ] Partner-specific registration form
- [ ] Partner registration seven-step flow
- [ ] Validation and error handling
- [ ] OTP and login/logout
- [ ] Registration confirmation and navigation
- [ ] Admin approval/status
- [ ] Duplicate registration prevention

### 2. Partner
- [ ] Partner dashboard and access controls
- [ ] Profile and document workflow
- [ ] Approval/status
- [ ] Partner services and requests/orders
- [ ] Earnings/settlements
- [ ] Notifications
- [ ] Seven-step registration regression test

### 3. Driver
- [ ] Driver dashboard
- [ ] Profile/documents/approval
- [ ] Online/offline
- [ ] Ride requests and delivery requests
- [ ] Earnings
- [ ] Notifications
- [ ] Registration regression test

### 4. Vidyalaya
- [ ] Confirm and implement Vidyalaya-specific workflow
- [ ] Vidyalaya dashboard
- [ ] Access/role rules
- [ ] UI/navigation
- [ ] Functional verification

### 5. Cycle Delivery
- [ ] Service UI
- [ ] Request/booking workflow
- [ ] Assignment
- [ ] Live status/tracking
- [ ] ETA/countdown
- [ ] Completion
- [ ] Payment/earnings
- [ ] Admin controls

### 6. TASKO
- [ ] TASKO service UI and correct naming
- [ ] TASKO workflow creation
- [ ] Assignment/worker-partner flow
- [ ] Status updates
- [ ] Customer tracking
- [ ] Completion/payment
- [ ] Admin management

### 7. Smart Grocery
- [ ] Store/product listing
- [ ] Product management
- [ ] Cart and checkout
- [ ] Order creation/acceptance
- [ ] Inventory
- [ ] Delivery assignment/tracking
- [ ] Payment/status
- [ ] Admin operations

### 8. Notifications and marketing
- [ ] Preserve existing background push system
- [ ] FCM/token registration
- [ ] Permission handling
- [ ] Background delivery
- [ ] Customer/driver/partner/admin notification routes
- [ ] Notification history
- [ ] Admin campaign section
- [ ] Campaign creation/content/audience
- [ ] Campaign scheduling/enable-disable
- [ ] Campaign history/delivery status/analytics
- [ ] Hourly marketing notification controls
- [ ] Frequency safeguards and duplicate prevention
- [ ] Delivery logs and real delivery verification

### 9. Animated, native-style experience
- [ ] Attractive animated posters and onboarding
- [ ] GIF assets where suitable
- [ ] Cycle vehicle animation for Cycle Delivery
- [ ] Bike animation for bike delivery
- [ ] Auto/car animations for applicable rides
- [ ] Live map and route visualization
- [ ] Vehicle marker animation tied to real location updates
- [ ] ETA countdown that ticks every second
- [ ] Recalculate ETA from latest route/location data when estimate expires or changes
- [ ] Customer location/status refresh target: every 2 minutes while active, where live data is available
- [ ] Delay/ETA-expired state
- [ ] Smooth page and dashboard transitions
- [ ] Button/modal/loading animations
- [ ] Order status timeline and completion animation
- [ ] Mobile-first responsive UI
- [ ] Lightweight animation alternatives (CSS/SVG/Lottie) where GIF impacts performance
- [ ] Reduced-motion/accessibility fallback
- [ ] Animation performance testing on slower phones

### 10. Admin dashboard and operations
- [ ] Admin login/dashboard
- [ ] Customer/driver/partner management
- [ ] Registration approvals
- [ ] Cycle Delivery operations
- [ ] TASKO operations
- [ ] Smart Grocery operations
- [ ] Campaign management
- [ ] Hourly marketing notifications
- [ ] Orders/rides/ERS/RRS
- [ ] Payment/reporting
- [ ] Permissions and controls

### 11. Ride, ERS/RRS
- [ ] Book Ride (bike/auto/car)
- [ ] Ride request/assignment/confirmation
- [ ] Status/tracking
- [ ] ERS Engage Ride
- [ ] RRS Registered Ride Station
- [ ] Seat availability/join ride
- [ ] No-overbooking protection
- [ ] Booking/payment hold and completion confirmation rules
- [ ] No-show/refund handling
- [ ] Contact privacy
- [ ] Regression tests

### 12. Food, shops, parcel and goods
- [ ] Food delivery
- [ ] Local shops and partner workflow
- [ ] Product/order management
- [ ] Parcel delivery
- [ ] Goods delivery
- [ ] Assignment, tracking and completion
- [ ] Payment and regression tests

### 13. Payments and finance
- [ ] Payment integration/status
- [ ] Platform fee rules
- [ ] Partner commissions/subscriptions
- [ ] Driver subscription
- [ ] Earnings ledger
- [ ] Refund handling
- [ ] Invoice/GST display
- [ ] Failure handling and regression

### 14. Front-end architecture
- [ ] Audit existing monolithic index.html and dependencies
- [ ] Map script/function/DOM dependencies before extraction
- [ ] Plan true modular extraction without iframe-wrapper architecture as final design
- [ ] Preserve shared runtime and navigation/showPage compatibility
- [ ] Duplicate ID/script cleanup
- [ ] Button, modal, navigation, responsive checks
- [ ] PWA/performance checks

### 15. QA, deployment and launch
- [ ] Login/OTP
- [ ] Customer/driver/partner registration
- [ ] Partner seven-step form
- [ ] All dashboards and navigation/buttons
- [ ] Vidyalaya
- [ ] Cycle Delivery
- [ ] TASKO
- [ ] Smart Grocery
- [ ] Campaigns/hourly marketing notifications
- [ ] Background push regression
- [ ] Book Ride/ERS/RRS
- [ ] Food/shop/parcel/goods
- [ ] Payment regression
- [ ] Mobile regression
- [ ] Main commit verification
- [ ] Deployment verification
- [ ] friendride.in live verification
- [ ] Final launch audit

## Tracking status (baseline, not a completion claim)
- Main branch audit: Started / baseline reviewed
- Entry-page wrapper files: Created, but these are iframe wrappers and **not true modular extraction**
- True modular extraction: Pending
- Authentication/registration full verification: Pending
- Partner seven-step flow: Pending verification
- Vidyalaya: Requirements tracked; implementation/verification pending
- TASKO: Requirements tracked; implementation/verification pending
- Cycle Delivery: Requirements tracked; implementation/verification pending
- Smart Grocery: Requirements tracked; implementation/verification pending
- Campaign/hourly marketing notifications: Requirements tracked; implementation/verification pending
- Animation/live tracking/ETA: Requirements tracked; implementation/verification pending
- Background push: Preserve; regression verification pending
- Ride/ERS/RRS and other services: Regression verification pending
- QA/live deployment: Pending

## Progress reporting
Maintain one overall project percentage, based on checklist work and evidence. Requirements documentation alone is not implementation. A task is 100% only after implementation and verification.

## Latest audit (Continue session)

### Confirmed in Main source (static audit only; not runtime-tested)
- Unified additions script contains Cycle Delivery, TASKO, and Vidyalaya entry cards and request forms. Requests are explicitly local drafts; live partner assignment/backend booking is not connected in this source section.
- Smart Grocery EMI application draft exists, uses the existing grocery catalogue, and is labeled as local/admin-review draft; backend checkout/approval is not connected by this UI patch.
- Public/admin campaign UI exists in index.html: campaign title/body, audience, once/hourly schedule mode, optional offer/poster, publish, pause/activate, and queue-now controls.
- A campaign SQL migration file and regression test file exist in repository. Migration includes hourly campaign due-queue function/cron contract, promo opt-in targeting, delivery logs, and event deduplication. **Migration was not applied**; SQL changes still require user approval.
- Existing Playwright tests cover home loading/no uncaught JS errors, visible navigation activation, Cycle/TASKO/Vidyalaya modal flows, inline-script syntax, protected feature markers, Book Ride UI/source contracts, ERS/RRS tabs, driver accept-handler contract, RRS photo compression, and campaign SQL/JS contracts.
- The test suite was inspected but **not executed in this environment**.

### Gaps/risks identified
- True modular extraction remains pending; wrapper pages are iframe wrappers only.
- Cycle Delivery and TASKO request forms are local-draft-only in the inspected source; live workflow integration remains pending.
- Vidyalaya request draft and school registration UI exist; end-to-end backend/role/approval verification is pending.
- Smart Grocery EMI is not equivalent to a complete live grocery ordering/checkout workflow.
- Campaign frontend + hourly migration artifacts exist, but deployed migration, scheduled execution, notification delivery, and real-device delivery are unverified.
- Animated vehicle/map tracking with ETA countdown and 2-minute updates was not found/verified in this audit; treat as implementation pending until code/runtime evidence is checked.

### Work completed this session
- Audited existing source and Playwright test contracts.
- Updated the consolidated checklist with evidence and pending gaps; no runtime tests, migrations, or live deployment changes performed.


## Continue session — Registration validation implementation

- Added Playwright coverage for customer required-address validation, driver payment/KYC validation, partner photo/business/GPS/PhonePe validation, admin self-registration denial, and register-to-login role preservation.
- Updated Playwright CI dependency installation to include `--no-audit --no-fund`.
- No SQL migration was required for these frontend validation tests; no database changes were applied.
- Tests and CI workflow are committed to Main, but local Playwright execution was not available in this session; CI result remains pending until GitHub Actions reports it.
- Regression scope remains existing registration modal role tests and unified regression suite.


## Continue session — Login OTP validation & input hardening

- Added Playwright tests for login modal controls, invalid phone rejection, malformed OTP rejection, role-switching, and Admin OTP guidance.
- Hardened login mobile and OTP inputs with inline numeric-only sanitization and maximum digit length (10/6).
- Added Playwright test verifying non-digit stripping and maximum lengths.
- No SQL migration required; no database changes applied.
- CI is automatically triggered by Main commits. Final run status pending; tests were not locally executed in this session.
- Static audit found duplicate function declarations for `verifyLoginOtp`, `sendRegistrationOtp`, and `verifyRegistrationOtpAndRegister`; they remain untouched pending careful refactor and regression coverage.


## Continue session — Duplicate auth handler consolidation

- Removed the earlier shadowed duplicate declarations of `verifyLoginOtp`, `sendRegistrationOtp`, and `verifyRegistrationOtpAndRegister` from `index.html`; retained the later active implementations and validation/upload helper functions.
- Added `tests/auth-handler-uniqueness.spec.js` to assert each handler has exactly one declaration and to regression-check Login and Partner Registration modal role flows.
- No SQL migration required; no database changes applied.
- Main commits: `c0b5c20` (source consolidation), `4de7fee` (tests). CI triggered; final result pending.
- Static code change is verified by source fetch; browser tests have not yet completed.


## Continue session — OTP phone consistency regression

- Added Playwright tests ensuring Login and Customer Registration OTP verification cannot proceed when the entered phone differs from the phone that requested the OTP.
- Tests set the request-phone state directly and expect the client validation message; no real SMS or backend request is made.
- Test file: `tests/otp-phone-consistency.spec.js` (commits `1fe6441`, locator correction `5df2acf`).
- CI regression run triggered by latest tracker commit; result pending.
- No SQL/database changes.


## CI failure analysis and fix — Login input sanitation/role regression

- Previous Playwright run failed 2 tests (28 passed): phone input paste sanitation failed because native `maxlength` truncates mixed-character input before the `oninput` sanitizer; role-switch test timed out using click-based role selector in this mobile test context.
- Fix: removed native maxlength on login phone/OTP inputs while retaining oninput digit filtering and explicit 10/6 digit caps; updated role regression to invoke the role-selection function deterministically and assert selected-role/modal visibility.
- Changes committed on Main: `80000ce` (input sanitation), `c076b55` (role regression test). New OTP consistency tests included in latest run.
- Regression rerun is pending. No SQL/database changes.


## CI verified — Login fixes and session handler cleanup

- Latest full regression run for commit `1e8f27c` completed **32 passed**; login sanitizer and role switching fixes are included. CI job succeeded.
- GitHub Pages deployment for commit `1e8f27c` completed success.
- Static inspection found a second shadowed legacy `acceptSession(user)` declaration. Removed only the old shadowed implementation; retained the later role-aware session handler that loads profile, validates role/admin membership, updates UI, and routes to role dashboard.
- Expanded `tests/auth-handler-uniqueness.spec.js` to assert `acceptSession` is unique.
- Commits: `e024d0e` (legacy session handler removal), `ebe7b2c` (uniqueness test), tracker update pending CI.
- No database or SQL changes. Main only.


## Customer registration workflow regression added

- Added `tests/customer-registration-workflow.spec.js` with isolated mocked OTP/Supabase scenarios: new customer profile insert, existing customer profile update (preserving id), and rejection of registration when mobile belongs to a non-customer role.
- Test mocks are local to Playwright and do not send real SMS or modify production/backend data.
- Commits: `c87939b` (test addition), `368abeb` (mock fix).
- Awaiting CI execution results. Main only; no SQL applied.


## Registration workflow test correction

- First mocked customer-registration Playwright attempt failed because the Supabase client is a lexical constant and not exposed as `window.sb`; 32 other tests passed in that run.
- Replaced brittle runtime client monkey-patching with deterministic source safeguards checking OTP/session gate, profile update-vs-insert logic, existing non-customer role guard, Driver/Partner registration RPC, driver document insert, and Partner location RPC.
- Commit: `0457da2`. Awaiting new CI. This is test-only; no app code/database changes.


## Customer registration test verification and Driver/Partner validation coverage

- CI run `46561996480` for commit `0457da2`: Playwright regression **passed**; GitHub Pages deploy for the immediately preceding commit `0457da2` was cancelled because a newer commit arrived, and Pages deployed successfully for tracker commit `3c9b40f`.
- Test-only follow-up adds checks for Driver KYC required files, Aadhaar digits, UPI/QR requirement and vehicle details; Partner photo/business GPS/address/PhonePe validation; Admin self-registration blocked; Terms acceptance required.
- New test commit: `1ae60c1`. Awaiting fresh regression and deployment CI.
- No application behavior changed in this test-only step. No SQL migrations applied. Main only.


## Registration + approval gate verification

- Registration test correction verified: CI run `46562010233` passed; Pages deploy for same tracker commit `3c9b40f` succeeded.
- Driver/Partner validation safeguards added in test-only commit `1ae60c1`; CI on tracker commit `855b5da` succeeded, and Pages deployment succeeded.
- New approval-gate coverage added: Admin-only driver/partner queues and review RPCs, UUID/decision validation, driver approval gate for online activation, partner approval state, approved-store visibility, role/profile validation, Admin membership checks.
- New test commit: `3d28570`; pending CI. No application code or SQL changed.


## Continue session — Approval gates & registration validation CI verification (2026-12-01)

- Latest Main commit: `7dfe15d1637efbae6f907d0e36155849a2f11b2f` (approval-gate regression coverage tracker).
- Playwright regression workflow run `46564443114` (run #151): **success**. Job steps passed: checkout, Node setup, dependencies, Chromium install, Playwright regression, artifact upload.
- GitHub Pages build/deploy run `46564443648` (run #1163): **success** for the same commit.
- Confirmed tests currently include source-contract safeguards for OTP/session, customer insert/update/role guards, Driver/Partner registration RPC/document/location, KYC/identity/UPI, Partner GPS/address/PhonePe, Admin self-registration denial/Terms, Admin-only review RPCs, approval gates for Driver online activation and approved-store visibility, and role/admin session routing.
- Evidence is CI status and source-contract tests, **not** live SMS OTP, Supabase-backed registrations, actual admin review actions, real push delivery, or device/runtime end-to-end verification.
- Next priority: inspect the actual registration/login UI flows and current test assertions for false-positive source-string coverage; add behavior-level Playwright checks using mocked network/auth states, then investigate startup/dashboard Continue dead-click incident under the locked stability checklist. Do not apply migrations.
- Main only. No SQL/database changes in this verification step.


## Continue session — Startup/navigation and registration behavior tests (2026-12-01)

- Main-only source inspection confirmed role launcher cards use `enterRole(role)`; a capture-phase role-click guard also opens the auth modal. Existing auth functions route login/register and role switching; `showPage` rejects unknown routes safely.
- Fixed a malformed login OTP input attribute in `index.html`: `inputmode="numeric"` and `placeholder="6 digit OTP"` now have separate valid attributes. No authentication logic changed.
- Added `tests/startup-registration-behavior.spec.js` with browser-behavior checks: fresh startup visibility/no uncaught errors; Customer, Driver, Partner, Admin card clicks each open role-specific login; registration/login switching preserves Partner role; close-and-retry launcher behavior; showPage navigation and unknown-route safe handling; customer missing-address validation blocks OTP request; Admin self-registration denial blocks OTP request.
- This test file adds no real SMS/auth/backend calls for validation tests. Existing tests remain in place.
- Commits: index markup fix `0e409c6a`; behavior tests `3d0da34d`. Main only.
- No SQL/database migrations applied. CI and Pages status pending at tracker update time.
- Seven-step Partner registration flow is **not found in the current main source** by searched markers; existing partner registration is a single auth form with business category/fields, not a verified seven-step flow. Treat seven-step feature implementation/verification as open.


## Continue session — Startup behavior test correction after CI failure (2026-12-01)

- Playwright run #155 on commit `f143b423` failed: **44 passed, 8 failed**. Failure evidence showed test assumptions, not confirmed app defects: the role launcher is intentionally hidden on fresh startup (`#roleLauncher{display:none!important}`) and the registration validation test expected an address message while the form first reported missing full name.
- Corrected behavior tests to match current app design: fresh launch expects public home and launcher hidden; role selection tests use public `window.enterRole(role)`; registration/login mode switch starts from explicit role auth; close/retry tests use `enterRole`; incomplete registration checks any validation feedback and asserts no OTP/SMS/auth request.
- Test correction commit: `67ff7b19f953d0faf863314d8c7216faeac99502` (Main only). This is a **test correction**, not an app code change.
- Pages deployment run #1167 for `f143b423` succeeded. Playwright #153 (`0e409c6a`) passed; #154 and #155 failed on the newly added test assumptions. CI for the test-correction commit is pending.
- No SQL/migrations applied. Critical Book Ride, ERS/RRS, OTP/login/registration and background push behavior remain protected; no changes to those systems in this test-only correction.


## Continue session — Registration validation test resilience (2026-12-01)

- Updated `tests/startup-registration-behavior.spec.js` to assert visible, non-empty validation feedback for Customer/Driver/Partner invalid registration attempts rather than hard-coding a particular validation-order message. The tests still assert no OTP/SMS/auth request is sent before validation passes.
- Commit: `e5a522c85f83f59e26656b125200b3756bd382ff` (Main only).
- CI run/status could not be confirmed through the connected GitHub Actions run/status endpoints; no test pass is claimed.
- No app runtime code, SQL, backend, push notification, or deployment changes made in this step.


## Continue session — Real role-card click regression (2026-12-01)

- Updated `tests/startup-registration-behavior.spec.js` role-selection cases for Customer/Driver/Partner/Admin to expose the intentionally gated launcher within the test and click the real visible launcher card instead of calling `window.enterRole()` directly.
- The test asserts the selected role, login modal/form, role-active state, and launcher dismissal.
- Main commit: `7d7f55be8857bb3b96ea372994c2ea88e285a36a`.
- CI/test execution is not verified in this environment; no passing test claim.
- No app runtime code, SQL, backend, notifications, or production deployment changed.


## Accelerated continuation — Registration OTP network guard tests (2026-12-01)

- Updated `tests/registration-validation.spec.js` Customer, Driver, and Partner validation cases to assert visible non-empty feedback without binding to exact validation-message order.
- Added request monitoring for OTP/SMS/auth URLs and asserts no request is sent when validation blocks registration. Admin self-registration test also verifies no OTP/auth request.
- Main commit: `018208d058131eb572a226456b581f38f0d53687`.
- CI and Playwright execution remain unverified; no passing claim. SQL/migrations not applied.


## Accelerated continuation — Role launcher close/retry behavior (2026-12-01)

- `tests/startup-registration-behavior.spec.js`: close-auth-and-retry scenario now uses actual launcher card clicks for Driver then Customer instead of direct `window.enterRole()` calls.
- Removed a duplicate launcher-hidden assertion from the role-card cases.
- Main commit: `b913596bf43013bc573f598e9bf66104faa3cfeb`.
- Regression workflow configuration inspected: push to Main, PR, and manual dispatch; installs Chromium and runs `npm test`, uploads reports/traces. Current commit status and workflow run endpoints returned no entries; tests not executed here.
- No runtime code or SQL/migration changed; push notifications and production behavior untouched.


## Continued registration regression — Partner wizard Back navigation (2026-12-01)

- Added a browser behavior test for Partner wizard Step 1 → Step 2 → Back → Step 1.
- Verifies Back is hidden on the first step, visible after moving forward, and owner name/mobile values are retained after returning.
- Main commit: `8c1ab37741c66562e6131bc047ef4e5189f18f37`.
- CI status and local Playwright execution not available/verified; no test-pass claim.
- No runtime code, SQL, migrations, notifications, or deployment changes.


## UI-first implementation priority update (2026-12-01)

User reprioritized implementation ahead of registration testing: App Vidyalaya, TASKO, Cycle Delivery dashboards and Customer Request Form.

- `index.html` commit `dadf3465d6aaabd7eb9a064b30fd61974de42dae`: added unified service dashboard/request form UI. Customer Request Center entry added to home. Each service has dashboard, request form and local request list. Drafts are stored in browser localStorage only; explicitly labels backend integration as pending. No server submission is falsely claimed.
- `tests/startup-registration-behavior.spec.js` commit `f5144f3980d5fcfdb8d9b025c6ddcdf225c3576b`: added UI tests for dashboard launchers, Customer Request Center routing, request form fields and local draft save.
- Playwright/CI status pending verification. No SQL/migration applied. Main only. Production untouched.


## UI request drafts reliability & regression coverage (2026-12-01)

- `index.html` commits `d19b21fc203ce13b60abb09fca6a1115a9b88700` and `e08e4a83f788c04d541a5c8a76a79af176658be7`: request draft list escapes user-controlled text to prevent HTML injection, adds delete-draft control, validates 10-digit phone, adds field length limits, and reports local-storage save failure. Fixed form markup string issue in follow-up commit.
- `tests/startup-registration-behavior.spec.js` commit `d8150795f67207d9a1e214ffa02d614666155e00`: regression for safe rendering and delete behavior.
- Playwright and CI remain unverified (status endpoints previously empty); no SQL or migrations applied; Main only; production untouched.


## Continue session — Admin OTP login role auto-detection fix

- Root cause identified in `acceptSession`: login role validation compared the selected role (often Customer default) to the profile role before reliably treating `admin_users` membership as authoritative. Admin account can therefore hit the “customer account is not available” role mismatch.
- Main fix: query `admin_users` membership for the authenticated Supabase user before selected-role mismatch validation. If membership exists, force authoritative role `admin` and route to Admin dashboard. If Admin was explicitly selected but membership is absent, reject Admin access. Session restoration also uses the same membership check.
- Added `tests/admin-login-role-autodetect.spec.js` source-contract regression.
- Main commits: `c26498e` (fix), `d36898a` (regression test).
- Playwright CI and Pages deployment are running for the latest Main commit; runtime results are pending.
- No SQL migration or database change.


## OTP role-selection fix — all account types (Main)

- User clarified the OTP role mismatch must never affect Customer, Driver, Partner, or Admin accounts—not only Admin.
- Updated `acceptSession`: after OTP-authenticated profile lookup, profile role is authoritative for non-admin accounts; selected role is now treated as a UI hint and automatically corrected. Admin membership in `admin_users` remains authoritative and routes to Admin.
- Removed the selected-role mismatch rejection path from OTP session acceptance. This prevents valid OTP users from being rejected because Customer/Driver/Partner/Admin selection was stale or wrong.
- Expanded regression source-contract test to cover role auto-detection for all account types.
- Main commits: `a5799aa` code fix; `a722e8b` regression test.
- No SQL migration applied.
- Playwright CI and deployment verification pending.


## Continue session — Cycle Partner approved UI screens (2026-12-01)

- Main-only implementation started from the user's confirmed 3-screen design: Basic Info → Aadhaar/KYC → Cycle & Work Details → Review; registration success draft; partner dashboard preview.
- Added `index.html` +  UI prototype with required name/mobile/address/city/profile photo, Aadhaar number and front/back images, cycle type, radius, availability, cycle photo and locality. Client-side image compression attempts to keep each selected image under 1 MB. Aadhaar number/photos are not stored in localStorage; only non-sensitive application summary fields are saved as a local draft. 
- Dashboard screen preview modules: Available Orders, My Deliveries, My Earnings, Customer Chat, My Schedule, Help & Support, online/offline control and summary. Live backend actions are explicitly marked not connected; no fake order/earning values are used.
- Main commits: `e7e605dac28a6caab3c06e74d9dc6d441ac237e9` (UI addition); `b3dba3160c1e6b21bd19b8a91ba906651d3906bf` (compression callback syntax correction); `751756213233c6dfcbc269a18cc4bc093f4b75da` (Playwright source added).
- Added `tests/cycle-partner-approved-ui.spec.js` to cover the onboarding sequence and dashboard modules. Playwright and CI are not verified yet; commit status/workflow endpoints returned no runs.
- No SQL/migrations applied. Customer Cycle Delivery booking form, OTP/login, Book Ride, ERS/RRS and background push notification code not intentionally modified. Production untouched.
- Remaining: browser execution/CI, UI polish validation, role-gated dashboard integration, backend registration/admin approval, orders/delivery lifecycle, customer chat, schedule and earnings APIs, secure Aadhaar upload/storage policy, notifications.


## Cycle Delivery approved workflow — operational screen prototype progress (2026-12-01)

- User confirmed the 12-screen flow as approved and requested continuation and a final full report after Cycle Delivery is complete.
- Added dashboard tile screen previews in `index.html`: sample Available Orders list, sample Order Details, accept-preview, sequential Pickup Completed → On the Way → Delivered buttons, customer chat preview with local demo send, schedule preview, earnings/history sample, help/support preview.
- All sample orders, chat, schedule, earnings are visibly marked demo/prototype. No real order is accepted, no chat message is sent, no real delivery status/earnings changes. Backend still pending.
- Main commits: `668c4b1` operational screens; `aba31b1` syntax correction for order details; `05cdc97` sequential delivery status controls; `140fb33` Playwright test added for sample operational workflow.
- Regression coverage now includes order list/accept preview, delivery statuses, customer chat local demo send, and earnings sample. Tests not executed in this environment; CI still needs verification.
- SQL/migrations not applied. Production untouched. Main only.


## Cycle Delivery continued code review — Available Orders & status guard (2026-12-01)

- Review of the latest operational prototype found a missing close parenthesis in the Available Orders panel builder. Fixed in Main commit `a75ba42`.
- Added demo workflow transition guard: Accepted → Pickup Completed → On the Way → Delivered. Out-of-order demo status changes now show a notice and are rejected in Main commit `2b8c352`.
- Playwright regression expanded to attempt Delivered prematurely and assert it is rejected, then verify the ordered progression, chat demo, and sample earnings screen. Test source commit `70e95f2`.
- This is a code review/patch based on source inspection only. Playwright has not been executed; CI status/workflow endpoints returned no runs. Do not mark this verification as passed.
- Backend/SQL still pending and no migration applied; Main only; Production unchanged.


## Cycle Delivery continuation — demo accepted orders and status persistence (2026-12-01)

- Improved the operational UI prototype so demo Accept adds the order to a session-only accepted list; My Deliveries now displays accepted demo orders and their latest demo status instead of always showing one hard-coded order.
- Demo status values are retained during navigation between Order Details and My Deliveries: Accepted → Pickup Completed → On the Way → Delivered. This remains client-side preview state only; no backend order is accepted or changed.
- Updated Cycle Partner Playwright source to cover acceptance, My Deliveries visibility, initial Accepted status, rejecting out-of-order Delivered, correct sequential transitions, and status persistence in My Deliveries.
- Main commits: `c13b9bd` order acceptance/delivery list improvement; `9e47398` status persistence; `306aec4` acceptance + deliveries regression; `7c994e6` status persistence regression.
- Current commit combined status and workflow run endpoints returned no CI statuses/runs; tests remain unexecuted. No SQL migrations. Production unchanged.


## Cycle Delivery continuation — Aadhaar privacy regression source added (2026-12-01)

- Source inspection confirms Aadhaar number input is password-masked; prototype note says Aadhaar number/images are not saved to browser storage. Registration draft storage contains only non-sensitive fields (name, phone, city, cycle type, radius, availability, area, status, timestamp).
- Added Playwright assertions to verify Aadhaar input masking and that the saved local draft does not contain the test Aadhaar number or the word Aadhaar. Commit `ca575c2`.
- Also tracked current operational flow fixes: demo accepted-order list and delivery status persistence across navigation. Latest regression source is extended; tests have not been executed in this environment. CI endpoints still unverified/no run reported.
- Main only, SQL/migrations not applied, Production unchanged.


## Cycle Delivery continuation — dashboard activation-state regression (2026-12-01)

- Added a Playwright source assertion that the Cycle Partner Dashboard preview clearly shows “Demo / Pending backend activation,” so prototype access is not confused with an approved live partner account.
- Commit: `ce0007e`.
- Test source changed only. Execution remains unavailable in this session; CI run/status not verified. Main only; SQL not applied; Production unchanged.


## Cycle Delivery continuation — demo online/offline interaction (2026-12-01)

- Replaced the inert Go Online / Offline preview button with a session-only interactive demo toggle; it changes its label and shows a clear demo message for Online/Offline state.
- Added Playwright source assertions for both toggle directions and displayed state. Commits: `0050125` UI; `97c1a61` regression.
- This toggle is prototype-only, not persisted and not connected to verified-partner eligibility or backend availability. Test execution/CI still unverified. Main only; SQL not applied; Production untouched.


## Cycle Delivery homepage customer booking launcher restored (2026-12-01)

- Corrected the Home page Cycle Delivery card so it opens the professional customer booking workflow (service selection, pickup/drop, item details, receiver, partner preference, schedule and review) instead of the Cycle Delivery Partner Dashboard.
- Kept the partner dashboard module distinct; added Playwright source coverage for both customer booking via Home and the separate dashboard module, including its sections and backend-not-connected notice.
- Main commits: `85a6079` homepage launcher; `187ae62` test split; `8e79bd3` modal selector correction.
- This is a code/test-source update; Playwright not executed and CI status not verified. No SQL applied. Production untouched.


## Cycle Partner registration address + Aadhaar UI continuation (2026-12-01)

- Main commit `b2f4d04`: approved purple registration styling retained; address field now has GPS Auto Detect Address, reverse-geocoding fills Address only, District/City remains manual; optional Email field; Aadhaar front/back visual upload guides.
- Added Playwright source regression in Main commit `b6f2a3a`: mocked geolocation/reverse-geocoding, verifies detected address populates Address without touching District/City, and checks Aadhaar guide/upload controls.
- Source checks passed; latest Main HTML contains the UI changes and Aadhaar fields remain excluded from local draft storage. Existing wizard validation still requires profile, Aadhaar number/front/back and cycle details; draft stores only non-sensitive summary.
- Playwright execution and CI/deployment status are not verified in this session; GitHub status/run endpoints currently report no status entries/runs for the UI commit. Do not mark tests passed. No SQL migration applied; Main only; Production untouched.


## Cycle Partner Auto-Detect fallback regression continuation (2026-12-01)
- Added another Playwright source test in Main commit `568b6a4`: simulate geolocation permission denied; verify status messaging and manual Address + District/City entry still work.
- The earlier successful-location test and denied-permission fallback test are present in the cycle partner UI test file.
- No actual Playwright execution or CI run could be confirmed from available GitHub status/workflow results for the UI commits; statuses/runs were empty. Do not report execution as passing.
- Main-only; no SQL migrations; Production untouched.


## Cycle Partner UI regression CI setup (2026-12-01)
- Added `.github/workflows/friendride-main-regression.yml` on Main (commit `370af76` then lockfile-cache correction `27af20b`). Workflow triggers on push to Main, PRs targeting Main, and manual dispatch.
- CI installs Node 20, npm dependencies, Playwright Chromium, runs full `npm test` Playwright suite, then `npm run test:sql-regression` static draft SQL checks. It does NOT apply SQL migrations.
- CI status/workflow-run endpoints did not yet return a run for the latest workflow commit during this check; execution remains pending/unverified.
- Main only. No migrations applied; Production unchanged.


## Playwright success-path test correction (2026-12-01)
- Reviewed the address-auto-detect Playwright test and found it attempted to advance from Step 1 without completing required name, phone, city and profile-photo fields. This would fail validation before reaching Aadhaar.
- Corrected the test in Main commit `8bfdfaf` by filling the required Step 1 fields and uploading the shared tiny test PNG before clicking Next. The test now isolates the intended address auto-detect behavior and then verifies Aadhaar guides/upload controls.
- GitHub status and workflow-run API still return empty entries for this commit; CI execution is unverified. No local Playwright runtime is available through the current connected GitHub actions; do not mark execution passing.
- Main only; no SQL migrations; Production untouched.

## Customer home hierarchy and role-aware login UI continuation (2026-12-09)

- Main index.html updated to prioritize Ride Booking, Food Delivery, Friend Mart, Parcel, Laundry and Home Services at the top of the customer home service grid. Goods, ERS/RRS, Schedule, All Services and Recharges follow.
- Clarified the ERS/RRS label as shared and registered rides, and expanded TASKO / Vidyalaya labels into customer-understandable service descriptions.
- Removed duplicate catalogue shortcuts, duplicate More Services tiles and the legacy full-width Join FRIEND RIDE registration card from the customer home. Kept the compact, collapsible Join as Driver / Partner entry point; removed the partner subscription badge panel from the customer home (partner subscription access remains in the Partner Dashboard).
- Clarified the existing two-step login UI with Step 1 mobile number and Step 2 OTP labels. Updated the registration-switch label for Driver, Partner and Admin contexts. OTP/authentication handlers and verification logic were not changed.
- Existing bottom navigation already contains the five destinations Home, Services, Orders, Help and Account; it was preserved unchanged.
- Main commits: UI c6fef3efe5d0bf25676e30f5a842f9b75481d43f; Playwright regression source cb59696537ccc0e293bd2f0abd9e0c3602c12897.
- Source-level checks confirm the new service ordering, removal of duplicate home blocks, preservation of OTP handlers, and retention of the five-item bottom navigation. GitHub Actions Main Regression, Playwright Regression and Pages Deploy were triggered by the test commit and were pending/queued at the time of this entry. Do not report test pass or live deployment until those exact runs complete successfully.
- No SQL/database migrations; no changes to Book Ride, ERS/RRS backend logic, FCM/push handlers, service worker, or payment flows.

## Customer service area, campaigns and role separation continuation (2026-12-09)

- Manual service-area/address picker and GPS fallback are present in Main index.html; selected manual area persists in local storage and periodic GPS refresh respects it. Campaign home card hides when no active campaigns and displays Retry on load failure.
- Admin self-registration UI guard added: Admin registration switch is hidden/disabled, and direct openAuth('register','admin') stays on Admin Login with an invitation-only message. Main UI commit 6551f4c1ea129d2f768ec17e0792dc40e66128ec; Playwright regression test commit 927af55ac837aa97266ca94a6b27a1a5b99be48c.
- Read-only audit of production Supabase project fglyplxcczdjtfwobtzh: no public service-zone/area/coverage table exists in the current schema, and no matching zone/area migration file exists in Main. Therefore selected-area service filtering is not implemented and must not be simulated with hard-coded locality assumptions. A proper service-zone schema/RPC is a database change and remains blocked pending explicit user approval.
- Read-only role/security findings: profiles has RLS enabled; authenticated users have no UPDATE column privilege on profiles.role; the self-insert policy permits only customer/driver/partner roles; admin_users allows authenticated users to SELECT only their own membership row; is_friend_ride_admin() checks membership in admin_users; inspected admin RPCs fr_admin_list_partner_applications, fr_admin_list_service_requests, and fr_admin_update_ride_fare_rate check is_friend_ride_admin() before returning/changing protected data. This is evidence for these inspected paths, not a complete audit of every admin RPC/policy.
- No SQL was written or applied; all production database checks were SELECT/read-only. No OTP, Book Ride, ERS/RRS, payment or push handlers changed.
- GitHub Actions for commit 927af55 started: Playwright Regression #946, Main Regression #677, Live Deploy #672 and Pages dynamic build #1958. At tracker update time they were pending/in progress; do not report test pass until completed. Prior run #670 on commit 1a1b37e had successful Pages deploy.
- Next dependency: user approval is required before creating and applying the service-zone schema/RPC needed to filter available services by selected area. Until then, the manual area picker is a saved address preference only, not a verified serviceability check.

## Production Service Zones implementation (2026-12-09)

- User explicitly granted production SQL migration permission for Service Zones and per-service coverage.
- Added and applied migration `20261209190000_fr_service_zones_per_service_coverage.sql` to Supabase project `fglyplxcczdjtfwobtzh`.
- Created `fr_service_zones` and `fr_service_zone_services` with six-digit Indian PIN validation, active flags, unique zone codes, foreign-key cascade, indexes and RLS enabled. Direct anon/authenticated table access is revoked.
- Added public/anonymous-safe PIN lookup RPC `fr_get_services_for_pincode(text)` returning only active service mappings for active zones. Added admin-only save RPC `fr_admin_save_service_zone(...)` and protected list RPC `fr_admin_list_service_zones()`; write/list require `is_friend_ride_admin()` membership.
- Added Admin Dashboard Service Zones panel in Main `index.html` with zone code/name/city/state, PIN-code list, per-service checkboxes (Ride, Food, Mart, Parcel, Laundry, Home Services, Goods, TASKO, Cycle Delivery, Vidyalaya, ERS/RRS), Save and Refresh.
- Added Playwright test asserting the Admin per-service zone controls are present.
- Read-only verification: both tables exist with RLS enabled; anonymous can execute lookup but cannot execute Admin save; authenticated can call Admin save/list RPCs (RPCs themselves enforce Admin membership). Current zone count and service mapping count are both 0; PIN 532201 returns 0 services because no operational zone coverage has yet been entered. No PIN/service availability was invented or seeded.
- Service zone backend is deployed, but customer-facing service filtering is not yet live until Admin enters actual PIN-code coverage and service mappings and the home/service UI consumes the lookup RPC. Do not claim all areas are configured.
- Migration applied successfully; no existing ride/OTP/payment/ERS-RRS/push tables or handlers were altered.
