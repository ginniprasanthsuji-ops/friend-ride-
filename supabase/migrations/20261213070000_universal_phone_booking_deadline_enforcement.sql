-- Enforce the promised 10-minute response window for support-created phone bookings.
-- Keep normal catalogue/list/photo quotations on their existing accept/reject path.
create or replace function public.fr_partner_respond_universal_request(p_request_id uuid,p_action text)
returns text
language plpgsql
security definer
set search_path=''
as $$
declare
 v_status text;
 v_booking_id uuid;
 v_booking_partner uuid;
 v_assignment_status text;
 v_deadline timestamptz;
begin
 if auth.uid() is null or p_action not in ('accept','reject') then
  raise exception 'Invalid partner action';
 end if;

 select status into v_status
 from public.fr_universal_quotation_requests
 where id=p_request_id and partner_id=auth.uid()
 for update;
 if not found then raise exception 'Assigned request not found'; end if;

 select id,assigned_partner_id,assignment_status,acceptance_deadline
 into v_booking_id,v_booking_partner,v_assignment_status,v_deadline
 from public.fr_phone_bookings
 where quotation_id=p_request_id
 for update;

 if found then
  if v_booking_partner<>auth.uid() then raise exception 'Phone booking is not assigned to this partner'; end if;
  if v_assignment_status not in ('assigned','reassigned') then
   raise exception 'Phone booking is no longer awaiting a response';
  end if;
  if v_deadline is not null and now()>v_deadline then
   update public.fr_phone_bookings
    set assignment_status='expired',updated_at=now()
    where id=v_booking_id;
   update public.fr_universal_quotation_requests
    set status='expired',partner_id=null,updated_at=now()
    where id=p_request_id;
   return 'expired';
  end if;
 end if;

 if v_status not in ('requested','assigned','modification_requested') then
  raise exception 'Request is not awaiting partner response';
 end if;

 if p_action='accept' then
  update public.fr_universal_quotation_requests
   set status='accepted_by_partner',updated_at=now()
   where id=p_request_id;
  if v_booking_id is not null then
   update public.fr_phone_bookings
    set assignment_status='accepted',updated_at=now()
    where id=v_booking_id and assigned_partner_id=auth.uid();
  end if;
  return 'accepted_by_partner';
 else
  update public.fr_universal_quotation_requests
   set status='partner_rejected',partner_id=null,updated_at=now()
   where id=p_request_id;
  if v_booking_id is not null then
   update public.fr_phone_bookings
    set assignment_status='rejected',updated_at=now()
    where id=v_booking_id and assigned_partner_id=auth.uid();
  end if;
  return 'partner_rejected';
 end if;
end;
$$;
revoke all on function public.fr_partner_respond_universal_request(uuid,text) from public;
grant execute on function public.fr_partner_respond_universal_request(uuid,text) to authenticated;
