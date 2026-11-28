# Project X2.1 continuation — RRS guest QR gap audit (2026-11-28)

Scope: QA branch `yt-test-1-to-15` only. No Main/Production changes.

## Verified current source
- The RRS guest posting UI uses anonymous RPC client `frRrsGuestSb` and calls `fr_station_post_rrs_guest`.
- Payload fields match the reviewed migration contract: name, phone, vehicle, route, fare, passenger capacity, future departure timestamp, compressed JPEG data URI.
- UI compression and migration-side validation enforce driver photo <= 1 MB.
- RPC is granted to anon/authenticated in migration, so posting does not require a Swift/account workflow.
- RRS ride posting currently reports CASH ONLY; it does not implement the requested QR-only guest driver registration/pay ₹25 then receive QR path.

## Gap / safety
- No QR generation/unlock flow or ₹25 guest QR payment flow found in inspected `index.html`.
- The general platform fee text describes Razorpay fee and provider QR payment, but itself explicitly says server-verified fee confirmation and QR unlock integration are pending. Do not treat the current payment link as verified or QR as unlocked.
- No Swift account flow found in the current HTML; do not add a Swift dependency.
- No live payment, booking, ride, or Supabase migration was run.

## User-confirmed business rule (continuation)
- Guest flow remains accountless: no Swift/account integration.
- Fixed guest QR fee is ₹25; payment must be verified server-side before QR unlock.
- QR should contain minimal/non-sensitive information and be bound to the guest/ride context; duplicate payment retries must not create duplicate unlocks.
- The current general platform fee launcher is not the guest ₹25 QR-payment implementation.

## Next implementation prerequisites
1. Define a server-trusted ₹25 payment confirmation contract (payment amount, payment id, order id, guest/session binding, duplicate/idempotency handling).
2. Add QR generation only after server-verified payment status; QR payload should be minimal and non-sensitive, with expiry/rotation or revocation strategy.
3. Guest flow remains accountless; keep Swift out of scope.
4. Add UI↔RPC static contract tests and authenticated QA E2E; do not claim payment success from a client-side callback alone.

## Regression evidence
- Existing RRS UI/migration static contract checks and the new guest payload alignment checks are present in `tests/ers-rrs-station-ui.test.cjs`.
- Current head checks/workflow runs were queried and returned no status entries for the current head; tests are not reported as executed.
