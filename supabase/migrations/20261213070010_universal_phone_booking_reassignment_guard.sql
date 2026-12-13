-- Restrict support reassignment to rejected bookings or a missed 10-minute response window.
create or replace function public.fr_agent_reassign_universal_booking(p_request_id uuid,p_partner_id uuid)
returns uuid
language plpgsql
security definer
set search_path=''
as $$
declare
 v_status text;
 v_category text;
 v_source text;
 v_booking_id uuid;
 v_assignment_status text;
 v_deadline timestamptz;
begin
 if auth.uid() is null or not public.fr_is_universal_booking_agent() then
  raise exception 'Support agent or admin access required';
 end if;
 select status,category_name,source into v_status,v_category,v_source
 from public.fr_universal_quotation_requests where id=p_request_id for update;
 if not found then raise exception 'Booking not found'; end if;
 if v_source<>'phone' then raise exception 'Only support-created phone bookings can be reassigned here'; end if;
 select id,assignment_status,acceptance_deadline into v_booking_id,v_assignment_status,v_deadline
 from public.fr_phone_bookings where quotation_id=p_request_id for update;
 if not found then raise exception 'Phone booking record not found'; end if;
 if v_assignment_status not in ('rejected','expired')
    and not (v_assignment_status in ('assigned','reassigned') and v_deadline is not null and now()>v_deadline) then
  raise exception 'Reassignment is allowed only after partner rejection or expiry of the 10-minute response window';
 end if;
 if not exists(
  select 1 from public.profiles p
  where p.id=p_partner_id
   and lower(coalesce(p.role,''))='partner'
   and lower(coalesce(p.partner_approval_status,''))='approved'
   and (lower(coalesce(p.partner_category,''))=lower(v_category)
    or position(lower(coalesce(p.partner_category,'')) in lower(v_category))>0
    or position(lower(v_category) in lower(coalesce(p.partner_category,'')))>0)
 ) then raise exception 'Approved partner/category mismatch'; end if;
 update public.fr_universal_quotation_requests
 set partner_id=p_partner_id,status='requested',assigned_at=now(),updated_at=now()
 where id=p_request_id;
 update public.fr_phone_bookings
 set assigned_partner_id=p_partner_id,assignment_status='reassigned',
     acceptance_deadline=now()+interval '10 minutes',updated_at=now()
 where id=v_booking_id;
 return p_request_id;
end;
$$;
revoke all on function public.fr_agent_reassign_universal_booking(uuid,uuid) from public;
grant execute on function public.fr_agent_reassign_universal_booking(uuid,uuid) to authenticated;
