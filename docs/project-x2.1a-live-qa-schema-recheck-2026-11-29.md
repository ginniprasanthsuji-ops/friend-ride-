# Project X2.1A live QA backend recheck — 2026-11-29

Target: FRIEND RIDE QA Supabase project `pqsangtvietawkfgpgfu`. Read-only inspection only. No SQL writes or migrations applied.

## Read-only query findings
- QA project is active/healthy.
- Parcel table `public.fr_parcel_requests` exists and retains legacy persistence columns: id, tracking_id, customer_id, sender/receiver names and phones, pickup/delivery addresses, description, weight_kg, status, created_at, updated_at.
- Parcel V2 idempotency columns (`request_key`, `request_payload_fingerprint`) are absent.
- `fr_customer_create_parcel_request_v2` RPC is absent.
- Food/Shop catalogue table `fr_partner_catalogue_items` is absent.
- Food/Shop order table `fr_market_orders` is absent.
- Draft Food/Shop order and payment RPCs are not installed in QA (read-only function-name counts were zero).

## Integration status
- Parcel frontend must remain on legacy RPC until the QA-only V2 migration is approved/applied and authenticated tests pass.
- Food/Shop frontend/backend cannot be considered live because the reviewed catalogue/order schema and RPC drafts are not present in QA.
- CI source-contract tests passing do not substitute for authenticated backend workflows.

## Next safe steps
1. Confirm migration target and explicitly approve QA-only application of Parcel V2 migration (or provide approval for a defined set of migrations).
2. Food/Shop: review and reconcile dependency migrations with QA schema before proposing/applying.
3. Once migrations are approved, run authenticated QA tests: Parcel create/replay/mismatch/concurrency/list/cancel and Food/Shop catalogue/order/quote/payment/status lifecycle.
4. Keep Main/Production untouched.

This check used read-only SQL queries only; no row data was selected, inserted, updated, or deleted.
