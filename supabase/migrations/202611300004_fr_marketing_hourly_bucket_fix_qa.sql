-- Use calendar-hour buckets, so a publish at 20:15 still queues at 21:00.
create or replace function public.fr_marketing_enqueue_campaign(p_campaign_id uuid)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare c public.fr_marketing_campaigns%rowtype; v_bucket timestamptz; v_users integer:=0; v_events integer:=0;
begin
 if auth.uid() is null or not exists(select 1 from public.admin_users a where a.user_id=auth.uid()) then raise exception 'admin required'; end if;
 select * into c from public.fr_marketing_campaigns where id=p_campaign_id;
 if not found then raise exception 'campaign not found'; end if;
 if c.status<>'active' then raise exception 'campaign is not active'; end if;
 if c.schedule_mode='once' and c.last_queued_at is not null then raise exception 'one-time campaign already queued'; end if;
 if c.schedule_mode='hourly' and c.last_queued_at is not null and date_trunc('hour',c.last_queued_at)>=date_trunc('hour',now()) then raise exception 'hourly campaign already queued this hour'; end if;
 v_bucket:=case when c.schedule_mode='hourly' then date_trunc('hour',now()) else coalesce(c.published_at,now()) end;
 insert into public.fr_marketing_campaign_delivery_log(campaign_id,user_id,delivery_bucket,status)
 select c.id,p.id,v_bucket,'queued' from public.profiles p
 join public.fr_notification_preferences pref on pref.user_id=p.id and pref.promo_enabled=true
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
 return jsonb_build_object('campaign_id',c.id,'eligible_user_logs',v_users,'events_queued',v_events,'bucket',v_bucket);
end $$;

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
 if c.last_queued_at is not null and date_trunc('hour',c.last_queued_at)>=date_trunc('hour',now()) then return jsonb_build_object('skipped',true); end if;
 v_bucket:=date_trunc('hour',now());
 insert into public.fr_marketing_campaign_delivery_log(campaign_id,user_id,delivery_bucket,status)
 select c.id,p.id,v_bucket,'queued' from public.profiles p
 join public.fr_notification_preferences pref on pref.user_id=p.id and pref.promo_enabled=true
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
