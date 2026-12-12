-- Allow the checkout route estimator to geocode a store address when the partner has not saved GPS yet.
drop function if exists public.fr_customer_set_market_delivery_estimate(uuid,numeric,text,double precision,double precision);
create or replace function public.fr_customer_set_market_delivery_estimate(
 p_order_id uuid,p_route_distance_km numeric,p_vehicle_type text,
 p_pickup_lat double precision,p_pickup_lng double precision,
 p_drop_lat double precision,p_drop_lng double precision
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_order public.fr_market_orders%rowtype; v_store public.profiles%rowtype; v_rate numeric; v_fee bigint; v_distance numeric;
begin
 if auth.uid() is null then raise exception 'Customer login required'; end if;
 if upper(coalesce(p_vehicle_type,'')) not in ('BIKE','AUTO','CAR') then raise exception 'Select Bike, Auto or Car'; end if;
 if p_route_distance_km is null or p_route_distance_km<=0 or p_route_distance_km>250 then raise exception 'Invalid one-way road distance'; end if;
 if p_pickup_lat is null or p_pickup_lng is null or p_pickup_lat not between -90 and 90 or p_pickup_lng not between -180 and 180
   or p_drop_lat is null or p_drop_lng is null or p_drop_lat not between -90 and 90 or p_drop_lng not between -180 and 180 then raise exception 'Valid pickup and drop GPS coordinates are required'; end if;
 select * into v_order from public.fr_market_orders where id=p_order_id and customer_id=auth.uid() and status='quoted' for update;
 if not found then raise exception 'Order is not ready for delivery estimation'; end if;
 select * into v_store from public.profiles where id=v_order.partner_id and role='partner' and lower(coalesce(partner_approval_status,''))='approved';
 if not found then raise exception 'Approved Store location unavailable'; end if;
 if v_store.business_latitude is not null and v_store.business_longitude is not null
    and (abs(v_store.business_latitude-p_pickup_lat)>0.03 or abs(v_store.business_longitude-p_pickup_lng)>0.03) then
   raise exception 'Pickup GPS does not match the Store business location. Ask the Store to update its map pin.';
 end if;
 v_distance:=round(p_route_distance_km,2);
 v_rate:=case upper(p_vehicle_type) when 'BIKE' then 7.50 when 'AUTO' then 12.00 when 'CAR' then 15.00 end;
 v_fee:=round(v_distance*v_rate*100)::bigint;
 update public.fr_market_orders set route_distance_km=v_distance,billable_distance_km=v_distance,minimum_rate_per_km=v_rate,
   delivery_vehicle_type=initcap(lower(p_vehicle_type)),delivery_fee_paise=v_fee,delivery_fee_payment_status='due',
   delivery_pickup_lat=p_pickup_lat,delivery_pickup_lng=p_pickup_lng,delivery_drop_lat=p_drop_lat,delivery_drop_lng=p_drop_lng,updated_at=now()
 where id=p_order_id;
 return jsonb_build_object('ok',true,'route_distance_km',v_distance,'vehicle_type',initcap(lower(p_vehicle_type)),
   'rate_per_km',v_rate,'delivery_fee_paise',v_fee,'delivery_payment','pay_on_delivery',
   'pickup_lat',p_pickup_lat,'pickup_lng',p_pickup_lng,'drop_lat',p_drop_lat,'drop_lng',p_drop_lng);
end; $$;
revoke all on function public.fr_customer_set_market_delivery_estimate(uuid,numeric,text,double precision,double precision,double precision,double precision) from public,anon;
grant execute on function public.fr_customer_set_market_delivery_estimate(uuid,numeric,text,double precision,double precision,double precision,double precision) to authenticated;
