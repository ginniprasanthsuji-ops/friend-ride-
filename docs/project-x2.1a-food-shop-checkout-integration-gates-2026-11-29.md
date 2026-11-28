# Project X2.1A Food/Shop checkout integration gates

Branch: `yt-test-1-to-15`. Review only, no database writes.

## Current architecture mismatch / explicit gate
- UI checkout calls the idempotent single-store RPC `fr_customer_place_market_order_v2`.
- UI explicitly rejects multi-store cart checkout (`ids.length!==1`).
- A separate draft migration implements multi-store checkout via `fr_customer_place_market_orders_multi_v1` and request ledger `fr_market_checkout_requests`.
- Do not wire multi-store UI to this draft RPC until transactional rollback, grouped order responses, request-key replay and mixed-store cart edge cases are runtime-tested in QA.

## Confirmed source contract coverage
- Request key is persisted before RPC call.
- Retry key is reusable only when payload signature matches.
- Key cleared only after response includes valid order ID.
- UI surfaces checkout errors and restores submit button.
- Customer payment claim / partner acknowledgement wording does not imply independent bank/UPI verification.
- Quote acceptance has an expiry guard.

## Remaining tests
- QA RPC ownership and RLS checks.
- Retry with same key/payload; same key/different payload rejection.
- Concurrent requests with same key.
- Multi-store rollback and partial-failure scenarios.
- Quote expired/live boundary and status transitions.
- Payment trust/verification architecture review.

No migrations applied. QA and Production remain unchanged.
