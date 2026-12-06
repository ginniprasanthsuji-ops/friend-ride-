create table if not exists public.fr_goods_orders (
  id uuid primary key default gen_random_uuid(),
  tracking_id text not null unique,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  driver_id uuid references public.profiles(id) on delete set null,
  sender_name text not null, sender_phone text not null, pickup_address text not null,
  receiver_name text not null, receiver_phone text not null, delivery_address text not null,
  goods_description text not null,
  weight_kg numeric(8,2) not null check (weight_kg > 0 and weight_kg <= 500),
  route_distance_km numeric(8,2) not null check (route_distance_km > 0 and route_distance_km <= 1000),
  billable_distance_km numeric(8,2) not null check (billable_distance_km >= 1),
  minimum_rate_per_km numeric(8,2) not null default 12 check (minimum_rate_per_km >= 12),
  estimated_charge numeric(10,2) not null check (estimated_charge >= 12),
  status text not null default 'requested' check (status in ('requested','accepted','picked_up','out_for_delivery','delivered','cancelled','rejected')),
  payment_method text not null default 'cash_on_delivery', payment_collected boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  accepted_at timestamptz, delivered_at timestamptz
);
create index if not exists fr_goods_orders_customer_created_idx on public.fr_goods_orders(customer_id, created_at desc);
create index if not exists fr_goods_orders_driver_status_idx on public.fr_goods_orders(driver_id, status, created_at desc);
create index if not exists fr_goods_orders_available_idx on public.fr_goods_orders(status, created_at) where driver_id is null;
alter table public.fr_goods_orders enable row level security;
revoke all on public.fr_goods_orders from anon, authenticated;
grant select on public.fr_goods_orders to authenticated;
drop policy if exists fr_goods_customer_read_own on public.fr_goods_orders;
create policy fr_goods_customer_read_own on public.fr_goods_orders for select to authenticated using (customer_id = (select auth.uid()));
drop policy if exists fr_goods_driver_read_assigned on public.fr_goods_orders;
create policy fr_goods_driver_read_assigned on public.fr_goods_orders for select to authenticated using (driver_id = (select auth.uid()));

create or replace function public.fr_customer_create_goods_request(
 p_sender_name text, p_sender_phone text, p_pickup_address text,
 p_receiver_name text, p_receiver_phone text, p_delivery_address text,
 p_description text, p_weight_kg numeric, p_route_distance_km numeric
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_id uuid; v_tracking text; v_billable numeric; v_rate numeric := 12; v_charge numeric;
begin
 if v_uid is null or not exists(select 1 from public.profiles p where p.id=v_uid and lower(coalesce(p.role,''))='customer') then raise exception 'Customer login required'; end if;
 if length(btrim(coalesce(p_sender_name,''))) not between 2 and 100
 or length(btrim(coalesce(p_receiver_name,''))) not between 2 and 100
 or coalesce(p_sender_phone,'') !~ '^[0-9]{10}$' or coalesce(p_receiver_phone,'') !~ '^[0-9]{10}$'
 or length(btrim(coalesce(p_pickup_address,''))) < 8 or length(btrim(coalesce(p_delivery_address,''))) < 8
 or length(btrim(coalesce(p_description,''))) < 2 or p_weight_kg is null or p_weight_kg <= 0 or p_weight_kg > 500
 or p_route_distance_km is null or p_route_distance_km <= 0 or p_route_distance_km > 1000 then raise exception 'Please enter valid goods delivery details'; end if;
 v_billable := greatest(1, ceil(p_route_distance_km)); v_charge := greatest(12, ceil(v_billable * v_rate));
 v_tracking := 'FRG-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
 insert into public.fr_goods_orders(tracking_id,customer_id,sender_name,sender_phone,pickup_address,receiver_name,receiver_phone,delivery_address,goods_description,weight_kg,route_distance_km,billable_distance_km,minimum_rate_per_km,estimated_charge)
 values(v_tracking,v_uid,btrim(p_sender_name),p_sender_phone,btrim(p_pickup_address),btrim(p_receiver_name),p_receiver_phone,btrim(p_delivery_address),btrim(p_description),p_weight_kg,p_route_distance_km,v_billable,v_rate,v_charge)
 returning id into v_id;
 return jsonb_build_object('ok',true,'goods_id',v_id,'tracking_id',v_tracking,'status','requested','route_distance_km',p_route_distance_km,'billable_distance_km',v_billable,'minimum_rate_per_km',v_rate,'estimated_charge',v_charge,'payment_method','cash_on_delivery');
end; $$;
revoke all on function public.fr_customer_create_goods_request(text,text,text,text,text,text,text,numeric,numeric) from public, anon;
grant execute on function public.fr_customer_create_goods_request(text,text,text,text,text,text,text,numeric,numeric) to authenticated;

create or replace function public.fr_customer_list_goods_requests()
returns table(id uuid,tracking_id text,status text,pickup_address text,delivery_address text,goods_description text,weight_kg numeric,route_distance_km numeric,estimated_charge numeric,created_at timestamptz)
language sql security definer set search_path = ''
as $$ select g.id,g.tracking_id,g.status,g.pickup_address,g.delivery_address,g.goods_description,g.weight_kg,g.route_distance_km,g.estimated_charge,g.created_at from public.fr_goods_orders g where g.customer_id=auth.uid() order by g.created_at desc limit 50; $$;
revoke all on function public.fr_customer_list_goods_requests() from public, anon;
grant execute on function public.fr_customer_list_goods_requests() to authenticated;
