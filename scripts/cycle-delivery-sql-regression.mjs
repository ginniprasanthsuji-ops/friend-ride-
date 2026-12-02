import fs from 'node:fs';
import assert from 'node:assert/strict';
const sql=fs.readFileSync('supabase/migrations/DRAFT_fr_cycle_delivery_backend_workflow.sql','utf8');
const pgtap=fs.readFileSync('tests/sql/cycle-delivery-backend.pgtap.sql','utf8');
const checks=[
 ['draft approval guard',sql.includes('DRAFT ONLY')],
 ['all SQL function bodies use valid dollar delimiters',!(/as \$(?:\r?\n)/.test(sql)) && !(/(?:^|\r?\n)\$;/.test(sql))],
 ['valid cancellation RPC dollar quoting',sql.includes("as $$\ndeclare v_order public.fr_cycle_delivery_orders;") && sql.includes("end;\n$$;\n\ncreate or replace function public.fr_cycle_delivery_update_status")],
 ['partner profile table',sql.includes('fr_cycle_delivery_partner_profiles')],
 ['orders table',sql.includes('fr_cycle_delivery_orders')],
 ['customer insert blocks forged completion and actual charge fields',sql.includes('accepted_at is null') && sql.includes('pickup_completed_at is null') && sql.includes('on_the_way_at is null') && sql.includes('delivered_at is null') && sql.includes('actual_charge is null')],
 ['customer insert cannot forge estimated pricing or assign a preferred partner before directory integration',sql.includes('estimated_charge is null') && sql.includes('preferred_partner_user_id is null') && sql.includes("partner_selection = 'everyone'")],
 ['scheduled customer orders cannot be backdated',sql.includes('scheduled_at is null or scheduled_at >= now()')],
 ['RLS enabled on tables',sql.includes('enable row level security')],
 ['approved online partner requirement',sql.includes("verification_status = 'Approved'") && sql.includes("availability = 'Online'")],
 ['approval-guarded availability RPC',sql.includes('fr_cycle_delivery_set_availability') && sql.includes('Partner approval required before going online')],
 ['safe available-order RPC',sql.includes('fr_cycle_delivery_list_available_orders') && sql.includes('returns table (')],
 ['available-order RPC excludes private contact/address fields',(()=>{const start=sql.indexOf('create or replace function public.fr_cycle_delivery_list_available_orders');const end=sql.indexOf(String.fromCharCode(36,36)+';',start);const body=sql.slice(start,end);return body.includes('order_code text') && !/receiver_phone|pickup_address|drop_address|receiver_name/.test(body)})()],
 ['available orders do not expose unassigned customer rows via RLS',sql.includes('customer_user_id = auth.uid()\n  or partner_user_id = auth.uid()') && !sql.includes("status = 'Pending'\n    and partner_user_id is null\n    and exists")],
 ['preferred partner restriction',sql.includes('preferred_partner_user_id = auth.uid()')],
 ['accept-order RPC',sql.includes('fr_cycle_delivery_accept_order')],
 ['status transition RPC',sql.includes('fr_cycle_delivery_update_status')],
 ['customer cancellation RPC only cancels own unassigned pending orders',sql.includes('fr_cycle_delivery_cancel_order') && sql.includes('customer_user_id = auth.uid()') && sql.includes("status = 'Pending'") && sql.includes('partner_user_id is null')],
 ['atomic pending-order claim',sql.includes("status = 'Pending' and partner_user_id is null")],
 ['ordered transition rules',sql.includes("status = 'Accepted' and p_next_status = 'Pickup Completed'") && sql.includes("status = 'Pickup Completed' and p_next_status = 'On the Way'") && sql.includes("status = 'On the Way' and p_next_status = 'Delivered'")],
 ['authenticated RPC grants',sql.includes('grant execute on function') && sql.includes('revoke all on function') && sql.includes('fr_cycle_delivery_list_available_orders') && sql.includes('fr_cycle_delivery_set_availability') && sql.includes('fr_cycle_delivery_cancel_order')],
 ['pgTAP coverage',pgtap.includes('select plan(12)') && pgtap.includes('RLS enabled')]
];
for (const [label,ok] of checks){assert.ok(ok, 'SQL regression failed: '+label);console.log('PASS '+label)}
console.log('Cycle Delivery SQL draft regression: '+checks.length+'/'+checks.length+' PASS');
