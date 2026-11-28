# Project X2.1A Parcel V2 idempotency source review

Branch: `yt-test-1-to-15`. Draft-only; no migrations applied.

## Reviewed draft
`supabase/migrations/202611280001_project_x2_parcel_idempotency_draft.sql`

## Static review findings
- Authenticated customer owner derives from `auth.uid()`; anonymous callers fail closed.
- Request UUID required.
- Request fingerprint covers sender/receiver names and phones, pickup/delivery addresses, description and weight.
- Advisory transaction lock is acquired before retry lookup.
- Same customer + key + same fingerprint returns the original parcel ID, tracking ID and status.
- Same customer + key + different payload is rejected.
- Unique index is scoped to customer and excludes legacy null request keys.
- Metadata update is owner-scoped; function execute grant is authenticated-only; security-definer search_path is empty.

## Integration gate
- Current frontend remains on the legacy Parcel RPC because the draft V2 migration is not deployed in QA.
- Contract test and integration-gate test pass in CI, but these are static source tests—not live database concurrency or RPC tests.
- Before frontend V2 wiring: apply draft migration only to QA after explicit approval, verify schema/signature/permissions/RLS, test identical retry, mismatch rejection, concurrent same-key requests, ownership isolation and legacy behavior.

Main and Production remain untouched.
