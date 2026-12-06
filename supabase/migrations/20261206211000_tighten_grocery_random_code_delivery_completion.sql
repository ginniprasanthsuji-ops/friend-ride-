-- Tighten Grocery random-code verification so only the assigned courier can complete it,
-- and only while the matching market order is actually out for delivery.
create or replace function public.fr_partner_verify_service_completion_code(
  p_service_type text,p_booking_id uuid,p_code text
) returns boolean language plpgsql security definer set search_path=''
as $function$
declare
 v_uid uuid:=auth.uid(); v_type text:=upper(trim(coalesce(p_service_type,'')));
 v_row public.fr_service_completion_codes%rowtype; v_rows integer:=0;
begin
 if v_uid is null then raise exception 'Partner login required'; end if;
 if p_booking_id is null or coalesce(p_code,'') !~ '^[0-9]{6}$' then return false; end if;
 if v_type='PARCEL' then return public.fr_driver_verify_parcel_delivery_otp(p_booking_id,p_code); end if;
 select * into v_row from public.fr_service_completion_codes where service_type=v_type and booking_id=p_booking_id for update;
 if not found or v_row.verified_at is not null or v_row.expires_at<now() or v_row.attempts>=v_row.max_attempts then return false; end if;
 if v_row.code_hash<>extensions.digest(convert_to(p_code,'UTF8'),'sha256') then
  update public.fr_service_completion_codes set attempts=attempts+1,updated_at=now() where id=v_row.id; return false;
 end if;
 case v_type
  when 'RIDE' then
   update public.fr_service_completion_codes set verified_at=now(),updated_at=now() where id=v_row.id;
   perform public.fr_driver_complete_ride(p_booking_id); v_rows:=1;
  when 'FOOD' then
   update public.fr_food_deliveries set delivery_status='delivered',delivered_at=now()
    where order_id=p_booking_id and delivery_partner_id=v_uid and lower(delivery_status) in ('assigned','picked_up','out_for_delivery','on_the_way');
   get diagnostics v_rows=row_count;
   if v_rows>0 then update public.fr_food_orders set order_status='delivered' where id=p_booking_id; end if;
  when 'GOODS' then
   update public.fr_goods_orders set status='delivered',delivered_at=now(),updated_at=now()
    where id=p_booking_id and driver_id=v_uid and lower(status)='out_for_delivery';
   get diagnostics v_rows=row_count;
  when 'CYCLE' then
   update public.fr_cycle_delivery_orders set status='Delivered',delivered_at=now(),updated_at=now()
    where id=p_booking_id and partner_user_id=v_uid and lower(status) in ('on the way','on_the_way');
   get diagnostics v_rows=row_count;
  when 'GROCERY' then
   update public.fr_market_delivery_assignments a
    set status='delivered',delivered_at=now(),updated_at=now()
    where a.order_id=p_booking_id and a.driver_id=v_uid and a.status='out_for_delivery'
      and exists(select 1 from public.fr_market_orders m where m.id=a.order_id and lower(m.status) in ('out_for_delivery','on_the_way'));
   get diagnostics v_rows=row_count;
   if v_rows>0 then update public.fr_market_orders set status='delivered',updated_at=now() where id=p_booking_id; end if;
  when 'SHOP' then
   update public.shop_delivery_assignments set status='delivered',delivered_at=now()
    where order_id=p_booking_id and driver_id=v_uid and lower(status) in ('assigned','accepted','picked_up','out_for_delivery','on_the_way');
   get diagnostics v_rows=row_count;
   if v_rows>0 then update public.shop_orders set order_status='delivered' where id=p_booking_id; end if;
  when 'LAUNDRY' then
   update public.fr_service_bookings set status='completed',updated_at=now()
    where id=p_booking_id and assigned_provider_id=v_uid
     and (lower(coalesce(service_type,'')) like '%laundry%' or lower(coalesce(category,'')) like '%laundry%')
     and lower(status) in ('assigned','accepted','in_progress','ready_for_delivery','out_for_delivery');
   get diagnostics v_rows=row_count;
  when 'SERVICE' then
   update public.fr_service_bookings set status='completed',updated_at=now()
    where id=p_booking_id and assigned_provider_id=v_uid and lower(status) in ('assigned','accepted','in_progress','in progress');
   get diagnostics v_rows=row_count;
  when 'ERS_RRS' then
   update public.fr_phase13d_ers_rrs_bookings set status='completed',updated_at=now()
    where id=p_booking_id and driver_id=v_uid and lower(status)='assigned';
   get diagnostics v_rows=row_count;
  when 'STATION' then
   update public.fr_station_bookings b set booking_status='completed'
    where b.id=p_booking_id and lower(b.booking_status) in ('assigned','accepted','confirmed','booked')
     and exists(select 1 from public.fr_station_rides s where s.id=b.ride_id and s.driver_id=v_uid);
   get diagnostics v_rows=row_count;
 end case;
 if v_rows=0 then return false; end if;
 update public.fr_service_completion_codes set verified_at=now(),updated_at=now() where id=v_row.id;
 return true;
end;
$function$;
revoke all on function public.fr_partner_verify_service_completion_code(text,uuid,text) from public,anon;
grant execute on function public.fr_partner_verify_service_completion_code(text,uuid,text) to authenticated;