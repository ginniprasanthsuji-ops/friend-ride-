# Project X2.1A Food/Shop migration source review — 2026-11-29

Branch scope: `yt-test-1-to-15` only. Source review; no SQL applied.

## Findings

### 1. Dependency ordering is mandatory
Catalogue foundation (005) -> order schema (006) -> core order RPCs (007) -> quote/counter (008) -> negotiation integrity replacement (009) -> delivery-fee/history/acceptance (010) -> state-machine correction (011) -> idempotency (012) -> payment claim/partner confirmation (013) -> UI signature wrapper (014) -> multi-store checkout (015).

Draft 008's acceptance RPC updates status to `customer_quote_accepted`, which is not allowed by schema draft 006. Draft 011 later corrects the constraint. Applying drafts 005-010 without 011 leaves quote acceptance incompatible.

### 2. Payment state remains deliberately non-verified
Draft 013 customer claim -> partner confirmation only advances to `customer_claimed` / `partner_confirmed`. It does not set `verified`. Draft 011 fulfillment transitions require `verified`. Therefore order fulfillment must stay blocked until trusted payment verification is implemented and tested. Partner confirmation is not proof of payment.

### 3. UI signature compatibility
Current UI invokes partner payment confirmation with `p_order_id` and `p_payment_reference`. Draft 013 defines one-argument RPC; draft 014 adds two-argument compatibility wrapper with optional reference and delegates to the one-argument function. Apply 014 after 013, then verify PostgreSQL RPC overload resolution.

### 4. Idempotency architecture
Draft 012 single-store idempotency locks per customer/request key and compares a JSONB payload fingerprint. Draft 015 introduces a separate multi-store checkout request table/key and transactionally creates per-store orders. Decide the checkout architecture before frontend wiring; do not run both paths for the same checkout request key. Multi-store draft 015 requires store and catalogue IDs for every cart item; unmapped custom/master items must be excluded or mapped first.

### 5. Security/source review notes
- Security-definer RPCs reviewed use empty search_path.
- Catalogue/order tables revoke direct anon/authenticated access and use RPC-only access.
- Partner save/list RPCs require auth; save additionally requires approved partner.
- Customer/partner order listing scopes by auth UID.
- Partner update RPC locks the partner-owned order and validates transitions.
- Quote-history RPC scopes by order ownership (customer or partner).
- Before QA apply, independently inspect all SECURITY DEFINER RPCs and grants, then run role/ownership negative tests.

## QA gate (not yet cleared)
- QA migration approval is still required; no migrations were applied.
- Apply only to QA project after explicit approval and confirm dependency order.
- Run authenticated customer/partner RPC tests: catalogue ownership, order create/list, quote/counter payload exactness, expiry, status transitions, payment claim/partner confirmation, multi-store idempotency, key/payload mismatch, concurrency, and cross-user isolation.
- Trusted payment verification and real UPI/bank verification are not implemented by these drafts.
- Main/Production remain untouched.
