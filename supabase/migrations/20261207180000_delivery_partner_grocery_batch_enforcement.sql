-- Include Grocery delivery assignments in the existing ten-order partner batch.
-- All changes are limited to delivery-partner dispatch accounting.
create or replace function public.fr_delivery_partner_assert_batch_capacity(p_partner_id uuid)
returns void language plpgsql security definer set search_path=''
as $function$
declare v_completed bigint:=0; v_active bigint:=0;
begin
 if p_partner_id is null then raise exception 'Authentication required'; end if;
 perform pg_advisory_xact_lock(hashtextextended('fr-delivery-batch:'||p_partner_id::text,0));
 select
  (select count(*) from public.shop_delivery_assignments a where a.driver_id=p_partner_id and lower(coalesce(a.status,'')) in ('delivered','completed'))
 +(select count(*) from public.fr_food_deliveries d where d.delivery_partner_id=p_partner_id and lower(coalesce(d.delivery_status,''))='delivered')
 +(select count(*) from public.fr_parcel_orders p where p.driver_id=p_partner_id and lower(coalesce(p.status,''))='delivered')
 +(select count(*) from public.fr_cycle_delivery_orders c where c.partner_user_id=p_partner_id and lower(coalesce(c.status,''))='delivered')
 +(select count(*) from public.fr_goods_orders g where g.driver_id=p_partner_id and lower(coalesce(g.status,''))='delivered')
 +(select count(*) from public.fr_market_delivery_assignments m where m.driver_id=p_partner_id and lower(coalesce(m.status,''))='delivered')
 into v_completed;
 select
  (select count(*) from public.shop_delivery_assignments a where a.driver_id=p_partner_id and lower(coalesce(a.status,'')) not in ('delivered','completed','cancelled','canceled','rejected','failed'))
 +(select count(*) from public.fr_food_deliveries d where d.delivery_partner_id=p_partner_id and lower(coalesce(d.delivery_status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
 +(select count(*) from public.fr_parcel_orders p where p.driver_id=p_partner_id and lower(coalesce(p.status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
 +(select count(*) from public.fr_cycle_delivery_orders c where c.partner_user_id=p_partner_id and lower(coalesce(c.status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
 +(select count(*) from public.fr_goods_orders g where g.driver_id=p_partner_id and lower(coalesce(g.status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
 +(select count(*) from public.fr_market_delivery_assignments m where m.driver_id=p_partner_id and lower(coalesce(m.status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
 into v_active;
 if mod(v_completed,10)+v_active>=10 then
  raise exception 'DELIVERY_BATCH_LIMIT: Complete the current batch of 10 delivery orders before accepting the next batch' using errcode='P0001';
 end if;
end; $function$;

create or replace function public.fr_delivery_partner_portal_my_batch()
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_uid uuid:=auth.uid(); v_completed bigint:=0; v_active bigint:=0; v_done_in_batch bigint:=0;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_uid and
 ((p.role='driver' and p.driver_approval_status='approved') or
 (p.role='partner' and p.partner_approval_status='approved' and lower(coalesce(p.partner_category,'')) ~ '(delivery|courier|food|goods|parcel|cycle|ride|grocery|market|store)'))) then
 raise exception 'Approved delivery partner required'; end if;
 select
  (select count(*) from public.shop_delivery_assignments a where a.driver_id=v_uid and lower(coalesce(a.status,'')) in ('delivered','completed'))
 +(select count(*) from public.fr_food_deliveries d where d.delivery_partner_id=v_uid and lower(coalesce(d.delivery_status,''))='delivered')
 +(select count(*) from public.fr_parcel_orders p where p.driver_id=v_uid and lower(coalesce(p.status,''))='delivered')
 +(select count(*) from public.fr_cycle_delivery_orders c where c.partner_user_id=v_uid and lower(coalesce(c.status,''))='delivered')
 +(select count(*) from public.fr_goods_orders g where g.driver_id=v_uid and lower(coalesce(g.status,''))='delivered')
 +(select count(*) from public.fr_market_delivery_assignments m where m.driver_id=v_uid and lower(coalesce(m.status,''))='delivered')
 into v_completed;
 select
  (select count(*) from public.shop_delivery_assignments a where a.driver_id=v_uid and lower(coalesce(a.status,'')) not in ('delivered','completed','cancelled','canceled','rejected','failed'))
 +(select count(*) from public.fr_food_deliveries d where d.delivery_partner_id=v_uid and lower(coalesce(d.delivery_status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
 +(select count(*) from public.fr_parcel_orders p where p.driver_id=v_uid and lower(coalesce(p.status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
 +(select count(*) from public.fr_cycle_delivery_orders c where c.partner_user_id=v_uid and lower(coalesce(c.status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
 +(select count(*) from public.fr_goods_orders g where g.driver_id=v_uid and lower(coalesce(g.status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
 +(select count(*) from public.fr_market_delivery_assignments m where m.driver_id=v_uid and lower(coalesce(m.status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
 into v_active;
 v_done_in_batch:=mod(v_completed,10);
 return jsonb_build_object('completed_total',v_completed,'completed_in_batch',v_done_in_batch,'active_orders',v_active,
 'batch_number',floor(v_completed/10.0)+1,'remaining_acceptances',greatest(0,10-v_done_in_batch-v_active),
 'next_batch_unlocked',(v_done_in_batch=0 and v_active=0 and v_completed>0),'batch_size',10);
end; $function$;

create or replace function public.fr_delivery_partner_claim_grocery(p_assignment_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_uid uuid:=auth.uid(); v_order public.fr_market_orders%rowtype; v_assignment public.fr_market_delivery_assignments%rowtype; v_pickup_address text;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_uid and
   ((p.role='driver' and p.driver_approval_status='approved') or
    (p.role='partner' and p.partner_approval_status='approved'
      and lower(coalesce(p.partner_category,'')) ~ '(delivery|courier|goods|parcel|cycle|ride|grocery|market|store)'))) then
   raise exception 'Approved delivery partner required';
 end if;
 perform public.fr_delivery_partner_assert_batch_capacity(v_uid);
 update public.fr_market_delivery_assignments
 set driver_id=v_uid,status='accepted',accepted_at=now(),updated_at=now()
 where id=p_assignment_id and status='available' and driver_id is null
 returning * into v_assignment;
 if not found then return jsonb_build_object('ok',false,'code','already_claimed'); end if;
 select * into v_order from public.fr_market_orders where id=v_assignment.order_id;
 select p.address into v_pickup_address from public.profiles p where p.id=v_order.partner_id;
 return jsonb_build_object('ok',true,'assignment_id',v_assignment.id,'order_id',v_order.id,
   'order_number',v_order.order_number,'pickup_partner_id',v_order.partner_id,
   'pickup_address',v_pickup_address,'drop_address',v_order.delivery_address,'status',v_assignment.status);
end; $function$;

revoke all on function public.fr_delivery_partner_assert_batch_capacity(uuid) from public,anon;
grant execute on function public.fr_delivery_partner_assert_batch_capacity(uuid) to authenticated;
revoke all on function public.fr_delivery_partner_portal_my_batch() from public,anon;
grant execute on function public.fr_delivery_partner_portal_my_batch() to authenticated;
revoke all on function public.fr_delivery_partner_claim_grocery(uuid) from public,anon;
grant execute on function public.fr_delivery_partner_claim_grocery(uuid) to authenticated;
