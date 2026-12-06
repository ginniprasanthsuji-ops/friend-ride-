-- Dedicated Friend Mart / Grocery delivery assignment lifecycle.
create table if not exists public.fr_market_delivery_assignments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.fr_market_orders(id) on delete cascade,
  driver_id uuid references public.profiles(id),
  status text not null default 'available'
    check (status in ('available','accepted','picked_up','out_for_delivery','delivered','cancelled')),
  offered_at timestamptz not null default now(),
  accepted_at timestamptz,
  picked_up_at timestamptz,
  out_for_delivery_at timestamptz,
  delivered_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists fr_market_delivery_assignments_driver_idx
  on public.fr_market_delivery_assignments(driver_id,status,updated_at desc);
create index if not exists fr_market_delivery_assignments_available_idx
  on public.fr_market_delivery_assignments(status,offered_at) where status='available';
alter table public.fr_market_delivery_assignments enable row level security;
revoke all on public.fr_market_delivery_assignments from public,anon,authenticated;

create or replace function public.fr_market_seed_delivery_assignment()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if new.payment_status='paid' and new.status='accepted'
     and (tg_op='INSERT' or old.payment_status is distinct from new.payment_status
          or old.status is distinct from new.status) then
    insert into public.fr_market_delivery_assignments(order_id,status)
    values(new.id,'available') on conflict(order_id) do nothing;
  end if;
  return new;
end; $$;
drop trigger if exists fr_market_seed_delivery_assignment_trg on public.fr_market_orders;
create trigger fr_market_seed_delivery_assignment_trg
after insert or update of payment_status,status on public.fr_market_orders
for each row execute function public.fr_market_seed_delivery_assignment();

create or replace function public.fr_delivery_partner_list_available_grocery()
returns table(assignment_id uuid,order_id uuid,order_number text,created_at timestamptz,amount numeric)
language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid();
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_uid and
   ((p.role='driver' and p.driver_approval_status='approved') or
    (p.role='partner' and p.partner_approval_status='approved'
      and lower(coalesce(p.partner_category,'')) ~ '(delivery|courier|goods|parcel|cycle|ride|grocery|market|store)'))) then
   raise exception 'Approved delivery partner required';
 end if;
 return query
 select a.id,m.id,m.order_number,m.created_at,coalesce(m.total_amount_paise,0)::numeric/100
 from public.fr_market_delivery_assignments a join public.fr_market_orders m on m.id=a.order_id
 where a.status='available' and m.payment_status='paid' and m.status in ('accepted','preparing','ready')
 order by a.offered_at;
end; $$;

create or replace function public.fr_delivery_partner_claim_grocery(p_assignment_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_order public.fr_market_orders%rowtype; v_assignment public.fr_market_delivery_assignments%rowtype; v_pickup_address text;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_uid and
   ((p.role='driver' and p.driver_approval_status='approved') or
    (p.role='partner' and p.partner_approval_status='approved'
      and lower(coalesce(p.partner_category,'')) ~ '(delivery|courier|goods|parcel|cycle|ride|grocery|market|store)'))) then
   raise exception 'Approved delivery partner required';
 end if;
 update public.fr_market_delivery_assignments set driver_id=v_uid,status='accepted',accepted_at=now(),updated_at=now()
 where id=p_assignment_id and status='available' and driver_id is null returning * into v_assignment;
 if not found then return jsonb_build_object('ok',false,'code','already_claimed'); end if;
 select * into v_order from public.fr_market_orders where id=v_assignment.order_id;
 select p.address into v_pickup_address from public.profiles p where p.id=v_order.partner_id;
 return jsonb_build_object('ok',true,'assignment_id',v_assignment.id,'order_id',v_order.id,
   'order_number',v_order.order_number,'pickup_partner_id',v_order.partner_id,
   'pickup_address',v_pickup_address,'drop_address',v_order.delivery_address,'status',v_assignment.status);
end; $$;

create or replace function public.fr_delivery_partner_update_grocery_status(p_order_id uuid,p_status text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_next text:=lower(trim(coalesce(p_status,''))); v_rows int;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if v_next not in ('picked_up','out_for_delivery') then raise exception 'Invalid delivery status'; end if;
 update public.fr_market_delivery_assignments set status=v_next,
  picked_up_at=case when v_next='picked_up' then now() else picked_up_at end,
  out_for_delivery_at=case when v_next='out_for_delivery' then now() else out_for_delivery_at end,updated_at=now()
 where order_id=p_order_id and driver_id=v_uid
  and ((v_next='picked_up' and status='accepted') or (v_next='out_for_delivery' and status='picked_up'));
 get diagnostics v_rows=row_count;
 if v_rows=0 then return jsonb_build_object('ok',false,'code','invalid_assignment_or_transition'); end if;
 update public.fr_market_orders set status=v_next,updated_at=now() where id=p_order_id;
 return jsonb_build_object('ok',true,'status',v_next);
end; $$;

create or replace function public.fr_customer_market_delivery_tracking(p_order_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_result jsonb;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 select jsonb_build_object('order_id',m.id,'order_number',m.order_number,'order_status',m.status,
  'delivery_status',a.status,'delivery_partner_name',p.full_name,'delivery_partner_phone',p.phone,
  'pickup_address',s.address,'drop_address',m.delivery_address,'accepted_at',a.accepted_at,
  'picked_up_at',a.picked_up_at,'out_for_delivery_at',a.out_for_delivery_at)
 into v_result from public.fr_market_orders m
 left join public.fr_market_delivery_assignments a on a.order_id=m.id
 left join public.profiles p on p.id=a.driver_id
 left join public.profiles s on s.id=m.partner_id
 where m.id=p_order_id and m.customer_id=v_uid;
 if v_result is null then raise exception 'Order not found for this customer'; end if;
 return v_result;
end; $$;

create or replace function public.fr_delivery_partner_verify_grocery_code(p_order_id uuid,p_code text)
returns boolean language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_code public.fr_service_completion_codes%rowtype; v_rows int;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if coalesce(p_code,'') !~ '^[0-9]{6}$' then return false; end if;
 select c.* into v_code from public.fr_service_completion_codes c
 join public.fr_market_delivery_assignments a on a.order_id=c.booking_id
 where c.service_type='GROCERY' and c.booking_id=p_order_id and a.driver_id=v_uid and a.status='out_for_delivery'
 for update of c;
 if not found or v_code.verified_at is not null or v_code.expires_at<now() or v_code.attempts>=v_code.max_attempts then return false; end if;
 if v_code.code_hash<>extensions.digest(convert_to(p_code,'UTF8'),'sha256') then
  update public.fr_service_completion_codes set attempts=attempts+1,updated_at=now() where id=v_code.id; return false;
 end if;
 update public.fr_market_delivery_assignments set status='delivered',delivered_at=now(),updated_at=now()
 where order_id=p_order_id and driver_id=v_uid and status='out_for_delivery';
 get diagnostics v_rows=row_count; if v_rows=0 then return false; end if;
 update public.fr_market_orders set status='delivered',updated_at=now() where id=p_order_id;
 update public.fr_service_completion_codes set verified_at=now(),updated_at=now() where id=v_code.id;
 return true;
end; $$;

revoke all on function public.fr_market_seed_delivery_assignment() from public,anon,authenticated;
revoke all on function public.fr_delivery_partner_list_available_grocery() from public,anon;
revoke all on function public.fr_delivery_partner_claim_grocery(uuid) from public,anon;
revoke all on function public.fr_delivery_partner_update_grocery_status(uuid,text) from public,anon;
revoke all on function public.fr_customer_market_delivery_tracking(uuid) from public,anon;
revoke all on function public.fr_delivery_partner_verify_grocery_code(uuid,text) from public,anon;
grant execute on function public.fr_delivery_partner_list_available_grocery() to authenticated;
grant execute on function public.fr_delivery_partner_claim_grocery(uuid) to authenticated;
grant execute on function public.fr_delivery_partner_update_grocery_status(uuid,text) to authenticated;
grant execute on function public.fr_customer_market_delivery_tracking(uuid) to authenticated;
grant execute on function public.fr_delivery_partner_verify_grocery_code(uuid,text) to authenticated;
