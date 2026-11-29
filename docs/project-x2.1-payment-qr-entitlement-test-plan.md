# Project X2.1 — Payment Verification / QR Entitlement Test Plan

Branch: `yt-test-1-to-15` only. Main/Production untouched.
Design-only QA plan. Tests have not been executed; no migrations or payment actions were performed.

## Test scenarios

| ID | Input/condition | Expected result |
|---|---|---|
| PQR-01 | Payment created, pending | Entitlement stays locked; no QR token returned |
| PQR-02 | Client-side success callback only | No verified state; no QR unlock |
| PQR-03 | Invalid provider signature | Reject event; state unchanged; QR locked |
| PQR-04 | Valid signature, wrong provider order ID | Reject/mismatch; locked |
| PQR-05 | Valid signature, wrong payment ID/order binding | Reject; locked |
| PQR-06 | Valid signature, wrong merchant account | Reject; locked |
| PQR-07 | Valid signature, amount mismatch (paise) | Reject; locked; support/reconciliation state |
| PQR-08 | Valid signature, currency mismatch | Reject; locked |
| PQR-09 | Valid signature, correct matching fields | Atomically mark verified and activate one bound QR entitlement |
| PQR-10 | Same event ID replay | Idempotent; no second entitlement |
| PQR-11 | Same payment ID sent with different order | Reject; no cross-order unlock |
| PQR-12 | Two simultaneous valid duplicate events | Exactly one verified transition/entitlement |
| PQR-13 | Webhook stale/expired by policy | Reject or reconciliation-only; do not unlock |
| PQR-14 | Verification service unavailable | Pending; QR locked; retry safely |
| PQR-15 | QR token unknown/hash mismatch | Scan rejected |
| PQR-16 | QR expired | Scan rejected |
| PQR-17 | QR revoked/cancelled/refunded | Scan rejected |
| PQR-18 | QR presented for another partner/order | Reject; no data leakage |
| PQR-19 | QR scan/display only, partner not confirmed receipt | Partner-payment receipt remains unconfirmed |
| PQR-20 | Unauthorized partner receipt confirmation | Reject |
| PQR-21 | Authorized bound partner receipt confirmation | Record second-leg confirmation/audit timestamp only |
| PQR-22 | Refund/dispute after unlock | Revoke/disable unused entitlement; reconciliation record |
| PQR-23 | Client attempts direct update to payment verified/QR active | RLS/grant denial |
| PQR-24 | Logs inspected | No secrets, raw QR token, OTP, bank credentials or full personal data |

## Evidence checklist for each test
- Test ID, synthetic QA order, sanitized event ID, outcome, timestamp.
- Database before/after status for gateway leg and QR entitlement.
- Sanitized logs only.
- No live transactions or production identities.
- Record each test as PASS only after execution in isolated QA.

## Preconditions
- Provider sandbox and provider choice confirmed.
- QA Supabase project identity verified.
- Schema and security review complete.
- User approval for QA migration/function deployment.
- Rollback/recovery plan prepared.

## Exit criteria
All tests PQR-01..24 pass in QA; positive test proves one verified payment unlocks only its own entitlement; all negative tests fail closed; refund/reconciliation tested. Until then, release remains blocked and progress does not increase.
