# Project X2.1A Food/Shop security and state review — 2026-11-29

Branch: `yt-test-1-to-15` only. Source review only; no QA migration writes.

## Findings

### F-1 — Customer-role guard verified in source (resolved source-review finding)
The earlier checkpoint incorrectly reported that `fr_customer_place_market_order` lacked a customer-role guard. Reinspection of migration `202611270007_project_x2_food_shop_core_order_rpcs_draft.sql` confirms it checks `public.profiles` for `auth.uid()` with role `customer` before order insertion. The multi-store wrapper delegates to this guarded single-store RPC. Static contract QA also passes. Runtime authorization tests remain pending.

### F-2 — Payment claim state labels require compatibility verification (MEDIUM)
Draft payment claim RPC accepts `customer_quote_accepted`, `accepted`, and `quoted`; reconcile status vocabulary across schema, quote/accept RPCs, payment-claim RPC, and UI. Payment claim remains a customer claim; partner confirmation is not independent verification and must never set `verified`.

### F-3 — Multi-store checkout draft uses transactional grouping and request ledger (positive, source-level)
Draft 015 groups cart lines by store and invokes the single-store RPC within the same transaction, then stores a customer/request-key result ledger. Source implements payload fingerprint mismatch rejection and replay. Transaction rollback, concurrency, replay, and isolation require QA runtime tests.

### F-4 — Catalogue RPC authorization (positive, source-level)
Save RPC checks authenticated approved-partner profile and owner-scoped upsert. Customer catalogue query exposes only available items for approved partner profiles. Direct table grants are revoked and RLS enabled. Runtime checks remain pending.

## Required before QA deployment
1. Align status vocabulary across schema, quote/accept RPCs, payment-claim RPC, and UI.
2. Confirm every security-definer RPC has safe search_path and explicit grants/revokes.
3. Apply only after explicit QA migration approval; then authenticated role, ownership, RLS/grants, replay, payload-mismatch, concurrency, and payment-state tests.
4. Trusted payment verification remains a separate implementation gate.
5. Do not apply to Main/Production.

No database migration, order, payment, or production change was made.
