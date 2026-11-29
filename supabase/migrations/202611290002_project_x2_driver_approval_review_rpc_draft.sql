-- FRIEND RIDE Project X2: driver approval/rejection admin RPC hardening.
-- Y Tango QA branch only. Review and apply only in dedicated QA after approval.
begin;
create or replace function public.admin_review_driver(p_driver_id uuid,p_decision text)
returns boolean
language plpgsql security definer set search_path=public
as $$
declare v_updated uuid;
begin
 if auth.uid() is null or not exists(select 1 from public.admin_users a where a.user_id=auth.uid()) then
  raise exception 'Admin access required';
 end if;
 if p_driver_id is null then raise exception 'Driver ID required'; end if;
 if p_decision is null or p_decision not in ('approved','rejected') then raise exception 'Invalid decision'; end if;
 update public.profiles
 set driver_approval_status=p_decision
 where id=p_driver_id and role='driver'
 returning id into v_updated;
 if v_updated is null then raise exception 'Driver application not found'; end if;
 return true;
end $$;
revoke all on function public.admin_review_driver(uuid,text) from public,anon;
grant execute on function public.admin_review_driver(uuid,text) to authenticated;
notify pgrst,'reload schema';
commit;
