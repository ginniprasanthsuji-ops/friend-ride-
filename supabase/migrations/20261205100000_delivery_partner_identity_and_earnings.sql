-- FRIEND RIDE Delivery Partner identity and earnings ledger.
-- Additive migration; preserves existing OTP, ride, ERS/RRS and push workflows.
begin;
create sequence if not exists public.fr_delivery_partner_code_seq start with 1 increment by 1;
alter table public.profiles add column if not exists delivery_partner_code text;
create unique index if not exists profiles_delivery_partner_code_uidx
  on public.profiles(delivery_partner_code) where delivery_partner_code is not null;
create or replace function public.fr_assign_delivery_partner_code()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if (
    lower(coalesce(new.role,'')) in ('delivery_partner','delivery partner')
    or (lower(coalesce(new.role,''))='partner' and lower(coalesce(new.partner_category,'')) ~ '(delivery|courier|food|goods|parcel|cycle|ride)')
  ) and new.delivery_partner_code is null then
    new.delivery_partner_code := 'FR' || lpad(nextval('public.fr_delivery_partner_code_seq'::regclass)::text,3,'0');
  end if;
  return new;
end;
$$;
drop trigger if exists trg_fr_assign_delivery_partner_code on public.profiles;
create trigger trg_fr_assign_delivery_partner_code
before insert or update of role,partner_category on public.profiles
for each row execute function public.fr_assign_delivery_partner_code();
with eligible as (
 select id from public.profiles where (
  lower(coalesce(role,'')) in ('delivery_partner','delivery partner')
  or (lower(coalesce(role,''))='partner' and lower(coalesce(partner_category,'')) ~ '(delivery|courier|food|goods|parcel|cycle|ride)')
 ) and delivery_partner_code is null order by created_at nulls last,id
)
update public.profiles p set delivery_partner_code='FR'||lpad(nextval('public.fr_delivery_partner_code_seq'::regclass)::text,3,'0')
from eligible e where p.id=e.id;
create table if not exists public.fr_delivery_partner_earnings_ledger (
 id uuid primary key default gen_random_uuid(),
 partner_user_id uuid not null references public.profiles(id) on delete restrict,
 source_type text not null, source_id text not null, reference_code text,
 earning_amount_paise bigint not null check(earning_amount_paise>=0),
 settlement_status text not null default 'pending' check(settlement_status in ('pending','settled','cancelled')),
 settlement_reference text, settled_at timestamptz, created_at timestamptz not null default now(),
 unique(partner_user_id,source_type,source_id)
);
create index if not exists fr_delivery_partner_earnings_partner_status_idx
 on public.fr_delivery_partner_earnings_ledger(partner_user_id,settlement_status,created_at desc);
alter table public.fr_delivery_partner_earnings_ledger enable row level security;
drop policy if exists fr_delivery_partner_earnings_select_own on public.fr_delivery_partner_earnings_ledger;
create policy fr_delivery_partner_earnings_select_own on public.fr_delivery_partner_earnings_ledger
 for select to authenticated using(partner_user_id=(select auth.uid()));
revoke all on public.fr_delivery_partner_earnings_ledger from anon,authenticated;
grant select on public.fr_delivery_partner_earnings_ledger to authenticated;
create or replace function public.fr_delivery_partner_portal_my_earnings()
returns table(total_earnings_paise bigint,pending_earnings_paise bigint,settled_earnings_paise bigint,
 settlement_status text,source_type text,source_id text,reference_code text,earning_amount_paise bigint,
 settlement_reference text,created_at timestamptz,settled_at timestamptz)
language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid();
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_uid and (
  (lower(coalesce(p.role,''))='driver' and lower(coalesce(p.driver_approval_status,''))='approved')
  or (lower(coalesce(p.role,'')) in ('delivery_partner','delivery partner') and lower(coalesce(p.partner_approval_status,''))='approved')
  or (lower(coalesce(p.role,''))='partner' and lower(coalesce(p.partner_approval_status,''))='approved'
   and lower(coalesce(p.partner_category,'')) ~ '(delivery|courier|food|goods|parcel|cycle|ride)')
 )) then raise exception 'Approved delivery partner required'; end if;
 return query
 with sums as (
  select coalesce(sum(l.earning_amount_paise) filter(where l.settlement_status in ('pending','settled')),0)::bigint total,
   coalesce(sum(l.earning_amount_paise) filter(where l.settlement_status='pending'),0)::bigint pending,
   coalesce(sum(l.earning_amount_paise) filter(where l.settlement_status='settled'),0)::bigint settled
  from public.fr_delivery_partner_earnings_ledger l where l.partner_user_id=v_uid
 )
 select sums.total,sums.pending,sums.settled,l.settlement_status,l.source_type,l.source_id,l.reference_code,
  l.earning_amount_paise,l.settlement_reference,l.created_at,l.settled_at
 from sums left join public.fr_delivery_partner_earnings_ledger l
  on l.partner_user_id=v_uid and l.settlement_status in ('pending','settled')
 order by l.created_at desc nulls last;
end;
$$;
revoke all on function public.fr_delivery_partner_portal_my_earnings() from public,anon;
grant execute on function public.fr_delivery_partner_portal_my_earnings() to authenticated;
commit;