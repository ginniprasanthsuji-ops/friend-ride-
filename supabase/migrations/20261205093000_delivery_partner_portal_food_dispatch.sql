create or replace function public.fr_delivery_partner_portal_list_available_food()
returns table(delivery_id uuid, order_id uuid, order_number text, restaurant_name text, created_at timestamptz)
language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid();
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_uid and (
   (lower(coalesce(p.role,''))='driver' and lower(coalesce(p.driver_approval_status,''))='approved')
   or (lower(coalesce(p.role,''))='partner' and lower(coalesce(p.partner_approval_status,''))='approved'
       and lower(coalesce(p.partner_category,'')) in ('food','food delivery','food_delivery','delivery','delivery partner','delivery_partner'))
 )) then raise exception 'Approved food delivery partner required'; end if;
 return query
 select d.id,o.id,o.order_number::text,r.name::text,o.created_at
 from public.fr_food_deliveries d
 join public.fr_food_orders o on o.id=d.order_id
 left join public.fr_restaurants r on r.id=o.restaurant_id
 where d.delivery_status='waiting' and d.delivery_partner_id is null
   and d.partner_type='friend_ride' and o.delivery_type='friend_ride'
   and o.order_status in ('ready','accepted','preparing')
 order by o.created_at asc limit 50;
end; $$;
revoke all on function public.fr_delivery_partner_portal_list_available_food() from public,anon;
grant execute on function public.fr_delivery_partner_portal_list_available_food() to authenticated;

create or replace function public.fr_delivery_partner_accept_food(p_delivery_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_order uuid; v_rows integer;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_uid and (
   (lower(coalesce(p.role,''))='driver' and lower(coalesce(p.driver_approval_status,''))='approved')
   or (lower(coalesce(p.role,''))='partner' and lower(coalesce(p.partner_approval_status,''))='approved'
       and lower(coalesce(p.partner_category,'')) in ('food','food delivery','food_delivery','delivery','delivery partner','delivery_partner'))
 )) then raise exception 'Approved food delivery partner required'; end if;
 update public.fr_food_deliveries d set delivery_partner_id=v_uid,delivery_status='assigned'
 from public.fr_food_orders o
 where d.id=p_delivery_id and d.order_id=o.id
   and d.delivery_status='waiting' and d.delivery_partner_id is null
   and d.partner_type='friend_ride' and o.delivery_type='friend_ride'
   and o.order_status in ('ready','accepted','preparing')
 returning d.order_id into v_order;
 get diagnostics v_rows=row_count;
 if v_rows=0 then return jsonb_build_object('ok',false,'code','unavailable_or_already_assigned'); end if;
 return jsonb_build_object('ok',true,'order_id',v_order,'delivery_id',p_delivery_id,'status','assigned');
end; $$;
revoke all on function public.fr_delivery_partner_accept_food(uuid) from public,anon;
grant execute on function public.fr_delivery_partner_accept_food(uuid) to authenticated;