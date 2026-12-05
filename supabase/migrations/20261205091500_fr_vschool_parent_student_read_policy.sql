-- Parent account can read only the student member records explicitly linked to it.
drop policy if exists fr_vschool_members_parent_linked_student_read on public.fr_vschool_members;
create policy fr_vschool_members_parent_linked_student_read on public.fr_vschool_members
for select to authenticated
using (school_role='student' and public.fr_vschool_is_parent_of(school_id,user_id));
