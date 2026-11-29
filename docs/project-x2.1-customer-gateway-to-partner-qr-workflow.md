# Project X2.1 — Customer Gateway Success → Partner QR Payment Workflow

Branch scope: `yt-test-1-to-15` only. Main/Production must remain untouched.
Status: requirements + safe implementation design; not a live payment integration.

## Business flow (user-confirmed)

1. Customer chooses and confirms a Ride, Parcel, Food, Shop, Home Service, or ERS/RRS transaction.
2. FRIEND RIDE calculates the platform payment amount/charges and shows the payable breakdown before the first checkout.
3. Customer pays through the configured FRIEND RIDE payment gateway.
4. The app must not trust a client-side “success” callback alone. Server-side gateway verification (provider webhook/signature or server-to-server status check) must confirm the transaction.
5. Only after the server confirms the first payment, the booking/order is marked as payment-confirmed and the customer is shown the **Partner Payment QR**.
6. QR is for the identified Driver / Shop Owner / Service Partner and the agreed amount. Customer scans with their UPI/payment app and pays the partner directly.
7. The app records a QR handoff state, but must not mark the partner payment as received from QR display or customer-side app return alone. Partner/customer confirmation and/or verified provider evidence must determine the partner-payment status, according to the final supported contract.
8. The transaction receipt/history shows the two distinct payment legs and their status, so they are never confused.

## Payment legs and state machine

### Leg A — FRIEND RIDE gateway payment
- `created` → `pending` → `verified_success` | `failed` | `expired`
- Server-trusted evidence is required for `verified_success`.
- Retry/idempotency: the same gateway payment/order event cannot double-confirm, double-charge, or create duplicate QR unlocks.
- On failure/timeout, QR remains locked.

### Leg B — Partner QR payment
- QR unlock is permitted only when Leg A is `verified_success`.
- QR must be bound to the order/booking, partner identity, amount, and expiry/revocation context; payload must be minimal and non-sensitive.
- QR display state: `qr_locked` → `qr_available` → `qr_expired/revoked`.
- Partner payment status: `not_started` → `customer_claimed_paid` / `partner_confirmed_received` (or a future provider-verified state). Do not automatically equate QR display or client claims with actual receipt.
- Amount and recipient must be visible to customer before they scan/pay; no amount/recipient changes after QR unlock without an explicit new confirmation/payment context.

## Fee and receipt requirements
- Preserve existing project rule: platform charge 2.5% capped at ₹25 on eligible value, and show the exact charge/total before gateway checkout.
- Keep the partner QR amount separate from the gateway amount; UI must label who receives each payment and what it covers.
- No invented GST, partner-cut, or fee assumptions. Display only backend-confirmed calculations.
- Receipt/history must show gateway leg, partner QR leg, order/booking reference, timestamps, amount, status, and any failure/refund state.

## Security and edge cases
- Never unlock QR on client-only success; verify gateway server-side.
- Webhook signature/status verification, order binding, amount/currency match, replay protection, idempotency, and duplicate-event handling are required.
- QR is scoped to one order/booking and partner, short-lived, revocable, and must not contain customer/partner phone numbers or other sensitive data.
- Handle gateway pending, delayed webhook, duplicate webhook, cancelled order, partner unavailable, QR expired, incorrect amount, refund/chargeback, and customer back-navigation without duplicate payment or fulfillment.
- Fail closed: if server verification, recipient binding, amount, or state is uncertain, keep QR locked and show pending/support state.
- Do not apply migrations, deploy functions, or create real payment transactions until the exact QA Supabase project/provider contract is confirmed and the user approves any database migration.

## Acceptance checklist (not yet executed)
- [ ] Gateway checkout amount and fee breakdown match trusted server calculation.
- [ ] Client callback alone cannot unlock partner QR.
- [ ] Verified gateway payment unlocks exactly one order-bound QR.
- [ ] Failed/pending/expired payment keeps QR locked.
- [ ] QR shows correct partner and exact amount; no sensitive payload.
- [ ] Repeated gateway events/callbacks produce no duplicate unlock/payment.
- [ ] QR expiration/revocation and order cancellation work.
- [ ] Partner payment status is not marked received merely because QR was shown.
- [ ] Separate receipt/history for Leg A and Leg B.
- [ ] Tests and QA-only runtime evidence pass before progress percentage is raised.

## Current source gap
The inspected branch currently contains a payment-link launcher and platform fee estimate, but no trusted server-verification contract or customer-to-partner QR unlock implementation. This document records the confirmed requirement and implementation gate; it is not evidence of functional code or live payment.
