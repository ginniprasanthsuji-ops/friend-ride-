-- Prevent legacy completion endpoints from bypassing customer completion-code verification.
create or replace function public.fr_driver_complete_ride(p_ride_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $function$
declare v_customer uuid; v_driver uuid:=auth.uid(); v_qr_path text; v_amount numeric; v_updated integer;
begin
 if v_driver is null or not public.is_approved_driver() then raise exception 'Approved driver login required'; end if;
 if not exists(select 1 from public.fr_service_completion_codes c where c.service_type='RIDE' and c.booking_id=p_ride_id and c.verified_at is not null) then
  raise exception 'Customer completion code verification is required';
 end if;
 update public.rides set status='completed',completed_at=now(),updated_at=now()
  where id=p_ride_id and driver_id=v_driver and status='ongoing'
  returning customer_id,coalesce(agreed_fare,fare_offer) into v_customer,v_amount;
 get diagnostics v_updated=row_count;
 if v_updated=0 then raise exception 'Only the assigned driver can complete an ongoing ride'; end if;
 select nullif(provider_qr_path,'') into v_qr_path from public.profiles where id=v_driver and role='driver';
 if v_qr_path is not null and v_amount is not null and v_amount>0 then
  insert into public.fr_ride_payments(ride_id,customer_id,driver_id,amount,qr_path,status,expires_at)
  values(p_ride_id,v_customer,v_driver,v_amount,v_qr_path,'pending',now()+interval '5 minutes')
  on conflict(ride_id) do update set customer_id=excluded.customer_id,driver_id=excluded.driver_id,amount=excluded.amount,qr_path=excluded.qr_path,
   status=case when public.fr_ride_payments.status in ('success','awaiting_driver_confirmation') then public.fr_ride_payments.status else 'pending' end,
   expires_at=case when public.fr_ride_payments.status in ('success','awaiting_driver_confirmation') then public.fr_ride_payments.expires_at else excluded.expires_at end,
   updated_at=now();
 end if;
 delete from public.ride_live_locations where ride_id=p_ride_id;
 insert into public.fr_ride_notifications(user_id,ride_id,title,message)
 values(v_customer,p_ride_id,'Ride completed',case when v_qr_path is null then 'Ride completed. Driver must upload a UPI QR image to enable payment.' else 'Ride completed. Driver UPI QR payment is now available.' end);
 return true;
end;
$function$;

create or replace function public.fr_driver_update_goods_status(p_goods_id uuid,p_new_status text,p_payment_collected boolean default false)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_uid uuid:=auth.uid(); v_old text; v_new text:=lower(coalesce(p_new_status,''));
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if v_new not in ('picked_up','out_for_delivery','delivered') then raise exception 'Unsupported Goods status'; end if;
 select status into v_old from public.fr_goods_orders where id=p_goods_id and driver_id=v_uid for update;
 if v_old is null then raise exception 'Assigned Goods order not found'; end if;
 if (v_old='accepted' and v_new<>'picked_up') or (v_old='picked_up' and v_new<>'out_for_delivery') or (v_old='out_for_delivery' and v_new<>'delivered') then
  raise exception 'Invalid Goods status transition: % to %',v_old,v_new;
 end if;
 if v_new='out_for_delivery' and not p_payment_collected then raise exception 'Confirm cash payment collection before dispatching to receiver'; end if;
 if v_new='delivered' and not exists(select 1 from public.fr_service_completion_codes c where c.service_type='GOODS' and c.booking_id=p_goods_id and c.verified_at is not null) then
  raise exception 'Customer completion code verification is required';
 end if;
 update public.fr_goods_orders set status=v_new,payment_collected=case when v_new='out_for_delivery' then true else payment_collected end,
  delivered_at=case when v_new='delivered' then now() else delivered_at end,updated_at=now() where id=p_goods_id;
 return jsonb_build_object('ok',true,'goods_id',p_goods_id,'status',v_new);
end;
$function$;

create or replace function public.fr_cycle_delivery_update_status(p_order_id uuid,p_next_status text)
returns public.fr_cycle_delivery_orders language plpgsql security definer set search_path=''
as $function$
declare v_order public.fr_cycle_delivery_orders;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_next_status not in ('Pickup Completed','On the Way','Delivered') then raise exception 'Unsupported status'; end if;
 if p_next_status='Delivered' and not exists(select 1 from public.fr_service_completion_codes c where c.service_type='CYCLE' and c.booking_id=p_order_id and c.verified_at is not null) then
  raise exception 'Customer completion code verification is required';
 end if;
 update public.fr_cycle_delivery_orders set status=p_next_status,
  pickup_completed_at=case when p_next_status='Pickup Completed' then now() else pickup_completed_at end,
  on_the_way_at=case when p_next_status='On the Way' then now() else on_the_way_at end,
  delivered_at=case when p_next_status='Delivered' then now() else delivered_at end,updated_at=now()
 where id=p_order_id and partner_user_id=auth.uid()
  and ((status='Accepted' and p_next_status='Pickup Completed') or (status='Pickup Completed' and p_next_status='On the Way')
   or (status='On the Way' and p_next_status='Delivered'))
 returning * into v_order;
 if v_order.id is null then raise exception 'Invalid order status transition or not assigned to current partner'; end if;
 return v_order;
end;
$function$;

create or replace function public.fr_phase13d_driver_complete_ers_rrs_ride(p_booking_id uuid)
returns void language plpgsql security definer set search_path='public','auth'
as $function$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.fr_service_completion_codes c where c.service_type='ERS_RRS' and c.booking_id=p_booking_id and c.verified_at is not null) then
  raise exception 'Customer completion code verification is required';
 end if;
 update public.fr_phase13d_ers_rrs_bookings set status='completed',updated_at=now()
  where id=p_booking_id and driver_id=auth.uid() and status='assigned';
 if not found then raise exception 'Only assigned driver can complete'; end if;
end;
$function$;
