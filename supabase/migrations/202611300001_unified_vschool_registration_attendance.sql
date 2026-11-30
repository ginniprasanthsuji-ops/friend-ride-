-- FRIEND RIDE Unified Frontend 2.1: Vidhyalaya registration + attendance
-- Additive migration. Does not alter or remove existing tables/policies.
create or replace function public.fr_vschool_register_school(p_name text, p_academic_year text default '2026-27')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_school uuid;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if length(trim(coalesce(p_name,''))) < 2 then raise exception 'School name is required'; end if;
  insert into public.fr_vschools(name, academic_year, created_by)
  values (trim(p_name), coalesce(nullif(trim(p_academic_year),''),'2026-27'), v_user)
  returning id into v_school;
  insert into public.fr_vschool_members(school_id,user_id,school_role,display_name)
  values (v_school,v_user,'admin',trim(p_name));
  return v_school;
end;
$$;
revoke all on function public.fr_vschool_register_school(text,text) from public;
grant execute on function public.fr_vschool_register_school(text,text) to authenticated;

create table if not exists public.fr_vschool_attendance (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.fr_vschools(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  class_name text not null,
  section text,
  attendance_date date not null default current_date,
  attendance_status text not null check (attendance_status in ('present','absent','late','excused')),
  marked_by uuid not null references auth.users(id),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(student_id, attendance_date)
);
alter table public.fr_vschool_attendance enable row level security;
drop policy if exists fr_vschool_attendance_read on public.fr_vschool_attendance;
create policy fr_vschool_attendance_read on public.fr_vschool_attendance
for select using (
  student_id = auth.uid()
  or public.fr_vschool_role(school_id,array['admin','teacher'])
);
drop policy if exists fr_vschool_attendance_insert on public.fr_vschool_attendance;
create policy fr_vschool_attendance_insert on public.fr_vschool_attendance
for insert with check (
  marked_by = auth.uid()
  and public.fr_vschool_role(school_id,array['admin','teacher'])
  and (
    public.fr_vschool_role(school_id,array['admin'])
    or exists (
      select 1 from public.fr_vschool_members m
      where m.school_id = fr_vschool_attendance.school_id
        and m.user_id = auth.uid()
        and m.school_role = 'teacher'
        and m.class_name = fr_vschool_attendance.class_name
        and coalesce(m.section,'') = coalesce(fr_vschool_attendance.section,'')
    )
  )
);
drop policy if exists fr_vschool_attendance_update on public.fr_vschool_attendance;
create policy fr_vschool_attendance_update on public.fr_vschool_attendance
for update using (
  public.fr_vschool_role(school_id,array['admin'])
  or exists (
    select 1 from public.fr_vschool_members m
    where m.school_id = fr_vschool_attendance.school_id
      and m.user_id = auth.uid()
      and m.school_role = 'teacher'
      and m.class_name = fr_vschool_attendance.class_name
      and coalesce(m.section,'') = coalesce(fr_vschool_attendance.section,'')
  )
) with check (
  public.fr_vschool_role(school_id,array['admin'])
  or exists (
    select 1 from public.fr_vschool_members m
    where m.school_id = fr_vschool_attendance.school_id
      and m.user_id = auth.uid()
      and m.school_role = 'teacher'
      and m.class_name = fr_vschool_attendance.class_name
      and coalesce(m.section,'') = coalesce(fr_vschool_attendance.section,'')
  )
);
