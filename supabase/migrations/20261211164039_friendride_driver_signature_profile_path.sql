-- Keep driver and partner handwritten MOU signatures in distinct profile fields.
-- Authenticated users can update only this new media-path column; existing
-- profiles UPDATE RLS continues to restrict writes to auth.uid() = profiles.id.
alter table public.profiles
  add column if not exists driver_signature_path text;

comment on column public.profiles.driver_signature_path is
  'Private Storage path for the driver-uploaded handwritten MOU signature image.';

grant update (driver_signature_path) on public.profiles to authenticated;
