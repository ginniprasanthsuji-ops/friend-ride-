# Project X2.1A Parcel V2 QA schema recheck — 2026-11-29

Target: `yt-test-1-to-15`. Read-only check of FRIEND RIDE QA Supabase project `pqsangtvietawkfgpgfu`.

## CI checkpoint
At commit `1e57aa7705ecc4ca2b1d1c0a4a9c7cc35f7c854c`:
- Button & JavaScript Audit #448: PASS
- Playwright Regression & E2E #444: PASS
- Pages build/deploy #819: PASS

## Read-only QA database findings
- `public.fr_parcel_requests` exists with the expected legacy persistence columns (id, tracking_id, customer_id, sender/receiver fields, addresses, description, weight, status, created_at, updated_at).
- QA currently has only legacy parcel RPCs: create, list, cancel.
- V2 idempotency fields `request_key` and `request_payload_fingerprint` are absent.
- `fr_customer_create_parcel_request_v2` is absent.
- No migration or data write was performed in this check.

## Compatibility assessment
The draft idempotency migration's added columns/index and V2 RPC appear schema-compatible with the verified legacy parcel table. Before applying, inspect the migration's function security/grants and confirm transaction behavior, then deploy to QA only. UI should remain on legacy RPC until QA V2 exists and authenticated tests pass.

## Next steps
1. Confirm/apply Parcel V2 migration to QA only (no Main/Production).
2. Wire UI idempotency key generation/reuse for same submission retry; new payload => new key.
3. Authenticated QA tests: create, identical retry returns same parcel/tracking, changed payload with reused key rejects, list, cancel requested parcel.
4. Verify tracking UI and status persistence.
5. Physical-device SMS/payment/driver lifecycle remain separate.

Main and Production untouched.