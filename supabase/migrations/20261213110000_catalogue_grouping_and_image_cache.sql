-- Catalogue grouping and product-image cache metadata.
-- Keep original partner catalogue rows so the selected pack can still be quoted.
create or replace function public.fr_normalize_catalogue_product_name(p_name text)
returns text
language sql
immutable
parallel safe
set search_path=''
as $function$
  select trim(regexp_replace(
    regexp_replace(
      regexp_replace(
        regexp_replace(
          regexp_replace(
            regexp_replace(replace(lower(coalesce(p_name,'')),'suger','sugar'),
              '\m(?:pavu|paavu|pav|quarter|one[[:space:]]+fourth|half)[[:space:]]*(?:of[[:space:]]*)?(?:kg|kilo(gram)?s?)?\M',' ','gi'),
            '\m([0-9]+[[:space:]]*/[[:space:]]*[0-9]+|[0-9]+([.][0-9]+)?)[[:space:]]*(kg|kgs|kilograms?|g|gm|gms|grams?|ltr|litres?|liters?|ml|millilitres?|milliliters?|pcs?|pieces?|packets?|packs?|dozen)\M',' ','gi'),
          '\m(pack|packet|packets|packs|pouch|pouches|sachet|sachets)[[:space:]]*(of[[:space:]]*)?[0-9]+\M',' ','gi'),
        '\m[0-9]+[[:space:]]*/[[:space:]]*[0-9]+\M',' ','gi'),
      '[^a-z0-9]+',' ','g'),
    '[[:space:]]+',' ','g'));
$function$;;

alter table public.fr_catalogue_master_items
  add column if not exists image_source text,
  add column if not exists image_cached_at timestamptz,
  add column if not exists normalized_name text generated always as
    (public.fr_normalize_catalogue_product_name(item_name)) stored;

alter table public.fr_partner_catalogue_items
  add column if not exists image_source text,
  add column if not exists image_cached_at timestamptz,
  add column if not exists normalized_name text generated always as
    (public.fr_normalize_catalogue_product_name(item_name)) stored;

create index if not exists fr_catalogue_master_grouped_idx
  on public.fr_catalogue_master_items(category, normalized_name) where is_active=true;
create index if not exists fr_partner_catalogue_grouped_idx
  on public.fr_partner_catalogue_items(partner_id, category, normalized_name) where available=true;

create or replace function public.fr_customer_list_partner_catalogue_grouped(p_store_id uuid)
returns table(
  id uuid, master_sku text, item_name text, category text, description text,
  price_paise bigint, offer_price_paise bigint, image_url text, available boolean,
  prescription_required boolean, pack_options jsonb
)
language sql
stable
security definer
set search_path=''
as $function$
  with eligible as (
    select c.*,
      row_number() over(
        partition by c.category,c.normalized_name
        order by (nullif(c.image_url,'') is not null) desc,
                 (c.price_paise is not null) desc,c.created_at asc,c.id
      ) as rn
    from public.fr_partner_catalogue_items c
    join public.profiles p on p.id=c.partner_id
    where c.partner_id=p_store_id
      and lower(coalesce(p.role,''))='partner'
      and lower(coalesce(p.partner_approval_status,''))='approved'
      and c.available=true
  ), options as (
    select c.category,c.normalized_name,
      jsonb_agg(jsonb_build_object(
        'catalogue_item_id',c.id,
        'label',coalesce(nullif(btrim(c.unit),''),nullif(substring(c.item_name from '([0-9].*)$'),''),'Standard'),
        'unit',coalesce(c.unit,''),
        'price_paise',c.price_paise,
        'offer_price_paise',c.offer_price_paise,
        'image_url',coalesce(c.image_url,'')
      ) order by c.created_at,c.id) as pack_options
    from public.fr_partner_catalogue_items c
    where c.partner_id=p_store_id and c.available=true
    group by c.category,c.normalized_name
  )
  select e.id,e.master_sku,
    regexp_replace(e.item_name,
      '[[:space:]]*[-–—(]?[[:space:]]*(?:[0-9]+[[:space:]]*/[[:space:]]*[0-9]+|[0-9]+([.][0-9]+)?)[[:space:]]*(?:kg|kgs|kilograms?|g|gm|gms|grams?|ltr|litres?|liters?|ml|pcs?|pieces?|packets?|packs?)[[:space:]]*\)?[[:space:]]*$','', 'i'),
    e.category,e.description,e.price_paise,e.offer_price_paise,e.image_url,e.available,
    e.prescription_required,o.pack_options
  from eligible e
  join options o on o.category=e.category and o.normalized_name=e.normalized_name
  where e.rn=1
  order by e.category,e.item_name;
$function$;

create or replace function public.fr_customer_list_master_catalogue_grouped(
  p_category text default null,p_search text default null
)
returns table(
  id uuid,master_sku text,item_name text,category text,brand text,description text,
  image_url text,pack_options jsonb
)
language sql
stable
security definer
set search_path=''
as $function$
  with eligible as (
    select m.*,
      row_number() over(
        partition by m.category,m.normalized_name
        order by (nullif(m.image_url,'') is not null) desc,m.sort_order,m.created_at,m.id
      ) rn
    from public.fr_catalogue_master_items m
    where m.is_active=true
      and (p_category is null or lower(m.category)=lower(p_category))
      and (p_search is null or m.item_name ilike '%'||p_search||'%' or m.brand ilike '%'||p_search||'%')
  ), options as (
    select m.category,m.normalized_name,
      jsonb_agg(jsonb_build_object(
        'master_id',m.id,
        'label',coalesce(nullif(btrim(m.unit),''),nullif(substring(m.item_name from '([0-9].*)$'),''),'Standard'),
        'unit',coalesce(m.unit,''),
        'brand',coalesce(m.brand,''),
        'image_url',coalesce(m.image_url,'')
      ) order by m.sort_order,m.created_at,m.id) as pack_options
    from public.fr_catalogue_master_items m
    where m.is_active=true
    group by m.category,m.normalized_name
  )
  select e.id,e.master_sku,
    regexp_replace(e.item_name,
      '[[:space:]]*[-–—(]?[[:space:]]*(?:[0-9]+[[:space:]]*/[[:space:]]*[0-9]+|[0-9]+([.][0-9]+)?)[[:space:]]*(?:kg|kgs|kilograms?|g|gm|gms|grams?|ltr|litres?|liters?|ml|pcs?|pieces?|packets?|packs?)[[:space:]]*\)?[[:space:]]*$','', 'i'),
    e.category,e.brand,e.description,e.image_url,o.pack_options
  from eligible e
  join options o on o.category=e.category and o.normalized_name=e.normalized_name
  where e.rn=1
  order by e.sort_order,e.item_name;
$function$;

revoke all on function public.fr_customer_list_partner_catalogue_grouped(uuid) from public;
grant execute on function public.fr_customer_list_partner_catalogue_grouped(uuid) to anon,authenticated;
revoke all on function public.fr_customer_list_master_catalogue_grouped(text,text) from public;
grant execute on function public.fr_customer_list_master_catalogue_grouped(text,text) to anon,authenticated;
