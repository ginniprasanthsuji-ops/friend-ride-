-- Extend metadata to the live food menu and food add-ons tables.
alter table public.food_items
 add column if not exists thumbnail_url text,
 add column if not exists image_source text,
 add column if not exists image_license text,
 add column if not exists image_author text,
 add column if not exists image_attribution_required boolean not null default false,
 add column if not exists image_status text not null default 'needs_review' check(image_status in ('ok','generated','placeholder','needs_review','manual')),
 add column if not exists image_credit_url text;
alter table public.food_addons
 add column if not exists image_url text,
 add column if not exists thumbnail_url text,
 add column if not exists image_source text,
 add column if not exists image_license text,
 add column if not exists image_author text,
 add column if not exists image_attribution_required boolean not null default false,
 add column if not exists image_status text not null default 'needs_review' check(image_status in ('ok','generated','placeholder','needs_review','manual')),
 add column if not exists image_credit_url text;
create index if not exists food_items_image_status_idx on public.food_items(image_status);
create index if not exists food_addons_image_status_idx on public.food_addons(image_status);