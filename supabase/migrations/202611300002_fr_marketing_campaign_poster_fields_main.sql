alter table public.fr_marketing_campaigns add column if not exists store_id uuid;
alter table public.fr_marketing_campaigns add column if not exists store_name text not null default 'Public';
alter table public.fr_marketing_campaigns add column if not exists offer_text text;
alter table public.fr_marketing_campaigns add column if not exists poster_image_url text;
create index if not exists fr_marketing_campaign_store_idx on public.fr_marketing_campaigns(store_id,status);
