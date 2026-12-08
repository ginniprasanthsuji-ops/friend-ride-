-- Vidyalaya day-by-day student improvement journal.
create table if not exists public.fr_vschool_daily_progress (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null references public.fr_vschools(id) on delete cascade,
 student_id uuid not null references auth.users(id) on delete cascade,
 recorded_by uuid not null references auth.users(id) on delete restrict,
 progress_date date not null default current_date,
 subject text not null,
 learning_objective text,
 performance_note text not null,
 score_percent numeric(5,2) check (score_percent is null or (score_percent >= 0 and score_percent <= 100)),
 next_step text,
 created_at timestamptz not null default now(),
 constraint fr_vschool_daily_progress_note_len check (length(trim(performance_note)) between 2 and 2000)
);
create index if not exists fr_vschool_daily_progress_student_date_idx
 on public.fr_vschool_daily_progress(school_id,student_id,progress_date desc);
alter table public.fr_vschool_daily_progress enable row level security;
grant select,insert,update on public.fr_vschool_daily_progress to authenticated;
drop policy if exists fr_vschool_daily_progress_read on public.fr_vschool_daily_progress;
create policy fr_vschool_daily_progress_read on public.fr_vschool_daily_progress
 for select to authenticated
 using (public.fr_vschool_is_member(school_id) or public.fr_vschool_is_parent_of(school_id,student_id));
drop policy if exists fr_vschool_daily_progress_teacher_insert on public.fr_vschool_daily_progress;
create policy fr_vschool_daily_progress_teacher_insert on public.fr_vschool_daily_progress
 for insert to authenticated
 with check (
  recorded_by=(select auth.uid())
  and (
   public.fr_vschool_role(school_id,array['admin'])
   or exists (
    select 1 from public.fr_vschool_members tm
    join public.fr_vschool_members sm on sm.school_id=tm.school_id
    where tm.school_id=fr_vschool_daily_progress.school_id
      and tm.user_id=(select auth.uid()) and tm.school_role='teacher'
      and sm.user_id=fr_vschool_daily_progress.student_id and sm.school_role='student'
      and tm.class_name=sm.class_name and coalesce(tm.section,'')=coalesce(sm.section,'')
   )
  )
 );
drop policy if exists fr_vschool_daily_progress_teacher_update on public.fr_vschool_daily_progress;
create policy fr_vschool_daily_progress_teacher_update on public.fr_vschool_daily_progress
 for update to authenticated
 using (
  public.fr_vschool_role(school_id,array['admin'])
  or exists (
   select 1 from public.fr_vschool_members tm
   join public.fr_vschool_members sm on sm.school_id=tm.school_id
   where tm.school_id=fr_vschool_daily_progress.school_id
     and tm.user_id=(select auth.uid()) and tm.school_role='teacher'
     and sm.user_id=fr_vschool_daily_progress.student_id and sm.school_role='student'
     and tm.class_name=sm.class_name and coalesce(tm.section,'')=coalesce(sm.section,'')
  )
 )
 with check (recorded_by=(select auth.uid()) or public.fr_vschool_role(school_id,array['admin']));
