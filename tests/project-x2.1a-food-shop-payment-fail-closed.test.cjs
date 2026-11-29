const fs=require('node:fs');const assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const paymentDraft=fs.readFileSync('supabase/migrations/202611270013_project_x2_food_shop_payment_claim_confirmation_draft.sql','utf8');
const stateMachine=fs.readFileSync('supabase/migrations/202611270011_project_x2_food_shop_state_machine_correction_draft.sql','utf8');
const compat=fs.readFileSync('supabase/migrations/202611270014_project_x2_food_shop_payment_confirmation_ui_compat_draft.sql','utf8');
const paymentReview=fs.readFileSync('docs/project-x2.1a-food-shop-payment-verification-blocker-2026-11-29.md','utf8');

// Customer/partner claim states must never be elevated to trusted verification.
assert.ok(paymentDraft.includes("payment_status='customer_claimed'"),'Customer payment claim remains a non-verified state');
assert.ok(paymentDraft.includes("payment_status='partner_confirmed'"),'Partner acknowledgement remains a non-verified state');
assert.ok(!paymentDraft.includes("payment_status='verified'"),'Claim/acknowledgement RPC must not mark payment verified');
assert.ok(!compat.includes("payment_status='verified'"),'Compatibility RPC must not bypass trusted verification');
assert.ok(compat.includes('return public.fr_partner_confirm_market_payment(p_order_id)'),'Compatibility wrapper must delegate to acknowledgement RPC');

// Order fulfillment is fail-closed unless payment is independently verified.
for(const transition of ["p_status='preparing' and v_pay='verified'","p_status='ready' and v_pay='verified'","p_status='completed' and v_pay='verified'"])
 assert.ok(stateMachine.includes(transition),'Fulfillment transition missing trusted-payment gate: '+transition);
assert.ok(stateMachine.includes('Invalid order transition or payment not verified'),'Fail-closed transition error must remain present');

// UI copy and handlers must distinguish claims from independent verification.
assert.ok(html.includes('Payment reference submitted. Waiting for Shop confirmation; payment is not verified.'),'Customer claim UI must clearly state not verified');
assert.ok(html.includes('Payment claim confirmation recorded. This is not independent bank/UPI verification.'),'Partner acknowledgement UI must not imply independent verification');
assert.ok(html.includes('partner_confirmed:"Partner confirmed payment claim (not verified)"'),'Status label must disclose non-verified acknowledgement');
const confirmStart=html.indexOf('async function frPartnerConfirmMarketPayment(orderId){');
const confirmEnd=confirmStart>=0?html.indexOf('\\n}',confirmStart):-1;
const confirm=confirmStart>=0&&confirmEnd>=0?html.slice(confirmStart,confirmEnd+2):'';
assert.ok(confirm.includes('Verify that the customer payment was received directly in your Shop bank/UPI account.'),'Partner confirmation requires explicit receipt prompt');
assert.ok(!/Payment verified|Verified payment/i.test(confirm),'Partner confirmation must not claim payment verification');
for(const marker of ['server-side','signature','verified','refund/chargeback','reconciliation'])
 assert.ok(paymentReview.toLowerCase().includes(marker.toLowerCase()),'Payment-verification blocker document missing: '+marker);
console.log('YT Project X2.1A Food/Shop payment fail-closed safety contract PASS');
