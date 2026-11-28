# Project X2.1A Food/Shop draft review — follow-up 2026-11-29

Branch: `yt-test-1-to-15` only. Main/Production untouched. No database changes.

## Read-only source findings

### Parcel idempotency draft
- Request key is unique per customer and a transaction advisory lock is acquired before lookup, addressing duplicate concurrent retries at the database draft level.
- Existing key + identical fingerprint returns the existing request; different fingerprint rejects.
- Still needs authenticated QA tests and frontend request-key reuse wiring; draft remains unapplied.

### Food/Shop order idempotency draft
- Uses customer-scoped unique request key and transaction advisory lock before lookup.
- Delegates validation/creation to legacy order RPC and updates request-key/fingerprint in same transaction.
- Fingerprint is built from delivery address, store UUID, and raw JSON text. This can be sensitive to JSON serialization/order differences; frontend/backend canonicalization should be agreed before QA integration and tests should cover equivalent payload ordering.
- Draft remains unapplied.

### Payment claim / partner confirmation drafts
- Customer claim is scoped to the order's customer and locks the row.
- Partner confirmation is scoped to the order's partner and requires payment state `customer_claimed`.
- Partner confirmation sets `partner_confirmed`, NOT `verified`. It is an acknowledgement, not gateway proof. Delivery/preparation transitions that require `verified` should remain blocked until an authoritative server-side payment-verification mechanism is implemented and QA-tested.
- Payment RPC UI compatibility wrapper only delegates and does not independently verify payment.

## Safe next actions
1. Reconcile the full Food/Shop migration dependency order and function signatures against QA schema read-only.
2. Canonicalize idempotency fingerprint format or test exact stable serialization before wiring frontend retries.
3. Confirm which payment mode is supported (cash acknowledgement vs gateway verified) and ensure state transitions cannot confuse the two.
4. Apply drafts only with explicit QA-target approval; then execute authenticated workflows.

No migrations applied, no order/payment created, no Main/Production changes.
