# Project X2.1A Food/Shop delivery fee policy review — 2026-11-29

Branch: `yt-test-1-to-15` only. Source review; no database changes.

## Finding
Migration `202611270010_project_x2_food_shop_delivery_fee_quote_history_draft.sql` currently implements a transparent placeholder formula:
- Base: ₹20
- Distance: ₹5/km
- Accepted input distance: 0–100 km
- Function returns paise and rejects null, negative, or >100 km values.

## Decision gate
The migration comment explicitly says this is a local-QA placeholder and business policy must be confirmed before applying. Do not treat this as final customer pricing or apply it to QA until the business owner approves the fee policy and distance source/calculation.

## Other source observations
- Quote history read RPC scopes results to order customer or partner.
- Quote acceptance expiry is now guarded by the later draft correction `202611290001_project_x2_food_shop_quote_accept_expiry_draft.sql`.
- Idempotent single-store order creation locks customer/request key before retry lookup and rejects payload mismatch. Runtime concurrency and isolation tests remain pending.

## Status
No migrations applied. Main/Production untouched.
