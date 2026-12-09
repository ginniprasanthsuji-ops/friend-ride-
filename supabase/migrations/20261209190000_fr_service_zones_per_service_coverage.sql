-- FRIEND RIDE: service-zone coverage and per-service availability
-- Safe rollout: no zones are seeded; services remain unfiltered until Admin configures coverage.
begin;

create table if not exists public.fr_service_zones (
  id uuid primary key default gen_random_uuid(),
  zone_code text not null unique,
  zone_name text not null,
  city text not null,
  state text not null default 'Andhra Pradesh',
  pincodes text[] not null default '{}',
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fr_service_zones_code_format check (zone_code ~ '^[A-Z0-9_-]{2,32}$'),
  constraint fr_service_zones_pincodes_valid check (
    cardinality(pincodes) between 1 and 100
    and array_position(pincodes, null) is null
    and array_to_string(pincodes, ',') ~ '^([1-9][0-9]{5})(,[1-9][0-9]{5})*
);

create table if not exists public.fr_service_zone_services (
  id uuid primary key default gen_random_uuid(),
  zone_id uuid not null references public.fr_service_zones(id) on delete cascade,
  service_key text not null,
  service_name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fr_service_zone_services_key_format check (service_key ~ '^[a-z0-9_-]{2,64}$'),
  constraint fr_service_zone_services_unique unique (zone_id, service_key)
);

create index if not exists fr_service_zones_active_idx
  on public.fr_service_zones (is_active, city, state);
create index if not exists fr_service_zone_services_zone_active_idx
  on public.fr_service_zone_services (zone_id, is_active);
create index if not exists fr_service_zones_pincodes_gin_idx
  on public.fr_service_zones using gin (pincodes);

alter table public.fr_service_zones enable row level security;
alter table public.fr_service_zone_services enable row level security;

revoke all on public.fr_service_zones from anon, authenticated;
revoke all on public.fr_service_zone_services from anon, authenticated;

create or replace function public.fr_get_services_for_pincode(p_pincode text)
returns table (
  zone_id uuid,
  zone_code text,
  zone_name text,
  city text,
  state text,
  service_key text,
  service_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select z.id, z.zone_code, z.zone_name, z.city, z.state,
         s.service_key, s.service_name
  from public.fr_service_zones z
  join public.fr_service_zone_services s on s.zone_id = z.id
  where z.is_active
    and s.is_active
    and p_pincode ~ '^[1-9][0-9]{5}$'
    and p_pincode = any(z.pincodes)
  order by s.service_name;
$$;

revoke all on function public.fr_get_services_for_pincode(text) from public;
grant execute on function public.fr_get_services_for_pincode(text) to anon, authenticated;

create or replace function public.fr_admin_save_service_zone(
  p_zone_code text,
  p_zone_name text,
  p_city text,
  p_state text,
  p_pincodes text[],
  p_services jsonb,
  p_is_active boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_zone_id uuid;
  v_service jsonb;
  v_key text;
  v_name text;
begin
  if v_uid is null or not public.is_friend_ride_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  if coalesce(trim(p_zone_code), '') !~ '^[A-Z0-9_-]{2,32}$'
     or length(trim(coalesce(p_zone_name, ''))) < 2
     or length(trim(coalesce(p_city, ''))) < 2
     or length(trim(coalesce(p_state, ''))) < 2 then
    raise exception 'Enter a valid zone code, zone name, city and state';
  end if;

  if coalesce(array_length(p_pincodes, 1), 0) = 0
     or array_length(p_pincodes, 1) > 100
     or exists (select 1 from unnest(p_pincodes) p where p !~ '^[1-9][0-9]{5}$') then
    raise exception 'Provide 1 to 100 valid six-digit PIN codes';
  end if;

  if jsonb_typeof(coalesce(p_services, '[]'::jsonb)) <> 'array'
     or jsonb_array_length(coalesce(p_services, '[]'::jsonb)) = 0
     or jsonb_array_length(p_services) > 100 then
    raise exception 'Provide at least one service';
  end if;

  insert into public.fr_service_zones
    (zone_code, zone_name, city, state, pincodes, is_active, created_by, updated_by, updated_at)
  values
    (upper(trim(p_zone_code)), trim(p_zone_name), trim(p_city), trim(p_state),
     (select array_agg(distinct trim(p)) from unnest(p_pincodes) p),
     coalesce(p_is_active, true), v_uid, v_uid, now())
  on conflict (zone_code) do update
    set zone_name = excluded.zone_name,
        city = excluded.city,
        state = excluded.state,
        pincodes = excluded.pincodes,
        is_active = excluded.is_active,
        updated_by = v_uid,
        updated_at = now()
  returning id into v_zone_id;

  delete from public.fr_service_zone_services where zone_id = v_zone_id;

  for v_service in select value from jsonb_array_elements(p_services)
  loop
    v_key := lower(trim(coalesce(v_service->>'key', '')));
    v_name := trim(coalesce(v_service->>'name', ''));
    if v_key !~ '^[a-z0-9_-]{2,64}$' or length(v_name) < 2 then
      raise exception 'Each service requires a valid key and name';
    end if;
    insert into public.fr_service_zone_services(zone_id, service_key, service_name, is_active)
    values (v_zone_id, v_key, v_name, coalesce((v_service->>'active')::boolean, true));
  end loop;

  return v_zone_id;
end;
$$;

revoke all on function public.fr_admin_save_service_zone(text,text,text,text,text[],jsonb,boolean) from public, anon;
grant execute on function public.fr_admin_save_service_zone(text,text,text,text,text[],jsonb,boolean) to authenticated;

commit;

  )
);

create table if not exists public.fr_service_zone_services (
  id uuid primary key default gen_random_uuid(),
  zone_id uuid not null references public.fr_service_zones(id) on delete cascade,
  service_key text not null,
  service_name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fr_service_zone_services_key_format check (service_key ~ '^[a-z0-9_-]{2,64}$'),
  constraint fr_service_zone_services_unique unique (zone_id, service_key)
);

create index if not exists fr_service_zones_active_idx
  on public.fr_service_zones (is_active, city, state);
create index if not exists fr_service_zone_services_zone_active_idx
  on public.fr_service_zone_services (zone_id, is_active);
create index if not exists fr_service_zones_pincodes_gin_idx
  on public.fr_service_zones using gin (pincodes);

alter table public.fr_service_zones enable row level security;
alter table public.fr_service_zone_services enable row level security;

revoke all on public.fr_service_zones from anon, authenticated;
revoke all on public.fr_service_zone_services from anon, authenticated;

create or replace function public.fr_get_services_for_pincode(p_pincode text)
returns table (
  zone_id uuid,
  zone_code text,
  zone_name text,
  city text,
  state text,
  service_key text,
  service_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select z.id, z.zone_code, z.zone_name, z.city, z.state,
         s.service_key, s.service_name
  from public.fr_service_zones z
  join public.fr_service_zone_services s on s.zone_id = z.id
  where z.is_active
    and s.is_active
    and p_pincode ~ '^[1-9][0-9]{5}$'
    and p_pincode = any(z.pincodes)
  order by s.service_name;
$$;

revoke all on function public.fr_get_services_for_pincode(text) from public;
grant execute on function public.fr_get_services_for_pincode(text) to anon, authenticated;

create or replace function public.fr_admin_save_service_zone(
  p_zone_code text,
  p_zone_name text,
  p_city text,
  p_state text,
  p_pincodes text[],
  p_services jsonb,
  p_is_active boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_zone_id uuid;
  v_service jsonb;
  v_key text;
  v_name text;
begin
  if v_uid is null or not public.is_friend_ride_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  if coalesce(trim(p_zone_code), '') !~ '^[A-Z0-9_-]{2,32}$'
     or length(trim(coalesce(p_zone_name, ''))) < 2
     or length(trim(coalesce(p_city, ''))) < 2
     or length(trim(coalesce(p_state, ''))) < 2 then
    raise exception 'Enter a valid zone code, zone name, city and state';
  end if;

  if coalesce(array_length(p_pincodes, 1), 0) = 0
     or array_length(p_pincodes, 1) > 100
     or exists (select 1 from unnest(p_pincodes) p where p !~ '^[1-9][0-9]{5}$') then
    raise exception 'Provide 1 to 100 valid six-digit PIN codes';
  end if;

  if jsonb_typeof(coalesce(p_services, '[]'::jsonb)) <> 'array'
     or jsonb_array_length(coalesce(p_services, '[]'::jsonb)) = 0
     or jsonb_array_length(p_services) > 100 then
    raise exception 'Provide at least one service';
  end if;

  insert into public.fr_service_zones
    (zone_code, zone_name, city, state, pincodes, is_active, created_by, updated_by, updated_at)
  values
    (upper(trim(p_zone_code)), trim(p_zone_name), trim(p_city), trim(p_state),
     (select array_agg(distinct trim(p)) from unnest(p_pincodes) p),
     coalesce(p_is_active, true), v_uid, v_uid, now())
  on conflict (zone_code) do update
    set zone_name = excluded.zone_name,
        city = excluded.city,
        state = excluded.state,
        pincodes = excluded.pincodes,
        is_active = excluded.is_active,
        updated_by = v_uid,
        updated_at = now()
  returning id into v_zone_id;

  delete from public.fr_service_zone_services where zone_id = v_zone_id;

  for v_service in select value from jsonb_array_elements(p_services)
  loop
    v_key := lower(trim(coalesce(v_service->>'key', '')));
    v_name := trim(coalesce(v_service->>'name', ''));
    if v_key !~ '^[a-z0-9_-]{2,64}$' or length(v_name) < 2 then
      raise exception 'Each service requires a valid key and name';
    end if;
    insert into public.fr_service_zone_services(zone_id, service_key, service_name, is_active)
    values (v_zone_id, v_key, v_name, coalesce((v_service->>'active')::boolean, true));
  end loop;

  return v_zone_id;
end;
$$;

revoke all on function public.fr_admin_save_service_zone(text,text,text,text,text[],jsonb,boolean) from public, anon;
grant execute on function public.fr_admin_save_service_zone(text,text,text,text,text[],jsonb,boolean) to authenticated;

commit;

create or replace function public.fr_admin_list_service_zones()
returns table(zone_id uuid,zone_code text,zone_name text,city text,state text,pincodes text[],is_active boolean,services jsonb,updated_at timestamptz)
language sql stable security definer set search_path=''
as $$
 select z.id,z.zone_code,z.zone_name,z.city,z.state,z.pincodes,z.is_active,
        coalesce(jsonb_agg(jsonb_build_object('key',s.service_key,'name',s.service_name,'active',s.is_active))
          filter(where s.id is not null),'[]'::jsonb),z.updated_at
 from public.fr_service_zones z
 left join public.fr_service_zone_services s on s.zone_id=z.id
 where public.is_friend_ride_admin()
 group by z.id
 order by z.city,z.zone_name;
$$;
revoke all on function public.fr_admin_list_service_zones() from public,anon;
grant execute on function public.fr_admin_list_service_zones() to authenticated;
