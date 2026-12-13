create or replace function public.fr_agent_list_approved_partners()
returns table(partner_id uuid,partner_name text,partner_category text)
language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null or not public.fr_is_universal_booking_agent() then raise exception 'Support agent or admin access required'; end if;
 return query select p.id,coalesce(nullif(p.business_name,''),nullif(p.full_name,''),'Partner'),coalesce(p.partner_category,'')
 from public.profiles p where lower(coalesce(p.role,''))='partner' and lower(coalesce(p.partner_approval_status,''))='approved'
 order by coalesce(p.business_name,p.full_name) limit 500;
end $$;
revoke all on function public.fr_agent_list_approved_partners() from public;
grant execute on function public.fr_agent_list_approved_partners() to authenticated;
