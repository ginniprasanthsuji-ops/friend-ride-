create or replace function public.fr_customer_list_universal_quotes()
returns table(
 request_id uuid,category_name text,source text,status text,delivery_address text,customer_note text,
 created_at timestamptz,updated_at timestamptz,lines jsonb,photos jsonb,photo_total_paise bigint,versions jsonb
)
language plpgsql
security definer
set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 return query
 select q.id,q.category_name,q.source,q.status,q.delivery_address,q.customer_note,q.created_at,q.updated_at,
  coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'raw_text',l.raw_text,'qty_text',l.qty_text,'price_paise',l.partner_price_paise,'status',l.status,'note',l.partner_note) order by l.position)
   from public.fr_universal_quotation_lines l where l.quotation_id=q.id),'[]'::jsonb),
  coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'storage_key',p.storage_key,'position',p.position) order by p.position)
   from public.fr_universal_quotation_photos p where p.quotation_id=q.id),'[]'::jsonb),
  coalesce((select t.amount_paise from public.fr_universal_quotation_photo_totals t where t.quotation_id=q.id),0),
  coalesce((select jsonb_agg(jsonb_build_object('version',v.version_number,'snapshot',v.snapshot,'created_at',v.created_at) order by v.version_number)
   from public.fr_universal_quotation_versions v where v.quotation_id=q.id),'[]'::jsonb)
 from public.fr_universal_quotation_requests q
 where q.customer_id=auth.uid() and q.status<>'draft'
 order by q.updated_at desc limit 100;
end $$;
revoke all on function public.fr_customer_list_universal_quotes() from public;
grant execute on function public.fr_customer_list_universal_quotes() to authenticated;
