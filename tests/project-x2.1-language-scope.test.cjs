const fs=require('fs');
const html=fs.readFileSync('index.html','utf8');
if(!html.includes('<html lang="en">'))throw new Error('App language must remain English; Telugu should be limited to RRS/ERS poster copy');
if(!html.includes('<meta charset="utf-8">'))throw new Error('UTF-8 charset metadata missing');
for(const label of ['Customer Registration','Full Name','Customer Profile Photo','Gender / Avatar','Enter your full name','Photo upload is optional.','Gender selection determines the 3D avatar.','ERS – Engage Ride Station','RRS'])if(!html.includes(label))throw new Error('Expected clean English UI/post label missing: '+label);
for(const oldCopy of ['à°®à± à°ªà± °°à±͠°¤à°¿ à°ªà±Ǡ°°à±','à°«à±ˠ°ߠ±','à°®à± Gender'])if(html.includes(oldCopy))throw new Error('Corrupted registration copy remains: '+oldCopy);
const brokenEmoji=/ð[\u0080-\u00bf]{3}|â[\u0080-\u00bf]{2}|ï[\u0080-\u00bf]{2}/g;
const emojiMatches=[...html.matchAll(brokenEmoji)];
if(emojiMatches.length)throw new Error('Corrupted emoji/symbol sequences remain: '+emojiMatches.length+' occurrences');
const stationStart=html.indexOf('<section id="rideStation"');
const stationEnd=stationStart>=0?html.indexOf('</section>',stationStart):-1;
if(stationStart<0||stationEnd<0)throw new Error('RRS/ERS station scope section must exist');
const nonStationHtml=html.slice(0,stationStart)+html.slice(stationEnd+10);
if([...nonStationHtml].some(ch=>ch.codePointAt(0)>=0x0c00&&ch.codePointAt(0)<=0x0c7f))throw new Error('Telugu text found outside RRS/ERS station scope');
if(!html.includes('<span class="home-pro-art">🛠️</span><b>Appliance Repair</b>'))throw new Error('Appliance Repair icon should use a clear tool icon');
const visibleHtml=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'');
if(/à°|à±|ڠ|Ã|Â|ï¿|�/.test(visibleHtml))throw new Error('Visible HTML text/attributes contain mojibake markers');
const textMojibake=(html.match(/à°/g)||[]).length;
console.log('Remaining damaged Telugu/text markers (audit-only count): '+textMojibake);
if(!html.includes('Accept Partner Quote'))throw new Error('Customer quote-acceptance button copy must be English');
const alertCopy=[...html.matchAll(/alert\('([^']*)'/g)].map(m=>m[1]);
if(alertCopy.some(copy=>/à°|à±|ڠ|Ã|Â|ï¿|�/.test(copy)))throw new Error('Alert/validation copy contains mojibake');

const classifierStart=html.indexOf('const isOrder=/order|store order|market order|');
const classifierRideStart=html.indexOf('const isRide=/ride|booking|trip|',classifierStart);
const classifierEnd=classifierRideStart>=0?html.indexOf(';',classifierRideStart):-1;
if(classifierStart<0||classifierRideStart<0||classifierEnd<0)throw new Error('Legacy notification classifier boundaries missing');
const legacyMarkers=[...html.matchAll(/à°|à±|ڠ|Ã|Â|ï¿|�/g)];
if(legacyMarkers.some(m=>m.index<classifierStart||m.index>classifierEnd))throw new Error('Mojibake markers remain outside legacy notification classifier');
console.log('Legacy notification-classifier markers are intentionally retained for compatibility only');
console.log('Project X2.1A language-scope metadata and repaired emoji checks PASS');

// Push notification copy is also app UI; keep it English outside RRS/ERS posts.
const sw=fs.readFileSync('service-worker.js','utf8');
const fallbackSw=fs.readFileSync('sw.js','utf8');
for(const copy of ['You have a new update.','There is new information in FRIEND RIDE.','New order received','Your shop received a new order. Open the app to review it.','New ride request','You received a new ride request. Open the app to review it.','Your order update','Your ride update'])if(!sw.includes(copy))throw new Error('English push notification copy missing: '+copy);
if(!fallbackSw.includes('There is a new update about your ride.'))throw new Error('Fallback service-worker notification copy must be English');
if(/title = ['"](?:కొత్త|మీ)|body = ['"](?:మీ షాప్|మీకు కొత్త)/.test(sw))throw new Error('Push notification hard-coded titles or bodies must remain English');
console.log('Project X2.1A push-notification language-scope regression PASS');

// Notification controls and feedback are app UI; keep their default copy readable English.
for(const copy of ['No notifications yet.','Ride update available.','Could not update notification:','Notifications are not supported in this browser.','Background alerts are not supported in this browser.','Notification permission was not granted. You can enable it in phone settings.','Could not enable notifications. Please try again.','Order arrived — the alert tone is playing.','New ride — the alert tone is playing.','Customer update — the alert tone is playing.'])if(!html.includes(copy))throw new Error('Expected English notification UI copy missing: '+copy);
console.log('Project X2.1A notification UI English-copy regression PASS');
const customerPaymentStart=html.indexOf('async function customerPayment(ride){');
const customerPaymentEnd=html.indexOf('window.frCustomerRidePaymentRefresh=async function(){',customerPaymentStart);
if(customerPaymentStart<0||customerPaymentEnd<=customerPaymentStart)throw new Error('Customer completed-ride payment UI boundaries missing');
const customerPaymentCopy=html.slice(customerPaymentStart,customerPaymentEnd);
for(const copy of ['Payment confirmed by Driver.','You submitted the UPI Transaction ID to the Driver.','The Driver verifies bank/UPI receipt and confirms payment.','Scan the QR using Google Pay / PhonePe / Paytm and pay.','Payment QR failed to load:'])if(!customerPaymentCopy.includes(copy))throw new Error('Customer ride payment copy missing: '+copy);
if(/à°|à±|ڠ|Ã|Â|ï¿|�/.test(customerPaymentCopy))throw new Error('Customer ride payment copy contains mojibake');
const driverPaymentStart=html.indexOf('async function driverPayments(){');
const driverPaymentEnd=html.indexOf('const oldLoad=window.loadMyRideTracking;',driverPaymentStart);
if(driverPaymentStart<0||driverPaymentEnd<=driverPaymentStart)throw new Error('Driver completed-ride payment UI boundaries missing');
const driverPaymentCopy=html.slice(driverPaymentStart,driverPaymentEnd);
for(const copy of ['No ride-payment requests yet.','Customer submitted payment','Verify receipt in your bank/UPI account before confirming payment.','Payment status failed to load:','After a ride is completed, show the customer the Driver'])if(!driverPaymentCopy.includes(copy))throw new Error('Driver ride payment copy missing: '+copy);
if(/à°|à±|ڠ|Ã|Â|ï¿|�/.test(driverPaymentCopy))throw new Error('Driver ride payment copy contains mojibake');
console.log('Project X2.1A completed-ride payment text regression PASS');


for(const copy of ['Notifications are enabled for this device.','Customer update — the alert tone is playing.','Customer or Driver login required.','Push notifications are not supported here. Try Chrome.','Notifications are blocked. Enable them in Android and site settings.','Permission denied. Enable FRIEND RIDE notifications in phone settings.','Push registration successful. Background notifications are enabled.'])if(!html.includes(copy))throw new Error('Notification copy cleanup missing: '+copy);

// Registration role icons must remain valid Unicode emoji (especially the Admin shield).
for(const role of ['data-role="customer" onclick="chooseRole(\'customer\')">👤 Customer','data-role="driver" onclick="chooseRole(\'driver\')">🚗 Driver','data-role="partner" onclick="chooseRole(\'partner\')">🏪 Partner','data-role="admin" onclick="chooseRole(\'admin\')">🛡️ Admin'])if(!html.includes(role))throw new Error('Registration role icon/copy regression: '+role);
console.log('Project X2.1A registration role icon regression PASS');
