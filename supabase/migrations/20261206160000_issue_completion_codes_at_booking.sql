-- Issue customer completion codes inside the actual booking transactions for Goods, Parcel and Market orders.
create or replace function public.fr_customer_get_parcel_delivery_otp(p_parcel_id uuid)
returns text language plpgsql security definer set search_path=''
as $function$
declare v_otp text; v_bytes bytea; v_parcel public.fr_parcel_orders%rowtype;
begin
 select * into v_parcel from public.fr_parcel_orders where id=p_parcel_id and customer_id=auth.uid() for update;
 if not found then raise exception 'Parcel not found'; end if;
 if v_parcel.status in ('delivered','cancelled','rejected') then raise exception 'Parcel is no longer active'; end if;
 if v_parcel.otp_issued_at is not null and v_parcel.otp_issued_at>now()-interval '60 seconds' then
  raise exception 'Please wait 60 seconds before requesting another OTP';
 end if;
 v_bytes:=extensions.gen_random_bytes(4);
 v_otp:=lpad(((get_byte(v_bytes,0)::bigint*16777216+get_byte(v_bytes,1)::bigint*65536+get_byte(v_bytes,2)::bigint*256+get_byte(v_bytes,3)::bigint)%1000000)::text,6,'0');
 update public.fr_parcel_orders set delivery_otp_hash=extensions.digest(convert_to(v_otp,'UTF8'),'sha256'),
  otp_issued_at=now(),otp_expires_at=now()+interval '7 days',otp_attempts=0,updated_at=now()
 where id=p_parcel_id;
 return v_otp;
end;
$function$;

create or replace function public.fr_customer_create_parcel_request(
 p_sender_name text,p_sender_phone text,p_pickup_address text,p_receiver_name text,p_receiver_phone text,
 p_delivery_address text,p_description text,p_weight_kg numeric
) returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_uid uuid:=auth.uid(); v_id uuid; v_tracking text; v_otp text;
begin
 if v_uid is null or not exists(select 1 from public.profiles p where p.id=v_uid and lower(coalesce(p.role,''))='customer') then raise exception 'Customer login required'; end if;
 if length(btrim(coalesce(p_sender_name,''))) not between 2 and 100 or length(btrim(coalesce(p_receiver_name,''))) not between 2 and 100
  or coalesce(p_sender_phone,'') !~ '^[0-9]{10}$' or coalesce(p_receiver_phone,'') !~ '^[0-9]{10}$'
  or length(btrim(coalesce(p_pickup_address,'')))<8 or length(btrim(coalesce(p_delivery_address,'')))<8
  or length(btrim(coalesce(p_description,'')))<2 or p_weight_kg is null or p_weight_kg<=0 or p_weight_kg>500 then
  raise exception 'Please enter valid parcel details';
 end if;
 v_tracking:='FRP-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
 insert into public.fr_parcel_orders(tracking_id,customer_id,sender_name,sender_phone,pickup_address,receiver_name,receiver_phone,delivery_address,parcel_description,weight_kg)
 values(v_tracking,v_uid,btrim(p_sender_name),p_sender_phone,btrim(p_pickup_address),btrim(p_receiver_name),p_receiver_phone,btrim(p_delivery_address),btrim(p_description),p_weight_kg)
 returning id into v_id;
 v_otp:=public.fr_customer_get_parcel_delivery_otp(v_id);
 return jsonb_build_object('ok',true,'parcel_id',v_id,'tracking_id',v_tracking,'status','requested','payment_method','cash_on_delivery','completion_code',v_otp);
end;
$function$;

create or replace function public.fr_customer_create_goods_request(
 p_sender_name text,p_sender_phone text,p_pickup_address text,p_receiver_name text,p_receiver_phone text,
 p_delivery_address text,p_description text,p_weight_kg numeric,p_route_distance_km numeric
) returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_uid uuid:=auth.uid(); v_id uuid; v_tracking text; v_billable numeric; v_rate numeric:=12; v_charge numeric; v_code text;
begin
 if v_uid is null or not exists(select 1 from public.profiles p where p.id=v_uid and lower(coalesce(p.role,''))='customer') then raise exception 'Customer login required'; end if;
 if length(btrim(coalesce(p_sender_name,''))) not between 2 and 100 or length(btrim(coalesce(p_receiver_name,''))) not between 2 and 100
  or coalesce(p_sender_phone,'') !~ '^[0-9]{10}$' or coalesce(p_receiver_phone,'') !~ '^[0-9]{10}$'
  or length(btrim(coalesce(p_pickup_address,'')))<8 or length(btrim(coalesce(p_delivery_address,'')))<8
  or length(btrim(coalesce(p_description,'')))<2 or p_weight_kg is null or p_weight_kg<=0 or p_weight_kg>500
  or p_route_distance_km is null or p_route_distance_km<=0 or p_route_distance_km>1000 then raise exception 'Please enter valid goods delivery details'; end if;
 v_billable:=greatest(1,ceil(p_route_distance_km));v_charge:=greatest(12,ceil(v_billable*v_rate));
 v_tracking:='FRG-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
 insert into public.fr_goods_orders(tracking_id,customer_id,sender_name,sender_phone,pickup_address,receiver_name,receiver_phone,delivery_address,goods_description,weight_kg,route_distance_km,billable_distance_km,minimum_rate_per_km,estimated_charge)
 values(v_tracking,v_uid,btrim(p_sender_name),p_sender_phone,btrim(p_pickup_address),btrim(p_receiver_name),p_receiver_phone,btrim(p_delivery_address),btrim(p_description),p_weight_kg,p_route_distance_km,v_billable,v_rate,v_charge)
 returning id into v_id;
 v_code:=public.fr_customer_issue_service_completion_code('GOODS',v_id);
 return jsonb_build_object('ok',true,'goods_id',v_id,'tracking_id',v_tracking,'status','requested','route_distance_km',p_route_distance_km,'billable_distance_km',v_billable,'minimum_rate_per_km',v_rate,'estimated_charge',v_charge,'payment_method','cash_on_delivery','completion_code',v_code);
end;
$function$;

create or replace function public.fr_customer_place_market_order(
 p_store_id uuid,p_delivery_address text,p_items jsonb
) returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_uid uuid:=auth.uid();v_order_id uuid;v_order_number text;v_item jsonb;v_name text;v_qty integer;v_rx boolean;v_catalogue_id uuid;v_image text;v_price bigint;v_count integer:=0;v_code text;
begin
 if v_uid is null or not exists(select 1 from public.profiles p where p.id=v_uid and lower(coalesce(p.role,''))='customer') then raise exception 'Customer login required'; end if;
 if not exists(select 1 from public.profiles p where p.id=p_store_id and lower(coalesce(p.role,''))='partner' and lower(coalesce(p.partner_approval_status,'pending'))='approved') then raise exception 'Selected Partner store is not approved'; end if;
 if coalesce(length(btrim(p_delivery_address)),0)<8 or length(p_delivery_address)>1000 then raise exception 'Valid delivery address required'; end if;
 if jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>50 then raise exception 'Cart must contain 1 to 50 items'; end if;
 v_order_number:='FRM-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
 insert into public.fr_market_orders(order_number,customer_id,partner_id,delivery_address) values(v_order_number,v_uid,p_store_id,btrim(p_delivery_address)) returning id into v_order_id;
 for v_item in select value from jsonb_array_elements(p_items) loop
  v_name:=btrim(coalesce(v_item->>'name',''));v_qty:=greatest(1,least(99,coalesce((v_item->>'quantity')::integer,1)));v_rx:=coalesce((v_item->>'prescription_required')::boolean,false);
  v_catalogue_id:=nullif(v_item->>'catalogue_item_id','')::uuid;v_image:=nullif(v_item->>'image_url','');v_price:=nullif(v_item->>'unit_price_paise','')::bigint;
  if v_name='' or length(v_name)>180 then raise exception 'Invalid item name'; end if;
  if v_catalogue_id is not null and not exists(select 1 from public.fr_partner_catalogue_items c where c.id=v_catalogue_id and c.partner_id=p_store_id and c.available=true) then raise exception 'Catalogue item does not belong to selected store'; end if;
  insert into public.fr_market_order_items(order_id,item_name,quantity,prescription_required,unit_price_paise,partner_quote_paise,catalogue_item_id,image_url)
  values(v_order_id,v_name,v_qty,v_rx,v_price,v_price,v_catalogue_id,v_image);
  v_count:=v_count+1;
 end loop;
 v_code:=public.fr_customer_issue_service_completion_code('GROCERY',v_order_id);
 insert into public.fr_ride_notifications(user_id,title,message) values(p_store_id,'New Store Order','మీ Storeకు కొత్త Order వచ్చింది: '||v_order_number);
 return jsonb_build_object('ok',true,'order_id',v_order_id,'order_number',v_order_number,'status','quote_requested','items',v_count,'completion_code',v_code);
end;
$function$;

create or replace function public.fr_customer_place_multi_market_order(p_delivery_address text,p_stores jsonb)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_uid uuid:=auth.uid();v_group uuid:=gen_random_uuid();v_store jsonb;v_item jsonb;v_store_id uuid;v_order_id uuid;v_order_number text;v_items jsonb;v_name text;v_qty integer;v_rx boolean;v_catalogue_id uuid;v_image text;v_orders jsonb:='[]'::jsonb;v_seen uuid[]:=array[]::uuid[];v_count integer:=0;v_code text;
begin
 if v_uid is null or not exists(select 1 from public.profiles p where p.id=v_uid and lower(coalesce(p.role,''))='customer') then raise exception 'Customer login required'; end if;
 if coalesce(length(btrim(p_delivery_address)),0)<8 or length(p_delivery_address)>1000 then raise exception 'Valid delivery address required'; end if;
 if jsonb_typeof(p_stores)<>'array' or jsonb_array_length(p_stores)<1 or jsonb_array_length(p_stores)>20 then raise exception 'Checkout must contain 1 to 20 stores'; end if;
 for v_store in select value from jsonb_array_elements(p_stores) loop
  v_store_id:=nullif(v_store->>'store_id','')::uuid;v_items:=v_store->'items';
  if v_store_id is null or v_store_id=any(v_seen) then raise exception 'Invalid or duplicate store in checkout'; end if;
  v_seen:=array_append(v_seen,v_store_id);
  if not exists(select 1 from public.profiles p where p.id=v_store_id and lower(coalesce(p.role,''))='partner' and lower(coalesce(p.partner_approval_status,'pending'))='approved') then raise exception 'One selected store is not approved'; end if;
  if jsonb_typeof(v_items)<>'array' or jsonb_array_length(v_items)<1 or jsonb_array_length(v_items)>50 then raise exception 'Each store must contain 1 to 50 items'; end if;
  v_order_number:='FRM-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  insert into public.fr_market_orders(order_number,customer_id,partner_id,delivery_address,checkout_group_id) values(v_order_number,v_uid,v_store_id,btrim(p_delivery_address),v_group) returning id into v_order_id;
  for v_item in select value from jsonb_array_elements(v_items) loop
   v_name:=btrim(coalesce(v_item->>'name',''));v_qty:=greatest(1,least(99,coalesce((v_item->>'quantity')::integer,1)));v_rx:=coalesce((v_item->>'prescription_required')::boolean,false);
   v_catalogue_id:=nullif(v_item->>'catalogue_item_id','')::uuid;v_image:=nullif(v_item->>'image_url','');
   if v_name='' or length(v_name)>180 then raise exception 'Invalid item name'; end if;
   if v_catalogue_id is not null and not exists(select 1 from public.fr_partner_catalogue_items c where c.id=v_catalogue_id and c.partner_id=v_store_id and c.available=true) then raise exception 'Catalogue item does not belong to selected store'; end if;
   insert into public.fr_market_order_items(order_id,item_name,quantity,prescription_required,unit_price_paise,partner_quote_paise,catalogue_item_id,image_url) values(v_order_id,v_name,v_qty,v_rx,null,null,v_catalogue_id,v_image);
  end loop;
  v_code:=public.fr_customer_issue_service_completion_code('GROCERY',v_order_id);
  insert into public.fr_app_notifications(user_id,notification_type,title,body,action_url,related_order_id,dedupe_key)
  values(v_store_id,'partner_order','కొత్త ఆర్డర్ వచ్చింది','మీ షాప్‌కు కొత్త ఆర్డర్ వచ్చింది: '||v_order_number,'./index.html#partnerOrders',v_order_id,'multi-store-order:'||v_order_id::text)
  on conflict(user_id,dedupe_key) where dedupe_key is not null do nothing;
  v_count:=v_count+1;v_orders:=v_orders||jsonb_build_array(jsonb_build_object('order_id',v_order_id,'order_number',v_order_number,'store_id',v_store_id,'completion_code',v_code));
 end loop;
 return jsonb_build_object('ok',true,'checkout_group_id',v_group,'order_count',v_count,'orders',v_orders);
end;
$function$;

create or replace function public.fr_laundry_provider_transition(p_booking_id uuid,p_action text)
returns public.fr_service_bookings language plpgsql security definer set search_path='public','auth'
as $function$
declare v_row public.fr_service_bookings;v_next text;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_action not in ('accept','start','complete') then raise exception 'Invalid action'; end if;
 select * into v_row from public.fr_service_bookings where id=p_booking_id and service_type='laundry' and assigned_provider_id=auth.uid() for update;
 if not found then raise exception 'Assigned Laundry booking not found'; end if;
 if p_action='accept' and v_row.status='assigned' then v_next:='accepted';
 elsif p_action='start' and v_row.status='accepted' then v_next:='in_progress';
 elsif p_action='complete' and v_row.status='in_progress' then
  if not exists(select 1 from public.fr_service_completion_codes c where c.service_type='LAUNDRY' and c.booking_id=p_booking_id and c.verified_at is not null) then raise exception 'Customer completion code verification is required'; end if;
  v_next:='completed';
 else raise exception 'Invalid Laundry status transition'; end if;
 update public.fr_service_bookings set status=v_next,updated_at=now() where id=p_booking_id returning * into v_row;
 return v_row;
end;
$function$;

revoke all on function public.fr_customer_get_parcel_delivery_otp(uuid) from public,anon;
grant execute on function public.fr_customer_get_parcel_delivery_otp(uuid) to authenticated;
revoke all on function public.fr_customer_create_parcel_request(text,text,text,text,text,text,text,numeric) from public,anon;
grant execute on function public.fr_customer_create_parcel_request(text,text,text,text,text,text,text,numeric) to authenticated;
