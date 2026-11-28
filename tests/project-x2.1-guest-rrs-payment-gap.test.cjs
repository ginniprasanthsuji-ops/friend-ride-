const fs=require('node:fs');const assert=require('node:assert/strict');
const app=fs.readFileSync('index.html','utf8');
const payment=app.match(/function frPlatformPaymentLinkOpen\([^]*?function frUpdateRidePlatformEstimate\(/)?.[0]||'';
assert.ok(payment.includes('window.open(FR_PLATFORM_PAYMENT_LINK'),'Platform payment link launcher should be present');
assert.ok(payment.includes('frCalcPlatformCharge(base)'),'Fee calculation must be used');
assert.ok(!/verify.*payment|payment.*verified|webhook|signature/i.test(payment),'Payment-link launcher must not pretend to verify payment');
assert.ok(!/guestQr|guestQR|fr.*guest.*qr|qr.*guest.*unlock/i.test(app),'Guest RRS QR unlock should remain absent until secure verification is implemented');
const guestPost=app.match(/async function frStationPostRRS\([^]*?function fr13dCard\(/)?.[0]||'';
assert.ok(guestPost.includes('fr_station_post_rrs_guest'),'Guest RRS RPC wiring should exist');
assert.ok(guestPost.includes('CASH ONLY'),'Current guest RRS posting must remain clearly cash-only until payment verification exists');
console.log('Project X2.1 guest RRS payment-link vs server-verification gap static checks PASS (guard assertions only; implementation remains pending)');

// Guest QR is accountless; never add Swift/account dependency or client-trusted unlock.
assert.ok(!/swift|account required|create account/i.test(guestPost),'Guest RRS posting must remain accountless (no Swift/account dependency)');
assert.ok(!/payment.*success|success.*payment|unlock.*qr/i.test(guestPost),'Guest QR must not unlock from client-side payment wording');
