// Project X2 Food/Shop checkout UI contract checks. No live order/payment is created.
const fs=require('node:fs');const assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const checkout=html.match(/function marketCheckout\(\)[\s\S]{0,7000}/)?.[0]||'';
assert.ok(checkout.includes("fr_customer_place_market_order_v2"),'Checkout must call the idempotent v2 RPC');
assert.ok(checkout.includes('p_request_key:requestKey'),'Checkout must send request key to RPC');
assert.ok(checkout.includes('crypto.randomUUID()'),'Checkout must create a request key when none is reusable');
assert.ok(checkout.includes('fr_market_checkout_request'),'Checkout must persist/reuse its request key');
assert.ok(checkout.includes('saved.signature===requestSignature&&saved.key'),'Retry must reuse key only for same payload signature');
assert.ok(checkout.includes("localStorage.removeItem('fr_market_checkout_request')"),'Checkout key must be cleared after confirmed order response');
assert.ok(checkout.includes('if(!orderId)throw Error'),'RPC response must include a confirmed order ID before success');
assert.ok(checkout.includes('ids.length!==1'),'UI must explicitly block multi-store checkout until supported');
assert.ok(html.includes("customer_quote_accepted:'Quotation accepted — payment pending'"),'Customer accepted-quote status must have a clear label');
assert.ok(checkout.includes("catch(e){alert('Order save"),'Checkout failures must surface an error to the user');
assert.ok(checkout.includes('finally{const btn=$('),'Checkout must always restore the submit button after success/failure');
assert.ok(checkout.includes("localStorage.setItem('fr_market_checkout_request'"),'Request key must be persisted before the RPC call');
assert.ok(checkout.indexOf("localStorage.setItem('fr_market_checkout_request'")<checkout.indexOf("sb.rpc('fr_customer_place_market_order_v2"),'Request key must be stored before sending the request');
assert.ok(checkout.indexOf("localStorage.removeItem('fr_market_checkout_request')")>checkout.indexOf('if(!orderId)throw Error'),'Key removal must happen only after response validation');
console.log('YT Project X2 Food/Shop checkout UI idempotency/status contract PASS');
