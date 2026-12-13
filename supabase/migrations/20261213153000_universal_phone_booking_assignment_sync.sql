-- Keep phone-booking assignment state in sync with the universal quotation request.
create or replace function public.fr_partner_respond_universal_request(p_request_id uuid,p_action text)
returns text language plpgsql security definer set search_path=''
as $$
declare v_status text;
begin
 if auth.uid() is null or p_action not in ('accept','reject') then raise exception 'Invalid partner action'; end if;
 select status into v_status from public.fr_universal_quotation_requests where id=p_request_id and partner_id=auth.uid() for update;
 if not found then raise exception 'Assigned request not found'; end if;
 if v_status not in ('requested','assigned','modification_requested') then raise exception 'Request is not awaiting partner response'; end if;
 if p_action='accept' then
  update public.fr_universal_quotation_requests set status='accepted_by_partner',updated_at=now() where id=p_request_id;
  update public.fr_phone_bookings set assignment_status='accepted',updated_at=now() where quotation_id=p_request_id and assigned_partner_id=auth.uid() and assignment_status in ('assigned','reassigned');
 else
  update public.fr_universal_quotation_requests set status='partner_rejected',partner_id=null,updated_at=now() where id=p_request_id;
  update public.fr_phone_bookings set assignment_status='rejected',updated_at=now() where quotation_id=p_request_id and assigned_partner_id=auth.uid() and assignment_status in ('assigned','reassigned');
 end if;
 return case when p_action='accept' then 'accepted_by_partner' else 'partner_rejected' end;
end $$;
create or replace function public.fr_agent_reassign_universal_booking(p_request_id uuid,p_partner_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_status text; v_category text;
begin
 if auth.uid() is null or not public.fr_is_universal_booking_agent() then raise exception 'Support agent or admin access required'; end if;
 select status,category_name into v_status,v_category from public.fr_universal_quotation_requests where id=p_request_id for update;
 if not found then raise exception 'Booking not found'; end if;
 if not exists(select 1 from public.profiles p where p.id=p_partner_id and lower(coalesce(p.role,''))='partner' and lower(coalesce(p.partner_approval_status,''))='approved' and (lower(coalesce(p.partner_category,''))=lower(v_category) or position(lower(coalesce(p.partner_category,'')) in lower(v_category))>0 or position(lower(v_category) in lower(coalesce(p.partner_category,'')))>0)) then raise exception 'Approved partner/category mismatch'; end if;
 update public.fr_universal_quotation_requests set partner_id=p_partner_id,status='requested',assigned_at=now(),updated_at=now() where id=p_request_id;
 update public.fr_phone_bookings set assigned_partner_id=p_partner_id,assignment_status='reassigned',acceptance_deadline=now()+interval '10 minutes',updated_at=now() where quotation_id=p_request_id;
 return p_request_id;
end $$;
revoke all on function public.fr_partner_respond_universal_request(uuid,text) from public;
revoke all on function public.fr_agent_reassign_universal_booking(uuid,uuid) from public;
grant execute on function public.fr_partner_respond_universal_request(uuid,text) to authenticated;
grant execute on function public.fr_agent_reassign_universal_booking(uuid,uuid) to authenticated;
