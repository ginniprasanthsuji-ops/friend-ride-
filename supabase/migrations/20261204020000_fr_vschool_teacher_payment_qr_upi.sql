-- Vidyalaya teacher payment QR + UPI profile (private, teacher-owned)
create table if not exists public.fr_vschool_teacher_payment_profiles (
  teacher_id uuid primary key references auth.users(id) on delete cascade,
  upi_id text,
  qr_path text,
  updated_at timestamptz not null default now(),
  constraint fr_vschool_teacher_upi_format check (upi_id is null or (length(upi_id) between 3 and 120 and position('@' in upi_id) > 1))
);
alter table public.fr_vschool_teacher_payment_profiles enable row level security;
drop policy if exists fr_vschool_teacher_payment_read_own on public.fr_vschool_teacher_payment_profiles;
create policy fr_vschool_teacher_payment_read_own on public.fr_vschool_teacher_payment_profiles
 for select to authenticated using (teacher_id = auth.uid());
drop policy if exists fr_vschool_teacher_payment_read_admin on public.fr_vschool_teacher_payment_profiles;
create policy fr_vschool_teacher_payment_read_admin on public.fr_vschool_teacher_payment_profiles
 for select to authenticated using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));
revoke all on public.fr_vschool_teacher_payment_profiles from anon, authenticated;
grant select on public.fr_vschool_teacher_payment_profiles to authenticated;

create or replace function public.fr_vschool_save_teacher_payment_details(p_upi_id text, p_qr_path text)
returns void
language plpgsql
security definer
set search_path = public, storage
as $$
declare v_uid uuid := auth.uid();
begin
 if v_uid is null then raise exception 'Login required'; end if;
 if not exists (select 1 from public.fr_vschool_members m where m.user_id=v_uid and m.school_role='teacher') then
   raise exception 'Only a registered Vidyalaya teacher can save payment details';
 end if;
 if nullif(trim(coalesce(p_upi_id,'')),'') is null and nullif(trim(coalesce(p_qr_path,'')),'') is null then
   raise exception 'Add a UPI ID or upload a QR code';
 end if;
 if nullif(trim(coalesce(p_upi_id,'')),'') is not null and (length(trim(p_upi_id))>120 or position('@' in trim(p_upi_id))<2) then
   raise exception 'Enter a valid UPI ID';
 end if;
 if p_qr_path is not null and (p_qr_path !~ ('^'||v_uid::text||'/vidyalaya/[^/]+$') or not exists (
   select 1 from storage.objects o where o.bucket_id='partner-qr' and o.name=p_qr_path
 )) then raise exception 'QR upload path is invalid'; end if;
 insert into public.fr_vschool_teacher_payment_profiles(teacher_id,upi_id,qr_path,updated_at)
 values(v_uid,nullif(trim(p_upi_id),''),p_qr_path,now())
 on conflict(teacher_id) do update set upi_id=excluded.upi_id,qr_path=coalesce(excluded.qr_path,fr_vschool_teacher_payment_profiles.qr_path),updated_at=now();
end $$;
revoke all on function public.fr_vschool_save_teacher_payment_details(text,text) from public, anon;
grant execute on function public.fr_vschool_save_teacher_payment_details(text,text) to authenticated;
