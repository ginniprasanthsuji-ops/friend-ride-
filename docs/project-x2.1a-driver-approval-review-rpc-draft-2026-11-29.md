# Project X2.1A driver approval/rejection RPC draft review

Target branch: `yt-test-1-to-15` (Y Tango)
Scope: draft only. No migration applied and no admin runtime testing performed.

## Frontend contract
- Admin UI calls `admin_review_driver(p_driver_id,p_decision)`.
- Decision values: `approved` or `rejected`.
- UI requires selected admin role, confirmation, and expects RPC boolean `true`.
- Re-review controls remain available for approved/rejected records to allow reversal.

## Draft migration
`supabase/migrations/202611290002_project_x2_driver_approval_review_rpc_draft.sql`
- Requires authenticated admin membership in `public.admin_users`.
- Rejects null driver ID and invalid decisions.
- Updates only a `profiles` row with matching ID and `role='driver'`.
- Sets `driver_approval_status` to the requested decision and returns true only when a row was updated.
- Execute revoked from PUBLIC/anon; granted to authenticated (admin check is inside the function).

## Verification
- Added static contract test `tests/project-x2.1a-driver-review-rpc-draft.test.cjs`.
- CI workflow includes this test.
- Migration is not applied; authenticated admin runtime test, approve/reject/reversal, non-admin denial, invalid UUID, missing driver, and status verification remain pending.

## Release safety
- Verify exact QA schema and admin_users table before approval.
- Apply only to dedicated QA after explicit approval.
- Main/Production untouched.
