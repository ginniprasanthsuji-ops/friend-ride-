-- Limit daily progress reads to school admins, the student's assigned teacher, the student, and linked parents.
drop policy if exists fr_vschool_daily_progress_read on public.fr_vschool_daily_progress;
create policy fr_vschool_daily_progress_read on public.fr_vschool_daily_progress
for select to authenticated
using (
 public.fr_vschool_role(school_id,array['admin'])
 or (student_id=(select auth.uid()) and public.fr_vschool_is_member(school_id))
 or public.fr_vschool_is_parent_of(school_id,student_id)
 or exists (
  select 1 from public.fr_vschool_members tm
  join public.fr_vschool_members sm on sm.school_id=tm.school_id
  where tm.school_id=fr_vschool_daily_progress.school_id
    and tm.user_id=(select auth.uid()) and tm.school_role='teacher'
    and sm.user_id=fr_vschool_daily_progress.student_id and sm.school_role='student'
    and tm.class_name=sm.class_name and coalesce(tm.section,'')=coalesce(sm.section,'')
 )
);
drop policy if exists fr_vschool_daily_progress_teacher_update on public.fr_vschool_daily_progress;
revoke update on public.fr_vschool_daily_progress from authenticated;
