-- FRIEND RIDE Food Delivery: private order chat
-- Additive migration. Does not modify OTP, rides, ERS/RRS, or push notification tables.

create table if not exists public.fr_food_order_messages (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.fr_food_orders(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id) on delete cascade,
  message_text text,
  attachment_path text,
  created_at timestamptz not null default now(),
  constraint fr_food_order_messages_body_check check (
    (nullif(btrim(coalesce(message_text, '')), '') is not null)
    or attachment_path is not null
  ),
  constraint fr_food_order_messages_text_length_check check (
    message_text is null or char_length(message_text) <= 4000
  )
);

create index if not exists fr_food_order_messages_order_created_idx
  on public.fr_food_order_messages(order_id, created_at);

alter table public.fr_food_order_messages enable row level security;

grant select, insert on public.fr_food_order_messages to authenticated;

drop policy if exists fr_food_order_messages_participant_read on public.fr_food_order_messages;
create policy fr_food_order_messages_participant_read
on public.fr_food_order_messages
for select to authenticated
using (
  exists (
    select 1
    from public.fr_food_orders o
    where o.id = fr_food_order_messages.order_id
      and (
        o.customer_id = (select auth.uid())
        or exists (
          select 1 from public.fr_restaurants r
          where r.id = o.restaurant_id and r.owner_id = (select auth.uid())
        )
        or exists (
          select 1 from public.fr_food_deliveries d
          where d.order_id = o.id and d.delivery_partner_id = (select auth.uid())
        )
        or public.is_friend_ride_admin()
      )
  )
);

drop policy if exists fr_food_order_messages_participant_insert on public.fr_food_order_messages;
create policy fr_food_order_messages_participant_insert
on public.fr_food_order_messages
for insert to authenticated
with check (
  sender_user_id = (select auth.uid())
  and (
    nullif(btrim(coalesce(message_text, '')), '') is not null
    or attachment_path is not null
  )
  and (message_text is null or char_length(message_text) <= 4000)
  and (
    attachment_path is null
    or attachment_path like order_id::text || '/' || (select auth.uid())::text || '/%'
  )
  and exists (
    select 1
    from public.fr_food_orders o
    where o.id = fr_food_order_messages.order_id
      and (
        o.customer_id = (select auth.uid())
        or exists (
          select 1 from public.fr_restaurants r
          where r.id = o.restaurant_id and r.owner_id = (select auth.uid())
        )
        or exists (
          select 1 from public.fr_food_deliveries d
          where d.order_id = o.id and d.delivery_partner_id = (select auth.uid())
        )
        or public.is_friend_ride_admin()
      )
  )
);

-- Private image attachments; signed URLs are created only after participant access is checked.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'fr-food-chat-attachments',
  'fr-food-chat-attachments',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists fr_food_chat_attachment_participant_read on storage.objects;
create policy fr_food_chat_attachment_participant_read
on storage.objects
for select to authenticated
using (
  bucket_id = 'fr-food-chat-attachments'
  and exists (
    select 1 from public.fr_food_orders o
    where o.id::text = (storage.foldername(name))[1]
      and (
        o.customer_id = (select auth.uid())
        or exists (
          select 1 from public.fr_restaurants r
          where r.id = o.restaurant_id and r.owner_id = (select auth.uid())
        )
        or exists (
          select 1 from public.fr_food_deliveries d
          where d.order_id = o.id and d.delivery_partner_id = (select auth.uid())
        )
        or public.is_friend_ride_admin()
      )
  )
);

drop policy if exists fr_food_chat_attachment_sender_upload on storage.objects;
create policy fr_food_chat_attachment_sender_upload
on storage.objects
for insert to authenticated
with check (
  bucket_id = 'fr-food-chat-attachments'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and exists (
    select 1 from public.fr_food_orders o
    where o.id::text = (storage.foldername(name))[1]
      and (
        o.customer_id = (select auth.uid())
        or exists (
          select 1 from public.fr_restaurants r
          where r.id = o.restaurant_id and r.owner_id = (select auth.uid())
        )
        or exists (
          select 1 from public.fr_food_deliveries d
          where d.order_id = o.id and d.delivery_partner_id = (select auth.uid())
        )
        or public.is_friend_ride_admin()
      )
  )
);

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'fr_food_order_messages'
  ) then
    alter publication supabase_realtime add table public.fr_food_order_messages;
  end if;
end
$$;
