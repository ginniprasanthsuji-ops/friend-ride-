# Project X2.1 — Gateway Verification + QR Entitlement Data Contract (Draft)

Branch: `yt-test-1-to-15` only.
This is a design contract, not an applied migration or deployed endpoint. Provider choice and QA target remain unconfirmed.

## Data entities (proposed; names are provisional)

### fr_gateway_payments
- id (UUID, primary key)
- order_id / booking_id (exactly one required; FK to service record)
- customer_id (nullable only for approved guest RRS flow)
- provider (enum/text; configured provider only)
- provider_order_id (unique, non-null once created)
- provider_payment_id (unique, nullable before payment)
- merchant_account_id (server-configured identifier)
- purpose (service type)
- expected_amount_minor (integer; paise; positive)
- currency (ISO currency; expected INR)
- status (created, pending, verified, failed, refunded, disputed)
- verified_at, failed_at, refunded_at (timestamps)
- verifier_event_id (unique idempotency key where supported)
- sanitized_verification_metadata (allowlisted fields only)
- created_at, updated_at

### fr_partner_qr_entitlements
- id (UUID, primary key)
- order_id / booking_id
- gateway_payment_id (FK; must be verified)
- partner_id
- amount_minor, currency
- status (locked, active, expired, revoked, redeemed)
- qr_token_hash (store hash only; raw token returned only when needed)
- expires_at, activated_at, revoked_at, redeemed_at
- created_at, updated_at

### fr_partner_payment_receipts (separate second payment leg)
- id (UUID)
- entitlement_id (FK)
- order_id / booking_id
- partner_id
- customer_claimed_at (nullable)
- partner_confirmed_at (nullable; authorized partner confirmation)
- receipt_reference (nullable; bounded/sanitized)
- status (not_started, customer_claimed, partner_confirmed, disputed)
- created_at, updated_at

## Required invariants
1. QR entitlement is created or activated only in a transaction after gateway payment status is server-trusted `verified`.
2. The verified payment must match the service record, customer/guest scope, merchant account, amount in paise, currency, and purpose.
3. QR entitlement binds to one order/booking, one partner, amount, currency, and expiration.
4. Client-side payment success is only UI feedback; it never updates trusted payment status or unlocks QR.
5. Webhook verification is provider-specific; verify signature/authentication before parsing business state and reject invalid/stale/replayed events.
6. Unique provider event/payment IDs and transaction locking enforce idempotency and concurrency safety.
7. QR token is random, high-entropy, short-lived, revocable, stored as a hash; QR payload must not include personal data or payment credentials.
8. Partner payment leg is separate. QR scan/display does not mean partner received money; receipt status changes only through authorized partner evidence/confirmation.
9. Cancel/refund/dispute must revoke or disable unused entitlement and update audit/reconciliation status.
10. RLS/grants: client cannot insert/update verifier status, entitlement activation, provider secrets, or merchant account settings.

## Server endpoint/RPC responsibilities (provider-neutral outline)
- Create payment: server derives payable amount/order ownership and creates provider order with idempotency key; never trust client-supplied total.
- Verify callback/webhook: authenticate provider, validate all matching fields, dedupe event, atomically set verified and activate entitlement.
- QR claim/scan: validate token hash, expiry/revocation/redeemed status, order and partner binding; return minimum information.
- Partner receipt: authenticated partner for bound entitlement/order may record receipt confirmation, with audit trail.
- Reconciliation: compare provider transactions and internal states; pending/ambiguous states stay locked.

## Release gate
Do not implement provider-specific signature parsing or deploy functions until provider choice, sandbox credentials, QA Supabase project identity, and explicit migration/function deployment approval are available. No Main/Production changes.
