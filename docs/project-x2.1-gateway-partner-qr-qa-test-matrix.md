# Project X2.1 — Gateway Payment → Partner QR QA Test Matrix

Branch: `yt-test-1-to-15` only. Main and Production are out of scope.
This matrix is a test plan; it is not evidence that tests have run.

## Test setup / safe boundaries
- Use a QA-only Supabase project and gateway sandbox credentials.
- Do not create real charges or use production keys.
- Confirm the target QA project identity before database changes.
- Migration/function deployment requires explicit user approval.
- Use test orders with unique idempotency keys and test partner identities.

## Core test cases

| ID | Scenario | Expected |
|---|---|---|
| GQR-01 | Order created, gateway payment not started | Partner QR locked |
| GQR-02 | Gateway payment pending | QR locked; pending status visible |
| GQR-03 | Client reports success but server verification is absent | QR remains locked |
| GQR-04 | Gateway reports failure | QR remains locked; retry policy shown |
| GQR-05 | Server verifies success, amount/currency/order match | One QR unlock for that order |
| GQR-06 | Verified success for a different order ID | Does not unlock this order |
| GQR-07 | Verified success with amount mismatch | QR locked; exception/support state |
| GQR-08 | Verified success with currency mismatch | QR locked; exception/support state |
| GQR-09 | Duplicate webhook/event ID | No duplicate confirmation or QR |
| GQR-10 | Webhook replay with old signature/timestamp | Reject; QR remains locked unless valid state already confirmed |
| GQR-11 | Double tap/retry checkout | Idempotent order/payment handling; no duplicate charge |
| GQR-12 | QR payload altered to another partner | Server rejects; correct recipient binding enforced |
| GQR-13 | QR payload altered to another amount/order | Server rejects |
| GQR-14 | QR expires or is revoked | Scan/claim rejected; no partner payment status update |
| GQR-15 | Order cancelled after gateway success | QR revoked/disabled per cancellation policy; refund state tracked |
| GQR-16 | QR displayed but customer has not paid partner | Partner payment remains not-started/unconfirmed |
| GQR-17 | Customer claims paid without evidence/partner confirmation | Status is customer-claimed, not received |
| GQR-18 | Partner confirms receipt (authorized partner) | Partner payment status advances with audit timestamp |
| GQR-19 | Receipt/history view | Leg A and Leg B are clearly separated with their own amounts/statuses |
| GQR-20 | Verification service/network unavailable | Fail closed; QR stays locked and user sees pending/support state |

## Evidence required for pass
- QA run record with test ID, test order/reference, outcome, timestamp, and relevant sanitized logs.
- No secret keys, OTPs, full payment credentials, phone numbers, or sensitive QR payloads in logs/screenshots.
- Any failure must be recorded and fixed on the QA branch before marking the scenario passed.

## Exit criteria
- All GQR tests pass in QA.
- Payment verification and QR unlock are server-controlled.
- Partner QR is order/partner/amount-bound, time-limited and revocable.
- Separate payment-leg statuses are visible in receipt/history.
- QA evidence is collected before project progress is increased.
