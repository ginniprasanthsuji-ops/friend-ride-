-- FRIEND RIDE Food Delivery COD / UPI / QR checkout.
-- Applied to production Supabase project fglyplxcczdjtfwobtzh on 2026-12-09.
-- COD is intentionally scoped to fr_food_orders only.

alter table public.fr_restaurants
  add column if not exists upi_id text,
  add column if not exists qr_code_path text;

alter table public.fr_food_orders
  add column if not exists payment_reference text,
  add column if not exists payment_verified_at timestamptz,
  add column if not exists payment_verified_by uuid references auth.users(id),
  add column if not exists cash_collected_at timestamptz,
  add column if not exists cash_collected_by uuid references auth.users(id),
  add column if not exists cash_collected_amount numeric(12,2);

alter table public.fr_food_orders
  drop constraint if exists fr_food_orders_payment_method_check;
alter table public.fr_food_orders
  add constraint fr_food_orders_payment_method_check
  check (payment_method in ('cod','upi','qr_code','online'));

alter table public.fr_food_orders
  drop constraint if exists fr_food_orders_cash_collected_amount_check;
alter table public.fr_food_orders
  add constraint fr_food_orders_cash_collected_amount_check
  check (cash_collected_amount is null or cash_collected_amount >= 0);

alter table public.fr_food_orders
  drop constraint if exists fr_food_orders_payment_reference_length_check;
alter table public.fr_food_orders
  add constraint fr_food_orders_payment_reference_length_check
  check (payment_reference is null or length(payment_reference) between 4 and 120);

drop policy if exists fr_restaurants_owner_payment_update on public.fr_restaurants;
create policy fr_restaurants_owner_payment_update
  on public.fr_restaurants for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
grant update (upi_id, qr_code_path) on public.fr_restaurants to authenticated;

drop policy if exists fr_food_orders_insert on public.fr_food_orders;
create policy fr_food_orders_insert
  on public.fr_food_orders for insert to authenticated
  with check (
    customer_id = (select auth.uid())
    and order_status = 'placed'
    and payment_status = 'pending'
    and payment_method in ('cod','upi','qr_code','online')
  );

drop policy if exists fr_restaurant_qr_owner_manage on storage.objects;
create policy fr_restaurant_qr_owner_manage
  on storage.objects for all to authenticated
  using (
    bucket_id = 'partner-qr'
    and (storage.foldername(name))[2] = 'restaurants'
    and exists (
      select 1 from public.fr_restaurants r
      where r.id::text = (storage.foldername(name))[3]
        and r.owner_id = (select auth.uid())
    )
  )
  with check (
    bucket_id = 'partner-qr'
    and (storage.foldername(name))[2] = 'restaurants'
    and exists (
      select 1 from public.fr_restaurants r
      where r.id::text = (storage.foldername(name))[3]
        and r.owner_id = (select auth.uid())
    )
  );

drop policy if exists fr_restaurant_qr_customer_read on storage.objects;
create policy fr_restaurant_qr_customer_read
  on storage.objects for select to authenticated
  using (
    bucket_id = 'partner-qr'
    and (storage.foldername(name))[2] = 'restaurants'
    and exists (
      select 1 from public.fr_restaurants r
      where r.id::text = (storage.foldername(name))[3]
        and r.owner_id::text = (storage.foldername(name))[1]
        and r.approval_status = 'approved'
    )
  );

create or replace function public.fr_customer_place_food_order_v1(
  p_restaurant_id uuid,
  p_delivery_address text,
  p_customer_phone text,
  p_delivery_fee numeric,
  p_payment_method text,
  p_items jsonb,
  p_cash_change_for numeric default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_customer uuid := auth.uid();
  v_subtotal numeric(12,2) := 0;
  v_total numeric(12,2);
  v_order_id uuid;
  v_order_number bigint;
  v_item jsonb;
  v_food_item public.fr_food_items%rowtype;
  v_qty integer;
begin
  if v_customer is null then raise exception 'Customer login required' using errcode = '42501'; end if;
  if p_restaurant_id is null or coalesce(length(trim(p_delivery_address)),0) < 8 then raise exception 'Restaurant and complete delivery address are required'; end if;
  if p_customer_phone !~ '^\+?[0-9]{10,15}$' then raise exception 'Enter a valid customer phone number'; end if;
  if p_payment_method not in ('cod','upi','qr_code') then raise exception 'Food payment method must be COD, UPI or QR Code'; end if;
  if p_delivery_fee is null or p_delivery_fee < 0 or p_delivery_fee > 5000 then raise exception 'Invalid food delivery fee'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 50 then raise exception 'Add between 1 and 50 food items'; end if;
  if p_cash_change_for is not null and (p_payment_method <> 'cod' or p_cash_change_for < 0) then raise exception 'Cash change amount is valid only for COD orders'; end if;

  perform 1 from public.fr_restaurants
   where id = p_restaurant_id and approval_status = 'approved' and accepting_orders = true;
  if not found then raise exception 'Restaurant is not accepting orders'; end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::integer;
    if v_qty < 1 or v_qty > 99 then raise exception 'Food item quantity must be between 1 and 99'; end if;
    select * into v_food_item from public.fr_food_items
     where id = (v_item->>'food_item_id')::uuid and restaurant_id = p_restaurant_id and is_available = true;
    if not found then raise exception 'One or more food items are unavailable'; end if;
    v_subtotal := v_subtotal + (v_food_item.price * v_qty);
  end loop;

  v_total := round(v_subtotal + p_delivery_fee, 2);
  insert into public.fr_food_orders(
    customer_id, restaurant_id, delivery_address, customer_phone,
    subtotal, delivery_fee, total_amount, payment_method, payment_status,
    order_status, delivery_type, cash_change_for
  ) values (
    v_customer, p_restaurant_id, trim(p_delivery_address), p_customer_phone,
    v_subtotal, p_delivery_fee, v_total, p_payment_method, 'pending',
    'placed', 'friend_ride', case when p_payment_method='cod' then p_cash_change_for else null end
  ) returning id, order_number into v_order_id, v_order_number;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::integer;
    select * into v_food_item from public.fr_food_items
     where id = (v_item->>'food_item_id')::uuid and restaurant_id = p_restaurant_id and is_available = true;
    insert into public.fr_food_order_items(order_id,food_item_id,item_name,unit_price,quantity,line_total)
    values(v_order_id,v_food_item.id,v_food_item.item_name,v_food_item.price,v_qty,round(v_food_item.price*v_qty,2));
  end loop;

  insert into public.fr_food_deliveries(order_id,partner_type,delivery_status)
  values(v_order_id,'friend_ride','waiting');

  return jsonb_build_object(
    'order_id',v_order_id,'order_number',v_order_number,'subtotal',v_subtotal,
    'delivery_fee',p_delivery_fee,'total_amount',v_total,
    'payment_method',p_payment_method,'payment_status','pending'
  );
end;
$$;

revoke all on function public.fr_customer_place_food_order_v1(uuid,text,text,numeric,text,jsonb,numeric) from public, anon;
grant execute on function public.fr_customer_place_food_order_v1(uuid,text,text,numeric,text,jsonb,numeric) to authenticated;
