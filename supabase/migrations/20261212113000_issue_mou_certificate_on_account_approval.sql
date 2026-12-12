-- Account approval alone is the sole gate for MOU certificate issuance.
-- Do not require a second MOU/certificate approval, MOU acceptance timestamp,
-- or a separately uploaded signature to issue the certificate.
alter table public.fr_partner_certificates
  alter column signature_path drop not null,
  alter column mou_accepted_at drop not null;

create or replace function public.fr_issue_partner_certificate_on_eligibility()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_role text;
  v_approved text;
  v_partner_id text;
  v_name text;
  v_phone text;
  v_service text;
  v_photo text;
  v_signature text;
begin
  v_role := lower(coalesce(new.role, ''));
  if v_role not in ('driver','partner') then return new; end if;

  v_approved := case when v_role = 'driver'
    then lower(coalesce(new.driver_approval_status,'pending'))
    else lower(coalesce(new.partner_approval_status,'pending'))
  end;
  if v_approved <> 'approved' then return new; end if;

  v_signature := case when v_role = 'driver'
    then coalesce(nullif(btrim(new.driver_signature_path),''), nullif(btrim(new.partner_signature_path),''))
    else nullif(btrim(new.partner_signature_path),'')
  end;
  v_partner_id := coalesce(nullif(btrim(new.partner_id),''), 'FR-' || upper(substr(replace(new.id::text,'-',''),1,8)));
  v_name := coalesce(nullif(btrim(new.business_name),''), nullif(btrim(new.full_name),''), 'FRIEND RIDE Partner');
  v_phone := coalesce(nullif(btrim(new.phone),''), 'Not provided');
  v_service := coalesce(nullif(btrim(new.partner_category),''), case when v_role='driver' then 'Driver Partner' else 'Service Partner' end);
  v_photo := case when v_role='driver' then new.driver_profile_photo_path else new.partner_profile_photo_path end;

  insert into public.fr_partner_certificates
    (id, partner_user_id, partner_id, certificate_number, verification_token,
     partner_name, partner_phone, partner_role, service_category, profile_photo_path,
     signature_path, mou_version, mou_accepted_at, issued_at, status, created_at)
  values
    (gen_random_uuid(), new.id, v_partner_id,
     'FR-MOU-' || to_char(clock_timestamp(),'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)),
     gen_random_uuid(), v_name, v_phone, v_role, v_service, v_photo,
     v_signature, coalesce(new.partner_mou_version,'FR-MOU-2026-01'),
     new.partner_mou_accepted_at, now(), 'active', now())
  on conflict (partner_user_id) do nothing;

  return new;
end;
$function$;

-- Backfill every already-approved driver/partner, regardless of MOU acceptance/signature.
insert into public.fr_partner_certificates
  (id, partner_user_id, partner_id, certificate_number, verification_token,
   partner_name, partner_phone, partner_role, service_category, profile_photo_path,
   signature_path, mou_version, mou_accepted_at, issued_at, status, created_at)
select gen_random_uuid(), p.id,
  coalesce(nullif(btrim(p.partner_id),''), 'FR-' || upper(substr(replace(p.id::text,'-',''),1,8))),
  'FR-MOU-' || to_char(clock_timestamp(),'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)),
  gen_random_uuid(),
  coalesce(nullif(btrim(p.business_name),''), nullif(btrim(p.full_name),''), 'FRIEND RIDE Partner'),
  coalesce(nullif(btrim(p.phone),''), 'Not provided'),
  lower(p.role),
  coalesce(nullif(btrim(p.partner_category),''), case when lower(p.role)='driver' then 'Driver Partner' else 'Service Partner' end),
  case when lower(p.role)='driver' then p.driver_profile_photo_path else p.partner_profile_photo_path end,
  case when lower(p.role)='driver'
    then coalesce(nullif(btrim(p.driver_signature_path),''),nullif(btrim(p.partner_signature_path),''))
    else nullif(btrim(p.partner_signature_path),'') end,
  coalesce(p.partner_mou_version,'FR-MOU-2026-01'),
  p.partner_mou_accepted_at, now(), 'active', now()
from public.profiles p
where lower(coalesce(p.role,'')) in ('driver','partner')
  and ((lower(p.role)='driver' and lower(coalesce(p.driver_approval_status,''))='approved')
    or (lower(p.role)='partner' and lower(coalesce(p.partner_approval_status,''))='approved'))
on conflict (partner_user_id) do nothing;
