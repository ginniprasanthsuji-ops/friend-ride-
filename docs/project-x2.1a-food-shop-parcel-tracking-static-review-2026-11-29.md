# Project X2.1-A Progressive Food/Shop & Parcel Tracking Audit — 2026-11-29

Scope: source-only inspection of `index.html` on `yt-test-1-to-15`. Main and Production untouched. No runtime calls, SQL, or data changes.

## Parcel tracking review
- Customer tracking uses `fr_customer_list_parcel_requests`; cancellation uses `fr_customer_cancel_parcel_request`.
- Tracking UI renders a status timeline from a frontend list: requested, accepted, payment_collected, otp_issued, delivered, completed.
- The timeline derives its current step with `steps.indexOf(status)`. Unrecognized backend statuses yield -1, so no progress step is highlighted. This is a UI edge case, not a confirmed backend status defect.
- Cancellation button is shown only for status `requested`, which is a reasonable client restriction but server-side ownership and allowed-status enforcement must be tested.
- The UI says it refreshes backend status; it does not prove real-time push/subscription behavior. Refresh is manual.

## Food/Shop order tracking review
- Customer list uses `fr_customer_list_market_orders`.
- It renders order number, item names/quantities, delivery address, and a frontend status label map.
- Status list includes quote-request/quote/payment/partner-accepted/preparing/ready/completed/rejected/cancelled states.
- Tracking is manual-refresh UI. No realtime subscription was observed in this inspected function.
- Payment states must not be interpreted as verified payment: prior architecture review found customer/partner claims are not trusted verification. Server-side trusted payment verification remains a blocker before fulfillment.
- Backend ownership/RLS, item-price integrity, partner isolation, and status-transition permissions require QA database/runtime verification; source inspection of this UI is insufficient.

## QA actions
1. Synthetic QA parcel: test every backend status, unknown status, cancellation allowed/denied, and ownership enforcement.
2. Food/Shop: test customer order isolation, partner isolation, quote approval, rejected/cancelled transitions, trusted payment verification, and refresh consistency.
3. Verify whether realtime updates are intentionally absent or implemented elsewhere; test across two synthetic QA sessions if available.
4. Check all status labels against actual database enum/status values and add safe fallback for unknown states.

## Result
This is a source review only. No functionality was changed, and no CI/deployment result is claimed. Overall X2.1-A remains at 91% until runtime/regression/deployment gates are verified.
