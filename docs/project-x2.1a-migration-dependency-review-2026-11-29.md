# Project X2.1A migration dependency review — 2026-11-29

Target branch: `yt-test-1-to-15`. Review-only; no QA migration applied.

## Proposed Food/Shop draft order (dependency-based)
1. `202611270005_project_x2_food_shop_catalogue_foundation.sql` — catalogue table + partner catalogue RPC.
2. `202611270006_project_x2_food_shop_order_schema_draft.sql` — orders/items base schema; depends on catalogue table.
3. `202611270007_project_x2_food_shop_core_order_rpcs_draft.sql` — single-store order creation/list/status RPCs; depends on base schema and catalogue.
4. `202611270008_project_x2_food_shop_quote_counter_rpcs_draft.sql` — quote/counter RPCs; depends on orders/items.
5. `202611270009_project_x2_food_shop_negotiation_integrity_draft.sql` — negotiation consistency protections; review dependencies on 008.
6. `202611270010_project_x2_food_shop_delivery_fee_quote_history_draft.sql` — quote/delivery-fee history; review dependency on negotiation columns.
7. `202611270011_project_x2_food_shop_state_machine_correction_draft.sql` — status constraint/transition correction; depends on 006–010.
8. `202611270012_project_x2_food_shop_idempotency_draft.sql` — single-store v2 wrapper; depends on core order RPC/schema.
9. `202611270013_project_x2_food_shop_payment_claim_confirmation_draft.sql` — payment claim/partner acknowledgement; depends on orders schema.
10. `202611270014_project_x2_food_shop_payment_confirmation_ui_compat_draft.sql` — signature wrapper; depends on 013 and the current UI RPC payload.
11. `202611270015_project_x2_food_shop_multistore_transaction_draft.sql` — transactional multi-store request; depends on catalogue, order schema/core RPCs, request-key infrastructure.

This is a proposed dependency sequence, not authorization to apply. Migration 015's design may make 012 redundant for the selected final multi-store architecture; architecture choice must be settled before QA application.

## Parcel V2 source review
- Request fingerprint is JSONB-based with trimmed text fields; phones remain exact and must satisfy the legacy ten-digit validator.
- Per-customer/request-key advisory transaction lock precedes lookup; mismatch rejects; matching replay returns original parcel identity/status.
- V2 delegates validation/creation to the existing customer RPC and updates key/fingerprint within the same transaction.
- EXECUTE is revoked from PUBLIC/anon and granted to authenticated; function checks auth UID and uses an empty search_path.
- QA currently lacks V2 fields/function. Do not wire frontend until QA migration is approved and authenticated exact-retry/mismatch/concurrency/customer-isolation tests pass.

## Food/Shop fingerprint review
- Single-store v2 uses JSONB object fingerprint of trimmed delivery address, store ID, and item JSONB. This is more canonical than raw concatenated JSON text.
- UI key lifecycle static checks cover key persistence before RPC, reuse only for matching signature, clearing only after confirmed order response, and single-store guard.
- Payment claim/partner confirmation contract is intentionally not trusted verification; current fulfillment gates require verified payment. A gateway/server verification design is still a blocker.

## Current CI checkpoint
- Button & JavaScript Audit #489: PASS
- Playwright Regression & E2E #485: PASS
- Pages deployment #860: in progress at audit time

## Outstanding runtime gates
- QA schema is still missing Parcel V2 and Food/Shop draft objects.
- Authenticated QA order/parcel workflows not executed.
- Payment verification, real OTP, push/SMS, and live-location device tests remain unverified.
- No SQL writes, migrations, orders, or payment records were created.
- Main/Production untouched.
