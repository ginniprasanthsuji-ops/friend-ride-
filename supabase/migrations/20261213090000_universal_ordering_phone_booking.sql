-- This migration is intentionally a schema verification checkpoint.
-- The universal-ordering schema and lifecycle RPCs were installed by the
-- preceding timestamped migrations (20261213064224 through 20261213065416).
-- Keep this checkpoint idempotent: never re-create those objects with stale
-- signatures or overwrite the live lifecycle functions.
do $$
begin
 if to_regclass('public.fr_universal_quotation_requests') is null
    or to_regclass('public.fr_universal_quotation_lines') is null
    or to_regclass('public.fr_universal_quotation_photos') is null
    or to_regclass('public.fr_universal_quotation_versions') is null
    or to_regclass('public.fr_phone_bookings') is null
    or to_regclass('public.fr_support_agents') is null then
   raise exception 'Universal ordering schema is incomplete; prerequisite migrations must be applied first.';
 end if;
 if to_regprocedure('public.fr_partner_list_universal_quotations()') is null
    or to_regprocedure('public.fr_partner_respond_universal_request(uuid,text)') is null
    or to_regprocedure('public.fr_partner_submit_universal_quote(uuid,jsonb,bigint,text)') is null
    or to_regprocedure('public.fr_customer_universal_quotation_action(uuid,text,text)') is null
    or to_regprocedure('public.fr_agent_create_phone_booking(uuid,text,text,uuid,text,jsonb,text)') is null
    or to_regprocedure('public.fr_agent_reassign_universal_booking(uuid,uuid)') is null
    or to_regprocedure('public.fr_phone_booking_mark_payment(uuid,bigint,text,text)') is null then
   raise exception 'Universal ordering lifecycle RPCs are incomplete; prerequisite migrations must be applied first.';
 end if;
end $$;
