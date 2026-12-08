-- Smart Grocery EMI: customer applications, restricted access, and auditable admin review.
-- Personal/financial application fields are never granted to anon.
-- Customers can submit and read only their own applications; status changes happen via the guarded admin RPC.

create table if not exists public.fr_smart_grocery_emi_applications (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id) on delete restrict,
  applicant_name text not null check (char_length(btrim(applicant_name)) between 2 and 120),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  occupation text not null check (occupation in ('SALARIED','SELF_EMPLOYED','DAILY_WAGE','HOMEMAKER','OTHER')),
  monthly_income_band text not null check (monthly_income_band in ('BELOW_10000','10000_20000','20000_30000','30000_50000','ABOVE_50000')),
  score_availability text not null check (score_availability in ('CONSENT_CHECK','NO_HISTORY','UNKNOWN')),
  credit_check_consent boolean not null default false check (credit_check_consent is true),
  consent_version text not null check (char_length(btrim(consent_version)) between 1 and 80),
  consented_at timestamptz not null,
  status text not null default 'submitted' check (status in ('submitted','under_review','approved','rejected','withdrawn')),
  credit_limit numeric(12,2) check (credit_limit is null or credit_limit > 0),
  decision_source text not null default 'pending' check (decision_source in ('pending','admin_review','lender_partner')),
  lender_reference text,
  decision_reason text check (decision_reason is null or char_length(decision_reason) <= 1000),
  reviewed_by uuid references auth.users(id) on delete restrict,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fr_sg_emi_approved_requires_lender_result check (
    status <> 'approved'
    or (credit_limit is not null and decision_source = 'lender_partner'
        and lender_reference is not null and char_length(btrim(lender_reference)) > 0)
  ),
  constraint fr_sg_emi_review_fields_consistent check (
    (status in ('submitted','withdrawn') and reviewed_by is null and reviewed_at is null)
    or (status in ('under_review','approved','rejected') and reviewed_by is not null and reviewed_at is not null)
  )
);

create index if not exists fr_sg_emi_applications_customer_created_idx
  on public.fr_smart_grocery_emi_applications (customer_id, created_at desc);
create index if not exists fr_sg_emi_applications_status_created_idx
  on public.fr_smart_grocery_emi_applications (status, created_at desc);

create table if not exists public.fr_smart_grocery_emi_reviews (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.fr_smart_grocery_emi_applications(id) on delete restrict,
  customer_id uuid not null references auth.users(id) on delete restrict,
  reviewer_id uuid not null references auth.users(id) on delete restrict,
  previous_status text not null check (previous_status in ('submitted','under_review','approved','rejected','withdrawn')),
  new_status text not null check (new_status in ('under_review','approved','rejected')),
  credit_limit numeric(12,2) check (credit_limit is null or credit_limit > 0),
  decision_source text not null check (decision_source in ('admin_review','lender_partner')),
  lender_reference text,
  reason text check (reason is null or char_length(reason) <= 1000),
  created_at timestamptz not null default now(),
  constraint fr_sg_emi_review_approved_requires_lender check (
    new_status <> 'approved'
    or (credit_limit is not null and decision_source = 'lender_partner'
        and lender_reference is not null and char_length(btrim(lender_reference)) > 0)
  )
);

create index if not exists fr_sg_emi_reviews_application_created_idx
  on public.fr_smart_grocery_emi_reviews (application_id, created_at desc);
create index if not exists fr_sg_emi_reviews_customer_created_idx
  on public.fr_smart_grocery_emi_reviews (customer_id, created_at desc);

alter table public.fr_smart_grocery_emi_applications enable row level security;
alter table public.fr_smart_grocery_emi_reviews enable row level security;

drop policy if exists fr_sg_emi_applications_select_own_or_admin on public.fr_smart_grocery_emi_applications;
create policy fr_sg_emi_applications_select_own_or_admin
  on public.fr_smart_grocery_emi_applications
  for select to authenticated
  using ((select auth.uid()) = customer_id or (select public.is_friend_ride_admin()));

drop policy if exists fr_sg_emi_applications_insert_own on public.fr_smart_grocery_emi_applications;
create policy fr_sg_emi_applications_insert_own
  on public.fr_smart_grocery_emi_applications
  for insert to authenticated
  with check (
    (select auth.uid()) = customer_id
    and credit_check_consent is true
    and status = 'submitted'
    and decision_source = 'pending'
    and credit_limit is null
    and reviewed_by is null
    and reviewed_at is null
  );

drop policy if exists fr_sg_emi_reviews_select_own_or_admin on public.fr_smart_grocery_emi_reviews;
create policy fr_sg_emi_reviews_select_own_or_admin
  on public.fr_smart_grocery_emi_reviews
  for select to authenticated
  using ((select auth.uid()) = customer_id or (select public.is_friend_ride_admin()));

revoke all on table public.fr_smart_grocery_emi_applications from anon, authenticated;
revoke all on table public.fr_smart_grocery_emi_reviews from anon, authenticated;
grant select on table public.fr_smart_grocery_emi_applications to authenticated;
grant insert (
  customer_id, applicant_name, phone, occupation, monthly_income_band,
  score_availability, credit_check_consent, consent_version, consented_at
) on public.fr_smart_grocery_emi_applications to authenticated;
grant select on table public.fr_smart_grocery_emi_reviews to authenticated;

create or replace function public.fr_admin_review_smart_grocery_emi(
  p_application_id uuid,
  p_decision text,
  p_credit_limit numeric default null,
  p_decision_source text default 'admin_review',
  p_lender_reference text default null,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_application public.fr_smart_grocery_emi_applications%rowtype;
  v_now timestamptz := now();
begin
  if (select auth.uid()) is null or not (select public.is_friend_ride_admin()) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_decision not in ('under_review','approved','rejected') then
    raise exception 'Invalid review decision' using errcode = '22023';
  end if;
  if p_decision_source not in ('admin_review','lender_partner') then
    raise exception 'Invalid decision source' using errcode = '22023';
  end if;
  if p_reason is not null and char_length(p_reason) > 1000 then
    raise exception 'Review reason is too long' using errcode = '22023';
  end if;
  if p_decision = 'approved' then
    if p_decision_source <> 'lender_partner'
       or p_credit_limit is null or p_credit_limit <= 0
       or p_lender_reference is null or char_length(btrim(p_lender_reference)) = 0 then
      raise exception 'Approval requires a verified lender result, positive credit limit, and lender reference'
        using errcode = '22023';
    end if;
  elsif p_credit_limit is not null and p_credit_limit <= 0 then
    raise exception 'Credit limit must be positive when supplied' using errcode = '22023';
  end if;
  select * into v_application
  from public.fr_smart_grocery_emi_applications
  where id = p_application_id
  for update;
  if not found then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;
  if v_application.status not in ('submitted','under_review') then
    raise exception 'Application is not available for review' using errcode = '55000';
  end if;
  update public.fr_smart_grocery_emi_applications
  set status = p_decision,
      credit_limit = case when p_decision = 'approved' then p_credit_limit else null end,
      decision_source = p_decision_source,
      lender_reference = case when p_decision_source = 'lender_partner' then nullif(btrim(p_lender_reference),'') else null end,
      decision_reason = nullif(btrim(p_reason),''),
      reviewed_by = (select auth.uid()),
      reviewed_at = v_now,
      updated_at = v_now
  where id = p_application_id;
  insert into public.fr_smart_grocery_emi_reviews (
    application_id, customer_id, reviewer_id, previous_status, new_status,
    credit_limit, decision_source, lender_reference, reason, created_at
  ) values (
    v_application.id, v_application.customer_id, (select auth.uid()), v_application.status, p_decision,
    case when p_decision = 'approved' then p_credit_limit else null end,
    p_decision_source,
    case when p_decision_source = 'lender_partner' then nullif(btrim(p_lender_reference),'') else null end,
    nullif(btrim(p_reason),''), v_now
  );
  return jsonb_build_object(
    'application_id', p_application_id,
    'status', p_decision,
    'credit_limit', case when p_decision = 'approved' then p_credit_limit else null end,
    'reviewed_at', v_now
  );
end;
$function$;

revoke all on function public.fr_admin_review_smart_grocery_emi(uuid,text,numeric,text,text,text) from public, anon;
grant execute on function public.fr_admin_review_smart_grocery_emi(uuid,text,numeric,text,text,text) to authenticated;

comment on table public.fr_smart_grocery_emi_applications is
  'Private Smart Grocery EMI applications. Customer PII and income band are visible only to the owner and authorised Friend Ride admins.';
comment on table public.fr_smart_grocery_emi_reviews is
  'Append-only audit events for Smart Grocery EMI admin/lender review decisions.';
comment on function public.fr_admin_review_smart_grocery_emi(uuid,text,numeric,text,text,text) is
  'Admin-only guarded review RPC. Approval requires a lender result reference; this function does not calculate a credit score.';
