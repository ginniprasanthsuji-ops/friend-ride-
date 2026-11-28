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

// Keep the agreed guest QR contract documented while implementation is pending.
const audit=fs.readFileSync('docs/project-x2.1-rrs-guest-qr-gap-audit-2026-11-28.md','utf8');
assert.ok(audit.includes('Fixed guest QR fee is ₹25'),'Audit must preserve the fixed ₹25 fee requirement');
assert.ok(audit.includes('verified server-side before QR unlock'),'Audit must require server-side verification before QR unlock');
assert.ok(audit.includes('duplicate payment retries must not create duplicate unlocks'),'Audit must preserve idempotent unlock requirement');
assert.ok(audit.includes('minimal/non-sensitive information'),'Audit must require a minimal/non-sensitive QR payload');
