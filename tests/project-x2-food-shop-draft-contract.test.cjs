const fs=require('node:fs');const assert=require('node:assert/strict');
const core=fs.readFileSync('supabase/migrations/202611270007_project_x2_food_shop_core_order_rpcs_draft.sql','utf8');
assert.ok(core.includes("lower(coalesce(p.role,''))='customer'"),'Food/Shop order RPC must enforce customer profile role');
assert.ok(core.includes("raise exception 'Customer role required'"),'Food/Shop customer-role guard must fail closed');
const catalogue=fs.readFileSync('supabase/migrations/202611270005_project_x2_food_shop_catalogue_foundation.sql','utf8');
for(const s of ["lower(coalesce(p.role,''))='partner'","lower(coalesce(p.partner_approval_status,'pending'))='approved'","on conflict(partner_id,master_sku)","revoke all on public.fr_partner_catalogue_items from anon, authenticated"])
 assert.ok(catalogue.includes(s),'Catalogue RPC must enforce partner ownership/approval and restricted table access: '+s);
for(const s of ["lower(coalesce(p.role,''))='partner'","lower(coalesce(p.partner_approval_status,'pending'))='approved'","c.partner_id=p_store_id","c.available=true","v_qty<=0 or v_qty>10000","v_cat.price_paise is null","v_cat.prescription_required"])
 assert.ok(core.includes(s),'Order creation must enforce store/item eligibility, quantity/price, and prescription flags: '+s);
const idempotency=fs.readFileSync('supabase/migrations/202611270012_project_x2_food_shop_idempotency_draft.sql','utf8');
const payment=fs.readFileSync('supabase/migrations/202611270013_project_x2_food_shop_payment_claim_confirmation_draft.sql','utf8');
const multi=fs.readFileSync('supabase/migrations/202611270015_project_x2_food_shop_multistore_transaction_draft.sql','utf8');
assert.ok(idempotency.includes("v_fingerprint:=jsonb_build_object("),'Food/Shop request fingerprint must use a canonical JSONB object');
for(const s of ["'delivery_address',trim(p_delivery_address)","'store_id',p_store_id","'items',p_items"," )::text;"])
 assert.ok(idempotency.includes(s),'Canonical Food/Shop fingerprint field missing: '+s);
for(const s of ['request_key uuid','request_payload_fingerprint text','customer_id,request_key','pg_advisory_xact_lock','Request key already used with a different order payload','fr_customer_place_market_order(p_store_id,p_delivery_address,p_items)','revoke all on function public.fr_customer_place_market_order_v2','grant execute on function public.fr_customer_place_market_order_v2'])
 assert.ok(idempotency.includes(s),'Food/Shop idempotency draft contract missing: '+s);
assert.ok(idempotency.includes('where o.customer_id=v_customer'),'Food/Shop retry lookup must be customer-scoped');
for(const s of ['customer_payment_claimed_at','partner_payment_confirmed_at','customer_claimed','partner_confirmed','for update','where order_id=p_order_id and customer_id=v_customer','where order_id=p_order_id and partner_id=v_partner','Customer payment claim required first','revoke all on function public.fr_customer_claim_market_payment','revoke all on function public.fr_partner_confirm_market_payment','grant execute on function public.fr_customer_claim_market_payment','grant execute on function public.fr_partner_confirm_market_payment'])
 assert.ok(payment.includes(s),'Food/Shop payment claim draft contract missing: '+s);
assert.ok(!payment.includes("payment_status='verified'"),'Partner confirmation draft must not set verified payment status');
assert.ok(payment.includes("v_status<>'customer_quote_accepted'"),'Payment claim must require explicit customer quote acceptance');
assert.ok(payment.includes("Payment claim requires customer-accepted quote"),'Payment claim gate must reject unaccepted quotes');
for(const s of ['fr_market_checkout_requests','primary key(customer_id,request_key)','payload_fingerprint text not null','pg_advisory_xact_lock','jsonb_array_length(p_items)>100','Each item requires store_id and catalogue_item_id','fr_customer_place_market_order(v_store,trim(p_delivery_address),v_store_items)','insert into public.fr_market_checkout_requests','revoke all on function public.fr_customer_place_market_orders_multi_v1','grant execute on function public.fr_customer_place_market_orders_multi_v1'])
 assert.ok(multi.includes(s),'Food/Shop multi-store draft contract missing: '+s);
assert.ok(multi.includes('for v_group in')&&multi.includes('group by (x.value->>\'store_id\')::uuid'),'Multi-store checkout must group items per store');
assert.ok(multi.includes("v_fingerprint:=jsonb_build_object('delivery_address',trim(p_delivery_address),'items',p_items)::text;"),'Multi-store checkout fingerprint must use a canonical JSONB payload');

const stateMachine=fs.readFileSync('supabase/migrations/202611270011_project_x2_food_shop_state_machine_correction_draft.sql','utf8');
const paymentCompat=fs.readFileSync('supabase/migrations/202611270014_project_x2_food_shop_payment_confirmation_ui_compat_draft.sql','utf8');
for(const s of ["p_status='preparing' and v_pay='verified'","p_status='ready' and v_pay='verified'","p_status='completed' and v_pay='verified'","Invalid order transition or payment not verified"])
 assert.ok(stateMachine.includes(s),'Food/Shop fulfillment must remain gated on verified payment: '+s);
assert.ok(payment.includes("update public.fr_market_orders set payment_status='partner_confirmed'"),'Partner payment acknowledgement must remain a non-verified state');
assert.ok(!paymentCompat.includes("payment_status='verified'"),'UI compatibility wrapper must not verify payment');
assert.ok(paymentCompat.includes('return public.fr_partner_confirm_market_payment(p_order_id)'),'UI wrapper must delegate to partner acknowledgement RPC');


const negotiation=fs.readFileSync('supabase/migrations/202611270009_project_x2_food_shop_negotiation_integrity_draft.sql','utf8');
for(const s of ['where order_id=p_order_id and partner_id=v_partner for update','where order_id=p_order_id and customer_id=v_customer for update','v_status not in (\'quote_requested\',\'accepted\')','v_status<>\'quoted\'','quote_expires_at<=now()','count(distinct value->>\'item_id\')','Quote payload must contain exactly one quote per order item','Counter payload must contain exactly one offer per item','v_price is null or v_price<=0','quote_expires_at=now()+interval \'24 hours\''])
 assert.ok(negotiation.includes(s),'Food/Shop negotiation integrity contract missing: '+s);


const quoteExpiry=fs.readFileSync('supabase/migrations/202611290001_project_x2_food_shop_quote_accept_expiry_draft.sql','utf8');
for(const s of ['quote_expires_at','v_expiry<=now()','Quote expired','where order_id=p_order_id and customer_id=v_customer for update','revoke all on function public.fr_customer_accept_market_quote','grant execute on function public.fr_customer_accept_market_quote'])
 assert.ok(quoteExpiry.includes(s),'Food/Shop quote acceptance expiry guard missing: '+s);


assert.ok(stateMachine.includes("v_old='customer_quote_accepted' and p_status='preparing' and v_pay='verified'"),'Fulfillment must begin only from customer-accepted quote after trusted payment verification');
assert.ok(!stateMachine.includes("v_old='accepted' and p_status='preparing'"),'Partner-accepted order must not bypass customer quote acceptance');
assert.ok(!stateMachine.includes("v_old='quoted' and p_status='preparing'"),'Partner quote must not bypass customer quote acceptance');

console.log('YT Project X2 Food/Shop draft contract safety checks PASS');
const lockPos=idempotency.indexOf('perform pg_advisory_xact_lock');
assert.ok(lockPos>=0,'Food/Shop idempotency lock must exist');
const preLock=idempotency.slice(0,lockPos);
const postLock=idempotency.slice(lockPos);
assert.ok(!preLock.includes('from public.fr_market_orders o'),'No retry lookup may occur before request-key lock');
assert.ok(postLock.includes('from public.fr_market_orders o'),'Retry lookup must follow the request-key lock');
assert.ok((idempotency.match(/pg_advisory_xact_lock/g)||[]).length===1,'Food/Shop idempotency draft must use a single lock before lookup');
