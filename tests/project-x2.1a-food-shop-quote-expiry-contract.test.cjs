const fs=require('node:fs');const assert=require('node:assert/strict');
const sql=fs.readFileSync('supabase/migrations/202611290001_project_x2_food_shop_quote_accept_expiry_draft.sql','utf8');
const html=fs.readFileSync('index.html','utf8');
const rpc=sql.slice(sql.indexOf('create or replace function public.fr_customer_accept_market_quote'),sql.indexOf('revoke all on function'));
for(const marker of ['auth.uid()','customer_id=v_customer for update','v_status<>\'quoted\'','v_expiry is null then raise exception \'Quote expiry missing\'','v_expiry<=now()','Quote expired','status=\'customer_quote_accepted\'','return true'])
 assert.ok(rpc.includes(marker),'Quote acceptance expiry/security contract missing: '+marker);
assert.ok(sql.includes('revoke all on function public.fr_customer_accept_market_quote(uuid) from public,anon'),'Public/anon execute must be revoked');
assert.ok(sql.includes('grant execute on function public.fr_customer_accept_market_quote(uuid) to authenticated'),'Authenticated execute grant missing');
const ui=html.match(/async function frCustomerAcceptQuote\(id\)\{[\s\S]*?\n\}/)?.[0]||'';
assert.ok(ui.includes("sb.rpc('fr_customer_accept_market_quote',{p_order_id:id})"),'Customer UI must call quote-accept RPC');
assert.ok(ui.includes('Payment is pending; do not proceed until payment is independently verified.'),'UI must keep payment-verification caveat');
console.log('Project X2.1A Food/Shop quote expiry static contract PASS (draft not applied)');
