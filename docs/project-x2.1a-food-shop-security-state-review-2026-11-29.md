# Project X2.1A Food/Shop security and state review — 2026-11-29

Branch: `yt-test-1-to-15` only. Source review only; no QA migration writes.

## Findings

### F-1 — Customer-role guard missing in order creation RPC (HIGH)
`fr_customer_place_market_order` requires `auth.uid()`, validates approved partner/store and catalogue ownership, but does not verify the caller's profile role is `customer`. Any authenticated non-customer role may attempt customer order creation. Add explicit profile role check in the RPC before insertion. The V2 wrapper delegates to this function, so it inherits the issue.

### F-2 — Payment claim state labels are inconsistent (MEDIUM)
Draft payment claim RPC accepts `customer_quote_accepted`, `accepted`, and `quoted`; the base order schema status constraint does not include `customer_quote_accepted`. Verify the intended quote/accept state vocabulary and align constraints/RPC/UI before applying. Payment claim remains a customer claim; partner confirmation is not independent verification and must never set `verified`.

### F-3 — Multi-store checkout draft uses transactional grouping and request ledger (positive)
Draft 015 groups cart lines by store and invokes the single-store RPC within the same transaction, then stores a customer/request-key result ledger. Any group failure should roll back the transaction. It requires all cart items to include store and catalogue IDs and has payload mismatch rejection on replay.

### F-4 — Catalogue RPC authorization (positive, source-level)
Save RPC checks authenticated approved-partner profile and owner-scoped upsert. Customer catalogue query exposes only available items for approved partner profiles. Direct table grants are revoked and RLS enabled. Runtime checks remain pending.

## Required before QA deployment
1. Add/verify customer-role guard in order creation RPC and static regression test.
2. Align status vocabulary across schema, quote/accept RPCs, payment-claim RPC, and UI.
3. Confirm every security-definer RPC has safe search_path and explicit grants/revokes.
4. Apply only after explicit QA migration approval; then authenticated role, ownership, RLS/grants, replay, payload-mismatch, concurrency, and payment-state tests.
5. Do not apply to Main/Production.

No database migration, order, payment, or production change was made.
