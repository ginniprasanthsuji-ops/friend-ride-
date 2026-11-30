# Unified Frontend 2.1 — Turn 1 Customer Dashboard

## Implemented
- Replaced Customer Dashboard prototype shell with responsive Customer Hub UI.
- Added service hub tiles: Ride, Food, Grocery, Parcel, Cycle Delivery, Task Service, Vidyalaya, More.
- Added overview metrics, workspace tabs (Book a Service / My Orders / Wallet / Profile), and demo-only action feedback.
- UI actions are intentionally local previews and do not make backend writes or change existing app workflows.

## Safety
- No SQL needed for this UI-only change.
- OTP, push/background notifications, FCM, existing ride/order flows and app navigation are not modified by this page update.
- No production/main changes; branch: `unified-friendride-2.1-registration-wizard`.

## Tests / CI
- Added Playwright coverage for service hub, tabs, and local demo action feedback.
- Existing GitHub Actions Playwright workflow applies to this branch.
- Removed npm cache configuration from CI because the repository has no package-lock.json, which previously caused Node setup failure.
- CI must still be observed to complete after this workflow correction. Browser tests are not claimed as passed until a successful run is available.

## Status
Customer Dashboard UI implementation: complete for this turn.
Test authoring: complete.
CI execution: pending/needs verification.
Live Supabase integration: not included in this UI-only turn.
