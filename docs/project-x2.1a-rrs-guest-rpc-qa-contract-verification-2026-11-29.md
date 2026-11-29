# Project X2.1-A — RRS Guest RPC Contract QA Verification (2026-11-29)

## Scope and environment
- Branch: `yt-test-1-to-15` (Y Tango)
- Database checked: FRIEND RIDE QA Supabase project `pqsangtvietawkfgpgfu`
- This was read-only schema/function inspection. No SQL was applied and no ride records were created.
- Main/Production were not touched.

## Verified runtime contract
Read-only database introspection confirmed the QA database function signature:
`public.fr_station_post_rrs_guest(p_name text, p_phone text, p_vehicle text, p_from text, p_to text, p_fare numeric, p_passengers integer, p_departure_at timestamptz, p_photo_data text) returns uuid`.

This matches the inspected Y Tango frontend call, which sends `p_departure_at` and `p_photo_data`. Therefore the earlier static review's signature mismatch is **not a mismatch in the current QA database**; it was based on an older migration version.

## Server-side checks confirmed
The current QA function body:
- Requires non-empty name, valid 10-digit phone, vehicle, route, positive fare, passenger capacity 1–10.
- Requires future departure time.
- Requires JPEG data URL and validates compressed photo <= 1 MiB.
- Persists departure time and photo data in `fr_station_rides`.

## Other QA observations
- The QA `fr_station_rides` table contains `departure_at` and `driver_photo_data` columns.
- The public live-rides view exposes `departure_at`, but does not expose `driver_photo_data` in its inspected definition.
- QA bucket `fr-rrs-guest-driver-photos` is private with a 5 MiB file limit; however, the current RPC stores compressed photo data directly in the ride table and the frontend call does not upload to that bucket. Bucket policy presence alone does not prove the active RRS posting path uses it.
- Read-only count returned 2 live RRS rows in QA. No row contents were retrieved.

## Remaining test gates
- Synthetic RRS submission using a dedicated QA identity and test photo.
- Verify returned ride ID and stored departure/photo payload without exposing personal information.
- Verify live-rides UI shows the correct departure and photo behavior.
- Verify photo data isn't accidentally returned through public RPC/view.
- Test invalid JPEG data, >1 MiB payload, invalid phone, capacity boundaries, and past departure rejection.
- Verify cleanup/retention behavior.

## Status
Contract is **verified against current QA DB**, not yet end-to-end runtime-tested. Do not treat this as a completed workflow test or increase project completion percentage based on this inspection alone.

## Rollback-only synthetic RPC test
A synthetic valid RPC call was executed against the QA database inside an explicit transaction and rolled back. The function returned a UUID, demonstrating that the valid request passed the function's validation and insert path. A follow-up read-only query confirmed the synthetic UUID had **0 rows remaining**. No test ride was left behind. This is not a frontend/browser end-to-end test and does not validate storage upload, UI display, or deployment.
