drop policy if exists fr_uql_customer_delete_draft on public.fr_universal_quotation_lines;
create policy fr_uql_customer_delete_draft on public.fr_universal_quotation_lines for delete to authenticated
using(exists(select 1 from public.fr_universal_quotation_requests q where q.id=quotation_id and q.customer_id=auth.uid() and q.status='draft'));
drop policy if exists fr_uqp_customer_delete_draft on public.fr_universal_quotation_photos;
create policy fr_uqp_customer_delete_draft on public.fr_universal_quotation_photos for delete to authenticated
using(exists(select 1 from public.fr_universal_quotation_requests q where q.id=quotation_id and q.customer_id=auth.uid() and q.status='draft'));
