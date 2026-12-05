create or replace function public.fr_delivery_partner_portal_list_shop_offers()
returns table(order_id uuid, order_number text, offer_deadline timestamptz, offered_at timestamptz)
language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid();
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_uid
   and lower(coalesce(p.partner_approval_status,''))='approved'
   and lower(coalesce(p.role,'')) in ('partner','driver')) then
   raise exception 'Approved partner account required';
 end if;
 return query
 select r.order_id, o.order_number::text, r.response_deadline, c.notified_at
 from public.fr_partner_order_routes r
 join public.fr_partner_order_candidates c on c.route_id=r.id
 join public.shop_orders o on o.id=r.order_id
 where c.partner_id=v_uid and c.priority=r.current_priority
   and c.response_status='notified' and r.status='offered'
   and r.accepted_partner_id is null and r.response_deadline>=now()
 order by c.notified_at desc limit 50;
end; $$;
revoke all on function public.fr_delivery_partner_portal_list_shop_offers() from public,anon;
grant execute on function public.fr_delivery_partner_portal_list_shop_offers() to authenticated;