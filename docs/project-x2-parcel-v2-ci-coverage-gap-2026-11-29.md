# Project X2.1A CI coverage gap — Parcel V2 — 2026-11-29

Target branch: `yt-test-1-to-15`.

## Verified test coverage
- The idempotency draft contract test checks expected migration markers, request fields, owner-scoped lookup/update, advisory lock ordering, mismatch rejection, and replay-return code markers.
- The workflow runs several static contract checks and Playwright tests under `e2e/`.
- These checks are source-contract assertions; they do not execute the V2 RPC against a live Supabase database or verify authenticated concurrent retries.

## Frontend/backend integration status
- `index.html` still calls the legacy `fr_customer_create_parcel_request` RPC.
- No frontend call to `fr_customer_create_parcel_request_v2` is present at the inspected checkpoint.
- QA database lacks V2 columns/RPC at the inspected checkpoint.
- Therefore server-enforced retry protection is not live in the current app flow.

## Required next testing after explicit QA migration approval
1. Authenticated V2 RPC exact retry (same customer/key/payload) returns identical parcel ID/tracking.
2. Same key but changed field rejects.
3. Concurrent same-key calls create exactly one row.
4. Different customers cannot replay/access each other's keys.
5. UI retries reuse the same key after network ambiguity; a fresh intentional request uses a fresh key.
6. Parcel tracking and cancel remain customer-scoped and status updates persist.

No migration, data write, or frontend source change performed. Main/Production untouched.