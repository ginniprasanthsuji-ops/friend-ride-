-- Complete the universal quotation lifecycle: partner response, quote, customer decision and agent reassignment.
alter table public.fr_universal_quotation_requests drop constraint if exists fr_universal_quotation_requests_status_check;
alter table public.fr_universal_quotation_requests add constraint fr_universal_quotation_requests_status_check
 check(status in ('draft','requested','assigned','accepted_by_partner','partner_rejected','rejected','expired','quoted','modification_requested','accepted','cancelled','completed'));

create or replace function public.fr_partner_list_universal_quotations()
returns table(quotation_id uuid,category_name text,source text,customer_name text,customer_phone text,delivery_address text,customer_note text,catalogue_cart jsonb,created_at timestamptz,status text,lines jsonb,photos jsonb)
language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null or not exists(select 1 from public.profiles p where p.id=auth.uid() and lower(coalesce(p.role,''))='partner' and lower(coalesce(p.partner_approval_status,''))='approved') then raise exception 'Approved partner login required'; end if;
 return query
 select q.id,q.category_name,q.source,p.full_name,p.phone,q.delivery_address,q.customer_note,q.catalogue_cart,q.created_at,q.status,
 coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'source',l.source,'raw_text',l.raw_text,'qty_text',l.qty_text,'position',l.position,'partner_price_paise',l.partner_price_paise,'status',l.status,'partner_note',l.partner_note) order by l.position) from public.fr_universal_quotation_lines l where l.quotation_id=q.id),'[]'::jsonb),
 coalesce((select jsonb_agg(jsonb_build_object('id',ph.id,'storage_key',ph.storage_key,'position',ph.position) order by ph.position) from public.fr_universal_quotation_photos ph where ph.quotation_id=q.id),'[]'::jsonb)
 from public.fr_universal_quotation_requests q join public.profiles p on p.id=q.customer_id
 where q.partner_id=auth.uid() and q.status in ('requested','assigned','accepted_by_partner','modification_requested','quoted')
 order by q.created_at desc;
end $$;

create or replace function public.fr_partner_respond_universal_request(p_request_id uuid,p_action text)
returns text language plpgsql security definer set search_path=''
as $$
declare v_status text;
begin
 if auth.uid() is null or p_action not in ('accept','reject') then raise exception 'Invalid partner action'; end if;
 select status into v_status from public.fr_universal_quotation_requests where id=p_request_id and partner_id=auth.uid() for update;
 if not found then raise exception 'Assigned request not found'; end if;
 if v_status not in ('requested','assigned','modification_requested') then raise exception 'Request is not awaiting partner response'; end if;
 if p_action='accept' then
  update public.fr_universal_quotation_requests set status='accepted_by_partner',updated_at=now() where id=p_request_id;
 else
  update public.fr_universal_quotation_requests set status='partner_rejected',partner_id=null,updated_at=now() where id=p_request_id;
 end if;
 return case when p_action='accept' then 'accepted_by_partner' else 'partner_rejected' end;
end $$;

create or replace function public.fr_partner_submit_universal_quote(
 p_request_id uuid,p_lines jsonb,p_photo_total_paise bigint default 0,p_partner_note text default ''
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_q public.fr_universal_quotation_requests%rowtype; v_line jsonb; v_id uuid; v_status text; v_price bigint; v_subtotal bigint:=0; v_total bigint:=0; v_version integer; v_snap jsonb; v_n integer:=0;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select * into v_q from public.fr_universal_quotation_requests where id=p_request_id and partner_id=auth.uid() for update;
 if not found then raise exception 'Assigned quotation not found'; end if;
 if v_q.status not in ('accepted_by_partner','requested','modification_requested','quoted') then raise exception 'Partner must accept the request before quoting'; end if;
 if jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines)>100 then raise exception 'Invalid quotation lines'; end if;
 if p_photo_total_paise<0 then raise exception 'Invalid photo total'; end if;
 for v_line in select value from jsonb_array_elements(p_lines) loop
  v_id:=nullif(v_line->>'line_id','')::uuid;
  v_status:=coalesce(v_line->>'status','pending');
  v_price:=nullif(v_line->>'price_paise','')::bigint;
  if v_status not in ('priced','unavailable','substituted','added_by_partner') then raise exception 'Invalid line status'; end if;
  if v_status in ('priced','substituted','added_by_partner') and (v_price is null or v_price<0) then raise exception 'Enter a valid price for every available line'; end if;
  if v_id is not null then
   update public.fr_universal_quotation_lines set partner_price_paise=v_price,status=v_status,partner_note=left(coalesce(v_line->>'partner_note',''),1000)
    where id=v_id and quotation_id=p_request_id;
   if not found then raise exception 'Quotation line not found'; end if;
  elsif v_status='added_by_partner' and length(coalesce(v_line->>'raw_text','')) between 1 and 200 then
   insert into public.fr_universal_quotation_lines(quotation_id,source,raw_text,position,qty_text,partner_price_paise,status,partner_note)
   values(p_request_id,'partner_added',v_line->>'raw_text',1000+v_n,coalesce(v_line->>'qty_text',''),v_price,'added_by_partner',left(coalesce(v_line->>'partner_note',''),1000));
  else raise exception 'Line ID required'; end if;
  v_n:=v_n+1;
 end loop;
 if exists(select 1 from public.fr_universal_quotation_lines l where l.quotation_id=p_request_id and l.status='pending') then raise exception 'Price, mark unavailable, or substitute every item before sending quote'; end if;
 select coalesce(sum(partner_price_paise),0) into v_subtotal from public.fr_universal_quotation_lines where quotation_id=p_request_id and status in ('priced','substituted','added_by_partner');
 v_total:=v_subtotal+coalesce(p_photo_total_paise,0);
 if v_total<=0 then raise exception 'Quotation total must be greater than zero'; end if;
 insert into public.fr_universal_quotation_photo_totals(quotation_id,amount_paise,entered_by_partner_id,updated_at)
 values(p_request_id,coalesce(p_photo_total_paise,0),auth.uid(),now())
 on conflict(quotation_id) do update set amount_paise=excluded.amount_paise,entered_by_partner_id=excluded.entered_by_partner_id,updated_at=now();
 select coalesce(max(version_number),0)+1 into v_version from public.fr_universal_quotation_versions where quotation_id=p_request_id;
 select jsonb_build_object('version',v_version,'subtotal_paise',v_subtotal,'photo_total_paise',coalesce(p_photo_total_paise,0),'total_paise',v_total,'partner_note',left(coalesce(p_partner_note,''),1000),
  'lines',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'source',source,'raw_text',raw_text,'qty_text',qty_text,'price_paise',partner_price_paise,'status',status,'partner_note',partner_note) order by position),'[]'::jsonb) from public.fr_universal_quotation_lines where quotation_id=p_request_id)) into v_snap;
 insert into public.fr_universal_quotation_versions(quotation_id,version_number,snapshot,created_by) values(p_request_id,v_version,v_snap,auth.uid());
 update public.fr_universal_quotation_requests set status='quoted',updated_at=now() where id=p_request_id;
 return v_snap;
end $$;

create or replace function public.fr_customer_universal_quotation_action(
 p_request_id uuid,p_action text,p_message text default ''
) returns text language plpgsql security definer set search_path=''
as $$
declare v_q public.fr_universal_quotation_requests%rowtype; v_version integer; v_snap jsonb;
begin
 if auth.uid() is null or p_action not in ('accept','reject','modify') then raise exception 'Invalid customer action'; end if;
 select * into v_q from public.fr_universal_quotation_requests where id=p_request_id and customer_id=auth.uid() for update;
 if not found then raise exception 'Quotation not found'; end if;
 if v_q.status<>'quoted' then raise exception 'Only a sent quotation can be accepted, rejected, or modified'; end if;
 select coalesce(max(version_number),0)+1 into v_version from public.fr_universal_quotation_versions where quotation_id=p_request_id;
 v_snap:=jsonb_build_object('customer_action',p_action,'message',left(regexp_replace(coalesce(p_message,''),'<[^>]*>','','g'),1000),'based_on_version',(select max(version_number) from public.fr_universal_quotation_versions where quotation_id=p_request_id));
 insert into public.fr_universal_quotation_versions(quotation_id,version_number,snapshot,created_by) values(p_request_id,v_version,v_snap,auth.uid());
 update public.fr_universal_quotation_requests set status=case p_action when 'accept' then 'accepted' when 'reject' then 'rejected' else 'modification_requested' end,updated_at=now() where id=p_request_id;
 return case p_action when 'accept' then 'accepted' when 'reject' then 'rejected' else 'modification_requested' end;
end $$;

create or replace function public.fr_agent_reassign_universal_booking(p_request_id uuid,p_partner_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_status text; v_category text;
begin
 if auth.uid() is null or not public.fr_is_universal_booking_agent() then raise exception 'Support agent or admin access required'; end if;
 select status,category_name into v_status,v_category from public.fr_universal_quotation_requests where id=p_request_id for update;
 if not found then raise exception 'Booking not found'; end if;
 if not exists(select 1 from public.profiles p where p.id=p_partner_id and lower(coalesce(p.role,''))='partner' and lower(coalesce(p.partner_approval_status,''))='approved' and (lower(coalesce(p.partner_category,''))=lower(v_category) or position(lower(coalesce(p.partner_category,'')) in lower(v_category))>0 or position(lower(v_category) in lower(coalesce(p.partner_category,'')))>0)) then raise exception 'Approved partner/category mismatch'; end if;
 update public.fr_universal_quotation_requests set partner_id=p_partner_id,status='requested',assigned_at=now(),updated_at=now() where id=p_request_id;
 return p_request_id;
end $$;

create or replace function public.fr_agent_list_universal_bookings()
returns table(quotation_id uuid,customer_id uuid,customer_name text,customer_phone text,category_name text,partner_id uuid,status text,source text,delivery_address text,created_at timestamptz)
language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null or not public.fr_is_universal_booking_agent() then raise exception 'Support agent or admin access required'; end if;
 return query select q.id,q.customer_id,p.full_name,p.phone,q.category_name,q.partner_id,q.status,q.source,q.delivery_address,q.created_at
 from public.fr_universal_quotation_requests q join public.profiles p on p.id=q.customer_id
 where q.source='phone' order by q.created_at desc limit 200;
end $$;

revoke all on function public.fr_partner_list_universal_quotations() from public;
revoke all on function public.fr_partner_respond_universal_request(uuid,text) from public;
revoke all on function public.fr_partner_submit_universal_quote(uuid,jsonb,bigint,text) from public;
revoke all on function public.fr_customer_universal_quotation_action(uuid,text,text) from public;
revoke all on function public.fr_agent_reassign_universal_booking(uuid,uuid) from public;
revoke all on function public.fr_agent_list_universal_bookings() from public;
grant execute on function public.fr_partner_list_universal_quotations() to authenticated;
grant execute on function public.fr_partner_respond_universal_request(uuid,text) to authenticated;
grant execute on function public.fr_partner_submit_universal_quote(uuid,jsonb,bigint,text) to authenticated;
grant execute on function public.fr_customer_universal_quotation_action(uuid,text,text) to authenticated;
grant execute on function public.fr_agent_reassign_universal_booking(uuid,uuid) to authenticated;
grant execute on function public.fr_agent_list_universal_bookings() to authenticated;
