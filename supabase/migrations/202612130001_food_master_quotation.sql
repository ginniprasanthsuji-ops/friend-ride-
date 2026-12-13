create table if not exists public.food_categories (
 id uuid primary key default gen_random_uuid(), name text not null unique, sort_order int not null default 0,
 is_active boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.food_addons (
 id uuid primary key default gen_random_uuid(), name text not null unique, applicable_categories text[] not null default '{}',
 is_active boolean not null default true, sort_order int not null default 0, created_at timestamptz not null default now()
);
create table if not exists public.food_items (
 id uuid primary key default gen_random_uuid(), category_id uuid not null references public.food_categories(id) on delete restrict,
 name text not null, is_veg boolean not null, portion_options text[] not null default '{}', spice_applicable boolean not null default false,
 allowed_addon_ids uuid[] not null default '{}', image_url text, is_active boolean not null default true, sort_order int not null default 0,
 is_seasonal boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(category_id,name)
);
create index if not exists food_items_category_active_sort_idx on public.food_items(category_id,is_active,sort_order);
create index if not exists food_items_name_search_idx on public.food_items using gin(to_tsvector('simple',name));
create table if not exists public.restaurant_item_availability (
 restaurant_id uuid not null references public.fr_restaurants(id) on delete cascade,
 item_id uuid not null references public.food_items(id) on delete cascade,
 is_available boolean not null default true, updated_at timestamptz not null default now(),
 primary key(restaurant_id,item_id)
);
create table if not exists public.quotation_request (
 id uuid primary key default gen_random_uuid(), customer_id uuid not null references auth.users(id) on delete cascade,
 restaurant_id uuid references public.fr_restaurants(id) on delete set null, delivery_address text not null default '',
 status text not null default 'requested' check(status in ('requested','quoted','accepted','rejected','expired','paid')),
 customer_note text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 expires_at timestamptz
);
create table if not exists public.quotation_items (
 id uuid primary key default gen_random_uuid(), quotation_id uuid not null references public.quotation_request(id) on delete cascade,
 item_id uuid references public.food_items(id) on delete restrict, display_name text not null, qty int not null check(qty between 1 and 99),
 portion text, spice text, addons jsonb not null default '[]'::jsonb, note text not null default '',
 created_at timestamptz not null default now()
);
create table if not exists public.quotation_response (
 id uuid primary key default gen_random_uuid(), quotation_id uuid not null unique references public.quotation_request(id) on delete cascade,
 restaurant_id uuid not null references public.fr_restaurants(id) on delete cascade, delivery_charge numeric(12,2) not null default 0 check(delivery_charge>=0),
 packing_charge numeric(12,2) not null default 0 check(packing_charge>=0), total numeric(12,2) not null default 0 check(total>=0),
 valid_until timestamptz not null default (now()+interval '24 hours'), status text not null default 'quoted' check(status in ('quoted','accepted','rejected','expired','paid')),
 restaurant_note text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.quotation_response_items (
 id uuid primary key default gen_random_uuid(), response_id uuid not null references public.quotation_response(id) on delete cascade,
 quotation_item_id uuid not null references public.quotation_items(id) on delete cascade, item_price numeric(12,2) not null default 0 check(item_price>=0),
 addon_prices jsonb not null default '{}'::jsonb, is_available boolean not null default true, line_total numeric(12,2) not null default 0 check(line_total>=0),
 unique(response_id,quotation_item_id)
);
alter table public.food_categories enable row level security;
alter table public.food_addons enable row level security;
alter table public.food_items enable row level security;
alter table public.restaurant_item_availability enable row level security;
alter table public.quotation_request enable row level security;
alter table public.quotation_items enable row level security;
alter table public.quotation_response enable row level security;
alter table public.quotation_response_items enable row level security;
drop policy if exists food_categories_public_read on public.food_categories;
create policy food_categories_public_read on public.food_categories for select to anon,authenticated using(is_active);
drop policy if exists food_addons_public_read on public.food_addons;
create policy food_addons_public_read on public.food_addons for select to anon,authenticated using(is_active);
drop policy if exists food_items_public_read on public.food_items;
create policy food_items_public_read on public.food_items for select to anon,authenticated using(is_active);
drop policy if exists restaurant_availability_public_read on public.restaurant_item_availability;
create policy restaurant_availability_public_read on public.restaurant_item_availability for select to anon,authenticated using(true);
drop policy if exists quotation_request_customer_all on public.quotation_request;
create policy quotation_request_customer_all on public.quotation_request for all to authenticated using(customer_id=(select auth.uid())) with check(customer_id=(select auth.uid()));
drop policy if exists quotation_items_customer_all on public.quotation_items;
create policy quotation_items_customer_all on public.quotation_items for all to authenticated using(exists(select 1 from public.quotation_request q where q.id=quotation_id and q.customer_id=(select auth.uid()))) with check(exists(select 1 from public.quotation_request q where q.id=quotation_id and q.customer_id=(select auth.uid())));
drop policy if exists quotation_request_restaurant_read on public.quotation_request;
create policy quotation_request_restaurant_read on public.quotation_request for select to authenticated using(exists(select 1 from public.fr_restaurants r where r.id=restaurant_id and r.owner_id=(select auth.uid())));
drop policy if exists quotation_response_restaurant_all on public.quotation_response;
create policy quotation_response_restaurant_all on public.quotation_response for all to authenticated using(exists(select 1 from public.fr_restaurants r where r.id=restaurant_id and r.owner_id=(select auth.uid()))) with check(exists(select 1 from public.fr_restaurants r where r.id=restaurant_id and r.owner_id=(select auth.uid())));
drop policy if exists quotation_response_customer_read on public.quotation_response;
create policy quotation_response_customer_read on public.quotation_response for select to authenticated using(exists(select 1 from public.quotation_request q where q.id=quotation_id and q.customer_id=(select auth.uid())));
drop policy if exists quotation_response_items_restaurant_all on public.quotation_response_items;
create policy quotation_response_items_restaurant_all on public.quotation_response_items for all to authenticated using(exists(select 1 from public.quotation_response z join public.fr_restaurants r on r.id=z.restaurant_id where z.id=response_id and r.owner_id=(select auth.uid()))) with check(exists(select 1 from public.quotation_response z join public.fr_restaurants r on r.id=z.restaurant_id where z.id=response_id and r.owner_id=(select auth.uid())));
drop policy if exists quotation_response_items_customer_read on public.quotation_response_items;
create policy quotation_response_items_customer_read on public.quotation_response_items for select to authenticated using(exists(select 1 from public.quotation_response z join public.quotation_request q on q.id=z.quotation_id where z.id=response_id and q.customer_id=(select auth.uid())));
grant select on public.food_categories,public.food_addons,public.food_items,public.restaurant_item_availability to anon,authenticated;
grant select,insert,update,delete on public.quotation_request,public.quotation_items to authenticated;
grant select,insert,update,delete on public.quotation_response,public.quotation_response_items to authenticated;
