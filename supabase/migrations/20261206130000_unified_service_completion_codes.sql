-- FRIEND RIDE unified customer-to-partner completion code workflow.
-- Codes are generated server-side, stored as SHA-256 hashes, and verified only by the assigned provider.
create table if not exists public.fr_service_completion_codes (
  id uuid primary key default gen_random_uuid(),
  service_type text not null,
  booking_id uuid not null,
  customer_user_id uuid not null,
  code_hash bytea not null,
  code_value text,
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  attempts integer not null default 0 check (attempts >= 0),
  max_attempts integer not null default 5 check (max_attempts between 1 and 10),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fr_service_completion_codes_booking_unique unique(service_type, booking_id),
  constraint fr_service_completion_codes_hash_unique unique(code_hash),
  constraint fr_service_completion_codes_service_check check (service_type in ('RIDE','FOOD','GOODS','CYCLE','GROCERY','SHOP','LAUNDRY','SERVICE','ERS_RRS','STATION'))
);
alter table public.fr_service_completion_codes add column if not exists code_value text;
create index if not exists fr_service_completion_codes_customer_idx
  on public.fr_service_completion_codes(customer_user_id, created_at desc);
alter table public.fr_service_completion_codes enable row level security;
revoke all on public.fr_service_completion_codes from public, anon, authenticated;
grant all on public.fr_service_completion_codes to service_role;

create or replace function public.fr_customer_issue_service_completion_code(
  p_service_type text,
  p_booking_id uuid
) returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_type text := upper(trim(coalesce(p_service_type,'')));
  v_code text;
  v_bytes bytea;
  v_existing public.fr_service_completion_codes%rowtype;
  v_customer uuid;
  v_attempt integer;
begin
  if v_uid is null then raise exception 'Customer login required'; end if;
  if p_booking_id is null then raise exception 'Booking id is required'; end if;

  if v_type = 'PARCEL' then
    if not exists(select 1 from public.fr_parcel_orders p where p.id=p_booking_id and p.customer_id=v_uid) then
      raise exception 'Booking not found for this customer';
    end if;
    return public.fr_customer_get_parcel_delivery_otp(p_booking_id);
  end if;

  if v_type not in ('RIDE','FOOD','GOODS','CYCLE','GROCERY','SHOP','LAUNDRY','SERVICE','ERS_RRS','STATION') then
    raise exception 'Unsupported completion code service';
  end if;

  case v_type
    when 'RIDE' then select r.customer_id into v_customer from public.rides r where r.id=p_booking_id and lower(r.status) not in ('completed','cancelled','rejected');
    when 'FOOD' then select o.customer_id into v_customer from public.fr_food_orders o where o.id=p_booking_id and lower(o.order_status) not in ('delivered','completed','cancelled');
    when 'GOODS' then select o.customer_id into v_customer from public.fr_goods_orders o where o.id=p_booking_id and lower(o.status) not in ('delivered','completed','cancelled');
    when 'CYCLE' then select o.customer_user_id into v_customer from public.fr_cycle_delivery_orders o where o.id=p_booking_id and lower(o.status) not in ('delivered','completed','cancelled');
    when 'GROCERY' then select o.customer_id into v_customer from public.fr_market_orders o where o.id=p_booking_id and lower(o.status) not in ('delivered','completed','cancelled');
    when 'SHOP' then select o.customer_id into v_customer from public.shop_orders o where o.id=p_booking_id and lower(coalesce(o.order_status,'')) not in ('delivered','completed','cancelled');
    when 'LAUNDRY' then select b.customer_id into v_customer from public.fr_service_bookings b where b.id=p_booking_id and (lower(coalesce(b.service_type,'')) like '%laundry%' or lower(coalesce(b.category,'')) like '%laundry%') and lower(b.status) not in ('completed','cancelled');
    when 'SERVICE' then select b.customer_id into v_customer from public.fr_service_bookings b where b.id=p_booking_id and lower(b.status) not in ('completed','cancelled');
    when 'ERS_RRS' then select b.customer_id into v_customer from public.fr_phase13d_ers_rrs_bookings b where b.id=p_booking_id and lower(b.status) not in ('completed','cancelled');
    when 'STATION' then select b.passenger_id into v_customer from public.fr_station_bookings b where b.id=p_booking_id and lower(b.booking_status) not in ('completed','cancelled');
  end case;
  if v_customer is null or v_customer <> v_uid then raise exception 'Booking not found for this customer'; end if;

  select * into v_existing from public.fr_service_completion_codes
   where service_type=v_type and booking_id=p_booking_id for update;
  if found and v_existing.verified_at is not null then raise exception 'This booking is already completed'; end if;
  if found and v_existing.expires_at > now() and v_existing.code_value is not null then
    return v_existing.code_value;
  end if;

  for v_attempt in 1..10 loop
    v_bytes := extensions.gen_random_bytes(4);
    v_code := lpad(((get_byte(v_bytes,0)::bigint*16777216 +
      get_byte(v_bytes,1)::bigint*65536 +
      get_byte(v_bytes,2)::bigint*256 +
      get_byte(v_bytes,3)::bigint) % 1000000)::text,6,'0');
    begin
      insert into public.fr_service_completion_codes
        (service_type,booking_id,customer_user_id,code_hash,code_value,issued_at,expires_at,attempts,verified_at,updated_at)
      values
        (v_type,p_booking_id,v_uid,extensions.digest(convert_to(v_code,'UTF8'),'sha256'),v_code,now(),now()+interval '7 days',0,null,now())
      on conflict (service_type,booking_id) do update set
        customer_user_id=excluded.customer_user_id,
        code_hash=excluded.code_hash,
        code_value=excluded.code_value,
        issued_at=excluded.issued_at,
        expires_at=excluded.expires_at,
        attempts=0,
        verified_at=null,
        updated_at=now();
      return v_code;
    exception when unique_violation then
      if v_attempt = 10 then raise exception 'Could not generate a unique completion code. Please retry.'; end if;
    end;
  end loop;
  raise exception 'Could not issue completion code';
end;
$function$;

create or replace function public.fr_partner_verify_service_completion_code(
  p_service_type text,
  p_booking_id uuid,
  p_code text
) returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_type text := upper(trim(coalesce(p_service_type,'')));
  v_row public.fr_service_completion_codes%rowtype;
  v_rows integer := 0;
begin
  if v_uid is null then raise exception 'Partner login required'; end if;
  if p_booking_id is null or coalesce(p_code,'') !~ '^[0-9]{6}$' then return false; end if;
  if v_type='PARCEL' then return public.fr_driver_verify_parcel_delivery_otp(p_booking_id,p_code); end if;

  select * into v_row from public.fr_service_completion_codes
   where service_type=v_type and booking_id=p_booking_id for update;
  if not found or v_row.verified_at is not null or v_row.expires_at < now() or v_row.attempts >= v_row.max_attempts then
    return false;
  end if;
  if v_row.code_hash <> extensions.digest(convert_to(p_code,'UTF8'),'sha256') then
    update public.fr_service_completion_codes set attempts=attempts+1,updated_at=now()
     where id=v_row.id;
    return false;
  end if;

  case v_type
    when 'RIDE' then
      update public.rides set status='completed',completed_at=now(),updated_at=now()
       where id=p_booking_id and driver_id=v_uid and lower(status)='ongoing';
    when 'FOOD' then
      update public.fr_food_deliveries set delivery_status='delivered',delivered_at=now()
       where order_id=p_booking_id and delivery_partner_id=v_uid and lower(delivery_status) in ('assigned','picked_up','out_for_delivery','on_the_way');
      get diagnostics v_rows = row_count;
      if v_rows > 0 then update public.fr_food_orders set order_status='delivered' where id=p_booking_id; end if;
    when 'GOODS' then
      update public.fr_goods_orders set status='delivered',delivered_at=now(),updated_at=now()
       where id=p_booking_id and driver_id=v_uid and lower(status)='out_for_delivery';
    when 'CYCLE' then
      update public.fr_cycle_delivery_orders set status='Delivered',delivered_at=now(),updated_at=now()
       where id=p_booking_id and partner_user_id=v_uid and lower(status) in ('on the way','on_the_way');
    when 'GROCERY' then
      update public.fr_market_orders set status='delivered',updated_at=now()
       where id=p_booking_id and partner_id=v_uid and lower(status) in ('accepted','ready','out_for_delivery','on_the_way');
    when 'SHOP' then
      update public.shop_delivery_assignments set status='delivered',delivered_at=now()
       where order_id=p_booking_id and driver_id=v_uid and lower(status) in ('assigned','accepted','picked_up','out_for_delivery','on_the_way');
      get diagnostics v_rows = row_count;
      if v_rows > 0 then update public.shop_orders set order_status='delivered' where id=p_booking_id; end if;
    when 'LAUNDRY' then
      update public.fr_service_bookings set status='completed',updated_at=now()
       where id=p_booking_id and assigned_provider_id=v_uid
         and (lower(coalesce(service_type,'')) like '%laundry%' or lower(coalesce(category,'')) like '%laundry%')
         and lower(status) in ('assigned','accepted','in_progress','ready_for_delivery','out_for_delivery');
    when 'SERVICE' then
      update public.fr_service_bookings set status='completed',updated_at=now()
       where id=p_booking_id and assigned_provider_id=v_uid
         and lower(status) in ('assigned','accepted','in_progress','in progress');
    when 'ERS_RRS' then
      update public.fr_phase13d_ers_rrs_bookings set status='completed',updated_at=now()
       where id=p_booking_id and driver_id=v_uid and lower(status)='assigned';
    when 'STATION' then
      update public.fr_station_bookings b set booking_status='completed'
       where b.id=p_booking_id and lower(b.booking_status)='assigned'
         and exists(select 1 from public.rides r where r.id=b.ride_id and r.driver_id=v_uid and lower(r.status)='ongoing');
      get diagnostics v_rows = row_count;
      if v_rows > 0 then
        update public.rides r set status='completed',completed_at=now(),updated_at=now()
         where r.id=(select b.ride_id from public.fr_station_bookings b where b.id=p_booking_id) and r.driver_id=v_uid and lower(r.status)='ongoing';
      end if;
  end case;

  get diagnostics v_rows = row_count;
  if v_rows = 0 then return false; end if;
  update public.fr_service_completion_codes set verified_at=now(),updated_at=now() where id=v_row.id;
  return true;
end;
$function$;

revoke all on function public.fr_customer_issue_service_completion_code(text,uuid) from public, anon;
revoke all on function public.fr_partner_verify_service_completion_code(text,uuid,text) from public, anon;
grant execute on function public.fr_customer_issue_service_completion_code(text,uuid) to authenticated;
grant execute on function public.fr_partner_verify_service_completion_code(text,uuid,text) to authenticated;
