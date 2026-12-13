-- Universal ordering and support phone-booking schema.
create table if not exists public.fr_universal_quotation_requests (
 id uuid primary key default gen_random_uuid(),
 customer_id uuid not null references public.profiles(id) on delete cascade,
 category_id text not null, category_name text not null,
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
create policy fr_uqr_customer_update on public.fr_universal_quotation_requests for update to authenticated using(customer_id=auth.uid() and status='draft') with check(customer_id=auth.uid());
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
