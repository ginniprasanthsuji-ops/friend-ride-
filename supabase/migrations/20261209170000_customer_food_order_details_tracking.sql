-- FRIEND RIDE customer food-order details and tracking support.
-- Additive only: existing food order and payment flows remain unchanged.

alter table public.fr_food_orders
  add column if not exists estimated_delivery_at timestamptz,
  add column if not exists cutlery_requested boolean not null default false,
  add column if not exists addons_total numeric(12,2) not null default 0,
  add column if not exists discount_amount numeric(12,2) not null default 0,
  add column if not exists cash_change_for numeric(12,2);

alter table public.fr_food_orders
  drop constraint if exists fr_food_orders_addons_total_nonnegative,
  add constraint fr_food_orders_addons_total_nonnegative check (addons_total >= 0),
  drop constraint if exists fr_food_orders_discount_amount_nonnegative,
  add constraint fr_food_orders_discount_amount_nonnegative check (discount_amount >= 0),
  drop constraint if exists fr_food_orders_cash_change_for_nonnegative,
  add constraint fr_food_orders_cash_change_for_nonnegative check (cash_change_for is null or cash_change_for >= 0);

create or replace function public.fr_customer_get_food_order_details(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order record;
  v_restaurant jsonb;
  v_delivery jsonb;
  v_items jsonb;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select
    o.id, o.order_number, o.order_status, o.created_at,
    o.payment_method, o.payment_status, o.delivery_type,
    o.delivery_address, o.customer_phone,
    o.subtotal, o.addons_total, o.discount_amount,
    o.delivery_fee, o.total_amount, o.special_instructions,
    o.route_distance_km, o.estimated_delivery_at,
    o.cutlery_requested, o.cash_change_for
  into v_order
  from public.fr_food_orders o
  where o.id = p_order_id
    and o.customer_id = auth.uid();

  if not found then
    raise exception 'Food order not found for this customer' using errcode = 'P0002';
  end if;

  select jsonb_build_object(
    'name', r.restaurant_name,
    'phone', r.phone,
    'address', r.address,
    'city', r.city
  )
  into v_restaurant
  from public.fr_restaurants r
  join public.fr_food_orders o on o.restaurant_id = r.id
  where o.id = p_order_id
    and o.customer_id = auth.uid();

  select jsonb_build_object(
    'status', d.delivery_status,
    'assigned_at', d.created_at,
    'driver', case when p.id is null then null else jsonb_build_object(
      'name', p.full_name,
      'phone', p.phone
    ) end
  )
  into v_delivery
  from public.fr_food_deliveries d
  left join public.profiles p on p.id = d.delivery_partner_id
  where d.order_id = p_order_id
  order by d.created_at desc nulls last
  limit 1;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'name', i.item_name,
        'unit_price', i.unit_price,
        'quantity', i.quantity,
        'line_total', i.line_total
      ) order by i.id
    ),
    '[]'::jsonb
  )
  into v_items
  from public.fr_food_order_items i
  where i.order_id = p_order_id;

  return jsonb_build_object(
    'order', to_jsonb(v_order),
    'restaurant', coalesce(v_restaurant, '{}'::jsonb),
    'delivery', coalesce(v_delivery, '{}'::jsonb),
    'items', v_items
  );
end;
$function$;

revoke all on function public.fr_customer_get_food_order_details(uuid) from public;
revoke all on function public.fr_customer_get_food_order_details(uuid) from anon;
grant execute on function public.fr_customer_get_food_order_details(uuid) to authenticated;
