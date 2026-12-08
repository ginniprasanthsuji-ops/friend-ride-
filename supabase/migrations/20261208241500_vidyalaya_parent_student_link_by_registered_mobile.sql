create or replace function public.fr_vschool_admin_link_parent_by_phone(
 p_school uuid,p_parent_phone text,p_student_phone text,p_relationship text default 'Parent'
) returns void language plpgsql security definer set search_path=public,auth as $$
declare v_parent uuid;v_student uuid;v_parent_phone text;v_student_phone text;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not public.fr_vschool_role(p_school,array['admin']) then raise exception 'School admin access required'; end if;
 v_parent_phone:='+91'||regexp_replace(coalesce(p_parent_phone,''),'\\D','','g');
 v_student_phone:='+91'||regexp_replace(coalesce(p_student_phone,''),'\\D','','g');
 if v_parent_phone !~ '^\\+91[6-9][0-9]{9}$' or v_student_phone !~ '^\\+91[6-9][0-9]{9}$' then raise exception 'Enter valid 10-digit Indian mobile numbers for parent and student'; end if;
 select id into v_parent from auth.users where phone=v_parent_phone and deleted_at is null limit 1;
 select id into v_student from auth.users where phone=v_student_phone and deleted_at is null limit 1;
 if v_parent is null or v_student is null then raise exception 'Both parent and student must create Vidyalaya accounts first'; end if;
 if not exists(select 1 from public.fr_vschool_members where school_id=p_school and user_id=v_parent and school_role='parent') then raise exception 'Parent account is not linked to this school'; end if;
 if not exists(select 1 from public.fr_vschool_members where school_id=p_school and user_id=v_student and school_role='student') then raise exception 'Student account is not linked to this school'; end if;
 perform public.fr_vschool_link_parent(p_school,v_parent,v_student,coalesce(nullif(trim(p_relationship),''),'Parent'));
end $$;
revoke all on function public.fr_vschool_admin_link_parent_by_phone(uuid,text,text,text) from public,anon;
grant execute on function public.fr_vschool_admin_link_parent_by_phone(uuid,text,text,text) to authenticated;
