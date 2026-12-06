-- Gate the first-laundry offer on two customer-confirmed completed FRIEND RIDE orders.
create or replace function public.fr_customer_laundry_offer_eligibility()
returns jsonb
language plpgsql
security definer
stable
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_count integer := 0;
begin
  if v_uid is null then
    raise exception 'Customer login required';
  end if;

  select count(*)::integer into v_count
  from (
    select c.service_type, c.booking_id
    from public.fr_service_completion_codes c
    where c.customer_user_id = v_uid
      and c.verified_at is not null
      and c.service_type in ('RIDE','FOOD','GOODS','CYCLE','GROCERY','SHOP','SERVICE','ERS_RRS','STATION')
    union
    select 'PARCEL'::text, p.id
    from public.fr_parcel_orders p
    where p.customer_id = v_uid
      and lower(coalesce(p.status,'')) = 'delivered'
      and p.delivered_at is not null
  ) completed_orders;

  return jsonb_build_object(
    'eligible', v_count >= 2,
    'completed_orders', v_count,
    'required_orders', 2,
    'remaining_orders', greatest(0, 2 - v_count)
  );
end;
$function$;

revoke all on function public.fr_customer_laundry_offer_eligibility() from public, anon;
grant execute on function public.fr_customer_laundry_offer_eligibility() to authenticated;
