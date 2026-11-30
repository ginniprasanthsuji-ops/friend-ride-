-- Harden the hourly marketing scheduler and event-status sync in QA.
revoke all on function public.fr_marketing_enqueue_due_campaigns() from public,anon,authenticated;
grant execute on function public.fr_marketing_enqueue_due_campaigns() to service_role;
create or replace function public.fr_marketing_sync_delivery_log()
returns trigger
language plpgsql
security definer
set search_path=''
as $$
declare v_campaign uuid; v_bucket timestamptz;
begin
  if new.category='promo' and new.payload ? 'campaign_id' and new.status in ('sent','failed','skipped') then
    v_campaign:=(new.payload->>'campaign_id')::uuid;
    v_bucket:=(new.payload->>'bucket')::timestamptz;
    update public.fr_marketing_campaign_delivery_log
    set status=new.status,
        sent_count=case when new.status='sent' then 1 else sent_count end,
        failed_count=case when new.status='failed' then 1 else failed_count end,
        error=new.error_message,
        completed_at=coalesce(new.sent_at,now())
    where campaign_id=v_campaign and user_id=new.user_id and delivery_bucket=v_bucket;
  end if;
  return new;
end $$;
