# Project X2.1 — Guest RRS Payment/QR Verification Follow-up Audit

Date: 2026-11-28
Branch: `yt-test-1-to-15`
Audited head: `8c460f3c11d976d13e6d060a6ab82b5892a1b047`

## Confirmed source findings

- `index.html` defines `frPlatformPaymentLinkOpen(base,label)`.
- It calculates the platform fee and opens the configured Razorpay payment link using `window.open(FR_PLATFORM_PAYMENT_LINK, ...)`.
- This is a payment-link launch only; the inspected function does not create a server-side payment order, verify a Razorpay signature/webhook, persist a payment status, bind payment to a guest RRS record, or unlock a QR.
- Guest RRS posting uses `fr_station_post_rrs_guest` and currently reports CASH ONLY after the ride is posted.
- No guest QR unlock/generation function or flow was found in the inspected `index.html`.
- Supabase functions directory on this branch contains only `fr-webpush-dispatch`; no payment verification edge function was found in that directory listing.

## Safe implementation prerequisites

1. Confirm the intended ₹25 guest QR fee contract and whether it is a fixed fee or a capped platform fee (the existing general platform fee function is 2.5%, capped at ₹25).
2. Create a server-side payment-order/verification endpoint; never trust a browser-only success callback.
3. Verify Razorpay payment signature or webhook server-side, with idempotency.
4. Persist the verified payment against a guest session/ride identifier and prevent reuse across rides.
5. Unlock a minimal, non-sensitive QR only after the server reports verified payment.
6. Add expiry/revocation and duplicate/retry handling.
7. Add regression tests for unpaid, failed, duplicate, cross-session, verified, and expired cases.

## Verification limits

- Source inspection only; tests were not executed in this session.
- No payment was initiated and no Supabase migration/function was deployed.
- No QR was generated or unlocked.
- Main and Production remain untouched.
