-- Courier records the delivery fee at handover; random completion code is accepted only after collection.
alter table public.fr_market_orders
 add column if not exists delivery_fee_payment_method text,
 add column if not exists delivery_fee_payment_reference text;
alter table public.fr_market_orders drop constraint if exists fr_market_orders_delivery_fee_payment_method_check;
alter table public.fr_market_orders add constraint fr_market_orders_delivery_fee_payment_method_check
 check (delivery_fee_payment_method is null or delivery_fee_payment_method in ('cash','upi'));

create or replace function public.fr_partner_collect_market_delivery_fee(p_order_id uuid,p_method text,p_reference text default null)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_order public.fr_market_orders%rowtype; v_assignment public.fr_market_delivery_assignments%rowtype;
begin
 if v_uid is null then raise exception 'Delivery partner login required'; end if;
 if lower(coalesce(p_method,'')) not in ('cash','upi') then raise exception 'Choose Cash or UPI'; end if;
 select * into v_assignment from public.fr_market_delivery_assignments
  where order_id=p_order_id and driver_id=v_uid and status='out_for_delivery' for update;
 if not found then raise exception 'Only the assigned courier can collect this delivery fee after pickup'; end if;
 select * into v_order from public.fr_market_orders where id=p_order_id for update;
 if not found then raise exception 'Market order not found'; end if;
 if v_order.delivery_fee_payment_status='collected' then
  return jsonb_build_object('ok',true,'already_collected',true,'amount_paise',v_order.delivery_fee_paise);
 end if;
 if v_order.delivery_fee_payment_status='waived' then return jsonb_build_object('ok',true,'waived',true,'amount_paise',0); end if;
 if coalesce(v_order.delivery_fee_paise,0)<=0 then
  update public.fr_market_orders set delivery_fee_payment_status='waived',updated_at=now() where id=p_order_id;
  return jsonb_build_object('ok',true,'waived',true,'amount_paise',0);
 end if;
 if lower(p_method)='upi' and coalesce(length(trim(p_reference)),0)<4 then raise exception 'Enter the UPI UTR / transaction reference after verifying receipt'; end if;
 update public.fr_market_orders set delivery_fee_payment_status='collected',delivery_fee_collected_at=now(),
  delivery_fee_payment_method=lower(p_method),delivery_fee_payment_reference=case when lower(p_method)='upi' then left(trim(p_reference),160) else null end,updated_at=now()
 where id=p_order_id;
 return jsonb_build_object('ok',true,'amount_paise',v_order.delivery_fee_paise,'method',lower(p_method),'status','collected');
end; $$;

create or replace function public.fr_delivery_partner_list_available_grocery()
returns table(assignment_id uuid,order_id uuid,order_number text,created_at timestamptz,amount numeric)
language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid();
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_uid and
   ((p.role='driver' and p.driver_approval_status='approved') or
    (p.role='partner' and p.partner_approval_status='approved'
      and lower(coalesce(p.partner_category,'')) ~ '(delivery|courier|goods|parcel|cycle|ride|grocery|market|store)'))) then
   raise exception 'Approved delivery partner required';
 end if;
 return query
 select a.id,m.id,m.order_number,m.created_at,coalesce(m.delivery_fee_paise,0)::numeric/100
 from public.fr_market_delivery_assignments a join public.fr_market_orders m on m.id=a.order_id
 where a.status='available' and m.payment_status='paid' and m.status in ('accepted','preparing','ready')
 order by a.offered_at;
end; $$;

create or replace function public.fr_delivery_partner_portal_list_jobs()
returns table(source_type text,source_id uuid,reference_code text,status text,pickup_label text,drop_label text,scheduled_at timestamptz,created_at timestamptz,amount numeric,vehicle_type text)
language plpgsql security definer set search_path=''
as $function$
declare v_uid uuid:=auth.uid();
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists (select 1 from public.profiles p where p.id=v_uid and (
  (p.role='driver' and p.driver_approval_status='approved') or
  (p.role='partner' and p.partner_approval_status='approved'
   and lower(coalesce(p.partner_category,'')) ~ '(delivery|courier|food|goods|parcel|cycle|ride|laundry|home|service|shop|grocery|market|store)')
 )) then raise exception 'Approved delivery/ride partner required'; end if;
 return query
 select 'SHOP'::text,o.id,o.order_number,coalesce(a.status,o.order_status),s.address,o.delivery_address,null::timestamptz,o.created_at,o.total_amount,null::text
 from public.shop_delivery_assignments a join public.shop_orders o on o.id=a.order_id left join public.shops s on s.id=o.shop_id
 where a.driver_id=v_uid and coalesce(a.status,'') not in ('cancelled','rejected')
 union all
 select 'FOOD',o.id,o.order_number::text,d.delivery_status,r.address,o.delivery_address,d.pickup_at,o.created_at,o.delivery_fee,null::text
 from public.fr_food_deliveries d join public.fr_food_orders o on o.id=d.order_id left join public.fr_restaurants r on r.id=o.restaurant_id
 where d.delivery_partner_id=v_uid
 union all
 select 'PARCEL',p.id,p.tracking_id,p.status,p.pickup_address,p.delivery_address,null::timestamptz,p.created_at,p.estimated_charge,null::text
 from public.fr_parcel_orders p where p.driver_id=v_uid
 union all
 select 'CYCLE',c.id,c.order_code,c.status,c.pickup_address,c.drop_address,c.scheduled_at,c.created_at,coalesce(c.actual_charge,c.estimated_charge),'Cycle'
 from public.fr_cycle_delivery_orders c where c.partner_user_id=v_uid
 union all
 select 'RIDE',r.id,r.id::text,r.status,coalesce(r.pickup_text,r.pickup),coalesce(r.drop_text,r.drop),null::timestamptz,r.created_at,coalesce(r.agreed_fare,r.fare_offer),r.vehicle_type
 from public.rides r where r.driver_id=v_uid
 union all
 select 'GOODS',g.id,g.tracking_id,g.status,g.pickup_address,g.delivery_address,null::timestamptz,g.created_at,g.estimated_charge,null::text
 from public.fr_goods_orders g where g.driver_id=v_uid
 union all
 select 'GROCERY',m.id,m.order_number,m.status,s.address,m.delivery_address,null::timestamptz,m.created_at,coalesce(m.delivery_fee_paise,0)::numeric/100,m.delivery_vehicle_type
 from public.fr_market_delivery_assignments a join public.fr_market_orders m on m.id=a.order_id left join public.profiles s on s.id=m.partner_id
 where a.driver_id=v_uid and a.status not in ('available','cancelled')
 union all
 select 'LAUNDRY',b.id,b.id::text,b.status,b.pickup_address,'Laundry service',null::timestamptz,b.created_at,coalesce(b.final_amount,b.quoted_amount),b.service_type
 from public.fr_service_bookings b where b.assigned_provider_id=v_uid and lower(coalesce(b.service_type,''))='laundry'
 union all
 select 'SERVICE',b.id,b.id::text,b.status,b.pickup_address,coalesce(b.subcategory,b.category,'Service location'),null::timestamptz,b.created_at,coalesce(b.final_amount,b.quoted_amount),b.service_type
 from public.fr_service_bookings b where b.assigned_provider_id=v_uid and lower(coalesce(b.service_type,''))<>'laundry'
 union all
 select 'STATION',b.id,s.id::text,b.booking_status,s.from_label,s.to_label,s.departure_at,b.created_at,s.fare,s.ride_kind
 from public.fr_station_bookings b join public.fr_station_rides s on s.id=b.ride_id where s.driver_id=v_uid and lower(coalesce(b.booking_status,'')) not in ('cancelled','rejected')
 union all
 select 'ERS_RRS',b.id,b.id::text,b.status,b.pickup_text,b.drop_text,null::timestamptz,b.created_at,b.fare_offer,b.ride_kind
 from public.fr_phase13d_ers_rrs_bookings b where b.driver_id=v_uid
 order by 8 desc;
end; $function$;

create or replace function public.fr_partner_verify_service_completion_code(p_service_type text,p_booking_id uuid,p_code text)
returns boolean language plpgsql security definer set search_path=''
as $function$
declare v_uid uuid:=auth.uid(); v_type text:=upper(trim(coalesce(p_service_type,''))); v_row public.fr_service_completion_codes%rowtype; v_rows integer:=0;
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
  when 'RIDE' then update public.fr_service_completion_codes set verified_at=now(),updated_at=now() where id=v_row.id; perform public.fr_driver_complete_ride(p_booking_id); v_rows:=1;
  when 'FOOD' then
   update public.fr_food_deliveries set delivery_status='delivered',delivered_at=now() where order_id=p_booking_id and delivery_partner_id=v_uid and lower(delivery_status) in ('assigned','picked_up','out_for_delivery','on_the_way');
   get diagnostics v_rows=row_count; if v_rows>0 then update public.fr_food_orders set order_status='delivered' where id=p_booking_id; end if;
  when 'GOODS' then
   update public.fr_goods_orders set status='delivered',delivered_at=now(),updated_at=now() where id=p_booking_id and driver_id=v_uid and lower(status)='out_for_delivery';
   get diagnostics v_rows=row_count;
  when 'CYCLE' then
   update public.fr_cycle_delivery_orders set status='Delivered',delivered_at=now(),updated_at=now() where id=p_booking_id and partner_user_id=v_uid and lower(status) in ('on the way','on_the_way');
   get diagnostics v_rows=row_count;
  when 'GROCERY' then
   update public.fr_market_delivery_assignments a set status='delivered',delivered_at=now(),updated_at=now()
    where a.order_id=p_booking_id and a.driver_id=v_uid and a.status='out_for_delivery'
     and exists(select 1 from public.fr_market_orders m where m.id=a.order_id and lower(m.status) in ('out_for_delivery','on_the_way')
       and (coalesce(m.delivery_fee_paise,0)=0 or m.delivery_fee_payment_status in ('collected','waived')));
   get diagnostics v_rows=row_count;
   if v_rows>0 then update public.fr_market_orders set status='delivered',updated_at=now() where id=p_booking_id; end if;
  when 'SHOP' then
   update public.shop_delivery_assignments set status='delivered',delivered_at=now() where order_id=p_booking_id and driver_id=v_uid and lower(status) in ('assigned','accepted','picked_up','out_for_delivery','on_the_way');
   get diagnostics v_rows=row_count; if v_rows>0 then update public.shop_orders set order_status='delivered' where id=p_booking_id; end if;
  when 'LAUNDRY' then
   update public.fr_service_bookings set status='completed',updated_at=now() where id=p_booking_id and assigned_provider_id=v_uid
    and (lower(coalesce(service_type,'')) like '%laundry%' or lower(coalesce(category,'')) like '%laundry%')
    and lower(status) in ('assigned','accepted','in_progress','ready_for_delivery','out_for_delivery');
   get diagnostics v_rows=row_count;
  when 'SERVICE' then
   update public.fr_service_bookings set status='completed',updated_at=now() where id=p_booking_id and assigned_provider_id=v_uid and lower(status) in ('assigned','accepted','in_progress','in progress');
   get diagnostics v_rows=row_count;
  when 'ERS_RRS' then
   update public.fr_phase13d_ers_rrs_bookings set status='completed',updated_at=now() where id=p_booking_id and driver_id=v_uid and lower(status)='assigned';
   get diagnostics v_rows=row_count;
  when 'STATION' then
   update public.fr_station_bookings b set booking_status='completed' where b.id=p_booking_id and lower(b.booking_status) in ('assigned','accepted','confirmed','booked')
    and exists(select 1 from public.fr_station_rides s where s.id=b.ride_id and s.driver_id=v_uid);
   get diagnostics v_rows=row_count;
 end case;
 if v_rows=0 then return false; end if;
 update public.fr_service_completion_codes set verified_at=now(),updated_at=now() where id=v_row.id;
 return true;
end; $function$;

revoke all on function public.fr_partner_collect_market_delivery_fee(uuid,text,text) from public,anon;
grant execute on function public.fr_partner_collect_market_delivery_fee(uuid,text,text) to authenticated;
revoke all on function public.fr_delivery_partner_portal_list_jobs() from public,anon;
grant execute on function public.fr_delivery_partner_portal_list_jobs() to authenticated;
revoke all on function public.fr_delivery_partner_list_available_grocery() from public,anon;
grant execute on function public.fr_delivery_partner_list_available_grocery() to authenticated;
revoke all on function public.fr_partner_verify_service_completion_code(text,uuid,text) from public,anon;
grant execute on function public.fr_partner_verify_service_completion_code(text,uuid,text) to authenticated;
