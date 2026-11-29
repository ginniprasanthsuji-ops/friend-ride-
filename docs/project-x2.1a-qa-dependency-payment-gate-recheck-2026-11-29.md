# Project X2.1-A QA dependency and payment gate recheck — 2026-11-29

Branch: `yt-test-1-to-15` (Y Tango)  
Scope: source and dedicated QA database read-only review; this checkpoint is documentation only.

## Current branch and CI
- HEAD: `f64ff1bc90e885a6d56586629456d50b5e224f58`
- YT Button and JavaScript Audit #588: success
- YT Playwright Regression and E2E #584: success (11 tests)
- GitHub Pages deployment #959: success

## QA schema and migration history recheck
- QA migration history latest recorded version: `20261116120000`.
- Parcel V2 request-key/fingerprint columns: absent.
- Parcel V2 RPC: absent.
- Food/Shop catalogue/order/checkout tables and market RPCs: absent.
- Driver test profiles: none found in the previous read-only profile-role check.
- No DDL or DML was executed.

## Food/Shop required migration dependency sequence
1. `202611270005` catalogue foundation
2. `202611270006` order schema
3. `202611270007` core order RPCs
4. `202611270008` quote/counter RPCs
5. `202611270009` negotiation integrity replacement
6. `202611270010` delivery-fee and quote-history/acceptance updates
7. `202611270011` state-machine correction (must be applied before activating quote acceptance; earlier draft status conflicts with schema constraint)
8. `202611270012` idempotency
9. `202611270013` payment claim/partner confirmation
10. `202611270014` UI-signature compatibility wrapper
11. `202611270015` multi-store transaction draft
12. `202611290001` quote acceptance expiry draft

Do not skip/reorder dependencies. Re-review all security-definer RPCs, grants, and role/ownership negative tests before QA application.

## Food/Shop payment release blocker
Customer payment claim and partner acknowledgement are not trusted verification. The reviewed drafts do not implement a signed provider callback/webhook that validates signature, amount, currency, merchant/order ownership, and idempotency before setting `verified`. Fulfillment must remain blocked until trusted verification exists and is runtime-tested. No payment provider is selected or activated in this checkpoint.

## Parcel V2
Migration `202611280001` remains review-only. Keep frontend on legacy RPC until explicit QA migration approval and P2V2-01..12 pass, including retries, payload mismatch, concurrency, anonymous denial, cross-customer isolation, legacy compatibility, and rollback.

## Driver approval
Driver approval/rejection draft remains review-only. QA synthetic identities are required for DA-01..12; do not apply until approved and verify non-admin denial and no unrelated profile mutation.

## Safety
- Documentation-only commit on `yt-test-1-to-15`.
- QA database unchanged.
- Main and Production untouched.
- No live parcels, orders, payments, or driver approvals created.
- Project progress remains 99.8% until runtime gates are completed.
