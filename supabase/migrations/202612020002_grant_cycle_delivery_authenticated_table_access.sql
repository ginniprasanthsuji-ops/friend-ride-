-- Grant only the operations protected by Cycle Delivery RLS policies.
grant select, insert on table public.fr_cycle_delivery_partner_profiles to authenticated;
grant select, insert on table public.fr_cycle_delivery_orders to authenticated;
revoke all on table public.fr_cycle_delivery_partner_profiles from anon;
revoke all on table public.fr_cycle_delivery_orders from anon;
