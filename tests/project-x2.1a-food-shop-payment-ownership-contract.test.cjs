const fs=require('node:fs');const assert=require('node:assert/strict');
const payment=fs.readFileSync('supabase/migrations/202611270013_project_x2_food_shop_payment_claim_confirmation_draft.sql','utf8');
const compat=fs.readFileSync('supabase/migrations/202611270014_project_x2_food_shop_payment_confirmation_ui_compat_draft.sql','utf8');
const ui=fs.readFileSync('index.html','utf8');

const claim=payment.slice(payment.indexOf('create or replace function public.fr_customer_claim_market_payment'),payment.indexOf('create or replace function public.fr_partner_confirm_market_payment'));
for(const marker of ['auth.uid()','where order_id=p_order_id and customer_id=v_customer for update','v_status<>\'customer_quote_accepted\'','Payment claim requires customer-accepted quote','v_pay in (\'verified\',\'refunded\',\'failed\')','length(trim(p_reference))<4','length(trim(p_reference))>160','payment_status=\'customer_claimed\''])
 assert.ok(claim.includes(marker),'Customer payment claim authorization/state/validation contract missing: '+marker);
assert.ok(!claim.includes('payment_status=\'verified\''),'Customer claim must never mark payment verified');

const confirm=payment.slice(payment.indexOf('create or replace function public.fr_partner_confirm_market_payment'),payment.indexOf('revoke all on function'));
for(const marker of ['auth.uid()','where order_id=p_order_id and partner_id=v_partner for update','Order not found for this partner','v_pay<>\'customer_claimed\'','Customer payment claim required first','payment_status=\'partner_confirmed\''])
 assert.ok(confirm.includes(marker),'Partner acknowledgement ownership/state contract missing: '+marker);
assert.ok(!confirm.includes('payment_status=\'verified\''),'Partner acknowledgement must never mark payment verified');

assert.ok(payment.includes('revoke all on function public.fr_customer_claim_market_payment(uuid,text) from public,anon'),'Customer claim RPC must revoke public/anon');
assert.ok(payment.includes('grant execute on function public.fr_customer_claim_market_payment(uuid,text) to authenticated'),'Customer claim RPC must grant authenticated');
assert.ok(payment.includes('revoke all on function public.fr_partner_confirm_market_payment(uuid) from public,anon'),'Partner confirmation RPC must revoke public/anon');
assert.ok(payment.includes('grant execute on function public.fr_partner_confirm_market_payment(uuid) to authenticated'),'Partner confirmation RPC must grant authenticated');
assert.ok(compat.includes('return public.fr_partner_confirm_market_payment(p_order_id)'),'Compatibility wrapper must delegate to owner-checked acknowledgement');
assert.ok(!compat.includes('payment_status=\'verified\''),'Compatibility wrapper must not elevate payment state');

const handler=ui.match(/async function frPartnerConfirmMarketPayment\(orderId\)\{[\s\S]*?\n\}/)?.[0]||'';
assert.ok(handler.includes('Verify that the customer payment was received directly in your Shop bank/UPI account.'),'Partner UI must prompt direct receipt verification');
assert.ok(handler.includes('p_payment_reference:null'),'UI must use compatibility signature without pretending to provide independent verification');
assert.ok(handler.includes('This is not independent bank/UPI verification.'),'UI acknowledgement must clearly remain unverified');
console.log('YT Project X2.1A payment ownership/state/grant contract PASS');
