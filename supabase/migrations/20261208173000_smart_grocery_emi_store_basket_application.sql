-- Persist the customer's approved grocery store and selected basket with the EMI application.
alter table public.fr_smart_grocery_emi_applications
  add column if not exists selected_store_id uuid references public.profiles(id) on delete restrict,
  add column if not exists selected_store_name text,
  add column if not exists selected_items jsonb not null default '[]'::jsonb,
  add column if not exists selected_basket_total_paise bigint;

alter table public.fr_smart_grocery_emi_applications
  drop constraint if exists fr_sg_emi_store_basket_consistent;
alter table public.fr_smart_grocery_emi_applications
  add constraint fr_sg_emi_store_basket_consistent check (
    (selected_store_id is null and selected_store_name is null
      and selected_items = '[]'::jsonb and selected_basket_total_paise is null)
    or
    (selected_store_id is not null
      and selected_store_name is not null
      and char_length(btrim(selected_store_name)) between 1 and 160
      and jsonb_typeof(selected_items) = 'array'
      and jsonb_array_length(selected_items) between 1 and 100
      and selected_basket_total_paise is not null
      and selected_basket_total_paise > 0)
  );

revoke select on table public.fr_smart_grocery_emi_applications from authenticated;
grant select (
  id, customer_id, applicant_name, phone, occupation, monthly_income_band,
  score_availability, credit_check_consent, consent_version, consented_at,
  status, credit_limit, created_at, updated_at, reviewed_at,
  selected_store_id, selected_store_name, selected_items, selected_basket_total_paise
) on public.fr_smart_grocery_emi_applications to authenticated;

revoke insert on table public.fr_smart_grocery_emi_applications from authenticated;
grant insert (
  customer_id, applicant_name, phone, occupation, monthly_income_band,
  score_availability, credit_check_consent, consent_version, consented_at,
  selected_store_id, selected_store_name, selected_items, selected_basket_total_paise
) on public.fr_smart_grocery_emi_applications to authenticated;


-- Validate the submitted store and every basket line against the live approved catalogue.
-- This prevents a client from forging a store, item, price, quantity, or basket total.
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
  v_count integer := 0;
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
    raise exception 'Duplicate basket items are not allowed' using errcode = '22023';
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
    v_count := v_count + 1;
  end loop;

  if v_total <> new.selected_basket_total_paise then
    raise exception 'Basket total does not match the verified catalogue prices' using errcode = '22023';
  end if;

  new.selected_store_name := left(coalesce(nullif(btrim(v_store.business_name),''), nullif(btrim(v_store.full_name),''), 'Approved local grocery store'),160);
  return new;
end;
$function$;

revoke all on function private.fr_validate_smart_grocery_emi_basket() from public, anon, authenticated;
drop trigger if exists trg_fr_validate_smart_grocery_emi_basket on public.fr_smart_grocery_emi_applications;
create trigger trg_fr_validate_smart_grocery_emi_basket
before insert or update of selected_store_id, selected_items, selected_basket_total_paise
on public.fr_smart_grocery_emi_applications
for each row execute function private.fr_validate_smart_grocery_emi_basket();
