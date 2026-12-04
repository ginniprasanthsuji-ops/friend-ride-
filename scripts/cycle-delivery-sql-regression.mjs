import fs from 'node:fs';
import assert from 'node:assert/strict';

const base = fs.readFileSync('supabase/migrations/202612020001_fr_cycle_delivery_backend_workflow.sql', 'utf8');
const grants = fs.readFileSync('supabase/migrations/202612020002_grant_cycle_delivery_authenticated_table_access.sql', 'utf8');
const pgtap = fs.readFileSync('tests/sql/cycle-delivery-backend.pgtap.sql', 'utf8');
const application = fs.readFileSync('supabase/migrations/202612040001_fr_cycle_delivery_partner_application_link.sql', 'utf8');

const checks = [
  ['application RPC binds to auth.uid()', application.includes('v_user_id uuid := auth.uid()')],
  ['application accepts existing customer or Cycle Delivery partner only', application.includes("= 'customer'") && application.includes("= 'partner'") && application.includes('partner_category')],
  ['application calls existing registration RPC without creating another auth user', application.includes("perform public.fr_register_driver_partner('partner'")],
  ['application verifies resulting Cycle Delivery partner role', application.includes("lower(coalesce(v_profile.role,'')) <> 'partner'")],
  ['application starts offline and pending', application.includes("'Offline', 'Pending'") && application.includes("verification_status = 'Pending'")],
  ['application upserts by unique user_id', application.includes('on conflict (user_id) do update')],
  ['Aadhaar is represented by storage paths, not raw number columns', application.includes('aadhaar_front_path text') && application.includes('aadhaar_back_path text') && !/aadhaar_number\s+text/i.test(application)],
  ['PhonePe validation expression is complete', application.includes("!~ '^[6-9][0-9]{9}$'")],
  ['RPC execute privilege is authenticated-only', application.includes('from public, anon') && application.includes('to authenticated')],
  ['application SQL has exactly one balanced PL/pgSQL block', (application.match(/\$\$/g) || []).length === 2],
  ['RPC grant signature has thirteen arguments', application.includes('submit_partner_application(text,text,text,text,text,integer,text,text,text,text,text,text,text) to authenticated')],
  ['base workflow enables RLS on both tables', base.includes('alter table public.fr_cycle_delivery_partner_profiles enable row level security') && base.includes('alter table public.fr_cycle_delivery_orders enable row level security')],
  ['available-order RPC exposes summary fields only', (() => { const a = base.indexOf('create or replace function public.fr_cycle_delivery_list_available_orders'); const b = base.indexOf('$$;', a); const body = base.slice(a, b); return body.includes('order_code text') && !/receiver_phone|pickup_address|drop_address|receiver_name/.test(body); })()],
  ['admin review uses existing admin allow-list', base.includes('not public.is_friend_ride_admin()')],
  ['order status transitions are sequential', base.includes("status = 'Accepted' and p_next_status = 'Pickup Completed'") && base.includes("status = 'Pickup Completed' and p_next_status = 'On the Way'") && base.includes("status = 'On the Way' and p_next_status = 'Delivered'")],
  ['authenticated table grants do not include direct update', grants.includes('to authenticated') && !grants.includes('grant update')],
  ['pgTAP regression suite is retained', pgtap.includes('select plan(12)') && pgtap.includes('RLS enabled')]
];

for (const [label, ok] of checks) {
  assert.ok(ok, 'Cycle Delivery regression failed: ' + label);
  console.log('PASS ' + label);
}
console.log('Cycle Delivery SQL regression: ' + checks.length + '/' + checks.length + ' PASS');
