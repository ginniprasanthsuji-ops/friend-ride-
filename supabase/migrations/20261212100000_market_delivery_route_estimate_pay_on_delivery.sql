-- FRIEND RIDE: quote road distance and show delivery fee before store payment.
-- Store item payment remains online; delivery charge is collected by the assigned courier at handover.
alter table public.fr_market_orders
  add column if not exists delivery_vehicle_type text,
  add column if not exists delivery_fee_payment_status text not null default 'due',
  add column if not exists delivery_fee_collected_at timestamptz,
  add column if not exists delivery_pickup_lat double precision,
  add column if not exists delivery_pickup_lng double precision,
  add column if not exists delivery_drop_lat double precision,
  add column if not exists delivery_drop_lng double precision;
alter table public.fr_market_orders drop constraint if exists fr_market_orders_delivery_vehicle_type_check;
alter table public.fr_market_orders add constraint fr_market_orders_delivery_vehicle_type_check check (delivery_vehicle_type is null or delivery_vehicle_type in ('Bike','Auto','Car'));
alter table public.fr_market_orders drop constraint if exists fr_market_orders_delivery_fee_payment_status_check;
alter table public.fr_market_orders add constraint fr_market_orders_delivery_fee_payment_status_check check (delivery_fee_payment_status in ('due','collected','waived'));

create or replace function public.fr_customer_market_route_source(p_order_id uuid)
returns table(order_id uuid,store_name text,pickup_address text,pickup_lat double precision,pickup_lng double precision,drop_address text)
language plpgsql stable security definer set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Customer login required'; end if;
 return query
 select o.id,coalesce(p.business_name,p.full_name,'Store'),coalesce(p.address,''),p.business_latitude,p.business_longitude,o.delivery_address
 from public.fr_market_orders o join public.profiles p on p.id=o.partner_id
 where o.id=p_order_id and o.customer_id=auth.uid() and o.status='quoted';
 if not found then raise exception 'Quoted order or store location unavailable'; end if;
end; $$;

create or replace function public.fr_customer_set_market_delivery_estimate(
 p_order_id uuid,p_route_distance_km numeric,p_vehicle_type text,
 p_drop_lat double precision,p_drop_lng double precision
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_order public.fr_market_orders%rowtype; v_store public.profiles%rowtype;
 v_rate numeric; v_fee bigint; v_distance numeric;
begin
 if auth.uid() is null then raise exception 'Customer login required'; end if;
 if upper(coalesce(p_vehicle_type,'')) not in ('BIKE','AUTO','CAR') then raise exception 'Select Bike, Auto or Car'; end if;
 if p_route_distance_km is null or p_route_distance_km<=0 or p_route_distance_km>250 then raise exception 'Invalid one-way road distance'; end if;
 if p_drop_lat is null or p_drop_lng is null or p_drop_lat not between -90 and 90 or p_drop_lng not between -180 and 180 then raise exception 'Valid drop GPS coordinates are required'; end if;
 select * into v_order from public.fr_market_orders where id=p_order_id and customer_id=auth.uid() and status='quoted' for update;
 if not found then raise exception 'Order is not ready for delivery estimation'; end if;
 select * into v_store from public.profiles where id=v_order.partner_id and role='partner' and lower(coalesce(partner_approval_status,''))='approved';
 if not found or v_store.business_latitude is null or v_store.business_longitude is null then raise exception 'Store pickup GPS location is not configured. Ask the Store to update its business location.'; end if;
 v_distance:=round(p_route_distance_km,2);
 v_rate:=case upper(p_vehicle_type) when 'BIKE' then 7.50 when 'AUTO' then 12.00 when 'CAR' then 15.00 end;
 v_fee:=round(v_distance*v_rate*100)::bigint;
 update public.fr_market_orders set route_distance_km=v_distance,billable_distance_km=v_distance,
   minimum_rate_per_km=v_rate,delivery_vehicle_type=initcap(lower(p_vehicle_type)),
   delivery_fee_paise=v_fee,delivery_fee_payment_status='due',
   delivery_pickup_lat=v_store.business_latitude,delivery_pickup_lng=v_store.business_longitude,
   delivery_drop_lat=p_drop_lat,delivery_drop_lng=p_drop_lng,updated_at=now()
 where id=p_order_id;
 return jsonb_build_object('ok',true,'route_distance_km',v_distance,'vehicle_type',initcap(lower(p_vehicle_type)),
   'rate_per_km',v_rate,'delivery_fee_paise',v_fee,'delivery_payment','pay_on_delivery',
   'pickup_lat',v_store.business_latitude,'pickup_lng',v_store.business_longitude,
   'drop_lat',p_drop_lat,'drop_lng',p_drop_lng);
end; $$;

create or replace function public.fr_partner_quote_market_order(p_order_id uuid,p_quotes jsonb,p_delivery_fee_paise bigint default 0)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_uid uuid:=auth.uid(); v_count integer:=0; v_item jsonb; v_id uuid; v_price bigint; v_subtotal bigint; v_unpriced integer; v_platform_fee bigint; v_total bigint; v_delivery bigint;
begin
 if v_uid is null or not exists(select 1 from public.profiles p where p.id=v_uid and lower(coalesce(p.role,''))='partner' and lower(coalesce(p.partner_approval_status,''))='approved') then raise exception 'Approved Partner login required'; end if;
 if jsonb_typeof(p_quotes)<>'array' or jsonb_array_length(p_quotes)<1 then raise exception 'At least one item price is required'; end if;
 if coalesce(p_delivery_fee_paise,0)<0 or p_delivery_fee_paise>10000000 then raise exception 'Invalid delivery charge'; end if;
 perform 1 from public.fr_market_orders where id=p_order_id and partner_id=v_uid and status in ('quote_requested','counter_offered') for update;
 if not found then raise exception 'Order is not waiting for partner price'; end if;
 for v_item in select value from jsonb_array_elements(p_quotes) loop
  v_id:=(v_item->>'item_id')::uuid; v_price:=(v_item->>'price_paise')::bigint;
  if v_price is null or v_price<=0 then raise exception 'Each item price must be greater than zero'; end if;
  update public.fr_market_order_items set partner_quote_paise=v_price,unit_price_paise=v_price where id=v_id and order_id=p_order_id;
  if not found then raise exception 'Order item not found'; end if;
  v_count:=v_count+1;
 end loop;
 select count(*) into v_unpriced from public.fr_market_order_items where order_id=p_order_id and partner_quote_paise is null;
 if v_unpriced>0 then raise exception 'Please quote every item in this order'; end if;
 select coalesce(sum(partner_quote_paise*quantity),0) into v_subtotal from public.fr_market_order_items where order_id=p_order_id;
 v_platform_fee:=round(v_subtotal*0.025)::bigint;
 select coalesce(delivery_fee_paise,0) into v_delivery from public.fr_market_orders where id=p_order_id;
 v_total:=v_subtotal+v_platform_fee;
 update public.fr_market_orders set status='quoted',quote_subtotal_paise=v_subtotal,delivery_fee_paise=v_delivery,total_amount_paise=v_total,updated_at=now() where id=p_order_id;
 insert into public.fr_ride_notifications(user_id,title,message)
 select customer_id,'Shop quotation received','Shop quotation for '||order_number||' is ready. Review item total and delivery estimate before paying.'
 from public.fr_market_orders where id=p_order_id;
 return jsonb_build_object('ok',true,'quoted_items',v_count,'status','quoted','subtotal_paise',v_subtotal,'delivery_fee_paise',v_delivery,'platform_fee_paise',v_platform_fee,'total_paise',v_total);
end;
$function$;

create or replace function public.fr_customer_accept_market_quote(p_order_id uuid,p_redemption_id uuid default null)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_order public.fr_market_orders%rowtype; v_red public.fr_store_campaign_redemptions%rowtype; v_campaign public.fr_store_campaigns%rowtype; v_subtotal bigint; v_delivery bigint; v_discount bigint:=0; v_total bigint; v_upi text; v_campaign_code text; v_count integer; v_platform_fee bigint;
begin
 if auth.uid() is null then raise exception 'Customer login required'; end if;
 select * into v_order from public.fr_market_orders where id=p_order_id and customer_id=auth.uid() and status='quoted' for update;
 if not found then raise exception 'Quote cannot be accepted'; end if;
 select p.upi_id into v_upi from public.profiles p where p.id=v_order.partner_id and p.role='partner' and lower(coalesce(p.partner_approval_status,''))='approved';
 if coalesce(length(trim(v_upi)),0)<3 or position('@' in v_upi)<2 then raise exception 'Shop has not configured a valid UPI ID yet. Contact the Shop.'; end if;
 if v_order.route_distance_km is null or v_order.delivery_vehicle_type is null or v_order.delivery_fee_paise is null then raise exception 'Calculate and review the delivery route and charge before paying the Store.'; end if;
 select coalesce(sum(i.partner_quote_paise*i.quantity),0) into v_subtotal from public.fr_market_order_items i where i.order_id=p_order_id;
 if v_subtotal<=0 then raise exception 'Shop quotation must contain valid prices'; end if;
 v_delivery:=greatest(0,coalesce(v_order.delivery_fee_paise,0));
 if p_redemption_id is not null then
  select * into v_red from public.fr_store_campaign_redemptions where id=p_redemption_id for update;
  if not found or v_red.customer_id<>auth.uid() then raise exception 'Flash Sale reservation not found or not owned'; end if;
  if v_red.status<>'reserved' then raise exception 'Flash Sale reservation is not active'; end if;
  if v_red.order_id is distinct from p_order_id then raise exception 'Flash Sale reservation must be linked to this order first'; end if;
  select * into v_campaign from public.fr_store_campaigns where id=v_red.campaign_id for update;
  if not found or v_campaign.partner_id is distinct from v_order.partner_id then raise exception 'Campaign store does not match order store'; end if;
  if v_campaign.campaign_type<>'flash_sale' or not v_campaign.is_active or v_campaign.approval_status<>'approved' or now()<v_campaign.starts_at or now()>=v_campaign.ends_at then raise exception 'Flash Sale is not active and approved'; end if;
  if (v_subtotal::numeric/100)<v_campaign.minimum_order_amount then raise exception 'Flash Sale minimum order is not met'; end if;
  select count(*) into v_count from public.fr_store_campaign_redemptions where campaign_id=v_campaign.id and customer_id=auth.uid() and status='redeemed';
  if v_count>=v_campaign.per_user_limit then raise exception 'Per-user Flash Sale limit exceeded'; end if;
  if v_campaign.discount_type='free_delivery' then v_delivery:=0;
  else
   v_discount:=case when v_campaign.discount_type='percentage' then round(v_subtotal*v_campaign.discount_value/100)::bigint when v_campaign.discount_type='fixed_amount' then round(v_campaign.discount_value*100)::bigint else 0 end;
   if v_campaign.maximum_discount_amount is not null then v_discount:=least(v_discount,round(v_campaign.maximum_discount_amount*100)::bigint); end if;
   v_discount:=least(greatest(v_discount,0),v_subtotal);
  end if;
  v_campaign_code:=v_campaign.campaign_code;
 end if;
 v_platform_fee:=round(v_subtotal*0.025)::bigint;
 v_total:=greatest(0,v_subtotal+v_platform_fee-v_discount);
 update public.fr_market_orders set status='payment_pending',quote_subtotal_paise=v_subtotal,total_amount_paise=v_total,delivery_fee_paise=v_delivery,
   payment_status='pending',payment_expires_at=now()+interval '8 minutes',payment_extension_used=false,payment_confirmed_at=null,payment_reference=null,
   flash_sale_redemption_id=p_redemption_id,flash_sale_discount_paise=v_discount,flash_sale_campaign_code=v_campaign_code,updated_at=now() where id=p_order_id;
 insert into public.fr_ride_notifications(user_id,title,message) values(v_order.partner_id,'Customer accepted quotation','Customer accepted Store item quotation. Delivery charge is payable to the courier after delivery.');
 return jsonb_build_object('ok',true,'status','payment_pending','subtotal_paise',v_subtotal,'delivery_fee_paise',v_delivery,'platform_fee_paise',v_platform_fee,'flash_sale_discount_paise',v_discount,'total_paise',v_total,'campaign_code',v_campaign_code,'expires_at',now()+interval '8 minutes');
end;
$function$;

revoke all on function public.fr_customer_market_route_source(uuid) from public,anon;
revoke all on function public.fr_customer_set_market_delivery_estimate(uuid,numeric,text,double precision,double precision) from public,anon;
grant execute on function public.fr_customer_market_route_source(uuid) to authenticated;
grant execute on function public.fr_customer_set_market_delivery_estimate(uuid,numeric,text,double precision,double precision) to authenticated;
revoke all on function public.fr_partner_quote_market_order(uuid,jsonb,bigint) from public,anon;
grant execute on function public.fr_partner_quote_market_order(uuid,jsonb,bigint) to authenticated;
revoke all on function public.fr_customer_accept_market_quote(uuid,uuid) from public,anon;
grant execute on function public.fr_customer_accept_market_quote(uuid,uuid) to authenticated;
