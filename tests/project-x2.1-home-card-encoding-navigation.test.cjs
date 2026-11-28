const fs=require('node:fs');
const assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
assert.ok(html.includes('<meta charset="utf-8">'),'HTML must declare UTF-8');
const start=html.indexOf('<section id="home" class="page active">');
const end=html.indexOf('<section id="explore"',start);
assert.ok(start>=0&&end>start,'Home section boundaries must exist');
const home=html.slice(start,end);
const expected=[
 ['Ride',"showPage('ride')"],
 ['Food',"showPage('food')"],
 ['Friend Mart',"showPage('shops')"],
 ['Parcel',"showPage('parcel')"],
 ['Goods',"showPage('goods')"],
 ['Home Services',"showPage('homeServices')"],
 ['Schedule',"showPage('scheduled')"],
 ['All Services',"showPage('explore')"],
 ['Laundry',"showPage('laundryService')"],
 ['Recharges & Bills',"showPage('billPayments')"],
 ['My Orders',"showPage('orders')"],
 ['Track',"showPage('tracking')"],
 ['Saved Address',"showPage('profile')"],
 ['Favorites',"showPage('shops')"]
];
for(const [label,target] of expected){
 const pos=home.indexOf('<b>'+label+'</b>');
 assert.ok(pos>=0,'Home card label missing: '+label);
 const buttonStart=home.lastIndexOf('<button',pos);
 const buttonEnd=home.indexOf('</button>',pos);
 assert.ok(buttonStart>=0&&buttonEnd>pos,'Home card button missing: '+label);
 const button=home.slice(buttonStart,buttonEnd);
 assert.ok(button.includes(target),'Home card navigation target mismatch: '+label);
 assert.ok(/onclick="[^"]+"/.test(button),'Home card click handler missing: '+label);
}
// Scan the Home section only; the wider application still has separately audited text damage.
assert.ok(!/(?:à°|Ã|Â|â[\x80-\xBF]|ï¿|\uFFFD)/.test(home),'Home section contains likely mojibake');
console.log('Project X2.1 home-card encoding/navigation static regression PASS (source assertions only; runtime not exercised)');

const pageIds=new Set([...html.matchAll(/<section id="([^"]+)" class="page/g)].map(m=>m[1]));
const homeHandlers=[...home.matchAll(/onclick="([^"]+)"/g)].map(m=>m[1]);
const homeTargets=homeHandlers.flatMap(handler=>[...handler.matchAll(/showPage\(['"]([^'"]+)['"]\)/g)].map(m=>m[1]));
assert.ok(homeTargets.length>0,'Home section should contain navigation targets');
for(const target of homeTargets)assert.ok(pageIds.has(target),'Home navigation points to missing page: '+target);
console.log('Project X2.1 home navigation target existence static regression PASS (source only)');

const locationStart=html.indexOf('function useHomeLocation(){');
const locationEnd=html.indexOf('\n\nfunction frHomeSearch',locationStart);
assert.ok(locationStart>=0&&locationEnd>locationStart,'Home location function boundaries must exist');
const locationFn=html.slice(locationStart,locationEnd);
assert.ok(locationFn.includes('Detecting your location…'),'Location loading text should be readable');
assert.ok(locationFn.includes('Location permission denied. Please allow location access.'),'Permission-denied feedback should be readable');
assert.ok(locationFn.includes('Location unavailable. Please try again.'),'Unavailable-location feedback should be readable');
assert.ok(locationFn.includes('Location request timed out. Please try again.'),'Timeout feedback should be readable');
assert.ok(!/(?:à°|Ã|Â|â[\\x80-\\xBF]|ï¿|\\uFFFD)/.test(locationFn),'Location function contains likely mojibake');
console.log('Project X2.1 home location encoding/error-feedback static regression PASS (source only)');

const driverApprovalStart=html.indexOf('async function loadDriverApprovals(){');
const driverApprovalEnd=html.indexOf('async function loadPartnerApprovals(){',driverApprovalStart);
assert.ok(driverApprovalStart>=0&&driverApprovalEnd>driverApprovalStart,'Driver approval function boundaries must exist');
const driverApprovalCode=html.slice(driverApprovalStart,driverApprovalEnd);
assert.ok(driverApprovalCode.includes('No driver applications found.'),'Empty driver-approval state should be readable');
assert.ok(driverApprovalCode.includes('Could not load driver applications:'),'Driver-approval load error should be readable');
assert.ok(driverApprovalCode.includes('Admin login required.'),'Admin guard message should be readable');
assert.ok(driverApprovalCode.includes('Do you want to '),'Driver review confirmation should be readable');
assert.ok(driverApprovalCode.includes('Driver status updated:'),'Review success feedback should be readable');
assert.ok(!/(?:à°|Ã|Â|â[\\x80-\\xBF]|ï¿|\\uFFFD)/.test(driverApprovalCode),'Driver approval functions contain likely mojibake');
console.log('Project X2.1 driver approval feedback encoding static regression PASS (source only)');

const partnerApprovalStart=html.indexOf('async function loadPartnerApprovals(){');
const partnerApprovalEnd=html.indexOf('async function loadPartnerPaymentSettings(){',partnerApprovalStart);
assert.ok(partnerApprovalStart>=0&&partnerApprovalEnd>partnerApprovalStart,'Partner approval function boundaries must exist');
const partnerApprovalCode=html.slice(partnerApprovalStart,partnerApprovalEnd);
for(const message of ['No partner applications found.','Admin login required.','Could not load partner applications:','Approve this partner?','Reject this partner application?','Partner status updated:'])assert.ok(partnerApprovalCode.includes(message),'Partner approval feedback missing: '+message);
assert.ok(!/(?:à°|Ã|Â|â[\\x80-\\xBF]|ï¿|\\uFFFD)/.test(partnerApprovalCode),'Partner approval functions contain likely mojibake');
console.log('Project X2.1 partner approval feedback encoding static regression PASS (source only)');
