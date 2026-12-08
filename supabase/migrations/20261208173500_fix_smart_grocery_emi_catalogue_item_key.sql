-- Match the basket snapshot key emitted by the current customer frontend.
create or replace function private.fr_validate_smart_grocery_emi_basket()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_store public.profiles%rowtype;
  v_product public.fr_partner_catalogue_items%rowtype;
  v_item jsonb;
  v_item_id uuid;
  v_quantity integer;
  v_unit_price bigint;
  v_line_total bigint;
  v_total bigint := 0;
  v_distinct_count integer;
begin
  if (select auth.uid()) is null or new.customer_id <> (select auth.uid()) then
    raise exception 'Customer session does not match the application owner' using errcode = '42501';
  end if;

  if new.selected_store_id is null then
    if new.selected_store_name is not null
       or new.selected_items <> '[]'::jsonb
       or new.selected_basket_total_paise is not null then
      raise exception 'Store and basket details must be submitted together' using errcode = '22023';
    end if;
    return new;
  end if;

  select * into v_store
  from public.profiles
  where id = new.selected_store_id
    and lower(coalesce(role,'')) = 'partner'
    and lower(coalesce(partner_approval_status,'')) = 'approved'
    and lower(coalesce(partner_category,'')) in ('local_store','vegetables');
  if not found then
    raise exception 'Selected store is not an approved grocery store' using errcode = '22023';
  end if;

  if jsonb_typeof(new.selected_items) <> 'array'
     or jsonb_array_length(new.selected_items) not between 1 and 100 then
    raise exception 'Basket must contain between 1 and 100 items' using errcode = '22023';
  end if;

  select count(distinct (value->>'catalogue_item_id'))
  into v_distinct_count
  from jsonb_array_elements(new.selected_items);
  if v_distinct_count <> jsonb_array_length(new.selected_items) then
    raise exception 'Duplicate or missing catalogue items are not allowed' using errcode = '22023';
  end if;

  for v_item in select value from jsonb_array_elements(new.selected_items)
  loop
    v_item_id := (v_item->>'catalogue_item_id')::uuid;
    v_quantity := (v_item->>'quantity')::integer;
    if v_quantity is null or v_quantity < 1 or v_quantity > 999 then
      raise exception 'Invalid basket quantity' using errcode = '22023';
    end if;

    select * into v_product
    from public.fr_partner_catalogue_items
    where id = v_item_id
      and partner_id = new.selected_store_id
      and available = true
      and coalesce(prescription_required,false) = false;
    if not found then
      raise exception 'A basket item is unavailable in the selected store' using errcode = '22023';
    end if;

    v_unit_price := coalesce(v_product.offer_price_paise, v_product.price_paise);
    if v_unit_price is null or v_unit_price <= 0 then
      raise exception 'A basket item has no valid store price' using errcode = '22023';
    end if;
    v_line_total := v_unit_price * v_quantity;

    if coalesce(v_item->>'item_name','') <> v_product.item_name
       or coalesce(v_item->>'category','') <> coalesce(v_product.category,'Grocery')
       or coalesce(v_item->>'unit','') <> coalesce(v_product.unit,'')
       or (v_item->>'unit_price_paise')::bigint <> v_unit_price
       or (v_item->>'line_total_paise')::bigint <> v_line_total then
      raise exception 'Basket item details or price no longer match the live store catalogue' using errcode = '22023';
    end if;

    v_total := v_total + v_line_total;
  end loop;

  if v_total <> new.selected_basket_total_paise then
    raise exception 'Basket total does not match verified catalogue prices' using errcode = '22023';
  end if;

  new.selected_store_name := left(coalesce(nullif(btrim(v_store.business_name),''), nullif(btrim(v_store.full_name),''), 'Approved local grocery store'),160);
  return new;
end;
$function$;

revoke all on function private.fr_validate_smart_grocery_emi_basket() from public, anon, authenticated;
