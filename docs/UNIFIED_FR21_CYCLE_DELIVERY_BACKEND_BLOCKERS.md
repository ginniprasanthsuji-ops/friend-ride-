# Cycle Delivery Integration Blocker Audit (QA / FR 2.1)

Date: 2026-11-30
Branch: `qa/unified-friendride-2-1-dashboard-workflows-2026-11-30`
Audit method: read-only Supabase catalog inspection + QA branch source search. No schema, policy, or app changes applied.

## Verified schema
`shop_orders`: id, order_number, shop_id, customer_id, delivery_address, subtotal, delivery_fee, total_amount, order_status, payment_status, created_at.
`shop_order_items`: id, order_id, product_id, product_name, quantity, unit, unit_price, line_total.
`shop_delivery_assignments`: id, order_id, driver_id, status, assigned_at, delivered_at.

## Verified access posture
- RLS is enabled on all three tables.
- `shop_orders` has an owner/customer/admin read policy (shop owner, order customer, admin).
- Catalog audit found no policy rows for `shop_order_items` or `shop_delivery_assignments`. Therefore a normal authenticated partner query is blocked by RLS unless another privileged/secure RPC path exists.
- No delivery assignment RPC was identified in the narrow function-name query. This is not an exhaustive function audit.

## Safe integration conclusion
Do **not** wire Cycle Delivery to direct table writes/reads or bypass RLS. This would either fail for partner users or require unsafe data exposure.

## Backend work needed before production wiring
1. Secure RPCs for partner inbox (only unassigned/eligible orders), accept/reject (atomic assignment), assigned-order list, pickup/in-transit/delivered transitions.
2. Validate partner role and order eligibility inside server-side function; atomic locking to avoid double assignment.
3. Phone/photo/address fields only returned to the assigned delivery partner, after assignment; hide/mask before assignment and from all other partners.
4. Customer order read and shop-owner read policies remain intact; assignment/order item access through narrowly scoped RPCs.
5. Status transition validation, timestamps, idempotency and audit events.
6. Notification events: assigned partner targeted; deep link to exact order. Use existing notification dispatcher; preserve FCM/background handlers.
7. Review grants, security-definer search_path, RLS and tests before applying any migration. No SQL applied; approval required.

## Frontend testable contract
The dashboard should use a client adapter for the above RPCs, display explicit loading/empty/error states, and fail closed if RPCs are absent. It must not show demo/fake orders as real orders or expose customer data from unassigned orders.

## Next step
Draft additive SQL/RPC migration and security test cases for review (not apply), then connect dashboard after RPC names/contracts are approved.
