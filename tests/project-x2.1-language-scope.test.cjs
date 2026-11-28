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
console.log('Project X2.1A language-scope metadata and repaired emoji checks PASS');

// Push notification copy is also app UI; keep it English outside RRS/ERS posts.
const sw=fs.readFileSync('service-worker.js','utf8');
const fallbackSw=fs.readFileSync('sw.js','utf8');
for(const copy of ['You have a new update.','There is new information in FRIEND RIDE.','New order received','Your shop received a new order. Open the app to review it.','New ride request','You received a new ride request. Open the app to review it.','Your order update','Your ride update'])if(!sw.includes(copy))throw new Error('English push notification copy missing: '+copy);
if(!fallbackSw.includes('There is a new update about your ride.'))throw new Error('Fallback service-worker notification copy must be English');
if(/title = ['"](?:కొత్త|మీ)|body = ['"](?:మీ షాప్|మీకు కొత్త)/.test(sw))throw new Error('Push notification hard-coded titles or bodies must remain English');
console.log('Project X2.1A push-notification language-scope regression PASS');

// Notification controls and feedback are app UI; keep their default copy readable English.
for(const copy of ['No notifications yet.','Ride update available.','Could not update notification:','Notifications are not supported in this browser.','Background alerts are not supported in this browser.','Notification permission was not granted. You can enable it in phone settings.','Notifications are enabled for this device.','Could not enable notifications. Please try again.','Order arrived — the alert tone is playing.','New ride — the alert tone is playing.','Customer update — the alert tone is playing.'])if(!html.includes(copy))throw new Error('Expected English notification UI copy missing: '+copy);
console.log('Project X2.1A notification UI English-copy regression PASS');

for(const copy of ['Notifications are enabled for this device.','Customer update — the alert tone is playing.','Customer or Driver login required.','Push notifications are not supported here. Try Chrome.','Notifications are blocked. Enable them in Android and site settings.','Permission denied. Enable FRIEND RIDE notifications in phone settings.','Push registration successful. Background notifications are enabled.'])if(!html.includes(copy))throw new Error('Notification copy cleanup missing: '+copy);
