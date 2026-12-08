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
