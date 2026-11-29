# Project X2.1 — Provider Integration Execution Checklist

Branch: `yt-test-1-to-15` only.
Status: planning checklist; no code deployment, payment provider setup, or migrations performed.

## Implementation sequence (strict)

1. Confirm gateway/provider and sandbox-only credentials through secure configuration; never commit secrets.
2. Confirm isolated QA Supabase project identity and current schema.
3. Create server-side payment-intent/order endpoint. Persist internal order, amount in integer paise, currency, purpose, partner/order binding and idempotency key before calling provider.
4. Return only provider checkout metadata needed by the client. Client callback is informational and never grants entitlement.
5. Implement signed webhook verification using provider's raw-body/signature procedure. Verify merchant account, provider payment ID, internal order mapping, amount, currency, expected purpose and terminal-success state.
6. Enforce unique provider event/payment keys and transactional status transition. Duplicate events must be harmless; conflicting events go to reconciliation.
7. In the same transaction as trusted verification, create or activate one QR entitlement tied to exact order/booking, partner, amount, currency and expiry; store token hash only. QR payload must not expose sensitive customer data.
8. Scan endpoint validates token hash, status, expiry, partner/order binding, and revocation; it returns minimal details and never accepts client claims as trusted proof.
9. Track partner's second payment leg separately: scan/display, customer claim, partner-confirmed receipt, dispute/reconciliation. QR shown is not proof of receipt.
10. Cancellation/refund/dispute policies revoke or disable entitlements and write auditable status; define policy per gateway before release.
11. Add UI states: payment pending, verified, failed, verification unavailable, QR locked, QR active, QR expired/revoked, partner receipt unconfirmed/confirmed. Fail closed.
12. Run PQR test plan in QA and record evidence. Only then consider release approval.

## Blockers to implementation
- Gateway selection (Razorpay/Cashfree/PhonePe/PayU/other).
- Sandbox credentials and merchant account configuration.
- Verified QA project identity.
- Explicit approval to apply QA migration/deploy QA Edge Functions.

## Security acceptance
- No secret in repository, logs, client bundle or QR.
- No client-authorized transition to verified/entitled.
- Idempotent payment and entitlement creation.
- Concurrency-safe transitions.
- QR token high entropy, hashed at rest, short-lived, scoped and revocable.
- Amounts stored/compared in integer minor units.
- Audit log records trusted transitions without sensitive payloads.
