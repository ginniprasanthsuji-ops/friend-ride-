-- Secure Vidyalaya teacher UPI / QR payment profile access.
alter table public.fr_vschool_teacher_payment_profiles enable row level security;

drop policy if exists "Vidyalaya teachers manage own payment profile" on public.fr_vschool_teacher_payment_profiles;
create policy "Vidyalaya teachers manage own payment profile"
on public.fr_vschool_teacher_payment_profiles
for all to authenticated
using (teacher_id = auth.uid())
with check (teacher_id = auth.uid());

drop policy if exists "Vidyalaya admins read teacher payment profiles" on public.fr_vschool_teacher_payment_profiles;
create policy "Vidyalaya admins read teacher payment profiles"
on public.fr_vschool_teacher_payment_profiles
for select to authenticated
using (public.is_friend_ride_admin());

grant select, insert, update, delete on public.fr_vschool_teacher_payment_profiles to authenticated;
revoke all on public.fr_vschool_teacher_payment_profiles from anon;
