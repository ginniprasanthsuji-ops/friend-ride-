-- Queue campaigns into the existing notification event dispatcher (QA only).
-- This does NOT change OTP, token registration, push delivery handlers, or notification UI.
alter table public.fr_marketing_campaigns add column if not exists last_queued_at timestamptz;

create or replace function public.fr_marketing_enqueue_campaign(p_campaign_id uuid)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  c public.fr_marketing_campaigns%rowtype;
  v_bucket timestamptz;
  v_users integer:=0;
  v_events integer:=0;
begin
  if auth.uid() is null or not exists(select 1 from public.admin_users a where a.user_id=auth.uid()) then
    raise exception 'admin required';
  end if;
  select * into c from public.fr_marketing_campaigns where id=p_campaign_id;
  if not found then raise exception 'campaign not found'; end if;
  if c.status <> 'active' then raise exception 'campaign is not active'; end if;
  if c.schedule_mode='once' and c.last_queued_at is not null then raise exception 'one-time campaign already queued'; end if;
  if c.schedule_mode='hourly' and c.last_queued_at is not null and now()-c.last_queued_at < interval '1 hour' then raise exception 'hourly campaign already queued this hour'; end if;
  v_bucket:=case when c.schedule_mode='hourly' then date_trunc('hour',now()) else coalesce(c.published_at,now()) end;
  insert into public.fr_marketing_campaign_delivery_log(campaign_id,user_id,delivery_bucket,status)
  select c.id,p.id,v_bucket,'queued'
  from public.profiles p
  join public.fr_notification_preferences pref on pref.user_id=p.id and pref.promo_enabled=true
  where p.role <> 'admin'
    and (c.audience='all' or (c.audience='customers' and p.role='customer') or (c.audience='drivers' and p.role='driver') or (c.audience='partners' and p.role='partner'))
  on conflict(campaign_id,user_id,delivery_bucket) do nothing;
  get diagnostics v_users=row_count;
  insert into public.fr_notification_events(event_key,user_id,category,title,body,payload,status)
  select 'campaign:'||c.id::text||':'||l.user_id::text||':'||to_char(v_bucket at time zone 'UTC','YYYYMMDDHH24MISS'),
         l.user_id,'promo',c.title,c.body,jsonb_build_object('campaign_id',c.id,'audience',c.audience,'schedule_mode',c.schedule_mode,'bucket',v_bucket,'url','/'),'queued'
  from public.fr_marketing_campaign_delivery_log l
  where l.campaign_id=c.id and l.delivery_bucket=v_bucket and l.status='queued'
  on conflict(event_key) do nothing;
  get diagnostics v_events=row_count;
  update public.fr_marketing_campaigns set last_queued_at=now(),updated_at=now() where id=c.id;
  return jsonb_build_object('campaign_id',c.id,'eligible_user_logs',v_users,'events_queued',v_events,'bucket',v_bucket);
end $$;
revoke all on function public.fr_marketing_enqueue_campaign(uuid) from public,anon;
grant execute on function public.fr_marketing_enqueue_campaign(uuid) to authenticated;

create or replace function public.fr_marketing_enqueue_due_campaigns()
returns integer
language plpgsql
security definer
set search_path=''
as $$
declare
  c record;
  n integer:=0;
begin
  for c in select id from public.fr_marketing_campaigns
    where status='active' and schedule_mode='hourly'
      and (last_queued_at is null or now()-last_queued_at >= interval '1 hour')
  loop
    perform public.fr_marketing_enqueue_campaign_internal(c.id);
    n:=n+1;
  end loop;
  return n;
end $$;

-- Internal queue routine usable by cron. No public client execute privilege.
create or replace function public.fr_marketing_enqueue_campaign_internal(p_campaign_id uuid)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare c public.fr_marketing_campaigns%rowtype; v_bucket timestamptz; v_users integer:=0; v_events integer:=0;
begin
  select * into c from public.fr_marketing_campaigns where id=p_campaign_id;
  if not found or c.status<>'active' or c.schedule_mode<>'hourly' then return jsonb_build_object('skipped',true); end if;
  if c.last_queued_at is not null and now()-c.last_queued_at<interval '1 hour' then return jsonb_build_object('skipped',true); end if;
  v_bucket:=date_trunc('hour',now());
  insert into public.fr_marketing_campaign_delivery_log(campaign_id,user_id,delivery_bucket,status)
  select c.id,p.id,v_bucket,'queued'
  from public.profiles p join public.fr_notification_preferences pref on pref.user_id=p.id and pref.promo_enabled=true
  where p.role<>'admin' and (c.audience='all' or (c.audience='customers' and p.role='customer') or (c.audience='drivers' and p.role='driver') or (c.audience='partners' and p.role='partner'))
  on conflict(campaign_id,user_id,delivery_bucket) do nothing;
  get diagnostics v_users=row_count;
  insert into public.fr_notification_events(event_key,user_id,category,title,body,payload,status)
  select 'campaign:'||c.id::text||':'||l.user_id::text||':'||to_char(v_bucket at time zone 'UTC','YYYYMMDDHH24MISS'),
    l.user_id,'promo',c.title,c.body,jsonb_build_object('campaign_id',c.id,'audience',c.audience,'schedule_mode',c.schedule_mode,'bucket',v_bucket,'url','/'),'queued'
  from public.fr_marketing_campaign_delivery_log l where l.campaign_id=c.id and l.delivery_bucket=v_bucket and l.status='queued'
  on conflict(event_key) do nothing;
  get diagnostics v_events=row_count;
  update public.fr_marketing_campaigns set last_queued_at=now(),updated_at=now() where id=c.id;
  return jsonb_build_object('eligible_user_logs',v_users,'events_queued',v_events,'bucket',v_bucket);
end $$;
revoke all on function public.fr_marketing_enqueue_campaign_internal(uuid) from public,anon,authenticated;

create or replace function public.fr_marketing_sync_delivery_log()
returns trigger
language plpgsql
security definer
set search_path=''
as $$
declare v_campaign uuid; v_bucket timestamptz;
begin
  if new.category='promo' and new.payload ? 'campaign_id' then
    v_campaign:=(new.payload->>'campaign_id')::uuid;
    v_bucket:=(new.payload->>'bucket')::timestamptz;
    update public.fr_marketing_campaign_delivery_log
    set status=new.status, sent_count=case when new.status='sent' then 1 else sent_count end,
        failed_count=case when new.status='failed' then 1 else failed_count end,
        error=new.error_message, completed_at=case when new.status in ('sent','failed','skipped') then coalesce(new.sent_at,now()) else completed_at end
    where campaign_id=v_campaign and user_id=new.user_id and delivery_bucket=v_bucket;
  end if;
  return new;
end $$;
drop trigger if exists fr_marketing_sync_delivery_log on public.fr_notification_events;
create trigger fr_marketing_sync_delivery_log after update of status on public.fr_notification_events
for each row execute function public.fr_marketing_sync_delivery_log();

-- Existing pg_cron extension is present on this QA project. Schedule only the marketing queue.
select cron.unschedule('fr-marketing-hourly-qa') where exists(select 1 from cron.job where jobname='fr-marketing-hourly-qa');
select cron.schedule('fr-marketing-hourly-qa','0 * * * *','select public.fr_marketing_enqueue_due_campaigns();');
