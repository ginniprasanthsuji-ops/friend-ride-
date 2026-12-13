-- Every market catalogue order must be priced by the Partner.
-- Ignore catalogue/listed prices and customer-supplied price fields.
-- Preserve the existing partner quotation and customer acceptance RPCs.
create or replace function public.fr_customer_place_market_order(
 p_store_id uuid, p_delivery_address text, p_items jsonb
) returns jsonb
language plpgsql security definer set search_path=''
as $function$
declare
 v_uid uuid:=auth.uid();
 v_order_id uuid;
 v_order_number text;
 v_item jsonb;
 v_name text;
 v_qty integer;
 v_rx boolean;
 v_catalogue_id uuid;
 v_image text;
 v_count integer:=0;
 v_code text;
 v_role text;
begin
 select lower(coalesce(p.role,'')) into v_role
 from public.profiles p where p.id=v_uid;

 if v_uid is null or v_role not in ('customer','admin') then
   raise exception 'Customer or Admin login required';
 end if;

 if not exists(
   select 1 from public.profiles p
   where p.id=p_store_id
     and lower(coalesce(p.role,''))='partner'
     and lower(coalesce(p.partner_approval_status,'pending'))='approved'
 ) then
   raise exception 'Selected Partner store is not approved';
 end if;

 if coalesce(length(btrim(p_delivery_address)),0)<8
    or length(p_delivery_address)>1000 then
   raise exception 'Valid delivery address required';
 end if;

 if jsonb_typeof(p_items)<>'array'
    or jsonb_array_length(p_items)<1
    or jsonb_array_length(p_items)>50 then
   raise exception 'Cart must contain 1 to 50 items';
 end if;

 v_order_number:='FRM-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
 insert into public.fr_market_orders(order_number,customer_id,partner_id,delivery_address,status,payment_status,total_amount_paise,quote_subtotal_paise)
 values(v_order_number,v_uid,p_store_id,btrim(p_delivery_address),'quote_requested','unpaid',null,null)
 returning id into v_order_id;

 for v_item in select value from jsonb_array_elements(p_items) loop
   v_name:=btrim(coalesce(v_item->>'name',''));
   v_qty:=greatest(1,least(99,coalesce((v_item->>'quantity')::integer,1)));
   v_rx:=coalesce((v_item->>'prescription_required')::boolean,false);
   v_catalogue_id:=nullif(v_item->>'catalogue_item_id','')::uuid;
   v_image:=nullif(v_item->>'image_url','');

   if v_name='' or length(v_name)>180 then
     raise exception 'Invalid item name';
   end if;

   -- A catalogue reference is used only to verify it belongs to this store.
   -- Its price is deliberately never read or copied into the order.
   if v_catalogue_id is not null and not exists(
     select 1 from public.fr_partner_catalogue_items c
     where c.id=v_catalogue_id
       and c.partner_id=p_store_id
       and c.available=true
   ) then
     raise exception 'Catalogue item does not belong to selected store or is unavailable';
   end if;

   insert into public.fr_market_order_items(
     order_id,item_name,quantity,prescription_required,
     unit_price_paise,partner_quote_paise,catalogue_item_id,image_url
   ) values(
     v_order_id,v_name,v_qty,v_rx,
     null,null,v_catalogue_id,v_image
   );

   v_count:=v_count+1;
 end loop;

 v_code:=public.fr_customer_issue_service_completion_code('GROCERY',v_order_id);

 insert into public.fr_ride_notifications(user_id,title,message)
 values(p_store_id,'New Store Order','మీ Storeకు కొత్త quotation request వచ్చింది: '||v_order_number);

 return jsonb_build_object(
   'ok',true,
   'order_id',v_order_id,
   'order_number',v_order_number,
   'status','quote_requested',
   'items',v_count,
   'subtotal_paise',null,
   'completion_code_issued',v_code is not null
 );
end;
$function$;

-- Keep the current v2 client RPC wired to the corrected quotation-first function.
create or replace function public.fr_customer_place_market_order_v2(
 p_store_id uuid,
 p_delivery_address text,
 p_items jsonb,
 p_request_key uuid default null
) returns jsonb
language plpgsql security definer set search_path=''
as $function$
begin
 return public.fr_customer_place_market_order(p_store_id,p_delivery_address,p_items);
end;
$function$;

revoke all on function public.fr_customer_place_market_order(uuid,text,jsonb) from public,anon;
grant execute on function public.fr_customer_place_market_order(uuid,text,jsonb) to authenticated;
revoke all on function public.fr_customer_place_market_order_v2(uuid,text,jsonb,uuid) from public,anon;
grant execute on function public.fr_customer_place_market_order_v2(uuid,text,jsonb,uuid) to authenticated;
