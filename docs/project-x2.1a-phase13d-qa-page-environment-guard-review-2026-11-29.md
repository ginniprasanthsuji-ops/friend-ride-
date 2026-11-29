# Project X2.1-A Phase 13D QA page environment guard review

Date: 2026-11-29
Branch: `yt-test-1-to-15`
Review scope: read-only source review of `qa/phase13d-ers-rrs-cash-booking.html` and static QA assertions.

## Verified finding

The standalone QA page accepts a Supabase URL and anon/public key through editable fields and creates a Supabase client in `connect()`. The page does not enforce an allowlisted QA project ref or show a hard environment confirmation before RPC controls become available. The provisioning guide says QA-only and identifies the dedicated QA project ref `pqsangtvietawkfgpgfu`, but the page itself does not bind/verify that ref.

## Risk and safe handling

- This is an environment-selection safety gap, not proof of a production write or data exposure.
- Do not enter production URL/key into the QA page.
- Continue using only the dedicated QA project and synthetic accounts.
- Before authenticated lifecycle testing, consider a separate code-only change that validates the expected QA project ref and displays an explicit QA-environment warning/confirmation. Such change must be reviewed and CI-tested on this branch only.
- No credentials, account IDs, or project data were added to this document.

## Review evidence

- QA page fields: Supabase URL and anon key, connect/sign-in, create booking, assign driver, complete ride, cash confirmation.
- Static tests verify cash-only UI, authorization invariants, ownership, booking/cancellation and KYC/driver assignment constraints.
- Static CI and browser E2E do not execute this authenticated RPC lifecycle against the QA database.

## Status

Source review only. No code changed in this checkpoint, no database migration applied, no test account created, no RPC lifecycle records written. Main and Production untouched. Progress remains 99.8% until runtime release gates are verified.
