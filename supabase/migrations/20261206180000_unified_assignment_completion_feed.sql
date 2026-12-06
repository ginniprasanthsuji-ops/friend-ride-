-- Expand the unified dispatch feed and map station completion codes to passenger bookings.
create or replace function public.fr_delivery_partner_portal_list_jobs()
returns table(source_type text,source_id uuid,reference_code text,status text,pickup_label text,drop_label text,
  scheduled_at timestamptz,created_at timestamptz,amount numeric,vehicle_type text)
language plpgsql security definer set search_path = ''
as $jobs$
declare v_uid uuid:=auth.uid();
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.profiles p where p.id=v_uid and (
    (p.role='driver' and p.driver_approval_status='approved') or
    (p.role='partner' and p.partner_approval_status='approved'
      and lower(coalesce(p.partner_category,'')) ~ '(delivery|courier|food|goods|parcel|cycle|ride|laundry|home|service|shop|grocery|market|store)')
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
  union all
  select 'GOODS',g.id,g.tracking_id,g.status,g.pickup_address,g.delivery_address,null::timestamptz,g.created_at,g.estimated_charge,null::text
  from public.fr_goods_orders g where g.driver_id=v_uid
  union all
  select 'GROCERY',m.id,m.order_number,m.status,null::text,m.delivery_address,null::timestamptz,m.created_at,coalesce(m.total_amount_paise,0)::numeric/100,null::text
  from public.fr_market_orders m where m.partner_id=v_uid
  union all
  select 'LAUNDRY',b.id,b.id::text,b.status,b.pickup_address,'Laundry service',null::timestamptz,b.created_at,coalesce(b.final_amount,b.quoted_amount),b.service_type
  from public.fr_service_bookings b where b.assigned_provider_id=v_uid and lower(coalesce(b.service_type,''))='laundry'
  union all
  select 'SERVICE',b.id,b.id::text,b.status,b.pickup_address,coalesce(b.subcategory,b.category,'Service location'),null::timestamptz,b.created_at,coalesce(b.final_amount,b.quoted_amount),b.service_type
  from public.fr_service_bookings b where b.assigned_provider_id=v_uid and lower(coalesce(b.service_type,''))<>'laundry'
  union all
  select 'STATION',b.id,s.id::text,b.booking_status,s.from_label,s.to_label,s.departure_at,b.created_at,s.fare,s.ride_kind
  from public.fr_station_bookings b join public.fr_station_rides s on s.id=b.ride_id
  where s.driver_id=v_uid and lower(coalesce(b.booking_status,'')) not in ('cancelled','rejected')
  union all
  select 'ERS_RRS',b.id,b.id::text,b.status,b.pickup_text,b.drop_text,null::timestamptz,b.created_at,b.fare_offer,b.ride_kind
  from public.fr_phase13d_ers_rrs_bookings b where b.driver_id=v_uid
  order by 8 desc;
end; $jobs$;

revoke all on function public.fr_delivery_partner_portal_list_jobs() from public,anon;
grant execute on function public.fr_delivery_partner_portal_list_jobs() to authenticated;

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
       where b.id=p_booking_id and lower(b.booking_status) in ('assigned','accepted','confirmed','booked')
         and exists(select 1 from public.fr_station_rides s where s.id=b.ride_id and s.driver_id=v_uid);
  end case;

  get diagnostics v_rows = row_count;
  if v_rows = 0 then return false; end if;
  update public.fr_service_completion_codes set verified_at=now(),updated_at=now() where id=v_row.id;
  return true;
end;
$function$;

