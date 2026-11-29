# Project X2.1-A continuation checkpoint — 2026-11-29

Branch: `yt-test-1-to-15` (Y Tango QA)
Scope: read-only QA/source verification and documentation checkpoint. Main and Production untouched.

## Latest verified CI
Head at verification: `6357e99f58e89217dcbfa40cfa13494ad1b7dcd1`
- YT Playwright Regression and E2E: success (run 583).
- YT Button and JavaScript Audit: success (run 587).
- GitHub Pages deployment: success (run 958).
- Playwright job steps: 22 completed successfully; E2E summary: 11 passed.
- Static Parcel V2 integration and frontend activation safety gates passed; V2 remains unactivated.

## Parcel frontend recheck
`submitParcelRequest()` still calls legacy `fr_customer_create_parcel_request`.
It validates sender/receiver phone length, customer login, and weight range, and requires parcel ID + tracking ID in the response.
It does not yet generate or retain a retry request key. V2 migration remains review-only and is not installed in QA.
Do not switch the UI to V2 until migration approval, QA application, and P2V2-01 through P2V2-12 authenticated runtime tests pass.

## Food/Shop
QA database read-only query found no `fr_market_orders`, `fr_market_order_items`, or market-order RPCs.
Draft dependency ordering and contract checks remain reviewed; no Food/Shop migrations applied.
Payment claim/partner confirmation is not trusted payment verification; fulfillment/release remains fail-closed.

## Driver review
Existing QA `admin_review_driver(uuid,text)` implementation was inspected. It is SECURITY DEFINER, empty search_path, admin-membership guarded, driver-target scoped, supports approved/rejected/revoked, and has anon execute denied. Do not overwrite it with the draft without compatibility/security review and runtime tests.

## Remaining release gates
- QA-only migration approval and apply for Parcel V2.
- Authenticated customer A/B replay, mismatch, concurrency, anonymity, isolation, rollback tests.
- Driver review runtime matrix DA-01 through DA-12 with synthetic QA identities.
- Food/Shop QA migration approval, schema install, RPC runtime/ownership/expiry/idempotency tests.
- Trusted payment provider verification and release/refund/reconciliation runtime tests.

No database writes or migration application occurred in this checkpoint. Main/Production remain untouched.
