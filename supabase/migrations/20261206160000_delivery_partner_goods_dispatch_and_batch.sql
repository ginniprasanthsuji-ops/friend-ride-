-- FRIEND RIDE Delivery Partner: safe Goods dispatch and 10-order batch enforcement.
-- Exposes only non-sensitive offer summaries; full sender/receiver details remain hidden
-- until the authenticated partner atomically accepts the Goods order.
begin;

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
    + (select count(*) from public.fr_goods_orders g
      where g.driver_id=p_partner_id and lower(coalesce(g.status,''))='delivered')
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
    + (select count(*) from public.fr_goods_orders g
      where g.driver_id=p_partner_id and lower(coalesce(g.status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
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
declare
  v_uid uuid:=auth.uid();
  v_completed bigint:=0;
  v_active bigint:=0;
  v_done_in_batch bigint:=0;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.profiles p where p.id=v_uid and (
    (lower(coalesce(p.role,''))='driver' and lower(coalesce(p.driver_approval_status,''))='approved')
    or (lower(coalesce(p.role,''))='partner' and lower(coalesce(p.partner_approval_status,''))='approved'
      and lower(coalesce(p.partner_category,'')) ~ '(delivery|courier|food|goods|parcel|cycle)')
  )) then raise exception 'Approved delivery partner required'; end if;

  select
    (select count(*) from public.shop_delivery_assignments a where a.driver_id=v_uid and lower(coalesce(a.status,'')) in ('delivered','completed'))
    + (select count(*) from public.fr_food_deliveries d where d.delivery_partner_id=v_uid and lower(coalesce(d.delivery_status,''))='delivered')
    + (select count(*) from public.fr_parcel_orders p where p.driver_id=v_uid and lower(coalesce(p.status,''))='delivered')
    + (select count(*) from public.fr_cycle_delivery_orders c where c.partner_user_id=v_uid and lower(coalesce(c.status,''))='delivered')
    + (select count(*) from public.fr_goods_orders g where g.driver_id=v_uid and lower(coalesce(g.status,''))='delivered')
  into v_completed;

  select
    (select count(*) from public.shop_delivery_assignments a where a.driver_id=v_uid and lower(coalesce(a.status,'')) not in ('delivered','completed','cancelled','canceled','rejected','failed'))
    + (select count(*) from public.fr_food_deliveries d where d.delivery_partner_id=v_uid and lower(coalesce(d.delivery_status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
    + (select count(*) from public.fr_parcel_orders p where p.driver_id=v_uid and lower(coalesce(p.status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
    + (select count(*) from public.fr_cycle_delivery_orders c where c.partner_user_id=v_uid and lower(coalesce(c.status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
    + (select count(*) from public.fr_goods_orders g where g.driver_id=v_uid and lower(coalesce(g.status,'')) not in ('delivered','cancelled','canceled','rejected','failed'))
  into v_active;

  v_done_in_batch:=mod(v_completed,10);
  return jsonb_build_object(
    'completed_total',v_completed,
    'completed_in_batch',v_done_in_batch,
    'active_orders',v_active,
    'batch_number',floor(v_completed/10.0)+1,
    'remaining_acceptances',greatest(0,10-v_done_in_batch-v_active),
    'next_batch_unlocked',(v_done_in_batch=0 and v_active=0 and v_completed>0),
    'batch_size',10
  );
end;
$$;

create or replace function public.fr_delivery_partner_list_available_goods()
returns table(id uuid,tracking_id text,weight_kg numeric,created_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid:=auth.uid();
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.profiles p where p.id=v_uid and (
    (lower(coalesce(p.role,''))='driver' and lower(coalesce(p.driver_approval_status,''))='approved')
    or (lower(coalesce(p.role,''))='partner' and lower(coalesce(p.partner_approval_status,''))='approved'
      and lower(coalesce(p.partner_category,'')) ~ '(delivery|courier|goods|parcel)')
  )) then raise exception 'Approved Goods delivery partner required'; end if;
  return query
    select g.id,g.tracking_id,g.weight_kg,g.created_at
    from public.fr_goods_orders g
    where g.status='requested' and g.driver_id is null
    order by g.created_at asc
    limit 50;
end;
$$;

create or replace function public.fr_driver_accept_goods(p_goods_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid:=auth.uid(); v_rows integer;
begin
  if v_uid is null or not exists(select 1 from public.profiles p where p.id=v_uid and (
    (lower(coalesce(p.role,''))='driver' and lower(coalesce(p.driver_approval_status,''))='approved')
    or (lower(coalesce(p.role,''))='partner' and lower(coalesce(p.partner_approval_status,''))='approved'
      and lower(coalesce(p.partner_category,'')) ~ '(delivery|courier|goods|parcel)')
  )) then raise exception 'Approved Goods delivery partner required'; end if;

  perform public.fr_delivery_partner_assert_batch_capacity(v_uid);
  update public.fr_goods_orders
    set driver_id=v_uid,status='accepted',accepted_at=now(),updated_at=now()
    where id=p_goods_id and status='requested' and driver_id is null;
  get diagnostics v_rows=row_count;
  return v_rows=1;
end;
$$;

create or replace function public.fr_driver_update_goods_status(
  p_goods_id uuid,
  p_new_status text,
  p_payment_collected boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid:=auth.uid(); v_current text; v_rows integer;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  select lower(g.status) into v_current
    from public.fr_goods_orders g
    where g.id=p_goods_id and g.driver_id=v_uid
    for update;
  if not found then raise exception 'Assigned Goods order not found'; end if;

  if (v_current='accepted' and p_new_status='picked_up') then
    update public.fr_goods_orders set status='picked_up',updated_at=now()
      where id=p_goods_id and driver_id=v_uid and status='accepted';
  elsif (v_current='picked_up' and p_new_status='out_for_delivery') then
    if coalesce(p_payment_collected,false) is not true then
      raise exception 'Confirm cash-on-delivery payment collection before dispatch';
    end if;
    update public.fr_goods_orders set status='out_for_delivery',payment_collected=true,updated_at=now()
      where id=p_goods_id and driver_id=v_uid and status='picked_up';
  elsif (v_current='out_for_delivery' and p_new_status='delivered') then
    update public.fr_goods_orders set status='delivered',delivered_at=now(),updated_at=now()
      where id=p_goods_id and driver_id=v_uid and status='out_for_delivery' and payment_collected=true;
  else
    raise exception 'Invalid Goods delivery status transition';
  end if;
  get diagnostics v_rows=row_count;
  if v_rows<>1 then raise exception 'Goods order status changed; refresh and try again'; end if;
  return jsonb_build_object('ok',true,'goods_id',p_goods_id,'status',p_new_status);
end;
$$;

revoke all on function public.fr_delivery_partner_assert_batch_capacity(uuid) from public,anon;
revoke all on function public.fr_delivery_partner_portal_my_batch() from public,anon;
revoke all on function public.fr_delivery_partner_list_available_goods() from public,anon;
revoke all on function public.fr_driver_accept_goods(uuid) from public,anon;
revoke all on function public.fr_driver_update_goods_status(uuid,text,boolean) from public,anon;
grant execute on function public.fr_delivery_partner_assert_batch_capacity(uuid) to authenticated;
grant execute on function public.fr_delivery_partner_portal_my_batch() to authenticated;
grant execute on function public.fr_delivery_partner_list_available_goods() to authenticated;
grant execute on function public.fr_driver_accept_goods(uuid) to authenticated;
grant execute on function public.fr_driver_update_goods_status(uuid,text,boolean) to authenticated;

commit;
