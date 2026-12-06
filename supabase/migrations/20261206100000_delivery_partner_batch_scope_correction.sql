-- Keep Shop-owner/Friend Mart order acceptance separate from courier delivery batches.
-- Courier batches count only assigned delivery work, not store-owner order confirmations.

create or replace function public.fr_delivery_partner_assert_batch_capacity(p_partner_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_completed bigint := 0;
  v_active bigint := 0;
begin
  if p_partner_id is null then raise exception 'Authentication required'; end if;
  perform pg_advisory_xact_lock(hashtextextended('fr-delivery-batch:' || p_partner_id::text, 0));

  select
    (select count(*) from public.shop_delivery_assignments a
      where a.driver_id=p_partner_id and lower(coalesce(a.status,'')) in ('delivered','completed'))
    + (select count(*) from public.fr_food_deliveries d
      where d.delivery_partner_id=p_partner_id and lower(coalesce(d.delivery_status,''))='delivered')
    + (select count(*) from public.fr_parcel_orders p
      where p.driver_id=p_partner_id and lower(coalesce(p.status,''))='delivered')
    + (select count(*) from public.fr_cycle_delivery_orders c
      where c.partner_user_id=p_partner_id and lower(coalesce(c.status,''))='delivered')
  into v_completed;

  select
    (select count(*) from public.shop_delivery_assignments a
      where a.driver_id=p_partner_id and lower(coalesce(a.status,'')) not in ('delivered','completed','cancelled','canceled','rejected','failed'))
    + (select count(*) from public.fr_food_deliveries d
      where d.delivery_partner_id=p_partner_id and lower(coalesce(d.delivery_status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
    + (select count(*) from public.fr_parcel_orders p
      where p.driver_id=p_partner_id and lower(coalesce(p.status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
    + (select count(*) from public.fr_cycle_delivery_orders c
      where c.partner_user_id=p_partner_id and lower(coalesce(c.status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
  into v_active;

  if mod(v_completed,10)+v_active >= 10 then
    raise exception 'DELIVERY_BATCH_LIMIT: Complete the current batch of 10 delivery orders before accepting the next batch'
      using errcode='P0001';
  end if;
end;
$$;

create or replace function public.fr_delivery_partner_portal_my_batch()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid:=auth.uid(); v_completed bigint:=0; v_active bigint:=0; v_done_in_batch bigint:=0;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_uid and
   ((p.role='driver' and p.driver_approval_status='approved') or
    (p.role='partner' and p.partner_approval_status='approved' and lower(coalesce(p.partner_category,'')) ~ '(delivery|courier|food|goods|parcel|cycle)'))) then
   raise exception 'Approved delivery partner required';
 end if;
 select
   (select count(*) from public.shop_delivery_assignments a where a.driver_id=v_uid and lower(coalesce(a.status,'')) in ('delivered','completed'))
  +(select count(*) from public.fr_food_deliveries d where d.delivery_partner_id=v_uid and lower(coalesce(d.delivery_status,''))='delivered')
  +(select count(*) from public.fr_parcel_orders p where p.driver_id=v_uid and lower(coalesce(p.status,''))='delivered')
  +(select count(*) from public.fr_cycle_delivery_orders c where c.partner_user_id=v_uid and lower(coalesce(c.status,''))='delivered')
 into v_completed;
 select
   (select count(*) from public.shop_delivery_assignments a where a.driver_id=v_uid and lower(coalesce(a.status,'')) not in ('delivered','completed','cancelled','canceled','rejected','failed'))
  +(select count(*) from public.fr_food_deliveries d where d.delivery_partner_id=v_uid and lower(coalesce(d.delivery_status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
  +(select count(*) from public.fr_parcel_orders p where p.driver_id=v_uid and lower(coalesce(p.status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
  +(select count(*) from public.fr_cycle_delivery_orders c where c.partner_user_id=v_uid and lower(coalesce(c.status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
 into v_active;
 v_done_in_batch:=mod(v_completed,10);
 return jsonb_build_object('completed_total',v_completed,'completed_in_batch',v_done_in_batch,
   'active_orders',v_active,'batch_number',floor(v_completed/10.0)+1,
   'remaining_acceptances',greatest(0,10-v_done_in_batch-v_active),
   'next_batch_unlocked',(v_done_in_batch=0 and v_active=0 and v_completed>0),
   'batch_size',10);
end;
$$;

-- Restore the original notified-offer validation and atomic route acceptance.
-- This is a Shop-owner offer workflow, not a courier delivery acceptance.
create or replace function public.fr_accept_partner_order(p_order_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_route public.fr_partner_order_routes%rowtype; v_candidate public.fr_partner_order_candidates%rowtype;
begin
 if v_uid is null then raise exception 'Login required'; end if;
 select * into v_route from public.fr_partner_order_routes where order_id=p_order_id for update;
 if not found then raise exception 'Order offer not found'; end if;
 if v_route.status<>'offered' or v_route.accepted_partner_id is not null then return jsonb_build_object('ok',false,'code','already_accepted'); end if;
 if now()>v_route.response_deadline then return jsonb_build_object('ok',false,'code','offer_expired'); end if;
 select * into v_candidate from public.fr_partner_order_candidates where route_id=v_route.id and partner_id=v_uid and priority=v_route.current_priority and response_status='notified' for update;
 if not found then raise exception 'This order is not assigned to your partner account'; end if;
 update public.fr_partner_order_routes set status='accepted',accepted_partner_id=v_uid,accepted_at=now(),updated_at=now() where id=v_route.id;
 update public.fr_partner_order_candidates set response_status=case when partner_id=v_uid then 'accepted' else 'superseded' end,responded_at=case when partner_id=v_uid then now() else responded_at end where route_id=v_route.id;
 insert into public.fr_app_notifications(user_id,notification_type,title,body,action_url,related_order_id,dedupe_key)
 values(v_uid,'partner_order_accepted','Order accepted','You have accepted this order.','./index.html#partnerOrders',p_order_id,'partner-accepted:'||p_order_id::text)
 on conflict (user_id,dedupe_key) where dedupe_key is not null do nothing;
 return jsonb_build_object('ok',true,'order_id',p_order_id,'accepted_partner_id',v_uid,'accepted_at',now());
end; $$;
