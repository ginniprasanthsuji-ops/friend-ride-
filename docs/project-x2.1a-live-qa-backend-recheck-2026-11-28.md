# Project X2.1A live QA backend recheck — 2026-11-28

Target: `yt-test-1-to-15` only. Read-only Supabase query and source inspection. No migrations applied and no customer/order/payment data written.

## Latest branch evidence
- Head observed before this note: `173b6b482b81e69f61a656001a635eb45a179779`.
- Button & JavaScript Audit run #429: success.
- Playwright Regression & E2E run #425: success.
- GitHub Pages build/deploy run #800: build still in progress at check time; deployment not yet confirmed.

## QA database read-only schema check
Project `FRIEND RIDE QA` (`pqsangtvietawkfgpgfu`) is ACTIVE_HEALTHY.
- Present: `fr_parcel_requests`, `fr_station_rides`, `fr_station_ride_bookings`.
- Absent at query time: Food/Shop order, order-item, catalogue, and checkout-request tables (`fr_market_orders`, `fr_market_order_items`, `fr_partner_catalogue_items`, `fr_market_checkout_requests`).
- No `fr_%market%` order routines returned by the read-only routine lookup.
- Existing Parcel create UI calls legacy `fr_customer_create_parcel_request`; draft v2 idempotency RPC is not wired in UI.
- The Parcel v2 draft is not applied. Do not switch UI to v2 before migration is reconciled/applied in the intended QA DB.

## Safe continuation
1. Reconcile/apply approved Parcel idempotency migration to QA, then wire UI v2 request-key retry and test authenticated create/list/cancel.
2. Food/Shop cannot be runtime-tested against QA until the draft schema/RPC migration set is reviewed and deployed to QA.
3. Keep partner payment claim separate from independent provider verification; do not enable fulfilment based on manual confirmation alone.
4. ERS/RRS static contracts passed in Playwright run #425; authenticated runtime booking, photo upload and device tests remain unverified.

Main/Production were not touched.
