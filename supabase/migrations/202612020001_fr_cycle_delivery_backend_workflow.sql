-- FRIEND RIDE Cycle Delivery backend workflow migration.
-- Cycle Delivery backend schema + guarded partner workflow RPCs.
-- Review against existing auth/profile/order schema before execution.

create table if not exists public.fr_cycle_delivery_partner_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 100),
  phone text not null check (phone ~ '^[0-9]{10}$'),
  cycle_type text not null check (cycle_type in ('Pedal Cycle','Electric Cycle')),
  service_radius_km integer not null default 5 check (service_radius_km between 1 and 50),
  service_area text not null,
  availability text not null default 'Offline' check (availability in ('Offline','Online')),
  verification_status text not null default 'Pending' check (verification_status in ('Pending','Approved','Rejected','Suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.fr_cycle_delivery_orders (
  id uuid primary key default gen_random_uuid(),
  order_code text unique not null default ('CD' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10))),
  customer_user_id uuid not null references auth.users(id) on delete cascade,
  partner_user_id uuid references auth.users(id) on delete set null,
  service_type text not null check (service_type in ('Grocery','Food','Parcel','Medicine','Shopping','Documents','Others')),
  pickup_address text not null,
  drop_address text not null,
  item_details text not null check (length(trim(item_details)) between 1 and 500),
  quantity integer not null default 1 check (quantity between 1 and 100),
  approximate_weight text,
  handling text not null default 'Normal' check (handling in ('Normal','Fragile','Keep upright','Urgent')),
  receiver_name text not null,
  receiver_phone text not null check (receiver_phone ~ '^[0-9]{10}$'),
  delivery_instructions text,
  partner_selection text not null default 'everyone' check (partner_selection in ('everyone','registered')),
  preferred_partner_user_id uuid references auth.users(id) on delete set null,
  scheduled_at timestamptz,
  status text not null default 'Pending' check (status in ('Pending','Accepted','Pickup Completed','On the Way','Delivered','Cancelled')),
  estimated_charge numeric(10,2) check (estimated_charge is null or estimated_charge >= 0),
  actual_charge numeric(10,2) check (actual_charge is null or actual_charge >= 0),
  accepted_at timestamptz,
  pickup_completed_at timestamptz,
  on_the_way_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists fr_cycle_delivery_orders_customer_idx
  on public.fr_cycle_delivery_orders(customer_user_id, created_at desc);
create index if not exists fr_cycle_delivery_orders_partner_status_idx
  on public.fr_cycle_delivery_orders(partner_user_id, status, created_at desc);
create index if not exists fr_cycle_delivery_orders_available_idx
  on public.fr_cycle_delivery_orders(status, scheduled_at, created_at);

alter table public.fr_cycle_delivery_partner_profiles enable row level security;
alter table public.fr_cycle_delivery_orders enable row level security;

-- Partner can edit own profile fields, but verification is admin-controlled.
drop policy if exists fr_cycle_partner_profile_select_own on public.fr_cycle_delivery_partner_profiles;
create policy fr_cycle_partner_profile_select_own
on public.fr_cycle_delivery_partner_profiles for select to authenticated
using (user_id = auth.uid());

drop policy if exists fr_cycle_partner_profile_insert_own_pending on public.fr_cycle_delivery_partner_profiles;
create policy fr_cycle_partner_profile_insert_own_pending
on public.fr_cycle_delivery_partner_profiles for insert to authenticated
with check (user_id = auth.uid() and verification_status = 'Pending' and availability = 'Offline'
  and exists (
    select 1 from public.profiles u
    where u.id = auth.uid() and u.role = 'partner'
      and lower(trim(coalesce(u.partner_category,''))) in ('cycle delivery','cycle_delivery','cycle_delivery_partner')
      and u.partner_approval_status = 'pending'
  ));

-- Orders visible only to the customer, assigned partner, or approved online partners
-- for eligible pending orders. No direct update policy: mutations go through RPC.
drop policy if exists fr_cycle_order_select_customer_partner_or_available on public.fr_cycle_delivery_orders;
create policy fr_cycle_order_select_customer_partner_or_available
on public.fr_cycle_delivery_orders for select to authenticated
using (
  customer_user_id = auth.uid()
  or partner_user_id = auth.uid()
);

-- Available-order discovery returns only non-sensitive summary fields.
-- Full addresses and receiver details become visible only after atomic acceptance.
create or replace function public.fr_cycle_delivery_list_available_orders()
returns table (
  id uuid,
  order_code text,
  service_type text,
  scheduled_at timestamptz,
  created_at timestamptz
)
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists (
    select 1 from public.fr_cycle_delivery_partner_profiles p
    where p.user_id = auth.uid()
      and p.verification_status = 'Approved'
      and p.availability = 'Online'
      and exists (select 1 from public.profiles u where u.id = p.user_id and u.role = 'partner' and u.partner_approval_status = 'approved'
        and lower(trim(coalesce(u.partner_category,''))) in ('cycle delivery','cycle_delivery','cycle_delivery_partner'))
      and exists (select 1 from public.profiles u where u.id = p.user_id and u.role = 'partner' and u.partner_approval_status = 'approved'
        and lower(trim(coalesce(u.partner_category,''))) in ('cycle delivery','cycle_delivery','cycle_delivery_partner'))
  ) then raise exception 'Approved online cycle partner required'; end if;

  return query
  select o.id, o.order_code, o.service_type, o.scheduled_at, o.created_at
  from public.fr_cycle_delivery_orders o
  where o.status = 'Pending'
    and o.partner_user_id is null
    and (o.preferred_partner_user_id is null or o.preferred_partner_user_id = auth.uid())
  order by o.scheduled_at nulls last, o.created_at;
end;
$$;

drop policy if exists fr_cycle_order_insert_customer_pending on public.fr_cycle_delivery_orders;
create policy fr_cycle_order_insert_customer_pending
on public.fr_cycle_delivery_orders for insert to authenticated
with check (
  customer_user_id = auth.uid()
  and partner_user_id is null
  and status = 'Pending'
  and accepted_at is null
  and pickup_completed_at is null
  and on_the_way_at is null
  and delivered_at is null
  and actual_charge is null
  and estimated_charge is null
  and preferred_partner_user_id is null
  and partner_selection = 'everyone'
  and exists (select 1 from public.profiles c where c.id = auth.uid() and c.role = 'customer')
  and (scheduled_at is null or scheduled_at >= now())
);

create or replace function public.fr_cycle_delivery_set_availability(p_online boolean)
returns public.fr_cycle_delivery_partner_profiles
language plpgsql security definer set search_path = ''
as $$
declare v_profile public.fr_cycle_delivery_partner_profiles;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.fr_cycle_delivery_partner_profiles
  set availability = case
        when p_online and verification_status = 'Approved' then 'Online'
        when not p_online then 'Offline'
        else availability
      end,
      updated_at = now()
  where user_id = auth.uid()
  returning * into v_profile;
  if v_profile.user_id is null then raise exception 'Cycle partner profile not found'; end if;
  if p_online and (v_profile.verification_status <> 'Approved' or not exists (
    select 1 from public.profiles u where u.id = auth.uid() and u.role = 'partner'
      and u.partner_approval_status = 'approved'
      and lower(trim(coalesce(u.partner_category,''))) in ('cycle delivery','cycle_delivery','cycle_delivery_partner')
  )) then
    raise exception 'Partner approval required before going online';
  end if;
  return v_profile;
end;
$$;

create or replace function public.fr_cycle_delivery_accept_order(p_order_id uuid)
returns public.fr_cycle_delivery_orders
language plpgsql security definer set search_path = ''
as $$
declare v_order public.fr_cycle_delivery_orders;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists (
    select 1 from public.fr_cycle_delivery_partner_profiles p
    where p.user_id = auth.uid()
      and p.verification_status = 'Approved'
      and p.availability = 'Online'
      and exists (select 1 from public.profiles u where u.id = p.user_id and u.role = 'partner' and u.partner_approval_status = 'approved'
        and lower(trim(coalesce(u.partner_category,''))) in ('cycle delivery','cycle_delivery','cycle_delivery_partner'))
  ) then raise exception 'Approved online cycle partner required'; end if;

  update public.fr_cycle_delivery_orders
  set partner_user_id = auth.uid(), status = 'Accepted', accepted_at = now(), updated_at = now()
  where id = p_order_id and status = 'Pending' and partner_user_id is null
    and (preferred_partner_user_id is null or preferred_partner_user_id = auth.uid())
  returning * into v_order;
  if v_order.id is null then raise exception 'Order unavailable or already accepted'; end if;
  return v_order;
end;
$$;

create or replace function public.fr_cycle_delivery_cancel_order(p_order_id uuid)
returns public.fr_cycle_delivery_orders
language plpgsql security definer set search_path = ''
as $$
declare v_order public.fr_cycle_delivery_orders;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.fr_cycle_delivery_orders
  set status = 'Cancelled', updated_at = now()
  where id = p_order_id
    and customer_user_id = auth.uid()
    and status = 'Pending'
    and partner_user_id is null
  returning * into v_order;
  if v_order.id is null then
    raise exception 'Only your unassigned pending order can be cancelled';
  end if;
  return v_order;
end;
$$;

create or replace function public.fr_cycle_delivery_update_status(p_order_id uuid, p_next_status text)
returns public.fr_cycle_delivery_orders
language plpgsql security definer set search_path = ''
as $$
declare v_order public.fr_cycle_delivery_orders;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_next_status not in ('Pickup Completed','On the Way','Delivered') then
    raise exception 'Unsupported status';
  end if;
  update public.fr_cycle_delivery_orders
  set status = p_next_status,
      pickup_completed_at = case when p_next_status = 'Pickup Completed' then now() else pickup_completed_at end,
      on_the_way_at = case when p_next_status = 'On the Way' then now() else on_the_way_at end,
      delivered_at = case when p_next_status = 'Delivered' then now() else delivered_at end,
      updated_at = now()
  where id = p_order_id
    and partner_user_id = auth.uid()
    and (
      (status = 'Accepted' and p_next_status = 'Pickup Completed')
      or (status = 'Pickup Completed' and p_next_status = 'On the Way')
      or (status = 'On the Way' and p_next_status = 'Delivered')
    )
  returning * into v_order;
  if v_order.id is null then raise exception 'Invalid order status transition or not assigned to current partner'; end if;
  return v_order;
end;
$$;

revoke all on function public.fr_cycle_delivery_set_availability(boolean) from public, anon;
revoke all on function public.fr_cycle_delivery_list_available_orders() from public, anon;
revoke all on function public.fr_cycle_delivery_accept_order(uuid) from public, anon;
revoke all on function public.fr_cycle_delivery_update_status(uuid,text) from public, anon;
revoke all on function public.fr_cycle_delivery_cancel_order(uuid) from public, anon;
grant execute on function public.fr_cycle_delivery_set_availability(boolean) to authenticated;
grant execute on function public.fr_cycle_delivery_list_available_orders() to authenticated;
grant execute on function public.fr_cycle_delivery_accept_order(uuid) to authenticated;
grant execute on function public.fr_cycle_delivery_update_status(uuid,text) to authenticated;
grant execute on function public.fr_cycle_delivery_cancel_order(uuid) to authenticated;

-- Admin review uses the established FRIEND RIDE admin allow-list.
create or replace function public.fr_admin_review_cycle_delivery_partner(
  p_partner_user_id uuid,
  p_decision text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_friend_ride_admin() then
    raise exception 'Admin access required';
  end if;
  if p_decision not in ('approved','rejected','revoked','pending') then
    raise exception 'Invalid Cycle Delivery partner decision';
  end if;
  update public.profiles
     set partner_approval_status = p_decision
   where id = p_partner_user_id
     and role = 'partner'
     and lower(trim(coalesce(partner_category,''))) in ('cycle delivery','cycle_delivery','cycle_delivery_partner');
  if not found then raise exception 'Cycle Delivery partner profile not found'; end if;
  update public.fr_cycle_delivery_partner_profiles
     set verification_status = case p_decision
       when 'approved' then 'Approved'
       when 'rejected' then 'Rejected'
       when 'revoked' then 'Suspended'
       else 'Pending'
     end,
     availability = case when p_decision = 'approved' then availability else 'Offline' end,
     updated_at = now()
   where user_id = p_partner_user_id;
  if not found then raise exception 'Cycle Delivery partner application not found'; end if;
  return true;
end;
$$;

revoke all on function public.fr_admin_review_cycle_delivery_partner(uuid,text) from public, anon;
grant execute on function public.fr_admin_review_cycle_delivery_partner(uuid,text) to authenticated;

