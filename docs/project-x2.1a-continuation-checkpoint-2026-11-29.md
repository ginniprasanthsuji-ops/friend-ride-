# Project X2.1A continuation checkpoint — 2026-11-29

Target branch: `yt-test-1-to-15` only. Main and Production are out of scope.

## Latest verified commit
- `ca05d67a357dc527956c86da0246c44a1a86ff20`
- Driver approval/rejection review regression test strengthened to check wired approve/re-approve and reject/re-reject actions, and prevent status-gated/disabled actions.

## CI results on latest commit
- Button & JavaScript Audit #46182636611: PASS
- Playwright Regression & E2E #46182636606: PASS
- Pages build/deployment #46182636409: PASS

## Driver approval UI source recheck
- Admin UI displays approved/rejected/pending status labels.
- Both approve/re-approve and reject/re-reject buttons are rendered for every listed driver; actions are not gated by current status.
- Review handler accepts both `approved` and `rejected`, calls `admin_review_driver`, and refreshes the list.
- Supabase RPC reversal is not yet authenticated-runtime verified; this remains a backend gate.

## Parcel V2 gate
- QA schema recheck previously found legacy parcel persistence/RPC present, V2 idempotency columns and RPC absent.
- V2 draft migration remains unapplied and UI remains on legacy RPC.
- Draft contract includes owner-scoped request key/fingerprint, advisory locking, identical retry replay, changed-payload rejection and field coverage.
- Next: approved QA-only migration, then authenticated create/retry/mismatch/list/cancel and tracking persistence tests before wiring frontend V2.

## Food/Shop gate
- Idempotency, payment-claim/partner-confirmation, and multi-store transaction migrations remain drafts.
- CI/static contracts cover request fingerprints, customer-scoped retry, advisory lock, payment claim and partner confirmation separation, and multi-store grouping.
- QA schema/RPC reconciliation and authenticated workflow verification are still required before migration/integration.

## ERS/RRS guest QR gate
- Guest RRS posting is accountless and currently CASH ONLY.
- Fixed ₹25 guest QR fee and server-verified payment before QR unlock are documented requirements.
- No guest payment verification or QR unlock implementation is verified; keep Swift/account flow out of scope.
- Must implement server-trusted payment evidence, duplicate/idempotency protection, minimal QR payload and authenticated/guest QA coverage.

## Safety boundaries
- No Supabase migration applied.
- No live payment/order/booking created.
- No Main/Production changes.
- OTP, push/SMS, real device, and location tests remain separate runtime gates.
