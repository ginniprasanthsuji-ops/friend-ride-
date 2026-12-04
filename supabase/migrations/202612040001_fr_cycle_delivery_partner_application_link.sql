-- FRIEND RIDE Cycle Delivery partner application: bind an existing approved partner login.
-- This migration is additive. Apply only after reviewing the target Supabase project.
alter table public.fr_cycle_delivery_partner_profiles
  add column if not exists address text,
  add column if not exists city text,
  add column if not exists profile_photo_path text,
  add column if not exists aadhaar_front_path text,
  add column if not exists aadhaar_back_path text,
  add column if not exists cycle_photo_path text;

create or replace function public.fr_cycle_delivery_submit_partner_application(
  p_display_name text,
  p_phone text,
  p_address text,
  p_city text,
  p_cycle_type text,
  p_service_radius_km integer,
  p_service_area text,
  p_profile_photo_path text,
  p_aadhaar_front_path text,
  p_aadhaar_back_path text,
  p_cycle_photo_path text,
  p_upi_id text,
  p_phonepe_number text
)
returns public.fr_cycle_delivery_partner_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles;
  v_partner public.fr_cycle_delivery_partner_profiles;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if length(trim(coalesce(p_display_name,''))) not between 1 and 100 then raise exception 'Enter a valid partner name'; end if;
  if coalesce(p_phone,'') !~ '^[0-9]{10}$' then raise exception 'Enter a valid 10-digit mobile number'; end if;
  if length(trim(coalesce(p_address,''))) < 5 or length(trim(coalesce(p_city,''))) < 2 then raise exception 'Complete the address and city'; end if;
  if p_cycle_type not in ('Pedal Cycle','Electric Cycle') then raise exception 'Select a valid cycle type'; end if;
  if p_service_radius_km not between 1 and 50 then raise exception 'Select a valid service radius'; end if;
  if length(trim(coalesce(p_service_area,''))) not between 2 and 160 then raise exception 'Enter a valid service area'; end if;
  if length(trim(coalesce(p_upi_id,''))) > 120 or position('@' in coalesce(p_upi_id,'')) < 2 then raise exception 'Enter a valid UPI ID'; end if;
  if coalesce(p_phonepe_number,'') !~ '^[6-9][0-9]{9}
  if coalesce(p_profile_photo_path,'') not like v_user_id::text || '/%' then raise exception 'Invalid profile photo path'; end if;
  if coalesce(p_aadhaar_front_path,'') not like v_user_id::text || '/%' then raise exception 'Invalid Aadhaar front path'; end if;
  if coalesce(p_aadhaar_back_path,'') not like v_user_id::text || '/%' then raise exception 'Invalid Aadhaar back path'; end if;
  if coalesce(p_cycle_photo_path,'') not like v_user_id::text || '/%' then raise exception 'Invalid cycle photo path'; end if;

  select * into v_profile from public.profiles where id = v_user_id for update;
  if not found then raise exception 'Existing FRIEND RIDE partner profile not found. Please use your registered Partner Login'; end if;
  if lower(coalesce(v_profile.role,'')) = 'customer' then
    -- Reuse the existing Auth user. The established registration RPC performs the guarded
    -- customer-to-partner role transition and approval initialization; no second login is made.
    perform public.fr_register_driver_partner('partner', jsonb_build_object(
      'full_name', trim(p_display_name),
      'phone', p_phone,
      'business_name', 'Cycle Delivery Partner',
      'partner_category', 'Cycle Delivery',
      'address', trim(p_address),
      'upi_id', trim(p_upi_id),
      'phonepe_number', p_phonepe_number
    ));
    select * into v_profile from public.profiles where id = v_user_id for update;
  elsif lower(coalesce(v_profile.role,'')) = 'partner'
     and lower(trim(coalesce(v_profile.partner_category,''))) in ('cycle delivery','cycle_delivery','cycle_delivery_partner') then
    null;
  else
    raise exception 'Use your existing customer or Cycle Delivery Partner login. Driver and other partner accounts cannot be converted here.';
  end if;

  insert into public.fr_cycle_delivery_partner_profiles(
    user_id, display_name, phone, cycle_type, service_radius_km, service_area,
    availability, verification_status, address, city, profile_photo_path,
    aadhaar_front_path, aadhaar_back_path, cycle_photo_path, updated_at
  ) values (
    v_user_id, trim(p_display_name), p_phone, p_cycle_type, p_service_radius_km,
    trim(p_service_area), 'Offline', 'Pending', trim(p_address), trim(p_city),
    p_profile_photo_path, p_aadhaar_front_path, p_aadhaar_back_path, p_cycle_photo_path, now()
  )
  on conflict (user_id) do update set
    display_name = excluded.display_name,
    phone = excluded.phone,
    cycle_type = excluded.cycle_type,
    service_radius_km = excluded.service_radius_km,
    service_area = excluded.service_area,
    availability = 'Offline',
    verification_status = 'Pending',
    address = excluded.address,
    city = excluded.city,
    profile_photo_path = excluded.profile_photo_path,
    aadhaar_front_path = excluded.aadhaar_front_path,
    aadhaar_back_path = excluded.aadhaar_back_path,
    cycle_photo_path = excluded.cycle_photo_path,
    updated_at = now()
  returning * into v_partner;

  update public.profiles
     set full_name = trim(p_display_name),
         phone = '+91' || p_phone,
         address = trim(p_address),
         partner_approval_status = 'pending',
         business_name = 'Cycle Delivery Partner',
         partner_category = 'Cycle Delivery',
         upi_id = trim(p_upi_id),
         phonepe_number = p_phonepe_number
   where id = v_user_id;

  return v_partner;
end;
$$;

revoke all on function public.fr_cycle_delivery_submit_partner_application(text,text,text,text,text,integer,text,text,text,text,text,text,text) from public, anon;
grant execute on function public.fr_cycle_delivery_submit_partner_application(text,text,text,text,text,integer,text,text,text,text,text) to authenticated;
 then raise exception 'Enter a valid 10-digit PhonePe number'; end if;
  if coalesce(p_profile_photo_path,'') not like v_user_id::text || '/%' then raise exception 'Invalid profile photo path'; end if;
  if coalesce(p_aadhaar_front_path,'') not like v_user_id::text || '/%' then raise exception 'Invalid Aadhaar front path'; end if;
  if coalesce(p_aadhaar_back_path,'') not like v_user_id::text || '/%' then raise exception 'Invalid Aadhaar back path'; end if;
  if coalesce(p_cycle_photo_path,'') not like v_user_id::text || '/%' then raise exception 'Invalid cycle photo path'; end if;

  select * into v_profile from public.profiles where id = v_user_id for update;
  if not found then raise exception 'Existing FRIEND RIDE partner profile not found. Please use your registered Partner Login'; end if;
  if lower(coalesce(v_profile.role,'')) <> 'partner'
     or lower(trim(coalesce(v_profile.partner_category,''))) not in ('cycle delivery','cycle_delivery','cycle_delivery_partner') then
    raise exception 'Sign in with the existing Cycle Delivery Partner account. A different account type cannot be converted here.';
  end if;

  insert into public.fr_cycle_delivery_partner_profiles(
    user_id, display_name, phone, cycle_type, service_radius_km, service_area,
    availability, verification_status, address, city, profile_photo_path,
    aadhaar_front_path, aadhaar_back_path, cycle_photo_path, updated_at
  ) values (
    v_user_id, trim(p_display_name), p_phone, p_cycle_type, p_service_radius_km,
    trim(p_service_area), 'Offline', 'Pending', trim(p_address), trim(p_city),
    p_profile_photo_path, p_aadhaar_front_path, p_aadhaar_back_path, p_cycle_photo_path, now()
  )
  on conflict (user_id) do update set
    display_name = excluded.display_name,
    phone = excluded.phone,
    cycle_type = excluded.cycle_type,
    service_radius_km = excluded.service_radius_km,
    service_area = excluded.service_area,
    availability = 'Offline',
    verification_status = 'Pending',
    address = excluded.address,
    city = excluded.city,
    profile_photo_path = excluded.profile_photo_path,
    aadhaar_front_path = excluded.aadhaar_front_path,
    aadhaar_back_path = excluded.aadhaar_back_path,
    cycle_photo_path = excluded.cycle_photo_path,
    updated_at = now()
  returning * into v_partner;

  update public.profiles
     set full_name = trim(p_display_name),
         phone = '+91' || p_phone,
         address = trim(p_address),
         partner_approval_status = 'pending'
   where id = v_user_id;

  return v_partner;
end;
$$;

revoke all on function public.fr_cycle_delivery_submit_partner_application(text,text,text,text,text,integer,text,text,text,text,text) from public, anon;
grant execute on function public.fr_cycle_delivery_submit_partner_application(text,text,text,text,text,integer,text,text,text,text,text) to authenticated;
