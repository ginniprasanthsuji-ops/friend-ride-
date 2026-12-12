-- Keep Shop payment separate from the courier delivery charge.
-- Delivery is always calculated from one-way road distance only.
create or replace function public.fr_customer_market_delivery_details(p_order_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path=''
as $function$
declare
 v_order public.fr_market_orders%rowtype;
 v_rate numeric;
 v_delivery bigint;
begin
 if auth.uid() is null then raise exception 'Customer login required'; end if;
 select * into v_order
 from public.fr_market_orders
 where id=p_order_id and customer_id=auth.uid();
 if not found then raise exception 'Order not found for this customer'; end if;

 v_rate:=case upper(coalesce(v_order.delivery_vehicle_type,''))
   when 'BIKE' then 7.50
   when 'AUTO' then 12.00
   when 'CAR' then 15.00
   else null
 end;
 if v_order.route_distance_km is not null and v_order.route_distance_km>0 and v_rate is not null then
   v_delivery:=round(round(v_order.route_distance_km,3)*v_rate*100)::bigint;
 else
   v_delivery:=0;
 end if;

 return jsonb_build_object(
  'order_id',v_order.id,
  'route_distance_km',v_order.route_distance_km,
  'billable_distance_km',v_order.route_distance_km,
  'rate_per_km',v_rate,
  'vehicle_type',v_order.delivery_vehicle_type,
  'delivery_fee_paise',v_delivery,
  'delivery_fee_payment_status',v_order.delivery_fee_payment_status,
  'delivery_fee_collected_at',v_order.delivery_fee_collected_at,
  'pickup_lat',v_order.delivery_pickup_lat,
  'pickup_lng',v_order.delivery_pickup_lng,
  'drop_lat',v_order.delivery_drop_lat,
  'drop_lng',v_order.delivery_drop_lng,
  'payment_status',v_order.payment_status,
  'order_status',v_order.status
 );
end;
$function$;

-- Store QR payment must contain only item subtotal + 2.5% platform charge.
-- Courier fee remains separately payable to the delivery partner after delivery.
create or replace function public.fr_customer_market_payment_breakdown(p_order_id uuid)
returns table(
 order_id uuid,
 order_number text,
 base_amount_paise bigint,
 platform_fee_paise bigint,
 total_amount_paise bigint,
 expires_at timestamptz,
 extension_used boolean,
 upi_id text,
 phonepe_number text,
 qr_path text,
 payee_name text
)
language plpgsql
stable
security definer
set search_path=''
as $function$
declare
 v_is_admin boolean;
begin
 if auth.uid() is null then raise exception 'Login required'; end if;
 select exists(
  select 1 from public.profiles p
  where p.id=auth.uid() and lower(coalesce(p.role,''))='admin'
 ) into v_is_admin;

 return query
 select
  o.id,
  o.order_number,
  coalesce(o.quote_subtotal_paise,0)::bigint,
  round(coalesce(o.quote_subtotal_paise,0)*0.025)::bigint,
  (coalesce(o.quote_subtotal_paise,0)+round(coalesce(o.quote_subtotal_paise,0)*0.025))::bigint,
  o.payment_expires_at,
  o.payment_extension_used,
  p.upi_id,
  p.phonepe_number,
  p.provider_qr_path,
  coalesce(nullif(p.business_name,''),nullif(p.full_name,''),'Partner')
 from public.fr_market_orders o
 join public.profiles p on p.id=o.partner_id
 where o.id=p_order_id
  and (v_is_admin or o.customer_id=auth.uid())
  and o.status='payment_pending'
  and ((o.payment_status='pending' and o.payment_expires_at>now()) or o.payment_status='verification_pending')
  and p.role='partner'
  and lower(coalesce(p.partner_approval_status,''))='approved';
 if not found then raise exception 'Payment window is not active or order is unavailable'; end if;
end;
$function$;
