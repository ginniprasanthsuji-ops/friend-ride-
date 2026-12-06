-- Return the actual shop pickup address and customer drop address after claim.
create or replace function public.fr_delivery_partner_claim_grocery(p_assignment_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
 v_uid uuid:=auth.uid();
 v_order public.fr_market_orders%rowtype;
 v_assignment public.fr_market_delivery_assignments%rowtype;
 v_pickup_address text;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_uid and
   ((p.role='driver' and p.driver_approval_status='approved') or
    (p.role='partner' and p.partner_approval_status='approved'
      and lower(coalesce(p.partner_category,'')) ~ '(delivery|courier|goods|parcel|cycle|ride|grocery|market|store)'))) then
   raise exception 'Approved delivery partner required';
 end if;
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
end; $$;
revoke all on function public.fr_delivery_partner_claim_grocery(uuid) from public,anon;
grant execute on function public.fr_delivery_partner_claim_grocery(uuid) to authenticated;
