# Project X2.1A driver approval/rejection RPC runtime QA matrix

Branch: `yt-test-1-to-15` (Y Tango)
Status: Prepared; execution blocked until dedicated QA DB/schema is approved and draft migration is applied.
Scope: Admin review RPC `public.admin_review_driver(p_driver_id uuid,p_decision text)`.
Safety: Do not apply to Main/Production. No migration applied by this work.

## Preconditions
- Dedicated QA Supabase project and backup/snapshot policy confirmed.
- Confirm `public.admin_users` membership schema and `public.profiles` driver role/status columns.
- Confirm RPC migration is approved and applied to QA only.
- Prepare synthetic admin, non-admin authenticated user, driver pending-review row, and non-driver profile.
- Record IDs only in the private QA run record; do not expose phone or personal documents.

## Test matrix
| ID | Test | Expected |
|---|---|---|
| DA-01 | Admin approves valid driver | RPC true; only target driver's status becomes approved |
| DA-02 | Admin rejects valid driver | RPC true; only target driver's status becomes rejected |
| DA-03 | Admin reverses decision | RPC true; status reflects latest decision |
| DA-04 | Non-admin authenticated user calls RPC | Authorization exception; no profile mutation |
| DA-05 | Anonymous call | Denied; no mutation |
| DA-06 | Null driver ID | Rejected; no mutation |
| DA-07 | Null decision | Rejected; no mutation |
| DA-08 | Invalid decision string | Rejected; no mutation |
| DA-09 | UUID for missing profile | Not-found exception; no mutation |
| DA-10 | UUID for non-driver profile | Not-found exception; no mutation |
| DA-11 | Attempt execute as anon/PUBLIC | Permission denied |
| DA-12 | Authenticated non-admin grant path | Function is executable at role level but fails internal admin guard |

## Evidence to capture
- Before/after approval status for target synthetic driver.
- RPC response for valid admin operations.
- Error code/message for expected denied/invalid operations.
- Verify unrelated profiles remain unchanged.
- No production data, real drivers, payments, or documents.

## Exit criteria
All DA-01 through DA-12 pass; reviewer signs off; UI approval and rejection buttons confirm result and refresh status; no unauthorized mutation observed. Until then, runtime release gate remains open.
