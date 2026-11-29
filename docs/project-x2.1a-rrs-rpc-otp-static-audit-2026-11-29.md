# Project X2.1-A Progressive Audit — RRS RPC Contract & OTP Status (2026-11-29)

Branch scope: `yt-test-1-to-15` only. Main and Production are not modified.

## Verified source review

Reviewed `index.html` on the YT QA branch and commit `b56c33f582675f98977694b43527e3b21fc08886` (RRS guest photo RPC migration).

### Finding RRS-01 — frontend/backend RPC arguments mismatch (HIGH, static finding)
The frontend `frStationPostRRS()` calls `fr_station_post_rrs_guest` with:
- `p_name`, `p_phone`, `p_vehicle`, `p_from`, `p_to`, `p_fare`, `p_passengers`
- `p_departure_at`
- `p_photo_data` (base64/data URL)

The migration at commit b56c33f defines the RPC with:
- the first seven matching details
- `p_photo_path` (optional)
- no `p_departure_at` or `p_photo_data` parameters.

The SQL function inserts into `fr_station_rides` but does not persist a departure-time argument or upload the photo data. This indicates a concrete contract mismatch for the inspected migration version. Later migrations could supersede it; the deployed QA database signature has not been checked. Do not label this a runtime failure until the active function is verified.

### Finding RRS-02 — photo compression is implemented client-side
Frontend compresses selected images to JPEG, <=1 MB, with an original-file cap of 12 MB and preview. This is present in source. Server-side enforcement of actual object size/content and safe storage path must still be verified.

### Finding AUTH-01 — OTP UI is explicitly stubbed (HIGH)
The inspected `index.html` functions `sendLoginOtp`, `verifyLoginOtp`, `sendRegistrationOtp`, and `verifyRegistrationOtpAndRegister` call `otpBackendNotice()`, which states SMS OTP integration needs backend verification and connection and that no OTP was sent. Thus this code path is UI-only and cannot provide real SMS OTP login/registration in the inspected version. No credentials or auth settings were changed.

## Required QA before marking these flows complete
1. In the dedicated QA Supabase project, inspect the exact active RPC signature and migration history for `fr_station_post_rrs_guest`; compare it to frontend arguments.
2. Verify RRS post accepts and persists departure time, uploads compressed JPEG to the approved folder, returns ride ID, and exposes only intended photo access.
3. Verify anonymous/unauthenticated RRS photo access and cleanup/retention policy with synthetic data.
4. Confirm OTP provider/backend implementation, function wiring, rate limits, expiry, replay protection, and failure states. Test using provider-supported sandbox numbers only.
5. Add runtime button/navigation regression tests and re-check all three workflows (audit, Playwright, Pages deploy) after any code changes.

## Safety / scope
- This is a source-only audit note, not a runtime test report.
- No SQL/migration applied; no live rides or real personal data used.
- Main and Production remain untouched.
- No percentage increase is justified by this documentation-only finding; overall Project X2.1-A checkpoint remains 91% pending runtime and deployment verification.
