# Project X2.1A RRS frontend/backend contract follow-up

Branch scope: `yt-test-1-to-15` only. Static review, no database or production access.

## Observation

The frontend RRS submission handler in `index.html` calls RPC `fr_station_post_rrs_guest` with arguments including:

- `p_departure_at`
- `p_photo_data`

The earlier reviewed migration `202611270002_fr_x2_rrs_driver_photo_storage.sql` defines an RPC signature using:

- `p_photo_path`

and its shown function body inserts the path directly. This is a **contract mismatch to verify against the complete/latest QA schema**, not a confirmed runtime failure: later migrations may redefine the RPC.

## Required QA contract checks

1. Confirm the deployed QA function signature exactly matches frontend argument names/types.
2. Confirm `p_photo_data` is decoded and uploaded to the expected private bucket/folder server-side or through a controlled storage flow.
3. Confirm the resulting photo path is persisted and associated with the new RRS ride.
4. Confirm departure time is stored and displayed; the earlier migration excerpt does not show a departure-time field/argument.
5. Confirm no RPC overload ambiguity exists.
6. Test with synthetic QA data only; capture successful ride ID and sanitized logs.

## Safety

Do not change the migration or apply SQL until the dedicated QA Supabase project and full migration chain are confirmed. Main/Production remain untouched.
