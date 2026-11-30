# Unified FRIEND RIDE 2.1 — Backend Workflow Mapping

Read-only schema/function audit notes. No database changes.

## Cycle Delivery
Current shop order schema: `shop_orders` (order number, shop/customer IDs, delivery address, totals, order/payment status, created_at), `shop_order_items` (product/item rows), `shop_delivery_assignments` (order_id, driver_id, status, assigned_at, delivered_at).
- Prototype Cycle dashboard should map order cards and details to these tables.
- Assignment lifecycle and partner acceptance need function/RLS audit before integration.
- Customer phone/photo are not present in the inspected shop_orders columns; locate via profiles/related tables only with privacy-scoped queries.
- Do not assume every cycle delivery is a shop order: audit cycle delivery-specific request path and service routing before final mapping.

## Parcel
`fr_parcel_orders` includes tracking, customer/driver IDs, sender/receiver names/phones, pickup/delivery addresses, description/weight, status, cash collection and delivery OTP fields.
Existing functions:
- `fr_customer_create_parcel_request`
- `fr_customer_list_parcel_requests`
- `fr_driver_list_parcel_requests`
- `fr_driver_accept_parcel`
- `fr_driver_confirm_parcel_payment`
- `fr_customer_get_parcel_delivery_otp`
- `fr_driver_verify_parcel_delivery_otp`
The driver list function intentionally masks phone/address before assignment and reveals details for assigned driver only. Preserve this privacy behavior.

## TASKO / Service requests
`fr_service_requests` contains request number, customer/provider IDs, category, service name, address, work details, preferred schedule, quote, phone, status.
`fr_service_bookings` contains assigned provider, service schedule, notes, quote/final amount, payment metadata and booking status.
Existing functions include:
- `fr_customer_create_service_request`
- `fr_customer_list_service_requests`
- `fr_admin_list_service_requests`
Provider dashboard acceptance/rejection and status lifecycle still require function and RLS review before implementation. Do not expose phone/address to non-assigned providers.

## Notifications
`fr_app_notifications`: user_id, notification_type, title/body, action_url, related_order_id, related_ride_id, dedupe_key, read flags.
`fr_notification_events`: event_key, user_id, category, title/body, json payload, delivery status/error/sent_at.
`fr_notification_tokens`: user token/platform/active/last_seen.
These are existing surfaces. Integrate through current dispatcher; preserve token registration, background handlers, push permission and UI. Notification action_url supports deep links at schema level; verify dispatcher and app router before relying on it.

## Vidyalaya
Existing `fr_vschool_assign_homework` creates homework, per-student submissions, and user notifications for matching class/section. `fr_vschool_review_submission` supports checked/revision_required, marks and feedback and sends notification to student.
- Existing checklist progress is boolean `checklist_done`; granular progress requires additive schema and server-side progress calculation.
- Parent-child access not confirmed; must design after auditing family relationship tables/functions.
- Homework assignment notifications exist but notification deep-link behavior needs verification.

## Implementation boundaries
- Use only this isolated QA branch.
- OTP/auth and background push system are locked.
- No SQL apply until user approval.
- Avoid changing Main, Production, legacy YT/YF.
- Frontend integration should be small, branch-local commits and must pass targeted + full regression before preview deploy.
