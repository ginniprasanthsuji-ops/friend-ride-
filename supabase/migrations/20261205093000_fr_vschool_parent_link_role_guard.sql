-- Prevent parent linking from silently changing an existing student/teacher/admin role.
create or replace function public.fr_vschool_link_parent(
  p_school uuid,p_parent uuid,p_student uuid,p_relationship text default 'Parent'
) returns uuid
language plpgsql security definer
set search_path=public
as $$
declare v_link uuid; v_role text; v_name text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.fr_vschool_role(p_school,array['admin']) then
    raise exception 'Only the School Admin can link a parent';
  end if;
  if not exists (
    select 1 from public.fr_vschool_members m
    where m.school_id=p_school and m.user_id=p_student and m.school_role='student'
  ) then raise exception 'Selected account is not a student in this school'; end if;

  select m.school_role into v_role from public.fr_vschool_members m
  where m.school_id=p_school and m.user_id=p_parent;
  if v_role is null then
    select coalesce(nullif(p.full_name,''),'Parent') into v_name
    from public.profiles p where p.id=p_parent;
    if v_name is null then raise exception 'Parent FRIEND RIDE profile was not found'; end if;
    insert into public.fr_vschool_members(school_id,user_id,school_role,display_name)
    values(p_school,p_parent,'parent',v_name);
  elsif v_role <> 'parent' then
    raise exception 'This account already has the school role: %',v_role;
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