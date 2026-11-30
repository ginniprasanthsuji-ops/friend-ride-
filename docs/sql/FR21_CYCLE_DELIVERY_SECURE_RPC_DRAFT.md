# Cycle Delivery Secure RPC Draft — Review Only

**Status: DRAFT — NOT APPLIED.** No schema or policy changes performed.

Observed tables and columns:
- `shop_orders`: id, order_number, shop_id, customer_id, delivery_address, subtotal, delivery_fee, total_amount, order_status, payment_status, created_at
- `shop_order_items`: id, order_id, product_id, product_name, quantity, unit, unit_price, line_total
- `shop_delivery_assignments`: id, order_id, driver_id, status, assigned_at, delivered_at

RLS is enabled on all three. Policy audit found only the shop_orders customer/shop-owner/admin SELECT policy; no policies surfaced for items or assignments. Existing helper `fr_can_access_delivery_order('shop', order_id)` recognizes the customer or assigned delivery partner.

## Proposed RPC contracts (names provisional; role fields and order status vocabulary must be verified)
- `fr_cycle_delivery_list_available()`: returns safe order summary and item summary for eligible orders; no customer phone/photo/address detail beyond pickup/drop needed to decide acceptance.
- `fr_cycle_delivery_accept(p_order_id uuid)`: validates approved partner role, eligible order status, atomically locks order, inserts/updates assignment with current user; rejects if already assigned.
- `fr_cycle_delivery_list_my_orders()`: assigned partner's orders with only assigned scope.
- `fr_cycle_delivery_update_status(p_order_id uuid,p_status text)`: allow only accepted->picked_up->in_transit->delivered transitions (actual vocabulary to be mapped); assigned partner only; record timestamp; idempotency rules.
- `fr_cycle_delivery_reject(p_order_id uuid)`: only for assignment/request semantics if backend supports explicit partner offer/rejection. Do not unassign accepted order without policy.

## Proposed SQL structure (pseudo-SQL, intentionally not executable until details confirmed)
```sql
-- SECURITY DEFINER functions must use an empty or trusted search_path,
-- fully qualified objects, and explicit EXECUTE grants.
-- Role/approval columns, shop order statuses, and assignment status vocabulary
-- remain to be verified before replacing pseudo-code with executable SQL.
-- All mutations should be transaction-atomic and use SELECT ... FOR UPDATE.
-- Enforce auth.uid() != null and approved cycle-delivery partner role.
-- Return only minimal columns, and never customer phone/photo until assigned.
```

## Security/test cases
1. Unauthenticated caller: all RPCs denied.
2. Customer/shop owner/admin cannot impersonate delivery partner.
3. Unapproved partner cannot list/accept/change statuses.
4. Two partners accept concurrently: exactly one succeeds.
5. Partner cannot see another partner's assignments.
6. Unassigned order has no phone/photo fields in response.
7. Assigned partner can read authorized order detail only.
8. Invalid lifecycle transition rejected.
9. Delivered transition timestamp set once and cannot be rolled back by client.
10. Repeated accept/update calls are idempotent or safely rejected.
11. Notification recipients limited to assignment; exact order deep link.
12. Existing shop customer/owner policy unaffected.
13. No direct grants to sensitive tables added.
14. RLS and function grants verified in test role sessions.

## Approval gates
- Verify profiles role and partner approval field names.
- Inspect shop order status enum/text values and lifecycle triggers.
- Confirm delivery assignment constraints/indexes.
- Confirm whether an offer/request table exists and rejection semantics.
- Review function body and test plan before migration apply.
