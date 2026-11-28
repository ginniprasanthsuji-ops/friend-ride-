# Project X2.1A CI green checkpoint — 2026-11-29

Target branch: `yt-test-1-to-15` only.

## Verified latest commit
- Commit: `bba372bdd11247f8fa95fa94ca4d7cacbfd98daf`
- Change: E2E Parcel smoke test dismisses the customer role-lock modal before clicking Explore, preventing modal pointer interception.

## Latest CI results for this commit
- Button & JavaScript Audit #476: PASS
- Playwright Regression & E2E #472: PASS (all workflow steps including browser regression)
- GitHub Pages deployment #847: PASS

The E2E regression had previously failed because `#authModal` remained visible and intercepted the Explore click. The test now closes that modal when visible; the corrected run passed.

## Scope of verification
- CI/static tests and browser E2E passed on the branch.
- This is not authenticated QA Supabase verification, real payment verification, OTP/device testing, live location, or proof of Parcel V2/Food-Shop backend migrations being deployed.

## Remaining backend/runtime gates
1. Obtain explicit approval and target confirmation before any QA-only migration is applied.
2. Parcel V2: deploy draft idempotency migration to QA only; run authenticated create/retry/mismatch/concurrent-retry/list/cancel tests; wire key reuse only after verified.
3. Food/Shop: read-only schema/signature reconciliation; then authenticated partner catalogue/order/quote/counter/payment-claim/partner-confirmation/status workflow tests.
4. Driver approval re-review: verify the actual RPC permits approve/reject reversals on QA.
5. ERS/RRS guest QR/payment unlock: live payment verification and guest workflow still not implemented/verified.
6. Real device checks for OTP, push, SMS, and location remain separate.

Main and Production were not changed.
