create or replace function public.fr_agent_find_customer(p_phone text)
returns table(customer_id uuid,customer_name text,customer_phone text)
language plpgsql security definer set search_path=''
as $$
declare v_digits text;
begin
 if auth.uid() is null or not public.fr_is_universal_booking_agent() then raise exception 'Support agent or admin access required'; end if;
 v_digits:=regexp_replace(coalesce(p_phone,''),'[^0-9]','','g');
 if length(v_digits)<8 or length(v_digits)>15 then raise exception 'Enter a valid registered phone number'; end if;
 return query
 select p.id,p.full_name,p.phone from public.profiles p
 where regexp_replace(coalesce(p.phone,''),'[^0-9]','','g') like '%'||v_digits
 order by p.created_at desc limit 5;
end $$;
revoke all on function public.fr_agent_find_customer(text) from public;
grant execute on function public.fr_agent_find_customer(text) to authenticated;
