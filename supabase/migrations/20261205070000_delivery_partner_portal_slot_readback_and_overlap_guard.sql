-- Slot date readback and overlap protection for Delivery Partner Portal.
create or replace function public.fr_delivery_partner_portal_list_slots(p_work_date date)
returns table(id uuid,slot_key text,starts_at timestamptz,ends_at timestamptz)
language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid();
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_uid and
   ((p.role='driver' and p.driver_approval_status='approved') or
    (p.role='partner' and p.partner_approval_status='approved' and
     lower(coalesce(p.partner_category,'')) ~ '(delivery|courier|food|goods|parcel|cycle|ride)'))
 ) then raise exception 'Approved delivery/ride partner required'; end if;
 if p_work_date < (now() at time zone 'Asia/Kolkata')::date or
    p_work_date > (now() at time zone 'Asia/Kolkata')::date + 30 then
   raise exception 'Choose a date within the next 30 days';
 end if;
 return query select s.id,s.slot_key,s.starts_at,s.ends_at
 from public.fr_delivery_partner_slots s
 where s.partner_user_id=v_uid and s.work_date=p_work_date order by s.starts_at;
end; $$;
revoke all on function public.fr_delivery_partner_portal_list_slots(date) from public,anon;
grant execute on function public.fr_delivery_partner_portal_list_slots(date) to authenticated;

create or replace function public.fr_delivery_partner_portal_save_slots(p_work_date date,p_slots jsonb)
returns integer language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_count integer; v_today date:=(now() at time zone 'Asia/Kolkata')::date;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_uid and
   ((p.role='driver' and p.driver_approval_status='approved') or
    (p.role='partner' and p.partner_approval_status='approved' and
     lower(coalesce(p.partner_category,'')) ~ '(delivery|courier|food|goods|parcel|cycle|ride)'))
 ) then raise exception 'Approved delivery/ride partner required'; end if;
 if p_work_date < v_today or p_work_date > v_today+30 then raise exception 'Choose a date within the next 30 days'; end if;
 if jsonb_typeof(p_slots)<>'array' or jsonb_array_length(p_slots)>10 then raise exception 'Select up to 10 slots'; end if;
 if exists(select 1 from jsonb_to_recordset(p_slots) as x(slot_key text,starts_at timestamptz,ends_at timestamptz)
   where x.slot_key is null or x.starts_at is null or x.ends_at is null or x.ends_at<=x.starts_at
    or (x.starts_at at time zone 'Asia/Kolkata')::date<>p_work_date
    or (x.ends_at at time zone 'Asia/Kolkata')::date not in (p_work_date,p_work_date+1))
 then raise exception 'Invalid slot time window'; end if;
 if exists(select 1 from (
   select x.starts_at,x.ends_at,lag(x.ends_at) over(order by x.starts_at) prior_end
   from jsonb_to_recordset(p_slots) as x(slot_key text,starts_at timestamptz,ends_at timestamptz)
 ) q where q.prior_end is not null and q.starts_at<q.prior_end)
 then raise exception 'Selected slots cannot overlap'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_uid::text||p_work_date::text,0));
 delete from public.fr_delivery_partner_slots where partner_user_id=v_uid and work_date=p_work_date;
 insert into public.fr_delivery_partner_slots(partner_user_id,work_date,slot_key,starts_at,ends_at)
 select v_uid,p_work_date,x.slot_key,x.starts_at,x.ends_at
 from jsonb_to_recordset(p_slots) as x(slot_key text,starts_at timestamptz,ends_at timestamptz);
 get diagnostics v_count=row_count; return v_count;
end; $$;
revoke all on function public.fr_delivery_partner_portal_save_slots(date,jsonb) from public,anon;
grant execute on function public.fr_delivery_partner_portal_save_slots(date,jsonb) to authenticated;