# Project X2 Parcel idempotency source review — 2026-11-29

Target branch: `yt-test-1-to-15` only. Main/Production untouched.

## Verified source findings
- The app currently calls legacy `fr_customer_create_parcel_request` from `submitParcelRequest()`.
- Customer tracking uses `fr_customer_list_parcel_requests`; cancellation uses `fr_customer_cancel_parcel_request`.
- The legacy persistence migration creates `fr_parcel_requests`, customer-scoped create/list/cancel RPCs, RLS, and authenticated-only grants.
- The idempotency migration is a draft. It adds `request_key` and `request_payload_fingerprint`, a partial unique index scoped by customer, and v2 RPC with transaction advisory lock and identical-request replay.
- UI is **not wired to v2**. Therefore network retry can still create duplicate parcel requests through the legacy create RPC.
- The draft v2 calls the legacy create function then sets request metadata. The transaction lock serializes identical customer/key requests; payload fingerprint mismatch is rejected and identical retries return the original parcel row.

## Safety / deployment status
- No SQL applied during this review.
- No authenticated parcel request, order, payment, or customer data was created.
- QA backend was previously read-only verified to have parcel persistence table; v2 columns/RPC are not yet verified deployed.
- Do not change the app backend URL or apply migrations until the exact QA target and migration compatibility are confirmed.

## Next safe work
1. Read-only inspect QA table columns, existing functions, grants and migration state.
2. Confirm idempotency migration is compatible with current QA schema; prepare QA-only migration if approved.
3. Wire UI request-key generation and retry handling only after v2 exists on QA; preserve key for retry of same payload, generate a new key for a new parcel.
4. Authenticated QA test: create, retry identical payload (same tracking/parcel ID), retry changed payload (rejected), list, cancel requested parcel, verify cancelled state.
5. Keep physical-device OTP, payment, driver lifecycle, and tracking checks separate from static/CI evidence.

## CI checkpoint
Latest known commit before this review: `14f0fadf203897eeeabed5b18f10283dd48b6af6`. Button audit passed; Playwright and Pages deployment were running at the time of this review.