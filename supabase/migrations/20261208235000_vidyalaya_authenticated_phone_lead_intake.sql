-- Vidyalaya authenticated lead intake: require a reachable phone number; email remains optional/not collected.
grant insert on table public.fr_vschool_leads to authenticated;

drop policy if exists fr_vschool_leads_authenticated_insert on public.fr_vschool_leads;
create policy fr_vschool_leads_authenticated_insert
on public.fr_vschool_leads
for insert to authenticated
with check (
  (select auth.uid()) is not null
  and length(trim(contact_name)) between 2 and 120
  and contact_phone ~ '^\\+?[0-9]{10,13}$'
  and length(trim(request_category)) between 2 and 80
  and (school_name is null or length(school_name) <= 180)
  and (student_name is null or length(student_name) <= 180)
  and (request_details is null or length(request_details) <= 4000)
);

create index if not exists fr_vschool_leads_created_status_idx
on public.fr_vschool_leads(status, created_at desc);
