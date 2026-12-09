-- FRIEND RIDE Restaurant Partner Portal: least-privilege grants and owner-only actions.
-- Keeps existing RLS policies and food-order triggers intact.

grant select on table
  public.fr_restaurants,
  public.fr_food_categories,
  public.fr_food_items,
  public.fr_food_orders,
  public.fr_food_order_items,
  public.fr_food_deliveries
to authenticated;

grant insert on table public.fr_restaurants to authenticated;
grant insert on table public.fr_food_items to authenticated;
grant update (price, is_available) on table public.fr_food_items to authenticated;

-- Customer checkout remains governed by the existing customer INSERT RLS policies.
grant insert on table public.fr_food_orders, public.fr_food_order_items to authenticated;

create or replace function public.fr_restaurant_set_order_status(
  p_order_id uuid,
  p_new_status text
)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_current_status text;
  v_next_status text := lower(coalesce(p_new_status, ''));
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if v_next_status not in ('accepted', 'rejected', 'preparing', 'ready') then
    raise exception 'Unsupported restaurant order status' using errcode = '22023';
  end if;

  select o.order_status
    into v_current_status
  from public.fr_food_orders o
  join public.fr_restaurants r on r.id = o.restaurant_id
  where o.id = p_order_id
    and r.owner_id = auth.uid()
    and r.approval_status = 'approved'
  for update of o;

  if not found then
    raise exception 'Order not found for this approved restaurant' using errcode = 'P0002';
  end if;

  if not (
    (v_current_status = 'placed' and v_next_status in ('accepted', 'rejected'))
    or (v_current_status = 'accepted' and v_next_status = 'preparing')
    or (v_current_status = 'preparing' and v_next_status = 'ready')
  ) then
    raise exception 'Invalid order status transition: % -> %', v_current_status, v_next_status
      using errcode = '22023';
  end if;

  update public.fr_food_orders
     set order_status = v_next_status
   where id = p_order_id;

  -- Existing notification and reward triggers remain responsible for their current events.
  return v_next_status;
end;
$function$;

revoke all on function public.fr_restaurant_set_order_status(uuid, text) from public;
revoke all on function public.fr_restaurant_set_order_status(uuid, text) from anon;
grant execute on function public.fr_restaurant_set_order_status(uuid, text) to authenticated;

create or replace function public.fr_restaurant_set_accepting_orders(
  p_accepting boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_updated boolean;
  v_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  update public.fr_restaurants
     set accepting_orders = p_accepting
   where owner_id = auth.uid()
     and approval_status = 'approved';

  get diagnostics v_count = row_count;
  if v_count = 0 then
    raise exception 'No approved restaurant found for this account' using errcode = 'P0002';
  end if;

  return p_accepting;
end;
$function$;

revoke all on function public.fr_restaurant_set_accepting_orders(boolean) from public;
revoke all on function public.fr_restaurant_set_accepting_orders(boolean) from anon;
grant execute on function public.fr_restaurant_set_accepting_orders(boolean) to authenticated;
