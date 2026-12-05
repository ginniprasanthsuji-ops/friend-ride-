-- FRIEND RIDE unified Delivery Partner Portal foundation.
-- Adds partner work slots and a secure assigned-job feed without changing source workflows.
create table if not exists public.fr_delivery_partner_slots (
  id uuid primary key default gen_random_uuid(),
  partner_user_id uuid not null references auth.users(id) on delete cascade,
  work_date date not null,
  slot_key text not null check (length(trim(slot_key)) between 1 and 40),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint fr_delivery_partner_slots_valid_window check (ends_at > starts_at),
  constraint fr_delivery_partner_slots_unique unique (partner_user_id, work_date, slot_key)
);
create index if not exists fr_delivery_partner_slots_partner_date_idx
  on public.fr_delivery_partner_slots(partner_user_id, work_date, starts_at);
alter table public.fr_delivery_partner_slots enable row level security;
drop policy if exists fr_delivery_partner_slots_select_own on public.fr_delivery_partner_slots;
create policy fr_delivery_partner_slots_select_own on public.fr_delivery_partner_slots
 for select to authenticated using (partner_user_id = (select auth.uid()));
revoke all on public.fr_delivery_partner_slots from anon, authenticated;
grant select on public.fr_delivery_partner_slots to authenticated;

create or replace function public.fr_delivery_partner_portal_save_slots(p_work_date date, p_slots jsonb)
returns integer language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_count integer;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.profiles p where p.id=v_uid and (
    (p.role='driver' and p.driver_approval_status='approved') or
    (p.role='partner' and p.partner_approval_status='approved'
      and lower(coalesce(p.partner_category,'')) ~ '(delivery|courier|food|goods|parcel|cycle|ride)')
  )) then raise exception 'Approved delivery/ride partner required'; end if;
  if p_work_date < current_date or p_work_date > current_date + 30 then raise exception 'Choose a date within the next 30 days'; end if;
  if jsonb_typeof(p_slots) <> 'array' or jsonb_array_length(p_slots)>10 then raise exception 'Select up to 10 slots'; end if;
  if exists (select 1 from jsonb_to_recordset(p_slots) as x(slot_key text, starts_at timestamptz, ends_at timestamptz)
    where x.slot_key is null or x.starts_at is null or x.ends_at is null or x.ends_at<=x.starts_at
      or (x.starts_at at time zone 'Asia/Kolkata')::date<>p_work_date
      or (x.ends_at at time zone 'Asia/Kolkata')::date not in (p_work_date,p_work_date+1))
    then raise exception 'Invalid slot time window'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text||p_work_date::text,0));
  delete from public.fr_delivery_partner_slots where partner_user_id=v_uid and work_date=p_work_date;
  insert into public.fr_delivery_partner_slots(partner_user_id,work_date,slot_key,starts_at,ends_at)
  select v_uid,p_work_date,x.slot_key,x.starts_at,x.ends_at
  from jsonb_to_recordset(p_slots) as x(slot_key text,starts_at timestamptz,ends_at timestamptz);
  get diagnostics v_count=row_count; return v_count;
end; $$;
revoke all on function public.fr_delivery_partner_portal_save_slots(date,jsonb) from public,anon;
grant execute on function public.fr_delivery_partner_portal_save_slots(date,jsonb) to authenticated;

create or replace function public.fr_delivery_partner_portal_list_jobs()
returns table(source_type text,source_id uuid,reference_code text,status text,pickup_label text,drop_label text,
  scheduled_at timestamptz,created_at timestamptz,amount numeric,vehicle_type text)
language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid:=auth.uid();
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.profiles p where p.id=v_uid and (
    (p.role='driver' and p.driver_approval_status='approved') or
    (p.role='partner' and p.partner_approval_status='approved'
      and lower(coalesce(p.partner_category,'')) ~ '(delivery|courier|food|goods|parcel|cycle|ride)')
  )) then raise exception 'Approved delivery/ride partner required'; end if;
  return query
  select 'SHOP'::text,o.id,o.order_number,coalesce(a.status,o.order_status),s.address,o.delivery_address,
    null::timestamptz,o.created_at,o.total_amount,null::text
  from public.shop_delivery_assignments a join public.shop_orders o on o.id=a.order_id
  left join public.shops s on s.id=o.shop_id where a.driver_id=v_uid and coalesce(a.status,'') not in ('cancelled','rejected')
  union all
  select 'FOOD',o.id,o.order_number::text,d.delivery_status,r.address,o.delivery_address,d.pickup_at,o.created_at,o.delivery_fee,null::text
  from public.fr_food_deliveries d join public.fr_food_orders o on o.id=d.order_id
  left join public.fr_restaurants r on r.id=o.restaurant_id where d.delivery_partner_id=v_uid
  union all
  select 'PARCEL',p.id,p.tracking_id,p.status,p.pickup_address,p.delivery_address,null::timestamptz,p.created_at,p.estimated_charge,null::text
  from public.fr_parcel_orders p where p.driver_id=v_uid
  union all
  select 'CYCLE',c.id,c.order_code,c.status,c.pickup_address,c.drop_address,c.scheduled_at,c.created_at,
    coalesce(c.actual_charge,c.estimated_charge),'Cycle' from public.fr_cycle_delivery_orders c where c.partner_user_id=v_uid
  union all
  select 'RIDE',r.id,r.id::text,r.status,coalesce(r.pickup_text,r.pickup),coalesce(r.drop_text,r.drop),null::timestamptz,
    r.created_at,coalesce(r.agreed_fare,r.fare_offer),r.vehicle_type from public.rides r where r.driver_id=v_uid
  union all
  select 'ERS_RRS',s.id,s.id::text,s.status,s.from_label,s.to_label,s.departure_at,s.created_at,s.fare,s.ride_kind
  from public.fr_station_rides s where s.driver_id=v_uid
  order by 8 desc;
end; $$;
revoke all on function public.fr_delivery_partner_portal_list_jobs() from public,anon;
grant execute on function public.fr_delivery_partner_portal_list_jobs() to authenticated;
