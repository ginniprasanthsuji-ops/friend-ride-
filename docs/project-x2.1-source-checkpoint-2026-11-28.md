# Project X2.1 continuation — source checkpoint (2026-11-28)

Target branch: `yt-test-1-to-15` only.
Inspected branch head: `24cd065efd0b14e055037f6a71f78141aef1a933` — “X2.1 clarify Food Shop order lifecycle labels”.

## Verified source state
- RRS posting UI requires driver photo and includes client compression/payload checks in static regression coverage.
- Station rides are cash-only; the UI explicitly displays a cash-only notice.
- Guest RRS posting and booking RPC/migrations exist in the QA branch, but no guest QR onboarding/payment-to-QR end-to-end flow was found in the inspected current `index.html` excerpt.
- Parcel submission UI still calls legacy `fr_customer_create_parcel_request`; the draft idempotency RPC `fr_customer_create_parcel_request_v2` is not integrated into UI. This is intentional until migration/schema target is verified.
- Parcel customer persistence/list/cancel migration exists; lifecycle statuses include accepted/payment_collected/otp_issued/delivered/completed, but these lifecycle transitions are not implemented by the reviewed migration.
- Food/Shop single-store checkout uses `fr_customer_place_market_order_v2` and a request key in UI source. Multi-store remains blocked. Draft migrations are not applied.
- Payment confirmation remains manual partner confirmation; it is not provider-verified. QR handoff and fulfillment must remain gated on trusted payment evidence.
- Source contains visible Telugu mojibake in fetched HTML excerpts; UTF-8 rendering/repair requires scoped tests and phone/browser verification.

## CI / deployment evidence
- Current branch head is `24cd065efd0b14e055037f6a71f78141aef1a933`.
- Combined commit status returned no status entries; PR-associated workflow run query returned no runs for this exact SHA. Do not claim current-head CI/deployment passed.
- Previous documented CI successes apply only to their cited historical commits, not this head.

## Next safe implementation sequence
1. Inspect and reconcile the guest RRS QR flow requirements and backend contract; do not introduce account/Swift requirements for QR-only guests.
2. Review and test the RRS guest-photo contract against the current migration/UI (data payload vs storage-path contract).
3. Reconcile parcel v2 idempotency migration with existing table/RPC, then integrate UI only after QA database identity/schema are confirmed.
4. Resolve Food/Shop payment claim/verification state machine before enabling fulfilment.
5. Add UTF-8/Telugu integrity regression checks and test UI navigation/buttons.
6. Run exact-head CI and authenticated QA E2E after code changes; real SMS, push, GPS and payment require separate evidence.

No Supabase migration was applied, no live order/payment created, and Main/Production were not modified in this checkpoint.
