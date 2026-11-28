# Parcel V2 migration security/source review — 2026-11-29

Target branch: `yt-test-1-to-15`. Review only; no schema changes applied.

## Review observations
- V2 requires `auth.uid()` and a non-null UUID key, then acquires a transaction advisory lock scoped to customer + key.
- It reads existing row for customer/key; matching fingerprint replays original parcel identifiers/status, mismatching fingerprint raises an exception.
- New request creation delegates to the legacy RPC, which independently requires auth and a customer profile, validates required fields/phones/weight, and inserts a customer-owned row.
- V2's EXECUTE is revoked from PUBLIC and anon, then granted to authenticated. The V2 function is SECURITY DEFINER with empty search_path.
- The customer/key partial unique index is a second protection against key collisions/repeated writes.

## Remaining checks before QA migration
- Confirm the migration is intended to be applied to the QA project only and obtain explicit approval to apply it.
- Review function privileges/owner and any Postgres security advisor findings after deployment.
- Test concurrent same-key requests, exact replay, payload mismatch, and customer isolation with authenticated sessions.
- Wire frontend retry key lifecycle and run end-to-end parcel tests.

No SQL was applied, no app source changed, and Main/Production remain untouched.