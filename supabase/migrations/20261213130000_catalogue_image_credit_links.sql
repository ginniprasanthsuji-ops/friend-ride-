alter table public.fr_catalogue_master_items add column if not exists image_credit_url text;
alter table public.fr_partner_catalogue_items add column if not exists image_credit_url text;
alter table public.fr_food_items add column if not exists image_credit_url text;
alter table public.shop_products add column if not exists image_credit_url text;