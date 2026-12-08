-- Tighten Smart Grocery EMI API column exposure.
-- Customers/admins only receive fields required by the Phase 1 screens.
-- Internal reviewer IDs, lender references, and internal review notes remain server-side.

revoke select on table public.fr_smart_grocery_emi_applications from authenticated;
grant select (
  id, customer_id, applicant_name, phone, occupation, monthly_income_band,
  score_availability, credit_check_consent, consent_version, consented_at,
  status, credit_limit, created_at, updated_at, reviewed_at
) on public.fr_smart_grocery_emi_applications to authenticated;

revoke select on table public.fr_smart_grocery_emi_reviews from authenticated;
