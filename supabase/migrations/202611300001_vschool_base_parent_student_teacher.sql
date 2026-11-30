-- FRIEND RIDE Unified 2.1 Vidyalaya base schema (QA additive migration)
-- Parent/Student/Teacher role data; all tables are RLS-protected.
create table if not exists public.fr_vschools (
 id uuid primary key default gen_random_uuid(),
 name text not null,
 academic_year text not null default '2026-27',
 created_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.fr_vschool_members (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null references public.fr_vschools(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 school_role text not null check (school_role in ('admin','teacher','student','parent')),
 display_name text not null,
 class_name text,
 section text,
 subjects text[] not null default '{}',
 created_at timestamptz not null default now(),
 unique(school_id,user_id)
);
create table if not exists public.fr_vschool_parent_child_links (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null references public.fr_vschools(id) on delete cascade,
 parent_id uuid not null references auth.users(id) on delete cascade,
 student_id uuid not null references auth.users(id) on delete cascade,
 relationship text,
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 approved_by uuid references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(school_id,parent_id,student_id),
 check(parent_id<>student_id)
);
create table if not exists public.fr_vschool_homework (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null references public.fr_vschools(id) on delete cascade,
 class_name text not null,
 section text,
 subject text not null,
 title text not null,
 instructions text not null,
 due_at timestamptz not null,
 attachment_url text,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.fr_vschool_submissions (
 id uuid primary key default gen_random_uuid(),
 homework_id uuid not null references public.fr_vschool_homework(id) on delete cascade,
 student_id uuid not null references auth.users(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','submitted','checked','revision_required')),
 checklist_done boolean not null default false,
 submission_text text,
 submitted_at timestamptz,
 marks numeric,
 feedback text,
 checked_by uuid references auth.users(id),
 checked_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(homework_id,student_id)
);
create table if not exists public.fr_vschool_notifications (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null references public.fr_vschools(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null,
 message text not null,
 category text not null default 'school',
 read_at timestamptz,
 created_at timestamptz not null default now()
);
create table if not exists public.fr_vschool_attendance (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null references public.fr_vschools(id) on delete cascade,
 student_id uuid not null references auth.users(id) on delete cascade,
 class_name text not null,
 section text,
 attendance_date date not null default current_date,
 attendance_status text not null check(attendance_status in ('present','absent','late','excused')),
 marked_by uuid not null references auth.users(id),
 note text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(school_id,student_id,attendance_date)
);
create index if not exists fr_vschool_members_school_role_idx on public.fr_vschool_members(school_id,school_role,class_name,section);
create index if not exists fr_vschool_homework_school_due_idx on public.fr_vschool_homework(school_id,due_at);
create index if not exists fr_vschool_submissions_student_idx on public.fr_vschool_submissions(student_id,homework_id);
create index if not exists fr_vschool_notifications_user_created_idx on public.fr_vschool_notifications(user_id,created_at desc);
create index if not exists fr_vschool_attendance_student_date_idx on public.fr_vschool_attendance(school_id,student_id,attendance_date desc);
create index if not exists fr_vschool_parent_links_parent_idx on public.fr_vschool_parent_child_links(parent_id,status);
create index if not exists fr_vschool_parent_links_student_idx on public.fr_vschool_parent_child_links(student_id,status);

create or replace function public.fr_vschool_is_member(p_school uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp
as $$ select auth.uid() is not null and exists(select 1 from public.fr_vschool_members m where m.school_id=p_school and m.user_id=auth.uid()); $$;
create or replace function public.fr_vschool_role(p_school uuid,p_roles text[])
returns boolean language sql stable security definer set search_path=public,pg_temp
as $$ select auth.uid() is not null and exists(select 1 from public.fr_vschool_members m where m.school_id=p_school and m.user_id=auth.uid() and m.school_role=any(p_roles)); $$;
create or replace function public.fr_vschool_parent_linked(p_school uuid,p_student uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp
as $$ select auth.uid() is not null and exists(select 1 from public.fr_vschool_parent_child_links l where l.school_id=p_school and l.parent_id=auth.uid() and l.student_id=p_student and l.status='approved'); $$;
create or replace function public.fr_vschool_can_manage_class(p_school uuid,p_class text,p_section text)
returns boolean language sql stable security definer set search_path=public,pg_temp
as $$ select auth.uid() is not null and (public.fr_vschool_role(p_school,array['admin']) or exists(select 1 from public.fr_vschool_members m where m.school_id=p_school and m.user_id=auth.uid() and m.school_role='teacher' and m.class_name=p_class and coalesce(m.section,'')=coalesce(p_section,''))); $$;
revoke all on function public.fr_vschool_is_member(uuid) from public;
revoke all on function public.fr_vschool_role(uuid,text[]) from public;
revoke all on function public.fr_vschool_parent_linked(uuid,uuid) from public;
revoke all on function public.fr_vschool_can_manage_class(uuid,text,text) from public;
grant execute on function public.fr_vschool_is_member(uuid) to authenticated;
grant execute on function public.fr_vschool_role(uuid,text[]) to authenticated;
grant execute on function public.fr_vschool_parent_linked(uuid,uuid) to authenticated;
grant execute on function public.fr_vschool_can_manage_class(uuid,text,text) to authenticated;

alter table public.fr_vschools enable row level security;
alter table public.fr_vschool_members enable row level security;
alter table public.fr_vschool_parent_child_links enable row level security;
alter table public.fr_vschool_homework enable row level security;
alter table public.fr_vschool_submissions enable row level security;
alter table public.fr_vschool_notifications enable row level security;
alter table public.fr_vschool_attendance enable row level security;

drop policy if exists fr_vschool_school_read on public.fr_vschools;
create policy fr_vschool_school_read on public.fr_vschools for select to authenticated using(public.fr_vschool_is_member(id));
drop policy if exists fr_vschool_school_create on public.fr_vschools;
create policy fr_vschool_school_create on public.fr_vschools for insert to authenticated with check(created_by=auth.uid());
drop policy if exists fr_vschool_school_admin_update on public.fr_vschools;
create policy fr_vschool_school_admin_update on public.fr_vschools for update to authenticated using(public.fr_vschool_role(id,array['admin'])) with check(public.fr_vschool_role(id,array['admin']));

drop policy if exists fr_vschool_member_read on public.fr_vschool_members;
create policy fr_vschool_member_read on public.fr_vschool_members for select to authenticated using(user_id=auth.uid() or public.fr_vschool_role(school_id,array['admin']) or (school_role='student' and public.fr_vschool_can_manage_class(school_id,class_name,section)) or (school_role='student' and public.fr_vschool_parent_linked(school_id,user_id)));
drop policy if exists fr_vschool_member_admin_insert on public.fr_vschool_members;
create policy fr_vschool_member_admin_insert on public.fr_vschool_members for insert to authenticated with check(public.fr_vschool_role(school_id,array['admin']));
drop policy if exists fr_vschool_member_admin_update on public.fr_vschool_members;
create policy fr_vschool_member_admin_update on public.fr_vschool_members for update to authenticated using(public.fr_vschool_role(school_id,array['admin'])) with check(public.fr_vschool_role(school_id,array['admin']));
drop policy if exists fr_vschool_member_admin_delete on public.fr_vschool_members;
create policy fr_vschool_member_admin_delete on public.fr_vschool_members for delete to authenticated using(public.fr_vschool_role(school_id,array['admin']));

drop policy if exists fr_vschool_parent_link_read on public.fr_vschool_parent_child_links;
create policy fr_vschool_parent_link_read on public.fr_vschool_parent_child_links for select to authenticated using(parent_id=auth.uid() or student_id=auth.uid() or public.fr_vschool_role(school_id,array['admin','teacher']));
drop policy if exists fr_vschool_parent_link_request on public.fr_vschool_parent_child_links;
create policy fr_vschool_parent_link_request on public.fr_vschool_parent_child_links for insert to authenticated with check(parent_id=auth.uid() and status='pending' and public.fr_vschool_role(school_id,array['parent']) and exists(select 1 from public.fr_vschool_members s where s.school_id=school_id and s.user_id=student_id and s.school_role='student'));
drop policy if exists fr_vschool_parent_link_admin_update on public.fr_vschool_parent_child_links;
create policy fr_vschool_parent_link_admin_update on public.fr_vschool_parent_child_links for update to authenticated using(public.fr_vschool_role(school_id,array['admin'])) with check(public.fr_vschool_role(school_id,array['admin']));

drop policy if exists fr_vschool_homework_read on public.fr_vschool_homework;
create policy fr_vschool_homework_read on public.fr_vschool_homework for select to authenticated using(public.fr_vschool_role(school_id,array['admin','teacher']) or exists(select 1 from public.fr_vschool_members s where s.school_id=fr_vschool_homework.school_id and s.user_id=auth.uid() and s.school_role='student' and s.class_name=fr_vschool_homework.class_name and coalesce(s.section,'')=coalesce(fr_vschool_homework.section,'')) or exists(select 1 from public.fr_vschool_members s where s.school_id=fr_vschool_homework.school_id and s.school_role='student' and s.class_name=fr_vschool_homework.class_name and coalesce(s.section,'')=coalesce(fr_vschool_homework.section,'') and public.fr_vschool_parent_linked(fr_vschool_homework.school_id,s.user_id)));
drop policy if exists fr_vschool_homework_insert on public.fr_vschool_homework;
create policy fr_vschool_homework_insert on public.fr_vschool_homework for insert to authenticated with check(created_by=auth.uid() and public.fr_vschool_can_manage_class(school_id,class_name,section));
drop policy if exists fr_vschool_homework_update on public.fr_vschool_homework;
create policy fr_vschool_homework_update on public.fr_vschool_homework for update to authenticated using(public.fr_vschool_can_manage_class(school_id,class_name,section)) with check(public.fr_vschool_can_manage_class(school_id,class_name,section));

drop policy if exists fr_vschool_submission_read on public.fr_vschool_submissions;
create policy fr_vschool_submission_read on public.fr_vschool_submissions for select to authenticated using(student_id=auth.uid() or exists(select 1 from public.fr_vschool_homework h where h.id=homework_id and (public.fr_vschool_role(h.school_id,array['admin']) or public.fr_vschool_can_manage_class(h.school_id,h.class_name,h.section) or public.fr_vschool_parent_linked(h.school_id,student_id))));
drop policy if exists fr_vschool_submission_student_insert on public.fr_vschool_submissions;
create policy fr_vschool_submission_student_insert on public.fr_vschool_submissions for insert to authenticated with check(student_id=auth.uid() and exists(select 1 from public.fr_vschool_homework h join public.fr_vschool_members m on m.school_id=h.school_id and m.user_id=auth.uid() and m.school_role='student' and m.class_name=h.class_name and coalesce(m.section,'')=coalesce(h.section,'') where h.id=homework_id));
drop policy if exists fr_vschool_submission_student_update on public.fr_vschool_submissions;
create policy fr_vschool_submission_student_update on public.fr_vschool_submissions for update to authenticated using(student_id=auth.uid() and status in ('pending','revision_required','submitted')) with check(student_id=auth.uid() and status in ('pending','revision_required','submitted'));

drop policy if exists fr_vschool_notification_read on public.fr_vschool_notifications;
create policy fr_vschool_notification_read on public.fr_vschool_notifications for select to authenticated using(user_id=auth.uid());
drop policy if exists fr_vschool_notification_read_update on public.fr_vschool_notifications;
create policy fr_vschool_notification_read_update on public.fr_vschool_notifications for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());

drop policy if exists fr_vschool_attendance_read on public.fr_vschool_attendance;
create policy fr_vschool_attendance_read on public.fr_vschool_attendance for select to authenticated using(student_id=auth.uid() or public.fr_vschool_role(school_id,array['admin']) or public.fr_vschool_can_manage_class(school_id,class_name,section) or public.fr_vschool_parent_linked(school_id,student_id));
drop policy if exists fr_vschool_attendance_insert on public.fr_vschool_attendance;
create policy fr_vschool_attendance_insert on public.fr_vschool_attendance for insert to authenticated with check(marked_by=auth.uid() and public.fr_vschool_can_manage_class(school_id,class_name,section) and exists(select 1 from public.fr_vschool_members s where s.school_id=fr_vschool_attendance.school_id and s.user_id=student_id and s.school_role='student' and s.class_name=fr_vschool_attendance.class_name and coalesce(s.section,'')=coalesce(fr_vschool_attendance.section,'')));
drop policy if exists fr_vschool_attendance_update on public.fr_vschool_attendance;
create policy fr_vschool_attendance_update on public.fr_vschool_attendance for update to authenticated using(public.fr_vschool_can_manage_class(school_id,class_name,section)) with check(public.fr_vschool_can_manage_class(school_id,class_name,section));

grant select on public.fr_vschools,public.fr_vschool_members,public.fr_vschool_parent_child_links,public.fr_vschool_homework,public.fr_vschool_submissions,public.fr_vschool_notifications,public.fr_vschool_attendance to authenticated;
grant insert,update,delete on public.fr_vschool_members to authenticated;
grant insert on public.fr_vschool_parent_child_links to authenticated;
grant update(status,approved_by,updated_at) on public.fr_vschool_parent_child_links to authenticated;
grant insert,update on public.fr_vschool_homework to authenticated;
grant insert(student_id,homework_id,status,checklist_done,submission_text,submitted_at,updated_at) on public.fr_vschool_submissions to authenticated;
grant update(status,checklist_done,submission_text,submitted_at,updated_at) on public.fr_vschool_submissions to authenticated;
grant update(read_at) on public.fr_vschool_notifications to authenticated;
grant insert,update on public.fr_vschool_attendance to authenticated;

create or replace function public.fr_vschool_create(p_name text,p_academic_year text default '2026-27')
returns uuid language plpgsql security definer set search_path=public,pg_temp
as $$ declare v_uid uuid:=auth.uid();v_school uuid;begin
 if v_uid is null then raise exception 'Authentication required';end if;
 if length(trim(coalesce(p_name,'')))<2 then raise exception 'School name required';end if;
 insert into public.fr_vschools(name,academic_year,created_by) values(trim(p_name),coalesce(nullif(trim(p_academic_year),''),'2026-27'),v_uid) returning id into v_school;
 insert into public.fr_vschool_members(school_id,user_id,school_role,display_name) values(v_school,v_uid,'admin',trim(p_name));
 return v_school;end;$$;
create or replace function public.fr_vschool_register_school(p_name text,p_academic_year text default '2026-27')
returns uuid language sql security definer set search_path=public,pg_temp as $$ select public.fr_vschool_create(p_name,p_academic_year); $$;

create or replace function public.fr_vschool_assign_homework(p_school uuid,p_class text,p_section text,p_subject text,p_title text,p_instructions text,p_due timestamptz,p_attachment text default null)
returns uuid language plpgsql security definer set search_path=public,pg_temp
as $$ declare v_uid uuid:=auth.uid();v_hw uuid;v_student record;begin
 if v_uid is null then raise exception 'Authentication required';end if;
 if not public.fr_vschool_can_manage_class(p_school,p_class,p_section) then raise exception 'Not authorized to assign this class';end if;
 if nullif(trim(p_subject),'') is null or nullif(trim(p_title),'') is null or nullif(trim(p_instructions),'') is null then raise exception 'Subject, title and instructions required';end if;
 insert into public.fr_vschool_homework(school_id,class_name,section,subject,title,instructions,due_at,attachment_url,created_by) values(p_school,p_class,nullif(trim(p_section),''),trim(p_subject),trim(p_title),trim(p_instructions),p_due,p_attachment,v_uid) returning id into v_hw;
 for v_student in select user_id from public.fr_vschool_members where school_id=p_school and school_role='student' and class_name=p_class and coalesce(section,'')=coalesce(p_section,'') loop
  insert into public.fr_vschool_submissions(homework_id,student_id) values(v_hw,v_student.user_id) on conflict(homework_id,student_id) do nothing;
  insert into public.fr_vschool_notifications(school_id,user_id,title,message,category) values(p_school,v_student.user_id,'New homework: '||trim(p_title),trim(p_subject)||' · due '||to_char(p_due,'YYYY-MM-DD HH24:MI'),'homework');
 end loop;
 return v_hw;end;$$;
create or replace function public.fr_vschool_review_submission(p_submission uuid,p_status text,p_marks numeric default null,p_feedback text default null)
returns void language plpgsql security definer set search_path=public,pg_temp
as $$ declare v_uid uuid:=auth.uid();v_school uuid;v_student uuid;v_hw uuid;v_class text;v_section text;begin
 if v_uid is null then raise exception 'Authentication required';end if;
 if p_status not in ('checked','revision_required') then raise exception 'Invalid review status';end if;
 select h.school_id,h.class_name,h.section,s.student_id,h.id into v_school,v_class,v_section,v_student,v_hw from public.fr_vschool_submissions s join public.fr_vschool_homework h on h.id=s.homework_id where s.id=p_submission;
 if v_school is null or not public.fr_vschool_can_manage_class(v_school,v_class,v_section) then raise exception 'Not authorized to review this submission';end if;
 update public.fr_vschool_submissions set status=p_status,marks=p_marks,feedback=p_feedback,checked_by=v_uid,checked_at=now(),updated_at=now() where id=p_submission;
 insert into public.fr_vschool_notifications(school_id,user_id,title,message,category) values(v_school,v_student,'Homework reviewed',coalesce(p_feedback,'Your homework was reviewed.'),'homework-review');
end;$$;
create or replace function public.fr_vschool_parent_link_approve(p_link uuid,p_status text)
returns void language plpgsql security definer set search_path=public,pg_temp
as $$ declare v_school uuid;v_parent uuid;begin
 if auth.uid() is null then raise exception 'Authentication required';end if;
 if p_status not in ('approved','rejected') then raise exception 'Invalid link status';end if;
 select school_id,parent_id into v_school,v_parent from public.fr_vschool_parent_child_links where id=p_link;
 if v_school is null or not public.fr_vschool_role(v_school,array['admin']) then raise exception 'School admin required';end if;
 update public.fr_vschool_parent_child_links set status=p_status,approved_by=auth.uid(),updated_at=now() where id=p_link;
 insert into public.fr_vschool_notifications(school_id,user_id,title,message,category) values(v_school,v_parent,'Parent-child link '||p_status,'Your child link request was '||p_status,'parent-link');
end;$$;
revoke all on function public.fr_vschool_create(text,text) from public;
revoke all on function public.fr_vschool_register_school(text,text) from public;
revoke all on function public.fr_vschool_assign_homework(uuid,text,text,text,text,text,timestamptz,text) from public;
revoke all on function public.fr_vschool_review_submission(uuid,text,numeric,text) from public;
revoke all on function public.fr_vschool_parent_link_approve(uuid,text) from public;
grant execute on function public.fr_vschool_create(text,text) to authenticated;
grant execute on function public.fr_vschool_register_school(text,text) to authenticated;
grant execute on function public.fr_vschool_assign_homework(uuid,text,text,text,text,text,timestamptz,text) to authenticated;
grant execute on function public.fr_vschool_review_submission(uuid,text,numeric,text) to authenticated;
grant execute on function public.fr_vschool_parent_link_approve(uuid,text) to authenticated;
