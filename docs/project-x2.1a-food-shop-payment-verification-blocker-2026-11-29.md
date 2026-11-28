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
