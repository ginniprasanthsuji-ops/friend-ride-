create or replace function public.fr_customer_place_market_checkout_v1(
  p_delivery_address text,
  p_stores jsonb,
  p_request_key uuid default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_group uuid := coalesce(p_request_key, gen_random_uuid());
  v_store jsonb;
  v_item jsonb;
  v_store_id uuid;
  v_order_id uuid;
  v_order_number text;
  v_name text;
  v_qty integer;
  v_catalogue_id uuid;
  v_image text;
  v_count integer;
  v_orders jsonb := '[]'::jsonb;
  v_existing integer;
begin
  select lower(coalesce(p.role,'')) into v_role
  from public.profiles p where p.id = v_uid;

  if v_uid is null or v_role not in ('customer','admin') then
    raise exception 'Customer or Admin login required';
  end if;
  if coalesce(length(btrim(p_delivery_address)),0) < 8 or length(p_delivery_address) > 1000 then
    raise exception 'Valid delivery address required';
  end if;
  if jsonb_typeof(p_stores) <> 'array'
     or jsonb_array_length(p_stores) < 1
     or jsonb_array_length(p_stores) > 10 then
    raise exception 'Checkout must contain 1 to 10 stores';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_group::text, 0));

  select count(*) into v_existing
  from public.fr_market_orders m
  where m.checkout_group_id = v_group and m.customer_id = v_uid;
  if v_existing > 0 then
    select coalesce(jsonb_agg(jsonb_build_object(
      'order_id',m.id,'order_number',m.order_number,'status',m.status,'partner_id',m.partner_id
    ) order by m.created_at), '[]'::jsonb)
    into v_orders
    from public.fr_market_orders m
    where m.checkout_group_id = v_group and m.customer_id = v_uid;
    return jsonb_build_object('ok',true,'checkout_group_id',v_group,'orders',v_orders,'idempotent_replay',true);
  end if;

  -- Validate the complete cart before inserting any order.
  for v_store in select value from jsonb_array_elements(p_stores) loop
    v_store_id := nullif(v_store->>'store_id','')::uuid;
    if v_store_id is null or not exists(
      select 1 from public.profiles p
      where p.id=v_store_id and lower(coalesce(p.role,''))='partner'
        and lower(coalesce(p.partner_approval_status,'pending'))='approved'
    ) then
      raise exception 'A selected Partner store is not approved';
    end if;
    if jsonb_typeof(v_store->'items') <> 'array'
       or jsonb_array_length(v_store->'items') < 1
       or jsonb_array_length(v_store->'items') > 50 then
      raise exception 'Each store must contain 1 to 50 items';
    end if;
    for v_item in select value from jsonb_array_elements(v_store->'items') loop
      v_name := btrim(coalesce(v_item->>'name',''));
      if v_name='' or length(v_name)>180 then raise exception 'Invalid item name'; end if;
      if coalesce((v_item->>'quantity')::numeric,0) <= 0
         or (v_item->>'quantity')::numeric > 99 then
        raise exception 'Invalid item quantity';
      end if;
      v_catalogue_id := nullif(v_item->>'catalogue_item_id','')::uuid;
      if v_catalogue_id is not null and not exists(
        select 1 from public.fr_partner_catalogue_items c
        where c.id=v_catalogue_id and c.partner_id=v_store_id and c.available=true
      ) then
        raise exception 'Catalogue item does not belong to selected store or is unavailable';
      end if;
    end loop;
  end loop;

  for v_store in select value from jsonb_array_elements(p_stores) loop
    v_store_id := (v_store->>'store_id')::uuid;
    v_order_number := 'FRM-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
    insert into public.fr_market_orders(
      order_number,customer_id,partner_id,delivery_address,status,payment_status,
      total_amount_paise,quote_subtotal_paise,checkout_group_id
    ) values(
      v_order_number,v_uid,v_store_id,btrim(p_delivery_address),'quote_requested','unpaid',
      null,null,v_group
    ) returning id into v_order_id;

    v_count := 0;
    for v_item in select value from jsonb_array_elements(v_store->'items') loop
      v_name := btrim(coalesce(v_item->>'name',''));
      v_qty := greatest(1,least(99,round((v_item->>'quantity')::numeric)::integer));
      v_catalogue_id := nullif(v_item->>'catalogue_item_id','')::uuid;
      v_image := nullif(v_item->>'image_url','');
      insert into public.fr_market_order_items(
        order_id,item_name,quantity,prescription_required,
        unit_price_paise,partner_quote_paise,catalogue_item_id,image_url
      ) values(
        v_order_id,v_name,v_qty,coalesce((v_item->>'prescription_required')::boolean,false),
        null,null,v_catalogue_id,v_image
      );
      v_count := v_count + 1;
    end loop;

    perform public.fr_customer_issue_service_completion_code('GROCERY',v_order_id);
    insert into public.fr_ride_notifications(user_id,title,message)
    values(v_store_id,'New Store Order','మీ Storeకు కొత్త quotation request వచ్చింది: '||v_order_number);

    v_orders := v_orders || jsonb_build_array(jsonb_build_object(
      'order_id',v_order_id,'order_number',v_order_number,'status','quote_requested',
      'partner_id',v_store_id,'items',v_count
    ));
  end loop;

  return jsonb_build_object('ok',true,'checkout_group_id',v_group,'orders',v_orders,'idempotent_replay',false);
end;
$function$;

revoke all on function public.fr_customer_place_market_checkout_v1(text,jsonb,uuid) from public;
grant execute on function public.fr_customer_place_market_checkout_v1(text,jsonb,uuid) to authenticated;