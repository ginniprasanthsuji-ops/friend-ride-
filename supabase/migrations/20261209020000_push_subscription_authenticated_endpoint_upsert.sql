-- Fix authenticated push-subscription registration without weakening table RLS.
-- The browser submits the PushSubscription endpoint and keys it currently holds.
-- Ownership is always assigned from auth.uid(), never from a client-supplied user id.
create or replace function public.fr_register_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth_key text,
  p_user_agent text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid;
  v_id uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_endpoint is null
     or length(btrim(p_endpoint)) < 20
     or length(p_endpoint) > 2048
     or p_endpoint !~ '^https://'
  then
    raise exception 'Invalid push subscription endpoint';
  end if;

  if p_p256dh is null or length(btrim(p_p256dh)) < 20 or length(p_p256dh) > 512 then
    raise exception 'Invalid push subscription public key';
  end if;

  if p_auth_key is null or length(btrim(p_auth_key)) < 8 or length(p_auth_key) > 256 then
    raise exception 'Invalid push subscription auth key';
  end if;

  insert into public.fr_push_subscriptions
    (user_id, endpoint, p256dh, auth_key, user_agent, is_active, updated_at)
  values
    (v_user_id, p_endpoint, p_p256dh, p_auth_key, left(p_user_agent, 512), true, pg_catalog.now())
  on conflict (endpoint) do update
    set user_id = excluded.user_id,
        p256dh = excluded.p256dh,
        auth_key = excluded.auth_key,
        user_agent = excluded.user_agent,
        is_active = true,
        updated_at = pg_catalog.now()
  returning id into v_id;

  return v_id;
end;
$function$;

revoke all on function public.fr_register_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.fr_register_push_subscription(text, text, text, text) to authenticated;
