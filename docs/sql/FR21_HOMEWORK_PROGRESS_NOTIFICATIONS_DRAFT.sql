-- DRAFT ONLY — Unified FRIEND RIDE 2.1
-- NOT applied to Supabase. Requires user approval and final policy review.
-- Additive homework checklist/progress + notification deep-link metadata.
-- Existing OTP and push-notification infrastructure is intentionally not changed.

begin;

alter table public.fr_vschool_notifications
  add column if not exists related_entity_type text,
  add column if not exists related_entity_id uuid,
  add column if not exists deep_link_path text;

create table if not exists public.fr_vschool_homework_checklist_items (
  id uuid primary key default gen_random_uuid(),
  homework_id uuid not null references public.fr_vschool_homework(id) on delete cascade,
  title text not null,
  sort_order integer not null default 0,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.fr_vschool_homework_checklist_progress (
  id uuid primary key default gen_random_uuid(),
  checklist_item_id uuid not null references public.fr_vschool_homework_checklist_items(id) on delete cascade,
  student_id uuid not null references auth.users(id),
  is_completed boolean not null default false,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique(checklist_item_id,student_id)
);

create table if not exists public.fr_vschool_review_history (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.fr_vschool_submissions(id) on delete cascade,
  reviewer_id uuid not null references auth.users(id),
  marks numeric,
  feedback text,
  correction_notes text,
  review_status text not null check(review_status in ('checked','revision_required')),
  created_at timestamptz not null default now()
);

alter table public.fr_vschool_homework_checklist_items enable row level security;
alter table public.fr_vschool_homework_checklist_progress enable row level security;
alter table public.fr_vschool_review_history enable row level security;

-- Member read: school members can view homework checklist item content.
create policy "fr21_hw_checklist_member_read"
on public.fr_vschool_homework_checklist_items for select to authenticated
using (exists (
  select 1 from public.fr_vschool_homework h
  where h.id=homework_id and public.fr_vschool_is_member(h.school_id)
));

-- Teachers/admins can create/update/delete checklist items for homework they own
-- or school-admin scope, using the existing school role helper.
create policy "fr21_hw_checklist_teacher_insert"
on public.fr_vschool_homework_checklist_items for insert to authenticated
with check (created_by=auth.uid() and exists (
  select 1 from public.fr_vschool_homework h
  where h.id=homework_id
    and (h.teacher_id=auth.uid() or public.fr_vschool_role(h.school_id,array['admin']))
    and public.fr_vschool_role(h.school_id,array['admin','teacher'])
));

create policy "fr21_hw_checklist_teacher_update"
on public.fr_vschool_homework_checklist_items for update to authenticated
using (exists (
  select 1 from public.fr_vschool_homework h
  where h.id=homework_id
    and (h.teacher_id=auth.uid() or public.fr_vschool_role(h.school_id,array['admin']))
))
with check (exists (
  select 1 from public.fr_vschool_homework h
  where h.id=homework_id
    and (h.teacher_id=auth.uid() or public.fr_vschool_role(h.school_id,array['admin']))
));

create policy "fr21_hw_checklist_teacher_delete"
on public.fr_vschool_homework_checklist_items for delete to authenticated
using (exists (
  select 1 from public.fr_vschool_homework h
  where h.id=homework_id
    and (h.teacher_id=auth.uid() or public.fr_vschool_role(h.school_id,array['admin']))
));

-- Students can read their own checklist progress; teacher/admin can read scoped progress.
create policy "fr21_hw_progress_read"
on public.fr_vschool_homework_checklist_progress for select to authenticated
using (student_id=auth.uid() or exists (
  select 1 from public.fr_vschool_homework_checklist_items i
  join public.fr_vschool_homework h on h.id=i.homework_id
  where i.id=checklist_item_id and public.fr_vschool_role(h.school_id,array['admin','teacher'])
));

-- Student can only update own progress when enrolled in the matching class/section.
create policy "fr21_hw_progress_student_insert"
on public.fr_vschool_homework_checklist_progress for insert to authenticated
with check (student_id=auth.uid() and exists (
  select 1 from public.fr_vschool_homework_checklist_items i
  join public.fr_vschool_homework h on h.id=i.homework_id
  join public.fr_vschool_members m on m.school_id=h.school_id
  where i.id=checklist_item_id and m.user_id=auth.uid() and m.school_role='student'
    and m.class_name=h.class_name and coalesce(m.section,'')=coalesce(h.section,'')
));

create policy "fr21_hw_progress_student_update"
on public.fr_vschool_homework_checklist_progress for update to authenticated
using (student_id=auth.uid() and exists (
  select 1 from public.fr_vschool_homework_checklist_items i
  join public.fr_vschool_homework h on h.id=i.homework_id
  join public.fr_vschool_members m on m.school_id=h.school_id
  where i.id=checklist_item_id and m.user_id=auth.uid() and m.school_role='student'
    and m.class_name=h.class_name and coalesce(m.section,'')=coalesce(h.section,'')
))
with check (student_id=auth.uid());

-- Review history read is limited to the student, teacher/admin school scope.
create policy "fr21_review_history_read"
on public.fr_vschool_review_history for select to authenticated
using (exists (
  select 1 from public.fr_vschool_submissions s
  join public.fr_vschool_homework h on h.id=s.homework_id
  where s.id=submission_id and (s.student_id=auth.uid() or public.fr_vschool_role(h.school_id,array['admin','teacher']))
));

-- Reviewer inserts are school teacher/admin gated.
create policy "fr21_review_history_insert"
on public.fr_vschool_review_history for insert to authenticated
with check (reviewer_id=auth.uid() and exists (
  select 1 from public.fr_vschool_submissions s
  join public.fr_vschool_homework h on h.id=s.homework_id
  where s.id=submission_id and public.fr_vschool_role(h.school_id,array['admin','teacher'])
));

commit;

-- TODO before approval:
-- 1) Confirm grants and exact role helper semantics for teacher class/subject scoping.
-- 2) Add RPCs to assign checklist items and create per-student progress rows atomically.
-- 3) Calculate progress % in a server-side function, not trusting client values.
-- 4) Add notification event/deep-link generation through existing notification dispatcher.
-- 5) Add parent-child linking and scoped parent access separately after schema audit.
-- 6) Test RLS with student, teacher, admin, unrelated student, and parent personas.
