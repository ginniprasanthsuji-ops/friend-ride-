create or replace function public.fr_delivery_partner_portal_list_available_parcels()
returns table(id uuid,tracking_id text,parcel_description text,weight_kg numeric,created_at timestamptz)
language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid();
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_uid and lower(coalesce(p.role,''))='driver'
   and lower(coalesce(p.driver_approval_status,''))='approved') then
   raise exception 'Approved driver login required';
 end if;
 return query
 select p.id,p.tracking_id,p.parcel_description,p.weight_kg,p.created_at
 from public.fr_parcel_orders p
 where p.status='requested' and p.driver_id is null
 order by p.created_at asc
 limit 50;
end; $$;
revoke all on function public.fr_delivery_partner_portal_list_available_parcels() from public,anon;
grant execute on function public.fr_delivery_partner_portal_list_available_parcels() to authenticated;