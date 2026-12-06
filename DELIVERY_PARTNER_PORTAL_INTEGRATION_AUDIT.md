# FRIEND RIDE — Delivery Partner Portal Integration Audit

Date: 2026-12-05
Branch: main
Status: schema/source audit in progress; no database changes applied.

## Confirmed from repository source

### Existing Cycle Delivery workflow
- Tables: `public.fr_cycle_delivery_partner_profiles` and `public.fr_cycle_delivery_orders`.
- Partner access is guarded by both the cycle-partner profile's `verification_status = 'Approved'` / `availability = 'Online'` and the main `public.profiles` role/category/approval fields.
- Available-order discovery is through `fr_cycle_delivery_list_available_orders()`; its result is deliberately limited to non-sensitive summary fields.
- Acceptance is atomic through `fr_cycle_delivery_accept_order(uuid)`.
- The order workflow has sequential states: Pending → Accepted → Pickup Completed → On the Way → Delivered. Customer cancellation has a separate RPC.
- RLS is enabled on both Cycle Delivery tables. The migration comments and policies restrict full receiver/address details to the customer or assigned partner; direct status mutation is not intended.
- Cycle Delivery's service type enum includes Grocery, Food, Parcel, Medicine, Shopping, Documents and Others. This does not prove that other Main App order workflows are stored in this table.

### Existing portal shell
- `delivery-partner.html` currently shares the Main App auth storage key `friend-ride-auth-v1`.
- It has an overview, a 10-slot local preview, assignments, rides, earnings and profile sections.
- Slot selection is currently local-only; Save is intentionally not connected.
- The current signed-in indicator confirms only that a Supabase session exists. It is not partner-role authorization.
- No live assignment, ride, slot reservation or earnings query is connected yet.

## Integration constraints

1. Do not merge delivery jobs and ride trips into one mutable status machine. Present them in one portal, but keep their original source records, RPCs, OTP, payment, completion and cancellation rules.
2. Do not show customer names, phone numbers, pickup/drop addresses or other sensitive fields from an unassigned job. Use an approved server-side summary/claim flow first.
3. Do not infer that Food, Shop, Courier/Parcel or Goods use `fr_cycle_delivery_orders` solely because its service_type permits similar labels.
4. Slots represent partner availability windows; assignments are individual jobs/trips. A slot reservation must not silently claim an order or ride.
5. Do not expose the portal as operational until partner-role/category/approval authorization is verified server-side.

## Remaining source audit

- Identify actual Main App source tables/RPCs for Shop/Friend Mart orders.
- Identify actual Food/Restaurant order tables/RPCs.
- Identify actual Courier/Parcel and Goods delivery sources.
- Identify Bike/Auto/Car ride booking and Engage Ride sources and their separate state/OTP/payment rules.
- Verify current RLS and grants for every source before connecting any portal query.
- Identify authoritative earnings/settlement records.
- Define a read-only unified portal view or per-source safe RPCs only after the above inventory is complete.

## Migration / release gate

- No SQL migration, schema change, RLS change, grant change or production data operation was performed for this audit.
- Any new schema/RPC/view/slot reservation implementation requires explicit user approval before migration.
- Browser/Playwright regression and live deployment verification are still pending.
- Preserve Main-only work and all protected Book Ride, OTP/login, ERS/RRS and FCM/background push behavior.


## Latest verification — 2026-12-06

The earlier audit notes above describe the initial portal shell and are superseded by the later Main-branch integrations. Direct inspection of the live Supabase project `fglyplxcczdjtfwobtzh` confirms:

- Goods customer booking, partner dispatch, and Goods status/tracking migrations are already present in Supabase migration history. No duplicate Goods migration was applied during this continuation.
- `fr_goods_orders` has RLS enabled. The approved-partner available-Goods RPC returns only order ID, tracking code, weight and creation time; it does not return sender/receiver names, phone numbers or addresses for unassigned work.
- Goods acceptance is atomic, checks the shared 10-order batch limit, and assigns only a still-requested, unassigned order.
- Goods status progression is `accepted → picked_up → out_for_delivery → delivered`; COD collection must be confirmed before dispatch to the receiver.
- The assigned-jobs RPC includes assigned Goods records. The portal already renders Goods acceptance and status actions.
- Live function privilege check: anonymous execution is false and authenticated execution is true for the Goods dispatch/status and batch RPCs. This is combined with role/approval checks inside each RPC.
- A new Playwright test has been added on Main for the Goods accept → pickup → COD dispatch → delivered path. Main Regression, Playwright and Pages deployment are running for commit `20b25dc06763bebe44c1db6216521343e14c6d1c`; results must be checked before calling them successful.

Remaining release gates: complete the current Playwright and Main Regression runs, confirm exact-commit Pages deployment, and complete a real approved-partner account smoke test. No OTP, Book Ride, ERS/RRS, FCM/background push, or service-worker changes were made in this continuation.
