# Project X2.1 — Payment-to-QR implementation readiness recheck

Branch: `yt-test-1-to-15` only. Main/Production untouched.
Scope: read-only source/document recheck plus this documentation commit. No migrations, payment transactions, or deployments.

## Confirmed findings from branch documents and draft SQL
- Food/Shop payment states include customer claim and partner acknowledgement, but these are explicitly not trusted gateway verification.
- Draft migration 013 provides customer claim and partner confirmation; it does not transition payment to trusted `verified`.
- Draft migration 014 is a UI compatibility wrapper and still does not verify provider evidence.
- Food/Shop fulfillment transitions require trusted `verified`, so paid fulfillment intentionally remains fail-closed.
- The customer-to-partner QR workflow document requires the first FRIEND RIDE platform payment to be server verified before order-bound partner QR unlock.
- No provider has been selected/activated in the inspected source checkpoint; do not assume Razorpay/Cashfree/PhonePe/PayU is configured.

## Recommended provider-neutral verifier contract (design only)
A future server-only verification endpoint/RPC must accept only a gateway event or server-fetched payment status, then:
1. Verify provider signature/authentication using server-side secret.
2. Validate provider payment/order identifiers, FRIEND RIDE order/booking binding, merchant account, amount, currency, and expected payment purpose.
3. Check event timestamp/replay policy and persist provider event ID idempotently.
4. Lock the relevant payment/order record and atomically mark gateway leg verified only once.
5. Create/enable the partner QR entitlement for that matching order, partner, amount, and expiry only after trusted verification.
6. Return safe status data only; never expose secrets or allow client to set `verified`.
7. Log sanitized evidence IDs/statuses for audit and reconciliation; no sensitive payment credentials.

## Blocked decisions / gates
- Provider and QA sandbox credentials/account ownership are not confirmed.
- QA Supabase project identity and migration approval are not confirmed in this task.
- Provider callback/webhook URL, signature algorithm, payload contract, and reconciliation endpoint cannot be implemented safely as provider-specific code without the provider choice.
- QR payload format and partner-side receipt-confirmation evidence contract still need implementation review.

## Progress / release status
This is source review and contract design only. It is not an implemented verifier, QR unlock, runtime test, or live payment. Progress should not be raised until implementation and QA evidence exist.
