-- Use the validated fr_vschool_submit_lead RPC for public lead capture.
-- The function validates Indian mobile numbers and enforces the supported lead types.
drop policy if exists fr_vschool_leads_authenticated_insert on public.fr_vschool_leads;
revoke insert on table public.fr_vschool_leads from authenticated;
