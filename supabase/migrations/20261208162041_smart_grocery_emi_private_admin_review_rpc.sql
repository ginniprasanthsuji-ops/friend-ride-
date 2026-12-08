-- Keep the PostgREST RPC SECURITY INVOKER; isolate the guarded privilege-escalation
-- implementation in the non-exposed private schema.
create schema if not exists private;
grant usage on schema private to authenticated;

create or replace function private.fr_admin_review_smart_grocery_emi_internal(
  p_application_id uuid,
  p_decision text,
  p_credit_limit numeric,
  p_decision_source text,
  p_lender_reference text,
  p_reason text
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

revoke all on function private.fr_admin_review_smart_grocery_emi_internal(uuid,text,numeric,text,text,text) from public, anon;
grant execute on function private.fr_admin_review_smart_grocery_emi_internal(uuid,text,numeric,text,text,text) to authenticated;

create or replace function public.fr_admin_review_smart_grocery_emi(
  p_application_id uuid,
  p_decision text,
  p_credit_limit numeric default null,
  p_decision_source text default 'admin_review',
  p_lender_reference text default null,
  p_reason text default null
)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.fr_admin_review_smart_grocery_emi_internal(
    p_application_id, p_decision, p_credit_limit, p_decision_source, p_lender_reference, p_reason
  );
$function$;

revoke all on function public.fr_admin_review_smart_grocery_emi(uuid,text,numeric,text,text,text) from public, anon;
grant execute on function public.fr_admin_review_smart_grocery_emi(uuid,text,numeric,text,text,text) to authenticated;
comment on function public.fr_admin_review_smart_grocery_emi(uuid,text,numeric,text,text,text) is
  'SECURITY INVOKER PostgREST wrapper for the guarded private admin review implementation. Approval requires a verified lender result reference.';
