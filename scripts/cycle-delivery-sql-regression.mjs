import fs from 'node:fs';
import assert from 'node:assert/strict';
const sql=fs.readFileSync('supabase/migrations/202612020001_fr_cycle_delivery_backend_workflow.sql','utf8');
const grants=fs.readFileSync('supabase/migrations/202612020002_grant_cycle_delivery_authenticated_table_access.sql','utf8');
const pgtap=fs.readFileSync('tests/sql/cycle-delivery-backend.pgtap.sql','utf8');
const application=fs.readFileSync('supabase/migrations/202612040001_fr_cycle_delivery_partner_application_link.sql','utf8');
const checks=[
 ['application RPC binds only the authenticated user',application.includes('v_user_id uuid := auth.uid()') && application.includes('where id = v_user_id')],
 ['application RPC requires the existing Cycle Delivery partner account',application.includes("v_profile.role,'')) <> 'partner'") && application.includes('v_profile.partner_category')],
 ['application submission starts offline and pending',application.includes("'Offline', 'Pending'") && application.includes("verification_status = 'Pending'")],
 ['application upsert is unique by existing user ID',application.includes('on conflict (user_id) do update')],
 ['application stores only private KYC object paths, not Aadhaar numbers',application.includes('aadhaar_front_path text') && application.includes('aadhaar_back_path text') && !/aadhaar_number\\s+text/i.test(application)],
 ['application RPC is not executable by anonymous users',application.includes('from public, anon') && application.includes('to authenticated')],

 ['function dollar delimiters are balanced', (sql.match(/as \\$\\$/g)||[]).length === (sql.match(/^\\$\\$;$/gm)||[]).length],
 ['SECURITY DEFINER functions pin an empty search_path', (sql.match(/security definer set search_path = ''/g)||[]).length===5 && sql.includes("set search_path = ''\nas $$")],
 ['partner application requires existing Cycle Delivery partner role and pending approval',sql.includes("u.role = 'partner'") && sql.includes("u.partner_approval_status = 'pending'")],
 ['customer order insert requires customer profile',sql.includes("c.role = 'customer'")],
 ['customer insert blocks forged lifecycle and charge fields',sql.includes('accepted_at is null') && sql.includes('pickup_completed_at is null') && sql.includes('on_the_way_at is null') && sql.includes('delivered_at is null') && sql.includes('actual_charge is null') && sql.includes('estimated_charge is null')],
 ['RLS enabled on both Cycle Delivery tables',sql.includes('alter table public.fr_cycle_delivery_partner_profiles enable row level security') && sql.includes('alter table public.fr_cycle_delivery_orders enable row level security')],
 ['available-order RPC returns only non-sensitive summary fields',(()=>{const a=sql.indexOf('create or replace function public.fr_cycle_delivery_list_available_orders');const b=sql.indexOf('$$;',a);const body=sql.slice(a,b);return body.includes('order_code text')&&!/receiver_phone|pickup_address|drop_address|receiver_name/.test(body)})()],
 ['online discovery requires both Cycle Delivery and main partner approval', (sql.match(/partner_approval_status = 'approved'/g)||[]).length>=3],
 ['admin approval RPC uses existing admin allow-list',sql.includes('fr_admin_review_cycle_delivery_partner') && sql.includes('not public.is_friend_ride_admin()')],
 ['available orders are atomic pending and unassigned claims',sql.includes("where id = p_order_id and status = 'Pending' and partner_user_id is null")],
 ['status transitions are ordered',sql.includes("status = 'Accepted' and p_next_status = 'Pickup Completed'") && sql.includes("status = 'Pickup Completed' and p_next_status = 'On the Way'") && sql.includes("status = 'On the Way' and p_next_status = 'Delivered'")],
 ['customer cancellation only affects own unassigned pending orders',sql.includes('customer_user_id = auth.uid()') && sql.includes("status = 'Pending'") && sql.includes('partner_user_id is null')],
 ['RPCs revoked from PUBLIC and anon', (sql.match(/from public, anon/g)||[]).length===6],
 ['RLS-scoped table grants only to authenticated',grants.includes('grant select, insert on table public.fr_cycle_delivery_partner_profiles to authenticated') && grants.includes('grant select, insert on table public.fr_cycle_delivery_orders to authenticated') && (grants.match(/revoke all on table .* from anon/g)||[]).length===2],
 ['no direct table UPDATE grant',!grants.includes('grant update')],
 ['pgTAP coverage remains present',pgtap.includes('select plan(12)') && pgtap.includes('RLS enabled')]
];
for(const [label,ok] of checks){assert.ok(ok,'Cycle Delivery regression failed: '+label);console.log('PASS '+label)}
console.log('Cycle Delivery SQL regression: '+checks.length+'/'+checks.length+' PASS');
