# Project X2.1A — Food/Shop payment state architecture blocker

Branch: `yt-test-1-to-15`; source review only. No database writes.

## Confirmed draft state flow
- Customer payment claim: `customer_claimed`
- Partner acknowledgement: `partner_confirmed`
- Neither state is trusted `verified`.
- Food/Shop fulfillment transitions from customer quote accepted to preparing, preparing to ready, and ready to completed require payment status `verified`.

## Blocker
The reviewed draft RPCs do not contain a trusted bank/UPI/payment gateway verification path that changes payment status to `verified`. Consequently, the claim/acknowledgement flow intentionally cannot satisfy the fulfillment state machine. This is a safe fail-closed design, but it means the end-to-end paid order fulfillment workflow is not yet complete.

## Required before backend activation
1. Choose a real payment integration/provider and verify callback/webhook signatures server-side.
2. Make provider transaction/order identifiers idempotent and validate amount, currency, merchant account, and order ownership.
3. Only a trusted verifier may set `verified`; client or partner acknowledgement must never do so.
4. Handle payment failure, duplicate callbacks, refund/chargeback, and reconciliation.
5. QA negative cases: forged callback, wrong amount, wrong order, duplicate event, invalid signature, stale payment, and unauthorized customer/partner.
6. Keep fulfillment locked unless the trusted verifier has marked payment verified.

No payment provider chosen or activated by this review. No migrations applied. Main/Production untouched.


## X2.1A final runtime release gate (2026-11-29)

- [x] Static payment-state contract tests pass in YT CI.
- [x] Food/Shop checkout UI regression passes in Playwright.
- [x] CI confirms no payment claim/partner acknowledgement can substitute for trusted `verified` status.
- [ ] QA backend catalogue/order/payment schema and RPCs are present and reviewed.
- [ ] Approved QA-only migration run with rollback plan; Main/Production excluded.
- [ ] Trusted provider webhook/callback verification implemented and signature/amount/order/merchant checks pass.
- [ ] Runtime negative tests pass: forged/invalid signature, wrong amount, wrong order, duplicate callback, stale callback, unauthorized access.
- [ ] Runtime positive test proves verified payment unlocks only the matching order and only once.
- [ ] Refund/reconciliation and failure-state behavior verified.

**Release decision:** keep Food/Shop paid fulfillment blocked until every unchecked runtime item passes in the isolated QA environment. CI success is not payment-provider or backend-runtime verification.
