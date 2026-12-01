-- DRAFT ONLY: Do NOT apply until the user explicitly approves.
-- Customer service request workflow for Vidyalaya / TASKO / Cycle Delivery.
-- Intended to be reviewed against existing Supabase schema before execution.

create table if not exists public.fr_service_requests (
  id uuid primary key default gen_random_uuid(),
  customer_user_id uuid not null references auth.users(id) on delete cascade,
  service_module text not null check (service_module in ('Vidyalaya','TASKO','Cycle Delivery')),
  request_category text not null,
  requester_name text not null check (length(trim(requester_name)) between 1 and 100),
  phone text not null check (phone ~ '^[0-9]{10}$'),
  location_text text not null,
  latitude double precision,
  longitude double precision,
  request_details text not null check (length(trim(request_details)) between 1 and 1000),
  preferred_at timestamptz,
  status text not null default 'Pending' check (status in ('Pending','Accepted','Assigned','In Progress','Completed','Cancelled')),
  assigned_provider_user_id uuid references auth.users(id) on delete set null,
  provider_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists fr_service_requests_customer_created_idx
  on public.fr_service_requests(customer_user_id, created_at desc);
create index if not exists fr_service_requests_provider_status_idx
  on public.fr_service_requests(assigned_provider_user_id, status, created_at desc);
create index if not exists fr_service_requests_module_status_idx
  on public.fr_service_requests(service_module, status, created_at desc);

alter table public.fr_service_requests enable row level security;

-- Authenticated customer can create only their own pending, unassigned request.
create policy "fr_service_requests_customer_insert_own"
on public.fr_service_requests for insert to authenticated
with check (
  customer_user_id = auth.uid()
  and status = 'Pending'
  and assigned_provider_user_id is null
);

-- Customer sees their own request records.
create policy "fr_service_requests_customer_select_own"
on public.fr_service_requests for select to authenticated
using (customer_user_id = auth.uid());

-- Assigned provider can see requests assigned to their user account.
create policy "fr_service_requests_provider_select_assigned"
on public.fr_service_requests for select to authenticated
using (assigned_provider_user_id = auth.uid());

-- Provider can update only assigned requests; further status-transition validation
-- should be added in a reviewed RPC/trigger before production enablement.
create policy "fr_service_requests_provider_update_assigned"
on public.fr_service_requests for update to authenticated
using (assigned_provider_user_id = auth.uid())
with check (assigned_provider_user_id = auth.uid());

-- No anonymous insert/select policies are intentionally included.
-- Admin access should be granted through the app's verified admin role mechanism,
-- not a broad policy.
