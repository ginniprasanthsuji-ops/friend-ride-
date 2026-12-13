-- Universal ordering and support phone-booking schema.
create table if not exists public.fr_universal_quotation_requests (
 id uuid primary key default gen_random_uuid(),
 customer_id uuid not null references public.profiles(id) on delete cascade,
 category_id text not null, category_name text not null,
 restaurant_id uuid references public.fr_restaurants(id) on delete set null,
 partner_id uuid references public.profiles(id) on delete set null,
 source text not null check(source in ('catalogue','written','photo','mixed','phone')),
 customer_note text not null default '', delivery_address text not null default '',
 catalogue_cart jsonb not null default '[]'::jsonb, raw_text text not null default '',
 status text not null default 'draft' check(status in ('draft','requested','assigned','accepted_by_partner','rejected','expired','quoted','accepted','cancelled','completed')),
 created_by uuid not null, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), assigned_at timestamptz,
 check(length(raw_text)<=22000)
);
create index if not exists fr_uqr_customer_idx on public.fr_universal_quotation_requests(customer_id,created_at desc);
create index if not exists fr_uqr_partner_idx on public.fr_universal_quotation_requests(partner_id,status,created_at desc);
create table if not exists public.fr_universal_quotation_lines (
 id uuid primary key default gen_random_uuid(), quotation_id uuid not null references public.fr_universal_quotation_requests(id) on delete cascade,
 source text not null check(source in ('catalogue','written','photo','phone','partner_added')),
 raw_text text not null check(length(raw_text)<=200), position integer not null default 0, qty_text text not null default '',
 partner_price_paise bigint, status text not null default 'pending' check(status in ('pending','priced','unavailable','substituted','added_by_partner')),
 partner_note text not null default '', created_at timestamptz not null default now(), check(partner_price_paise is null or partner_price_paise>=0)
);
create index if not exists fr_uql_position_idx on public.fr_universal_quotation_lines(quotation_id,position);
create table if not exists public.fr_universal_quotation_photos (
 id uuid primary key default gen_random_uuid(), quotation_id uuid not null references public.fr_universal_quotation_requests(id) on delete cascade,
 storage_key text not null unique, thumbnail_key text, width integer, height integer, position integer not null default 0, created_at timestamptz not null default now()
);
create table if not exists public.fr_universal_quotation_photo_totals (
 quotation_id uuid primary key references public.fr_universal_quotation_requests(id) on delete cascade,
 amount_paise bigint not null check(amount_paise>=0), entered_by_partner_id uuid not null references public.profiles(id), updated_at timestamptz not null default now()
);
create table if not exists public.fr_universal_quotation_versions (
 id uuid primary key default gen_random_uuid(), quotation_id uuid not null references public.fr_universal_quotation_requests(id) on delete cascade,
 version_number integer not null, snapshot jsonb not null, created_by uuid not null references public.profiles(id), created_at timestamptz not null default now(), unique(quotation_id,version_number)
);
create table if not exists public.fr_universal_order_drafts (
 id uuid primary key default gen_random_uuid(), customer_id uuid not null references public.profiles(id) on delete cascade,
 request_id uuid references public.fr_universal_quotation_requests(id) on delete set null,
 category_id text not null, raw_text text not null default '', photo_keys text[] not null default '{}', cart_json jsonb not null default '[]'::jsonb,
 updated_at timestamptz not null default now(), unique(customer_id,category_id), check(length(raw_text)<=22000), check(cardinality(photo_keys)<=5)
);
create table if not exists public.fr_support_agents (
 user_id uuid primary key references public.profiles(id) on delete cascade, enabled boolean not null default true,
 created_by uuid not null references public.profiles(id), created_at timestamptz not null default now()
);
create or replace function public.fr_is_universal_booking_agent()
returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.profiles p where p.id=auth.uid() and lower(coalesce(p.role,''))='admin')
 or exists(select 1 from public.fr_support_agents a where a.user_id=auth.uid() and a.enabled) $$;
create table if not exists public.fr_phone_bookings (
 id uuid primary key default gen_random_uuid(), quotation_id uuid not null unique references public.fr_universal_quotation_requests(id) on delete cascade,
 customer_id uuid not null references public.profiles(id), agent_id uuid not null references public.profiles(id),
 assigned_partner_id uuid references public.profiles(id), assignment_status text not null default 'assigned' check(assignment_status in ('assigned','accepted','rejected','expired','reassigned')),
 call_notes text not null default '', call_time timestamptz not null default now(), payment_method text, payment_receiver text,
 payment_reference text, payment_amount_paise bigint, payment_marked_by uuid references public.profiles(id), payment_marked_at timestamptz,
 acceptance_deadline timestamptz not null default now()+interval '10 minutes', created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(payment_amount_paise is null or payment_amount_paise>0),
 check(payment_marked_at is null or (payment_amount_paise>0 and nullif(trim(payment_reference),'') is not null))
);
create table if not exists public.fr_phone_booking_audit (
 id bigint generated always as identity primary key, phone_booking_id uuid not null references public.fr_phone_bookings(id) on delete cascade,
 actor_id uuid references public.profiles(id), event_type text not null, details jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
create or replace function public.fr_phone_booking_audit_trigger()
returns trigger language plpgsql security definer set search_path=''
as $$ begin
 if tg_op='INSERT' then
  insert into public.fr_phone_booking_audit(phone_booking_id,actor_id,event_type,details) values(new.id,auth.uid(),'created',jsonb_build_object('partner_id',new.assigned_partner_id));
 else
  if old.assigned_partner_id is distinct from new.assigned_partner_id then
   insert into public.fr_phone_booking_audit(phone_booking_id,actor_id,event_type,details) values(new.id,auth.uid(),'reassigned',jsonb_build_object('from',old.assigned_partner_id,'to',new.assigned_partner_id));
  end if;
  if old.payment_reference is distinct from new.payment_reference or old.payment_amount_paise is distinct from new.payment_amount_paise then
   if new.payment_amount_paise is null or new.payment_amount_paise<=0 or nullif(trim(new.payment_reference),'') is null then raise exception 'Payment requires amount and UPI reference'; end if;
   insert into public.fr_phone_booking_audit(phone_booking_id,actor_id,event_type,details) values(new.id,new.payment_marked_by,'payment_received',jsonb_build_object('amount_paise',new.payment_amount_paise,'reference',new.payment_reference));
  end if;
  if old.assignment_status is distinct from new.assignment_status then
   insert into public.fr_phone_booking_audit(phone_booking_id,actor_id,event_type,details) values(new.id,auth.uid(),'assignment_status_changed',jsonb_build_object('from',old.assignment_status,'to',new.assignment_status));
  end if;
 end if; return new;
end $$;
drop trigger if exists fr_phone_booking_audit_trg on public.fr_phone_bookings;
create trigger fr_phone_booking_audit_trg after insert or update on public.fr_phone_bookings for each row execute function public.fr_phone_booking_audit_trigger();
alter table public.fr_universal_quotation_requests enable row level security;
alter table public.fr_universal_quotation_lines enable row level security;
alter table public.fr_universal_quotation_photos enable row level security;
alter table public.fr_universal_quotation_photo_totals enable row level security;
alter table public.fr_universal_quotation_versions enable row level security;
alter table public.fr_universal_order_drafts enable row level security;
alter table public.fr_support_agents enable row level security;
alter table public.fr_phone_bookings enable row level security;
alter table public.fr_phone_booking_audit enable row level security;
drop policy if exists fr_uqr_insert on public.fr_universal_quotation_requests;
create policy fr_uqr_insert on public.fr_universal_quotation_requests for insert to authenticated with check(customer_id=auth.uid() and created_by=auth.uid());
drop policy if exists fr_uqr_read on public.fr_universal_quotation_requests;
create policy fr_uqr_read on public.fr_universal_quotation_requests for select to authenticated using(customer_id=auth.uid() or partner_id=auth.uid() or public.fr_is_universal_booking_agent());
drop policy if exists fr_uqr_customer_update on public.fr_universal_quotation_requests;
create policy fr_uqr_customer_update on public.fr_universal_quotation_requests for update to authenticated using(customer_id=auth.uid() and status='draft') with check(customer_id=auth.uid() and status='draft' and partner_id is null);
drop policy if exists fr_uql_read on public.fr_universal_quotation_lines;
create policy fr_uql_read on public.fr_universal_quotation_lines for select to authenticated using(exists(select 1 from public.fr_universal_quotation_requests q where q.id=quotation_id and (q.customer_id=auth.uid() or q.partner_id=auth.uid() or public.fr_is_universal_booking_agent())));
drop policy if exists fr_uql_insert on public.fr_universal_quotation_lines;
create policy fr_uql_insert on public.fr_universal_quotation_lines for insert to authenticated with check(exists(select 1 from public.fr_universal_quotation_requests q where q.id=quotation_id and q.customer_id=auth.uid()));
drop policy if exists fr_uql_partner_update on public.fr_universal_quotation_lines;
create policy fr_uql_partner_update on public.fr_universal_quotation_lines for update to authenticated using(exists(select 1 from public.fr_universal_quotation_requests q where q.id=quotation_id and q.partner_id=auth.uid())) with check(exists(select 1 from public.fr_universal_quotation_requests q where q.id=quotation_id and q.partner_id=auth.uid()));
drop policy if exists fr_uqp_read on public.fr_universal_quotation_photos;
create policy fr_uqp_read on public.fr_universal_quotation_photos for select to authenticated using(exists(select 1 from public.fr_universal_quotation_requests q where q.id=quotation_id and (q.customer_id=auth.uid() or q.partner_id=auth.uid() or public.fr_is_universal_booking_agent())));
drop policy if exists fr_uqp_insert on public.fr_universal_quotation_photos;
create policy fr_uqp_insert on public.fr_universal_quotation_photos for insert to authenticated with check(exists(select 1 from public.fr_universal_quotation_requests q where q.id=quotation_id and q.customer_id=auth.uid()));
drop policy if exists fr_uqpt_read on public.fr_universal_quotation_photo_totals;
create policy fr_uqpt_read on public.fr_universal_quotation_photo_totals for select to authenticated using(exists(select 1 from public.fr_universal_quotation_requests q where q.id=quotation_id and (q.customer_id=auth.uid() or q.partner_id=auth.uid() or public.fr_is_universal_booking_agent())));
drop policy if exists fr_uqpt_partner_write on public.fr_universal_quotation_photo_totals;
create policy fr_uqpt_partner_write on public.fr_universal_quotation_photo_totals for all to authenticated using(entered_by_partner_id=auth.uid() and exists(select 1 from public.fr_universal_quotation_requests q where q.id=quotation_id and q.partner_id=auth.uid())) with check(entered_by_partner_id=auth.uid() and exists(select 1 from public.fr_universal_quotation_requests q where q.id=quotation_id and q.partner_id=auth.uid()));
drop policy if exists fr_uqv_read on public.fr_universal_quotation_versions;
create policy fr_uqv_read on public.fr_universal_quotation_versions for select to authenticated using(exists(select 1 from public.fr_universal_quotation_requests q where q.id=quotation_id and (q.customer_id=auth.uid() or q.partner_id=auth.uid() or public.fr_is_universal_booking_agent())));
drop policy if exists fr_uqd_all on public.fr_universal_order_drafts;
create policy fr_uqd_all on public.fr_universal_order_drafts for all to authenticated using(customer_id=auth.uid()) with check(customer_id=auth.uid());
drop policy if exists fr_support_agents_admin on public.fr_support_agents;
create policy fr_support_agents_admin on public.fr_support_agents for all to authenticated using(exists(select 1 from public.profiles p where p.id=auth.uid() and lower(coalesce(p.role,''))='admin')) with check(exists(select 1 from public.profiles p where p.id=auth.uid() and lower(coalesce(p.role,''))='admin'));
drop policy if exists fr_phone_booking_read on public.fr_phone_bookings;
create policy fr_phone_booking_read on public.fr_phone_bookings for select to authenticated using(public.fr_is_universal_booking_agent() or assigned_partner_id=auth.uid() or customer_id=auth.uid());
drop policy if exists fr_phone_booking_agent_write on public.fr_phone_bookings;
create policy fr_phone_booking_agent_write on public.fr_phone_bookings for all to authenticated using(public.fr_is_universal_booking_agent()) with check(public.fr_is_universal_booking_agent());
drop policy if exists fr_phone_booking_partner_update on public.fr_phone_bookings;
create policy fr_phone_booking_partner_update on public.fr_phone_bookings for update to authenticated using(assigned_partner_id=auth.uid()) with check(assigned_partner_id=auth.uid());
drop policy if exists fr_phone_audit_read on public.fr_phone_booking_audit;
create policy fr_phone_audit_read on public.fr_phone_booking_audit for select to authenticated using(public.fr_is_universal_booking_agent() or exists(select 1 from public.fr_phone_bookings b where b.id=phone_booking_id and b.assigned_partner_id=auth.uid()));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('fr-universal-quotation-photos','fr-universal-quotation-photos',false,2097152,array['image/jpeg'])
on conflict(id) do update set public=false,file_size_limit=2097152,allowed_mime_types=array['image/jpeg'];
drop policy if exists fr_uq_photo_upload on storage.objects;
create policy fr_uq_photo_upload on storage.objects for insert to authenticated with check(bucket_id='fr-universal-quotation-photos' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists fr_uq_photo_read on storage.objects;
create policy fr_uq_photo_read on storage.objects for select to authenticated using(bucket_id='fr-universal-quotation-photos' and exists(select 1 from public.fr_universal_quotation_photos ph join public.fr_universal_quotation_requests q on q.id=ph.quotation_id where ph.storage_key=name and (q.customer_id=auth.uid() or q.partner_id=auth.uid() or public.fr_is_universal_booking_agent())));
drop policy if exists fr_uq_photo_delete on storage.objects;
create policy fr_uq_photo_delete on storage.objects for delete to authenticated using(bucket_id='fr-universal-quotation-photos' and (storage.foldername(name))[1]=auth.uid()::text);

-- Agent-created phone booking RPC; only admins and explicitly enabled support agents may call it.
create or replace function public.fr_agent_create_phone_booking(
 p_customer_id uuid,p_category_id text,p_category_name text,p_partner_id uuid,
 p_delivery_address text,p_lines jsonb,p_call_notes text default ''
) returns uuid language plpgsql security definer set search_path=''
as $$
declare v_qid uuid; v_booking uuid; v_line jsonb; v_pos integer:=0;
begin
 if auth.uid() is null or not public.fr_is_universal_booking_agent() then raise exception 'Support agent or admin access required'; end if;
 if p_partner_id is null then raise exception 'Select an approved partner before creating a phone booking'; end if;
 if not exists(select 1 from public.profiles where id=p_customer_id) then raise exception 'Customer not found'; end if;
 if p_partner_id is not null and not exists(select 1 from public.profiles p where p.id=p_partner_id and lower(coalesce(p.role,''))='partner' and lower(coalesce(p.partner_approval_status,''))='approved' and (lower(coalesce(p.partner_category,''))=lower(p_category_name) or lower(p_category_name) like '%'||lower(p.partner_category)||'%')) then raise exception 'Approved partner/category mismatch'; end if;
 if jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines)<1 or jsonb_array_length(p_lines)>100 then raise exception 'Phone booking requires 1 to 100 item lines'; end if;
 insert into public.fr_universal_quotation_requests(customer_id,category_id,category_name,partner_id,source,delivery_address,raw_text,status,created_by,assigned_at)
 values(p_customer_id,p_category_id,p_category_name,p_partner_id,'phone',left(coalesce(p_delivery_address,''),1000),'','requested',auth.uid(),now()) returning id into v_qid;
 for v_line in select value from jsonb_array_elements(p_lines) loop
  if length(coalesce(v_line->>'raw_text',''))=0 or length(v_line->>'raw_text')>200 then raise exception 'Each line must contain 1 to 200 characters'; end if;
  insert into public.fr_universal_quotation_lines(quotation_id,source,raw_text,position,status)
  values(v_qid,'phone',v_line->>'raw_text',v_pos,'pending'); v_pos:=v_pos+1;
 end loop;
 insert into public.fr_phone_bookings(quotation_id,customer_id,agent_id,assigned_partner_id,assignment_status,call_notes,acceptance_deadline)
 values(v_qid,p_customer_id,auth.uid(),p_partner_id,case when p_partner_id is null then 'rejected' else 'assigned' end,left(coalesce(p_call_notes,''),4000),now()+interval '10 minutes')
 returning id into v_booking;
 return v_booking;
end $$;
create or replace function public.fr_partner_list_universal_requests()
returns table(booking_id uuid,quotation_id uuid,category_name text,customer_name text,customer_phone text,delivery_address text,source text,call_notes text,created_at timestamptz,lines jsonb)
language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null or not exists(select 1 from public.profiles p where p.id=auth.uid() and lower(coalesce(p.role,''))='partner' and lower(coalesce(p.partner_approval_status,''))='approved') then raise exception 'Approved partner login required'; end if;
 return query select b.id,q.id,q.category_name,p.full_name,p.phone,q.delivery_address,q.source,b.call_notes,q.created_at,
 coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'raw_text',l.raw_text,'position',l.position,'partner_price_paise',l.partner_price_paise,'status',l.status,'partner_note',l.partner_note) order by l.position) from public.fr_universal_quotation_lines l where l.quotation_id=q.id),'[]'::jsonb)
 from public.fr_phone_bookings b join public.fr_universal_quotation_requests q on q.id=b.quotation_id
 join public.profiles p on p.id=q.customer_id where b.assigned_partner_id=auth.uid() and b.assignment_status in ('assigned','accepted','reassigned') order by q.created_at;
end $$;
create or replace function public.fr_phone_booking_mark_payment(p_booking_id uuid,p_amount_paise bigint,p_reference text,p_receiver text default 'partner')
returns void language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null or not public.fr_is_universal_booking_agent() then raise exception 'Support agent or admin access required'; end if;
 if p_amount_paise is null or p_amount_paise<=0 or nullif(trim(p_reference),'') is null then raise exception 'Payment requires amount and UPI transaction reference'; end if;
 update public.fr_phone_bookings set payment_method='upi',payment_receiver=p_receiver,payment_amount_paise=p_amount_paise,payment_reference=left(trim(p_reference),120),payment_marked_by=auth.uid(),payment_marked_at=now(),updated_at=now()
 where id=p_booking_id;
 if not found then raise exception 'Phone booking not found'; end if;
end $$;

-- Enforce limits and remove markup server-side as a second validation layer.
create or replace function public.fr_uq_request_guard()
returns trigger language plpgsql set search_path=''
as $$
begin
 if auth.uid() is not null and (select count(*) from public.fr_universal_quotation_requests q where q.customer_id=new.customer_id and q.created_at>now()-interval '5 minutes')>=10 then
  raise exception 'Quotation request rate limit reached. Try again shortly';
 end if;
 new.customer_note:=left(regexp_replace(coalesce(new.customer_note,''),'<[^>]*>','','g'),1000);
 new.raw_text:=left(regexp_replace(coalesce(new.raw_text,''),'<[^>]*>','','g'),22000);
 return new;
end $$;
drop trigger if exists fr_uq_request_guard_trg on public.fr_universal_quotation_requests;
create trigger fr_uq_request_guard_trg before insert on public.fr_universal_quotation_requests for each row execute function public.fr_uq_request_guard();
create or replace function public.fr_uq_line_guard()
returns trigger language plpgsql set search_path=''
as $$
declare v_count integer;
begin
 select count(*) into v_count from public.fr_universal_quotation_lines where quotation_id=new.quotation_id;
 if v_count>=100 then raise exception 'Maximum 100 quotation lines'; end if;
 new.raw_text:=left(regexp_replace(coalesce(new.raw_text,''),'<[^>]*>','','g'),200);
 new.partner_note:=left(regexp_replace(coalesce(new.partner_note,''),'<[^>]*>','','g'),1000);
 return new;
end $$;
drop trigger if exists fr_uq_line_guard_trg on public.fr_universal_quotation_lines;
create trigger fr_uq_line_guard_trg before insert or update on public.fr_universal_quotation_lines for each row execute function public.fr_uq_line_guard();
create or replace function public.fr_uq_photo_guard()
returns trigger language plpgsql set search_path=''
as $$
declare v_count integer;
begin
 select count(*) into v_count from public.fr_universal_quotation_photos where quotation_id=new.quotation_id;
 if tg_op='INSERT' and v_count>=5 then raise exception 'Maximum 5 photos per quotation'; end if;
 return new;
end $$;
drop trigger if exists fr_uq_photo_guard_trg on public.fr_universal_quotation_photos;
create trigger fr_uq_photo_guard_trg before insert on public.fr_universal_quotation_photos for each row execute function public.fr_uq_photo_guard();


-- Customer-safe assignment of an existing saved draft. This is SECURITY DEFINER
-- because customer RLS intentionally prevents changing partner_id directly.
create or replace function public.fr_customer_assign_universal_draft(
 p_request_id uuid,p_partner_id uuid
) returns uuid
language plpgsql security definer set search_path=''
as $$
declare v_customer uuid; v_status text; v_category text; v_restaurant uuid;
 v_partner_category text; v_restaurant_owner uuid; v_restaurant_status text;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select customer_id,status,category_name,restaurant_id into v_customer,v_status,v_category,v_restaurant
 from public.fr_universal_quotation_requests where id=p_request_id for update;
 if not found or v_customer<>auth.uid() then raise exception 'Draft not found'; end if;
 if v_status<>'draft' then raise exception 'Only a saved draft can be assigned'; end if;
 select partner_category into v_partner_category from public.profiles
 where id=p_partner_id and lower(coalesce(role,''))='partner'
 and lower(coalesce(partner_approval_status,''))='approved';
 if not found then raise exception 'Approved partner not found'; end if;
 if v_restaurant is not null then
  select owner_id,approval_status into v_restaurant_owner,v_restaurant_status
  from public.fr_restaurants where id=v_restaurant;
  if not found or v_restaurant_owner<>p_partner_id or lower(coalesce(v_restaurant_status,'')) not in ('approved','active') then
   raise exception 'Restaurant does not belong to this approved partner';
  end if;
 else
  if lower(coalesce(v_partner_category,''))<>lower(coalesce(v_category,''))
     and position(lower(coalesce(v_partner_category,'')) in lower(coalesce(v_category,'')))=0
     and position(lower(coalesce(v_category,'')) in lower(coalesce(v_partner_category,'')))=0
  then raise exception 'Partner category does not match this request'; end if;
 end if;
 update public.fr_universal_quotation_requests
 set partner_id=p_partner_id,status='requested',assigned_at=now(),updated_at=now()
 where id=p_request_id;
 update public.fr_universal_order_drafts set updated_at=now()
 where request_id=p_request_id and customer_id=auth.uid();
 return p_request_id;
end $$;
revoke all on function public.fr_customer_assign_universal_draft(uuid,uuid) from public;
grant execute on function public.fr_customer_assign_universal_draft(uuid,uuid) to authenticated;


-- Partner quotation, customer decision, and assignment lifecycle RPCs.
create or replace function public.fr_partner_submit_universal_quote(
 p_request_id uuid,p_line_quotes jsonb,p_photo_total_paise bigint default 0,p_partner_note text default ''
) returns integer language plpgsql security definer set search_path=''
as $$
declare v_q public.fr_universal_quotation_requests%rowtype; v_line jsonb; v_id uuid; v_price bigint; v_version integer; v_snapshot jsonb;
begin
 if auth.uid() is null then raise exception 'Login required'; end if;
 select * into v_q from public.fr_universal_quotation_requests where id=p_request_id for update;
 if not found or v_q.partner_id<>auth.uid() then raise exception 'Quotation not assigned to this partner'; end if;
 if v_q.status not in ('requested','assigned','accepted_by_partner','quoted') then raise exception 'Quotation is not open for pricing'; end if;
 if jsonb_typeof(p_line_quotes)<>'array' or jsonb_array_length(p_line_quotes)>100 then raise exception 'Invalid quotation lines'; end if;
 for v_line in select value from jsonb_array_elements(p_line_quotes) loop
  v_id:=(v_line->>'line_id')::uuid;
  v_price:=nullif(v_line->>'price_paise','')::bigint;
  if not exists(select 1 from public.fr_universal_quotation_lines where id=v_id and quotation_id=p_request_id) then raise exception 'Quotation line not found'; end if;
  if coalesce(v_line->>'status','priced') not in ('priced','unavailable','substituted','added_by_partner') then raise exception 'Invalid line status'; end if;
  if coalesce(v_line->>'status','priced') in ('priced','substituted','added_by_partner') and (v_price is null or v_price<0) then raise exception 'Enter a valid price for every available line'; end if;
  update public.fr_universal_quotation_lines set partner_price_paise=v_price,status=coalesce(v_line->>'status','priced'),partner_note=left(coalesce(v_line->>'note',''),1000)
   where id=v_id and quotation_id=p_request_id;
 end loop;
 if p_photo_total_paise<0 then raise exception 'Invalid photo total'; end if;
 if exists(select 1 from public.fr_universal_quotation_photos where quotation_id=p_request_id) then
  insert into public.fr_universal_quotation_photo_totals(quotation_id,amount_paise,entered_by_partner_id,updated_at)
  values(p_request_id,p_photo_total_paise,auth.uid(),now())
  on conflict(quotation_id) do update set amount_paise=excluded.amount_paise,entered_by_partner_id=excluded.entered_by_partner_id,updated_at=now();
 end if;
 update public.fr_universal_quotation_requests set status='quoted',updated_at=now(),customer_note=left(customer_note||case when p_partner_note='' then '' else E'\nPartner: '||p_partner_note end,1000)
 where id=p_request_id;
 select coalesce(max(version_number),0)+1 into v_version from public.fr_universal_quotation_versions where quotation_id=p_request_id;
 select jsonb_build_object('request_id',p_request_id,'status','quoted','lines',coalesce((select jsonb_agg(jsonb_build_object('id',id,'raw_text',raw_text,'price_paise',partner_price_paise,'status',status,'note',partner_note) order by position) from public.fr_universal_quotation_lines where quotation_id=p_request_id),'[]'::jsonb),'photo_total_paise',p_photo_total_paise,'partner_note',left(coalesce(p_partner_note,''),1000)) into v_snapshot;
 insert into public.fr_universal_quotation_versions(quotation_id,version_number,snapshot,created_by) values(p_request_id,v_version,v_snapshot,auth.uid());
 return v_version;
end $$;
create or replace function public.fr_customer_list_universal_quotes()
returns table(request_id uuid,category_name text,source text,status text,delivery_address text,customer_note text,created_at timestamptz,updated_at timestamptz,lines jsonb,photos jsonb,photo_total_paise bigint,versions jsonb)
language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Login required'; end if;
 return query select q.id,q.category_name,q.source,q.status,q.delivery_address,q.customer_note,q.created_at,q.updated_at,
 coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'raw_text',l.raw_text,'price_paise',l.partner_price_paise,'status',l.status,'note',l.partner_note) order by l.position) from public.fr_universal_quotation_lines l where l.quotation_id=q.id),'[]'::jsonb),
 coalesce((select jsonb_agg(jsonb_build_object('id',ph.id,'storage_key',ph.storage_key,'position',ph.position) order by ph.position) from public.fr_universal_quotation_photos ph where ph.quotation_id=q.id),'[]'::jsonb),
 coalesce((select t.amount_paise from public.fr_universal_quotation_photo_totals t where t.quotation_id=q.id),0),
 coalesce((select jsonb_agg(jsonb_build_object('version',v.version_number,'snapshot',v.snapshot,'created_at',v.created_at) order by v.version_number) from public.fr_universal_quotation_versions v where v.quotation_id=q.id),'[]'::jsonb)
 from public.fr_universal_quotation_requests q where q.customer_id=auth.uid() and q.status<>'draft' order by q.updated_at desc limit 100;
end $$;
create or replace function public.fr_customer_decide_universal_quote(p_request_id uuid,p_decision text,p_message text default '')
returns text language plpgsql security definer set search_path=''
as $$
declare v_status text; v_partner uuid; v_version integer;
begin
 if auth.uid() is null then raise exception 'Login required'; end if;
 if p_decision not in ('accept','reject','modify') then raise exception 'Invalid decision'; end if;
 select status,partner_id into v_status,v_partner from public.fr_universal_quotation_requests where id=p_request_id and customer_id=auth.uid() for update;
 if not found then raise exception 'Quotation not found'; end if;
 if v_status<>'quoted' then raise exception 'Only a received quotation can be accepted, rejected or modified'; end if;
 if p_decision='accept' then update public.fr_universal_quotation_requests set status='accepted',updated_at=now() where id=p_request_id;
 elsif p_decision='reject' then update public.fr_universal_quotation_requests set status='rejected',updated_at=now() where id=p_request_id;
 else
  update public.fr_universal_quotation_requests set status='requested',customer_note=left(customer_note||E'\nCustomer modification request: '||left(coalesce(p_message,''),800),1000),updated_at=now() where id=p_request_id;
 end if;
 select coalesce(max(version_number),0)+1 into v_version from public.fr_universal_quotation_versions where quotation_id=p_request_id;
 insert into public.fr_universal_quotation_versions(quotation_id,version_number,snapshot,created_by)
 values(p_request_id,v_version,jsonb_build_object('customer_decision',p_decision,'message',left(coalesce(p_message,''),800),'status',case p_decision when 'accept' then 'accepted' when 'reject' then 'rejected' else 'requested' end),auth.uid());
 return case p_decision when 'accept' then 'accepted' when 'reject' then 'rejected' else 'modification_requested' end;
end $$;
create or replace function public.fr_partner_update_universal_phone_booking(p_booking_id uuid,p_decision text)
returns text language plpgsql security definer set search_path=''
as $$
declare v_status text; v_partner uuid; v_deadline timestamptz;
begin
 if auth.uid() is null then raise exception 'Login required'; end if;
 if p_decision not in ('accept','reject') then raise exception 'Invalid decision'; end if;
 select assignment_status,assigned_partner_id,acceptance_deadline into v_status,v_partner,v_deadline from public.fr_phone_bookings where id=p_booking_id for update;
 if not found or v_partner<>auth.uid() then raise exception 'Booking not assigned to this partner'; end if;
 if v_status not in ('assigned','reassigned') then raise exception 'Booking is no longer awaiting response'; end if;
 if now()>v_deadline then update public.fr_phone_bookings set assignment_status='expired',updated_at=now() where id=p_booking_id; return 'expired'; end if;
 update public.fr_phone_bookings set assignment_status=case p_decision when 'accept' then 'accepted' else 'rejected' end,updated_at=now() where id=p_booking_id;
 return p_decision||'ed';
end $$;
create or replace function public.fr_agent_reassign_phone_booking(p_booking_id uuid,p_partner_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null or not public.fr_is_universal_booking_agent() then raise exception 'Support agent or admin access required'; end if;
 if not exists(select 1 from public.profiles where id=p_partner_id and lower(coalesce(role,''))='partner' and lower(coalesce(partner_approval_status,''))='approved') then raise exception 'Approved partner required'; end if;
 update public.fr_phone_bookings set assigned_partner_id=p_partner_id,assignment_status='reassigned',acceptance_deadline=now()+interval '10 minutes',updated_at=now() where id=p_booking_id and assignment_status in ('rejected','expired','assigned');
 if not found then raise exception 'Booking cannot be reassigned in its current state'; end if;
 update public.fr_universal_quotation_requests q set partner_id=p_partner_id,status='requested',assigned_at=now(),updated_at=now()
 from public.fr_phone_bookings b where b.id=p_booking_id and q.id=b.quotation_id;
end $$;
revoke all on function public.fr_partner_submit_universal_quote(uuid,jsonb,bigint,text) from public;
revoke all on function public.fr_customer_list_universal_quotes() from public;
revoke all on function public.fr_customer_decide_universal_quote(uuid,text,text) from public;
revoke all on function public.fr_partner_update_universal_phone_booking(uuid,text) from public;
revoke all on function public.fr_agent_reassign_phone_booking(uuid,uuid) from public;
grant execute on function public.fr_partner_submit_universal_quote(uuid,jsonb,bigint,text) to authenticated;
grant execute on function public.fr_customer_list_universal_quotes() to authenticated;
grant execute on function public.fr_customer_decide_universal_quote(uuid,text,text) to authenticated;
grant execute on function public.fr_partner_update_universal_phone_booking(uuid,text) to authenticated;
grant execute on function public.fr_agent_reassign_phone_booking(uuid,uuid) to authenticated;
