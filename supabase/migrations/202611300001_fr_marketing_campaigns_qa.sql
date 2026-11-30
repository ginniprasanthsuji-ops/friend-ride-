-- FRIEND RIDE marketing campaigns (QA only). Existing notification infrastructure is untouched.
create table if not exists public.fr_marketing_campaigns (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 1000),
  audience text not null default 'all' check (audience in ('all','customers','drivers','partners')),
  status text not null default 'draft' check (status in ('draft','active','paused','completed')),
  schedule_mode text not null default 'once' check (schedule_mode in ('once','hourly')),
  scheduled_at timestamptz,
  published_at timestamptz,
  last_sent_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists fr_marketing_campaigns_due_idx on public.fr_marketing_campaigns(status,schedule_mode,last_sent_at);
create table if not exists public.fr_marketing_campaign_delivery_log (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.fr_marketing_campaigns(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  delivery_bucket timestamptz not null,
  status text not null default 'queued' check(status in ('queued','sent','failed','skipped')),
  sent_count integer not null default 0,
  failed_count integer not null default 0,
  error text,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique(campaign_id,user_id,delivery_bucket)
);
create index if not exists fr_marketing_delivery_campaign_idx on public.fr_marketing_campaign_delivery_log(campaign_id,status);
alter table public.fr_marketing_campaigns enable row level security;
alter table public.fr_marketing_campaign_delivery_log enable row level security;
drop policy if exists fr_marketing_campaign_admin_all on public.fr_marketing_campaigns;
create policy fr_marketing_campaign_admin_all on public.fr_marketing_campaigns
for all to authenticated
using (exists(select 1 from public.admin_users a where a.user_id=auth.uid()))
with check (exists(select 1 from public.admin_users a where a.user_id=auth.uid()));
drop policy if exists fr_marketing_delivery_admin_read on public.fr_marketing_campaign_delivery_log;
create policy fr_marketing_delivery_admin_read on public.fr_marketing_campaign_delivery_log
for select to authenticated
using (exists(select 1 from public.admin_users a where a.user_id=auth.uid()));
revoke all on public.fr_marketing_campaigns from anon;
revoke all on public.fr_marketing_campaign_delivery_log from anon;
grant select,insert,update,delete on public.fr_marketing_campaigns to authenticated;
grant select on public.fr_marketing_campaign_delivery_log to authenticated;
