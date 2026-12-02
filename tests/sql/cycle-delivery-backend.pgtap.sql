-- pgTAP regression suite for DRAFT_fr_cycle_delivery_backend_workflow.sql.
-- Run only in a disposable/local Supabase database AFTER explicitly applying the draft.
begin;
select plan(12);
select has_table('public','fr_cycle_delivery_partner_profiles','Cycle partner profile table exists');
select has_table('public','fr_cycle_delivery_orders','Cycle delivery orders table exists');
select has_function('public','fr_cycle_delivery_set_availability',array['boolean'],'Approval-guarded partner availability RPC exists');
select has_function('public','fr_cycle_delivery_list_available_orders',array[]::text[],'Safe available-order summary RPC exists');
select has_function('public','fr_cycle_delivery_accept_order',array['uuid'],'Accept-order RPC exists');
select has_function('public','fr_cycle_delivery_update_status',array['uuid','text'],'Status RPC exists');
select has_function('public','fr_cycle_delivery_cancel_order',array['uuid'],'Customer cancellation RPC exists');
select has_column('public','fr_cycle_delivery_orders','pickup_completed_at','Pickup completion timestamp exists');
select has_column('public','fr_cycle_delivery_orders','on_the_way_at','On-the-way timestamp exists');
select has_column('public','fr_cycle_delivery_orders','delivered_at','Delivered timestamp exists');
select ok((select relrowsecurity from pg_class where oid='public.fr_cycle_delivery_orders'::regclass),'Orders table RLS enabled');
select ok((select relrowsecurity from pg_class where oid='public.fr_cycle_delivery_partner_profiles'::regclass),'Partner table RLS enabled');
select * from finish();
rollback;
