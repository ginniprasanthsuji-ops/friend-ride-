# Project X2.1A Food/Shop state-machine follow-up — 2026-11-29

Branch: `yt-test-1-to-15` only; draft migrations remain unapplied.

## Follow-up findings from migrations 008, 009, 011, 013

1. The draft 011 order-status constraint correction includes `customer_quote_accepted`, reconciling the status produced by customer quote-accept RPC in migration 008. This was previously flagged as a mismatch against the base 006 status constraint; migration 011 is the intended correction.
2. Draft 011 partner fulfillment transitions require payment status `verified` before `preparing`, `ready`, or `completed`. The customer claim and partner-confirmation draft only reach `customer_claimed` and `partner_confirmed`; no trusted verification RPC/service was found in these reviewed draft files. Thus fulfillment remains intentionally blocked pending trusted payment verification implementation.
3. Migration 009 adds quote/counter history, exact item-count/distinct-item validation, quote rounds, and quote expiration. The source-level integrity controls look useful but need database execution tests.
4. Draft 013 accepts payment claim on `customer_quote_accepted`, `accepted`, or `quoted`; this is compatible with the intended state vocabulary after draft 011 is applied. The base schema alone is not compatible until 011 is applied in the reviewed dependency order.

## Deployment gate
- Keep payment claim/partner confirmation clearly non-verified.
- Add a trusted gateway/webhook verification path before any fulfillment transition can become reachable.
- Add tests for expired quotes, duplicate/missing quote items, quote/counter rounds, payment states, and valid/invalid transitions.
- Keep migrations QA-only after explicit approval. No database changes were made.
