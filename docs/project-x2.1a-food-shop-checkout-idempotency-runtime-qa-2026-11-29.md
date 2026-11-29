# Project X2.1A Food/Shop checkout idempotency runtime QA

Branch: `yt-test-1-to-15`  
Status: **Runbook only — requires approved dedicated QA Supabase environment**  
Main/Production: untouched. No migrations or test orders created by this review.

## Preconditions
- Confirm dedicated QA Supabase project URL and project ref; do not use production credentials.
- Review and explicitly approve dependency migrations 005–012 plus quote/payment drafts required by the test.
- Use synthetic customer and partner accounts, approved partner/store, and disposable catalogue items.
- Capture database state and request IDs before/after each test.

## Checkout tests
| ID | Test | Expected |
|---|---|---|
| FSI-01 | Customer submits single-store cart with new request key | Exactly one order and response contains order ID/number |
| FSI-02 | Retry same key + identical address/store/items | Returns original order; no duplicate order/items |
| FSI-03 | Retry same key with changed address | Reject payload mismatch; original order unchanged |
| FSI-04 | Retry same key with changed store | Reject payload mismatch; original order unchanged |
| FSI-05 | Retry same key with changed item/quantity | Reject payload mismatch; original order unchanged |
| FSI-06 | Two concurrent calls with same key and payload | One order only; both calls resolve to same order (or one safely returns retry result) |
| FSI-07 | Simulate response/network timeout after DB commit; reload and retry same cart | Persisted key/signature reused; original order returned; no duplicate |
| FSI-08 | RPC validation/server failure before order response | UI displays error and restores button; key remains available for same-payload retry |
| FSI-09 | User changes cart payload after failed attempt | New signature creates new key; never reuse old key for changed payload |
| FSI-10 | Empty/invalid catalogue ID, unavailable item, wrong store item, invalid quantity | RPC rejects; no partial order or item records |
| FSI-11 | Partner account or unauthenticated caller invokes customer RPC | Reject; no order |
| FSI-12 | Cart contains items from multiple stores | UI blocks checkout until multi-store runtime path is approved and tested |
| FSI-13 | Repeat successful checkout after key was cleared | New deliberate checkout gets a fresh key and creates a new order |
| FSI-14 | Customer/partner list RPC isolation | Each account sees only its own relevant orders; cross-account IDs do not reveal data |

## Evidence and release gate
- Record test ID, UTC timestamp, QA project ref, synthetic account IDs, request key, RPC result/error, order count, item count, and relevant status.
- Confirm no payment or fulfillment status is falsely marked verified.
- Any failure blocks migration/UI integration and must be corrected on this QA branch only.
- Do not apply drafts or run tests until QA target and migration approval are explicitly confirmed.

