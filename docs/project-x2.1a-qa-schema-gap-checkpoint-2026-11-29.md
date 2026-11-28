# Project X2.1A QA schema gap checkpoint — 2026-11-29

Branch: `yt-test-1-to-15`. QA project read-only checks only; no DDL/DML executed.

## QA migration history
75 migrations are recorded. Relevant X2 items present:
- Project X2 Parcel persistence migration
- ERS/RRS departure/photo fixes
- Station booking RPC fixes

## Parcel schema
QA `public.fr_parcel_requests` still has legacy fields only: id, tracking_id, customer_id, sender/receiver names and phones, pickup/delivery addresses, description, weight_kg, status, created_at, updated_at.
Missing V2 idempotency fields: request_key and request_payload_fingerprint.
Only legacy `fr_customer_create_parcel_request` RPC exists (8 arguments).

## Food/Shop backend
Read-only checks found none of these QA tables:
- fr_partner_catalogue_items
- fr_market_orders
- fr_market_order_items
- fr_market_checkout_requests

No market-order RPC functions were found.

## Next safe gate
QA migration approval needed before applying reviewed migration dependency chain. Then run authenticated customer/partner ownership, idempotency, quote/counter, expiry, payment-state, multi-store and cross-user tests. No payment verification can be claimed from partner confirmation.

Main and Production were not queried for writes or changed.
