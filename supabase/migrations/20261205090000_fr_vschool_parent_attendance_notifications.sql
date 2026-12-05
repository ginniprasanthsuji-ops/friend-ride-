-- FRIEND RIDE Vidyalaya parent linking + attendance notification workflow
-- Additive only: preserves existing school, homework, OTP, push, ride and station workflows.

alter table public.fr_vschool_members
  drop constraint if exists fr_vschool_member_role_check;
alter table public.fr_vschool_members
  drop constraint if exists fr_vschool_members_school_role_check;
alter table public.fr_vschool_members
  add constraint fr_vschool_members_school_role_check
  check (school_role in ('admin','teacher','student','parent'));

create table if not exists public.fr_vschool_parent_links (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.fr_vschools(id) on delete cascade,
  parent_id uuid not null references auth.users(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  relationship text not null default 'Parent',
  status text not null default 'active' check (status in ('active','revoked')),
  linked_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (school_id,parent_id,student_id)
);
create index if not exists fr_vschool_parent_links_parent_idx
  on public.fr_vschool_parent_links(parent_id,school_id) where status='active';
create index if not exists fr_vschool_parent_links_student_idx
  on public.fr_vschool_parent_links(student_id,school_id) where status='active';
alter table public.fr_vschool_parent_links enable row level security;

create or replace function public.fr_vschool_is_parent_of(p_school uuid,p_student uuid)
returns boolean
language sql stable security definer
set search_path=public
as $$
  select exists (
    select 1 from public.fr_vschool_parent_links l
    where l.school_id=p_school and l.student_id=p_student
      and l.parent_id=auth.uid() and l.status='active'
  );
$$;
revoke all on function public.fr_vschool_is_parent_of(uuid,uuid) from public,anon;
grant execute on function public.fr_vschool_is_parent_of(uuid,uuid) to authenticated;

drop policy if exists fr_vschool_parent_links_read_own on public.fr_vschool_parent_links;
create policy fr_vschool_parent_links_read_own on public.fr_vschool_parent_links
for select to authenticated
using (parent_id=auth.uid() or student_id=auth.uid()
  or public.fr_vschool_role(school_id,array['admin','teacher']));
drop policy if exists fr_vschool_parent_links_admin_manage on public.fr_vschool_parent_links;
create policy fr_vschool_parent_links_admin_manage on public.fr_vschool_parent_links
for all to authenticated
using (public.fr_vschool_role(school_id,array['admin']))
with check (public.fr_vschool_role(school_id,array['admin']));

drop policy if exists fr_vschool_attendance_parent_read on public.fr_vschool_attendance;
create policy fr_vschool_attendance_parent_read on public.fr_vschool_attendance
for select to authenticated
using (public.fr_vschool_is_parent_of(school_id,student_id));

drop policy if exists fr_vschool_homework_parent_read on public.fr_vschool_homework;
create policy fr_vschool_homework_parent_read on public.fr_vschool_homework
for select to authenticated
using (exists (
  select 1 from public.fr_vschool_members sm
  where sm.school_id=fr_vschool_homework.school_id
    and sm.school_role='student'
    and sm.class_name=fr_vschool_homework.class_name
    and coalesce(sm.section,'')=coalesce(fr_vschool_homework.section,'')
    and public.fr_vschool_is_parent_of(fr_vschool_homework.school_id,sm.user_id)
));

drop policy if exists fr_vschool_submissions_parent_read on public.fr_vschool_submissions;
create policy fr_vschool_submissions_parent_read on public.fr_vschool_submissions
for select to authenticated
using (exists (
  select 1 from public.fr_vschool_homework h
  where h.id=fr_vschool_submissions.homework_id
    and public.fr_vschool_is_parent_of(h.school_id,fr_vschool_submissions.student_id)
));

create or replace function public.fr_vschool_link_parent(
  p_school uuid,p_parent uuid,p_student uuid,p_relationship text default 'Parent'
) returns uuid
language plpgsql security definer
set search_path=public
as $$
declare v_link uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.fr_vschool_role(p_school,array['admin']) then
    raise exception 'Only the School Admin can link a parent';
  end if;
  if not exists (select 1 from public.fr_vschool_members m
    where m.school_id=p_school and m.user_id=p_student and m.school_role='student') then
    raise exception 'Selected account is not a student in this school';
  end if;
  insert into public.fr_vschool_members(school_id,user_id,school_role,display_name)
  select p_school,p_parent,'parent',coalesce(nullif(p.full_name,''),'Parent')
  from public.profiles p where p.id=p_parent
  on conflict (school_id,user_id) do update set school_role='parent'
  where public.fr_vschool_members.school_role in ('parent','student');
  if not exists (select 1 from public.fr_vschool_members m
    where m.school_id=p_school and m.user_id=p_parent and m.school_role='parent') then
    raise exception 'Parent FRIEND RIDE account was not found or already has another role';
  end if;
  insert into public.fr_vschool_parent_links(school_id,parent_id,student_id,relationship,linked_by,status)
  values(p_school,p_parent,p_student,coalesce(nullif(trim(p_relationship),''),'Parent'),auth.uid(),'active')
  on conflict(school_id,parent_id,student_id) do update
    set relationship=excluded.relationship,status='active',linked_by=auth.uid()
  returning id into v_link;
  return v_link;
end;
$$;
revoke all on function public.fr_vschool_link_parent(uuid,uuid,uuid,text) from public,anon;
grant execute on function public.fr_vschool_link_parent(uuid,uuid,uuid,text) to authenticated;

create or replace function public.fr_vschool_notify_parent_attendance()
returns trigger
language plpgsql security definer
set search_path=public
as $$
declare v_student_name text;
begin
  if tg_op='UPDATE' and old.attendance_status is not distinct from new.attendance_status then
    return new;
  end if;
  select coalesce(nullif(display_name,''),'Student') into v_student_name
  from public.fr_vschool_members
  where school_id=new.school_id and user_id=new.student_id and school_role='student'
  limit 1;
  insert into public.fr_vschool_notifications(school_id,user_id,title,message,category)
  select new.school_id,l.parent_id,'Attendance update',
    coalesce(v_student_name,'Student')||' was marked '||
    upper(new.attendance_status)||' on '||to_char(new.attendance_date,'DD Mon YYYY')||
    case when nullif(new.note,'') is not null then '. Note: '||new.note else '' end,
    'attendance'
  from public.fr_vschool_parent_links l
  where l.school_id=new.school_id and l.student_id=new.student_id and l.status='active';
  return new;
end;
$$;
drop trigger if exists fr_vschool_attendance_parent_notification on public.fr_vschool_attendance;
create trigger fr_vschool_attendance_parent_notification
after insert or update of attendance_status,note on public.fr_vschool_attendance
for each row execute function public.fr_vschool_notify_parent_attendance();

revoke all on function public.fr_vschool_notify_parent_attendance() from public,anon,authenticated;
