# Project X2.1A RRS guest-photo security review

Target branch: `yt-test-1-to-15` (Y Tango)
Scope: static migration review only. No SQL was applied and no live/production data was accessed.

## Reviewed migration
`supabase/migrations/202611270002_fr_x2_rrs_driver_photo_storage.sql`

## Findings to verify before any QA deployment

1. **Anonymous read policy is broad within the folder.** The policy allows `anon,authenticated` SELECT for objects whose bucket is `driver-profile-photos` and first folder segment is `rrs-guest`. This means any matching object may be readable to anonymous clients, subject to the bucket's effective policies and storage configuration. Confirm intended public exposure and test unauthorized object reads.
2. **Guest upload policy has no visible size/type restriction in this migration.** The folder predicate limits location only. Confirm the client enforces the requested photo limit (under 1 MB), compression, JPEG format, and generated safe object names; server-side enforcement is preferable.
3. **RPC path validation is narrow but does not prove object ownership/existence.** The RPC checks a path pattern but does not visibly verify that the object exists, is a JPEG, or belongs to this submission. Test mismatched paths, missing objects, and path reuse.
4. **Public live-rides view includes the photo path.** Check whether the frontend turns this into a public URL and whether the photo is meant to be visible to everyone viewing live rides. Minimize exposed fields and access scope if not needed.
5. **Object retention/deletion behavior is not defined here.** Confirm cleanup for abandoned guest uploads, rejected rides, expired station rides, and duplicate submissions.

## QA test matrix (synthetic accounts only)

- RRS-GPHOTO-01: Upload a valid compressed JPEG under 1 MB to the expected folder; confirm success.
- RRS-GPHOTO-02: Upload over 1 MB; confirm rejection or server-side size enforcement.
- RRS-GPHOTO-03: Upload non-JPEG / spoofed MIME / malformed file; confirm rejection.
- RRS-GPHOTO-04: Attempt object name outside `rrs-guest/`; confirm denied.
- RRS-GPHOTO-05: Anonymous user attempts to read a guest photo; record whether allowed and confirm it matches the approved privacy design.
- RRS-GPHOTO-06: Create a ride with a path for a nonexistent object; confirm it is rejected or safely handled.
- RRS-GPHOTO-07: Reuse another synthetic submission's photo path; confirm ownership/association protection.
- RRS-GPHOTO-08: Verify frontend compression and generated object naming; no real driver's image or phone number in test data.
- RRS-GPHOTO-09: Confirm deletion/retention policy for abandoned/rejected/expired photos.

## Release gate

Do not apply or modify this migration until a dedicated QA Supabase project is identified and the policy design is approved. Keep Main and Production untouched. Any change to storage policy, public photo visibility, or upload validation requires a separate reviewed migration and tests.
