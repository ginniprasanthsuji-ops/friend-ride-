-- Fixed-price Store orders must enter the quote/estimate stage before payment.
-- Delivery charge is calculated from the OSRM road route and paid to the courier on delivery.
create or replace function public.fr_customer_place_market_order(
 p_store_id uuid, p_delivery_address text, p_items jsonb
) returns jsonb
language plpgsql security definer set search_path=''
as $function$
declare
 v_uid uuid:=auth.uid(); v_order_id uuid; v_order_number text; v_item jsonb;
 v_name text; v_qty integer; v_rx boolean; v_catalogue_id uuid; v_image text;
 v_price bigint; v_catalogue_price bigint; v_count integer:=0; v_code text; v_role text;
 v_all_fixed boolean:=true; v_subtotal bigint:=0;
begin
 select lower(coalesce(p.role,'')) into v_role from public.profiles p where p.id=v_uid;
 if v_uid is null or v_role not in ('customer','admin') then raise exception 'Customer or Admin login required'; end if;
 if not exists(select 1 from public.profiles p where p.id=p_store_id and lower(coalesce(p.role,''))='partner' and lower(coalesce(p.partner_approval_status,'pending'))='approved') then raise exception 'Selected Partner store is not approved'; end if;
 if coalesce(length(btrim(p_delivery_address)),0)<8 or length(p_delivery_address)>1000 then raise exception 'Valid delivery address required'; end if;
 if jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>50 then raise exception 'Cart must contain 1 to 50 items'; end if;
 v_order_number:='FRM-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
 insert into public.fr_market_orders(order_number,customer_id,partner_id,delivery_address)
 values(v_order_number,v_uid,p_store_id,btrim(p_delivery_address)) returning id into v_order_id;
 for v_item in select value from jsonb_array_elements(p_items) loop
   v_name:=btrim(coalesce(v_item->>'name',''));
   v_qty:=greatest(1,least(99,coalesce((v_item->>'quantity')::integer,1)));
   v_rx:=coalesce((v_item->>'prescription_required')::boolean,false);
   v_catalogue_id:=nullif(v_item->>'catalogue_item_id','')::uuid;
   v_image:=nullif(v_item->>'image_url','');
   v_price:=nullif(v_item->>'unit_price_paise','')::bigint;
   if v_name='' or length(v_name)>180 then raise exception 'Invalid item name'; end if;
   if v_catalogue_id is not null then
     select coalesce(nullif(c.offer_price_paise,0),c.price_paise) into v_catalogue_price
     from public.fr_partner_catalogue_items c
     where c.id=v_catalogue_id and c.partner_id=p_store_id and c.available=true;
     if not found then raise exception 'Catalogue item does not belong to selected store'; end if;
     if v_catalogue_price is null or v_catalogue_price<=0 then v_all_fixed:=false; end if;
     v_price:=v_catalogue_price;
   else v_all_fixed:=false;
   end if;
   if v_price is null or v_price<0 then raise exception 'Confirmed item price required'; end if;
   insert into public.fr_market_order_items(order_id,item_name,quantity,prescription_required,unit_price_paise,partner_quote_paise,catalogue_item_id,image_url)
   values(v_order_id,v_name,v_qty,v_rx,v_price,case when v_catalogue_id is not null then v_price else null end,v_catalogue_id,v_image);
   v_subtotal:=v_subtotal+(v_price*v_qty);
   v_count:=v_count+1;
 end loop;
 v_code:=public.fr_customer_issue_service_completion_code('GROCERY',v_order_id);
 if v_all_fixed then
   update public.fr_market_orders set status='quoted',quote_subtotal_paise=v_subtotal,total_amount_paise=null,
     payment_status='unpaid',payment_expires_at=null,payment_extension_used=false,updated_at=now()
   where id=v_order_id;
 else
   update public.fr_market_orders set status='quote_requested' where id=v_order_id;
 end if;
 insert into public.fr_ride_notifications(user_id,title,message)
 values(p_store_id,'New Store Order','మీ Storeకు కొత్త Order వచ్చింది: '||v_order_number);
 return jsonb_build_object('ok',true,'order_id',v_order_id,'order_number',v_order_number,
   'status',case when v_all_fixed then 'quoted' else 'quote_requested' end,'items',v_count,
   'subtotal_paise',case when v_all_fixed then v_subtotal else null end,
   'completion_code_issued',v_code is not null);
end;
$function$;

create or replace function public.fr_customer_market_delivery_details(p_order_id uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $function$
declare v_order public.fr_market_orders%rowtype;
begin
 if auth.uid() is null then raise exception 'Customer login required'; end if;
 select * into v_order from public.fr_market_orders where id=p_order_id and customer_id=auth.uid();
 if not found then raise exception 'Order not found for this customer'; end if;
 return jsonb_build_object('order_id',v_order.id,'route_distance_km',v_order.route_distance_km,
  'billable_distance_km',v_order.billable_distance_km,'rate_per_km',v_order.minimum_rate_per_km,
  'vehicle_type',v_order.delivery_vehicle_type,'delivery_fee_paise',v_order.delivery_fee_paise,
  'delivery_fee_payment_status',v_order.delivery_fee_payment_status,
  'delivery_fee_collected_at',v_order.delivery_fee_collected_at,
  'pickup_lat',v_order.delivery_pickup_lat,'pickup_lng',v_order.delivery_pickup_lng,
  'drop_lat',v_order.delivery_drop_lat,'drop_lng',v_order.delivery_drop_lng,
  'payment_status',v_order.payment_status,'order_status',v_order.status);
end;
$function$;
revoke all on function public.fr_customer_market_delivery_details(uuid) from public,anon;
grant execute on function public.fr_customer_market_delivery_details(uuid) to authenticated;

create or replace function public.fr_mark_market_delivery_fee_collected_after_code()
returns trigger language plpgsql security definer set search_path=''
as $function$
begin
 if new.service_type='GROCERY' and new.verified_at is not null and old.verified_at is null then
   update public.fr_market_orders set delivery_fee_payment_status='collected',
     delivery_fee_collected_at=coalesce(delivery_fee_collected_at,now()),updated_at=now()
   where id=new.booking_id and customer_id=new.customer_user_id and status='delivered';
 end if;
 return new;
end;
$function$;
drop trigger if exists fr_market_delivery_fee_collected_after_code on public.fr_service_completion_codes;
create trigger fr_market_delivery_fee_collected_after_code
after update of verified_at on public.fr_service_completion_codes
for each row execute function public.fr_mark_market_delivery_fee_collected_after_code();
